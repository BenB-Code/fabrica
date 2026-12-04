// Construit assets/models/jambe.glb à partir des fichiers FBX Z-Anatomy.
//
//   node tools/build-model.mjs [--sources <dossier>] [--out <fichier.glb>]
//
// Étapes : chargement des FBX, sélection des structures de la jambe droite
// (tools/model-map.mjs), passage en coordonnées monde, coupe au-dessus du genou
// avec bouchons, conversion en mètres, écriture d'un GLB à un nœud par structure.
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadFbx } from './lib/fbx-node.mjs';
import { extractWorldGeometry, clipAbove, measure, recomputeNormals, mergeGeos, rebase, roughness } from './lib/mesh-ops.mjs';
import { smoothSubdivide, weldPositions } from './lib/subdivide.mjs';
import { writeGlb, hexToLinear } from './lib/glb-writer.mjs';
import { SOURCES, CLIP_Y, REGION, LISSAGE, TENDONS, slug } from './model-map.mjs';
import { localThickness, tendonFactor } from './lib/thickness.mjs';
import { CATEGORIES } from '../data/categories.js';

const here = dirname(fileURLToPath(import.meta.url));
const arg = (name, def) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : def; };
const srcDir = resolve(arg('--sources', join(here, '..', 'sources', 'z-anatomy-fbx')));
const outFile = resolve(arg('--out', join(here, '..', 'assets', 'models', 'jambe.glb')));
const SCALE = 0.01; // cm -> m
const noSmooth = process.argv.includes('--brut'); // --brut : maillages sources tels quels, sans lissage
const smoothStats = {};
const catOrder = new Map(CATEGORIES.map((c, i) => [c.id, i]));

const structures = new Map(); // id -> { id, cat, sources:[], geos:[], clipped, loops, openChains }
const skipped = [];
let tibiaBox = null;

for (const src of SOURCES) {
  const file = join(srcDir, src.file);
  if (!existsSync(file)) { console.error(`Source absente : ${file}\n  -> lancez « node tools/fetch-sources.mjs »`); process.exit(1); }
  const t0 = Date.now();
  const { root } = loadFbx(file);
  let kept = 0;
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry?.getAttribute('position')) return;
    const name = o.name || '';
    if (!name.endsWith('r')) return; // suffixe de côté : « r » = droite
    const tris = (o.geometry.index ? o.geometry.index.count : o.geometry.getAttribute('position').count) / 3;
    if (tris <= 12) return; // traits d'étiquette
    const base = name.slice(0, -1);
    // emprise : membre inférieur droit, sous le plan de coupe
    o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
    if (bb.min.y >= CLIP_Y || bb.max.x > REGION.xMax || bb.min.x < REGION.xMin) return;
    const rule = src.rules.find((r) => r.match.test(base) && !(r.primaryOnly && o.parent?.isMesh));
    if (!rule) { if (!o.parent?.isMesh) skipped.push({ fichier: src.file, objet: name, triangles: tris }); return; } // consigné pour contrôle
    let geo = extractWorldGeometry(o);
    const hadNormals = !!geo.nor;
    // lissage : subdivision tant que les arêtes sont plus longues que la cible de la catégorie
    const fin = roughness(geo); const cfg = LISSAGE[rule.cat]; let levels = 0;
    while (levels < cfg.max && (fin.edgeMean * 10) / 2 ** levels > cfg.areteMm) levels++;
    if (noSmooth) levels = 0;
    if (levels > 0) {
      let w = weldPositions(geo);
      if (bb.max.y > CLIP_Y + 3) w = clipAbove(w, CLIP_Y + 3, { cap: false }).geo; // inutile de lisser ce qui sera coupé
      geo = smoothSubdivide(w, levels);
    }
    const { geo: cut, report } = clipAbove(geo, CLIP_Y);
    if (!cut || cut.idx.length === 0) return; // entièrement au-dessus du plan de coupe
    geo = cut;
    if (!geo.nor) geo = recomputeNormals(geo);
    smoothStats[levels] = (smoothStats[levels] || 0) + 1;
    const id = slug(base);
    if (!structures.has(id)) structures.set(id, { id, cat: rule.cat, sources: [], geos: [], clipped: false, loops: 0, openChains: 0, hadNormals });
    const s = structures.get(id);
    s.sources.push({ fichier: src.file, objet: name }); s.geos.push(geo);
    if (report.clipped) { s.clipped = true; s.loops += report.loops || 0; s.openChains += report.openChains || 0; }
    if (id === 'tibia') { const m = measure(geo); tibiaBox = { min: m.min, max: m.max }; }
    kept++;
  });
  console.log(`${src.file} : ${kept} structures retenues (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
}

if (!tibiaBox) { console.error('Tibia introuvable : repère impossible à établir.'); process.exit(1); }
// Origine : axe du tibia au niveau du sol. Y reste la hauteur au-dessus du sol.
const origin = [(tibiaBox.min[0] + tibiaBox.max[0]) / 2, 0, (tibiaBox.min[2] + tibiaBox.max[2]) / 2];

const materials = []; const matIndex = new Map();
const materialFor = (cat, doubleSided) => {
  const key = `${cat}|${doubleSided}`; if (matIndex.has(key)) return matIndex.get(key);
  const c = CATEGORIES.find((x) => x.id === cat);
  const m = { name: `${c.nom}${doubleSided ? ' (double face)' : ''}`, pbrMetallicRoughness: { baseColorFactor: [...hexToLinear(c.couleur), c.opacite], metallicFactor: 0, roughnessFactor: c.rugosite }, doubleSided };
  if (c.opacite < 1) m.alphaMode = 'BLEND';
  materials.push(m); matIndex.set(key, materials.length - 1); return materials.length - 1;
};

const list = [...structures.values()].sort((a, b) => (catOrder.get(a.cat) - catOrder.get(b.cat)) || a.id.localeCompare(b.id));
const parts = []; const report = []; let totV = 0, totT = 0;
const r4 = (v) => Math.round(v * 1e4) / 1e4;
for (const s of list) {
  let geo = s.geos.length === 1 ? s.geos[0] : mergeGeos(s.geos);
  // part tendineuse des muscles (0 = charnu, 1 = tendon), d'après l'épaisseur locale
  let tendon = null;
  if (TENDONS.categories.includes(s.cat)) {
    const forced = TENDONS.force[s.id];
    if (forced !== undefined) tendon = new Float32Array(geo.pos.length / 3).fill(forced);
    else tendon = Float32Array.from(localThickness(geo), (cm) => tendonFactor(cm * 10, TENDONS.minMm, TENDONS.maxMm));
    s.tendonShare = tendon.reduce((a, b) => a + b, 0) / tendon.length;
  }
  geo = rebase(geo, origin, SCALE);
  const m = measure(geo);
  const open = m.openEdges > 0;
  const nv = geo.pos.length / 3;
  parts.push({
    name: s.id,
    extras: { categorie: s.cat, source: s.sources.map((x) => x.objet).join(' + '), fichier: s.sources[0].fichier, coupe: s.clipped, ouvert: open },
    pos: Float32Array.from(geo.pos), nor: geo.nor, idx: nv <= 65535 ? Uint16Array.from(geo.idx) : geo.idx,
    attrs: tendon ? { _TENDON: tendon } : undefined,
    material: materialFor(s.cat, open),
  });
  totV += nv; totT += m.tris;
  report.push({ id: s.id, categorie: s.cat, sources: s.sources, sommets: nv, triangles: m.tris, min: m.min.map(r4), max: m.max.map(r4), centre: m.centroid.map(r4), aire_m2: +m.area.toFixed(6), volume_m3: +m.volume.toExponential(3), aretesOuvertes: m.openEdges, aretesNonVariete: m.nonManifoldEdges, coupe: s.clipped, bouchons: s.loops, contoursOuverts: s.openChains, normalesSource: s.hadNormals, partTendineuse: s.tendonShare === undefined ? undefined : +s.tendonShare.toFixed(3) });
}

const sceneExtras = {
  titre: 'Fabrica — jambe droite, du genou au pied',
  cote: 'droit',
  unites: 'mètres',
  axes: 'Y vers le haut (hauteur au-dessus du sol), Z vers l’avant, X vers la gauche du sujet',
  origine: 'axe du tibia, au niveau du sol',
  planDeCoupeY: r4(CLIP_Y * SCALE),
  licence: 'CC BY-SA 4.0',
  attribution: 'Modèle dérivé de Z-Anatomy (CC BY-SA 4.0), lui-même dérivé de BodyParts3D © The Database Center for Life Science (CC BY-SA 2.1 Japan).',
  sources: SOURCES.map((s) => s.file),
};
const glb = writeGlb({
  parts, materials, rootName: 'jambe-droite', sceneExtras,
  asset: { generator: 'Fabrica tools/build-model.mjs', copyright: 'Z-Anatomy (CC BY-SA 4.0) ; BodyParts3D © DBCLS (CC BY-SA 2.1 JP)' },
});
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, glb);
writeFileSync(outFile.replace(/\.glb$/i, '.rapport.json'), JSON.stringify({ genere: new Date().toISOString(), planDeCoupeY_cm: CLIP_Y, origine_cm: origin.map(r4), total: { structures: parts.length, sommets: totV, triangles: totT, octets: glb.length }, structures: report, nonRetenus: skipped }, null, 1));

const byCat = {}; for (const r of report) { byCat[r.categorie] ??= { n: 0, t: 0 }; byCat[r.categorie].n++; byCat[r.categorie].t += r.triangles; }
console.log(`\n${parts.length} structures, ${totV} sommets, ${totT} triangles, ${(glb.length / 1e6).toFixed(2)} Mo -> ${outFile}`);
for (const c of CATEGORIES) if (byCat[c.id]) console.log(`  ${c.nom.padEnd(40)} ${String(byCat[c.id].n).padStart(3)} structures  ${String(byCat[c.id].t).padStart(7)} triangles`);
const cl = report.filter((r) => r.coupe);
console.log(`\nStructures coupées par le plan (y = ${CLIP_Y} cm) : ${cl.length}`);
for (const r of cl) console.log(`  ${r.id.padEnd(46)} bouchons=${r.bouchons} contoursOuverts=${r.contoursOuverts} aretesOuvertes=${r.aretesOuvertes}`);
console.log(`\nNiveaux de lissage (niveau: nombre d'objets sources) : ${JSON.stringify(smoothStats)}`);
console.log('Part tendineuse estimée : ' + report.filter((r) => r.partTendineuse !== undefined).map((r) => `${r.id.replace(/-muscle$/, '')} ${Math.round(r.partTendineuse * 100)} %`).join(', '));
console.log(`Objets du membre inférieur droit non retenus : ${skipped.length} (détail dans le rapport)`);
