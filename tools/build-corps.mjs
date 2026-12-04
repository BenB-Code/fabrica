// Construit le modèle « corps entier » à partir des fichiers FBX de Z-Anatomy :
// un fichier GLB par couche et par finesse dans assets/models/corps/, et un
// manifeste qui décrit chaque structure (catégorie, région, côté, emprise).
//
//   node tools/build-corps.mjs [--sources <dossier>] [--out <dossier>] [--mesure]
//
//   --mesure   n'écrit rien : affiche seulement le bilan des triangles par couche
//
// Étapes, pour chacune des 3 100 structures :
//   1. tri de l'objet source (tools/corps-map.mjs) : catégorie, côté, exclusion ;
//   2. passage en coordonnées monde, soudure, repérage du tissu de chaque triangle ;
//   3. budget : un maillage trop anguleux est lissé (modèle détaillé), puis tout
//      maillage est décimé jusqu'à l'écart toléré pour sa catégorie ;
//   4. région : par la hiérarchie de la source, sinon par l'os le plus proche,
//      puis par le diaphragme et le détroit supérieur pour le tronc ;
//   5. écriture en mètres, normales recalculées, fichiers compressés : positions
//      sur une grille de 0,05 mm (js/grille.js), flux meshoptimizer.
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MeshBVH } from 'three-mesh-bvh';
import { loadFbx, pathOf, THREE } from './lib/fbx-node.mjs';
import { extractMesh, mergeGeos, measureGeo, splitByTissue, simplifyGeo, withNormals, reorderGeo, samplePoints, simplifierPret } from './lib/corps-geo.mjs';
import { smoothSubdivide } from './lib/subdivide.mjs';
import { writeGlb, hexToLinear } from './lib/glb-writer.mjs';
import { FICHIERS, exclusion, categorie, SECONDAIRE, TEINTES, NOMS_ENTIERS, NOMS_CORRIGES, slug, REGION_PAR_HIERARCHIE, VOTE_DES_OS, GENOU_SUR_FEMUR, BUDGET } from './corps-map.mjs';
import { CATEGORIES, CATEGORIE_PAR_ID, COUCHES, REGIONS, REGION_PAR_ID } from '../data/categories.js';
import { PAS } from '../js/grille.js';

const here = dirname(fileURLToPath(import.meta.url));
const arg = (name, def) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : def; };
const srcDir = resolve(arg('--sources', join(here, '..', 'sources', 'z-anatomy-fbx')));
const outDir = resolve(arg('--out', join(here, '..', 'assets', 'models', 'corps')));
const mesureSeule = process.argv.includes('--mesure');
const SCALE = 0.01; // cm -> m
const VARIANTES = ['haute', 'legere'];
const r4 = (v) => Math.round(v * 1e4) / 1e4;
const t0 = Date.now(); const chrono = () => `${((Date.now() - t0) / 1000).toFixed(0)} s`;
await simplifierPret;

// ------------------------------------------------------------ 1. extraction

const structures = new Map();          // id -> structure
const ecartes = {};                    // motif -> nombre d'objets écartés
const journal = { sansVisAVis: [], coteContredit: [], coteDeduit: [], fusions: [], sansCategorie: [] };
let diaphragme = null;

/** Côté d'après la géométrie : droite du sujet = x négatif. Vide si la structure chevauche le plan médian. */
const coteGeometrique = (m) => (m.max[0] < 0.5 && m.centre[0] < -0.2 ? 'd' : m.min[0] > -0.5 && m.centre[0] > 0.2 ? 'g' : '');

/** Lisse puis décime un maillage source, pour les deux finesses. */
function budgeter(geo, mesure, cat) {
  const B = BUDGET[cat]; const out = {};
  VARIANTES.forEach((variante, k) => {
    let g = geo; let niveaux = 0;
    if (variante === 'haute') {
      while (niveaux < 2 && (mesure.arete * 10) / 2 ** niveaux > B.arete && mesure.tris * 4 ** (niveaux + 1) <= B.plafond[0] * 6) niveaux++;
      if (niveaux) {
        const s = smoothSubdivide({ pos: geo.pos, idx: geo.idx }, niveaux, { welded: true });
        const tissu = new Uint8Array(s.idx.length / 3); const f = 4 ** niveaux;
        for (let t = 0; t < tissu.length; t++) tissu[t] = geo.tissu[Math.floor(t / f)];
        g = { pos: s.pos, idx: s.idx, tissu };
      }
    }
    const fin = reorderGeo(withNormals(simplifyGeo(splitByTissue(g), { erreur: B.erreur[k] / 10, maxTris: B.plafond[k], bordFixe: !!B.bord }), B.pli));
    out[variante] = { ...fin, niveaux };
  });
  return out;
}

for (const fichier of FICHIERS) {
  const file = join(srcDir, fichier);
  if (!existsSync(file)) { console.error(`Source absente : ${file}\n  -> lancez « node tools/fetch-sources.mjs »`); process.exit(1); }
  const { root } = loadFbx(file);
  const noms = new Set(); root.traverse((o) => { if (o.isMesh) noms.add(o.name); });
  const lot = new Map(); // structures de ce fichier, avant traitement
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry?.getAttribute('position')) return;
    const nom = o.name || ''; const chemin = pathOf(o, root);
    const mats = (Array.isArray(o.material) ? o.material : [o.material]).map((m) => m?.name || '');
    const tris = (o.geometry.index ? o.geometry.index.count : o.geometry.getAttribute('position').count) / 3;
    const motif = exclusion({ nom, chemin, mats, tris, noms });
    if (motif) { ecartes[motif] = (ecartes[motif] || 0) + 1; return; }
    const c = categorie({ fichier, chemin, mats, nom });
    if (!c) { journal.sansCategorie.push(`${fichier} : ${nom}`); return; }

    // nom de base et côté annoncé par le nom
    let base = nom, coteNom = '';
    const corrige = NOMS_CORRIGES[nom];
    if (corrige) { base = corrige.base; coteNom = corrige.cote || ''; }
    else if (!NOMS_ENTIERS.has(nom) && /[lr]$/.test(nom)) {
      base = nom.slice(0, -1); coteNom = nom.endsWith('r') ? 'd' : 'g';
      if (!noms.has(base + (nom.endsWith('r') ? 'l' : 'r'))) journal.sansVisAVis.push(`${fichier} : ${nom}`);
    }
    const geo = extractMesh(o, (m) => SECONDAIRE[c.cat]?.test(m) ?? false);
    if (!geo.idx.length) { ecartes.vide = (ecartes.vide || 0) + 1; return; }
    const m = measureGeo(geo); const coteGeo = coteGeometrique(m);
    let cote = coteNom;
    if (coteNom && coteGeo && coteNom !== coteGeo) { journal.coteContredit.push(`${fichier} : ${nom} est du côté ${coteGeo === 'd' ? 'droit' : 'gauche'}`); cote = coteGeo; }
    const id = slug(base) + (cote ? `.${cote}` : '');
    // teinte propre, d'après le matériau qui couvre le plus de triangles
    const part = new Map(); const g = o.geometry;
    if (g.groups.length) for (const gr of g.groups) part.set(mats[gr.materialIndex], (part.get(mats[gr.materialIndex]) || 0) + gr.count); else part.set(mats[0], 1);
    const principal = [...part.entries()].filter(([n]) => !(SECONDAIRE[c.cat]?.test(n))).sort((x, y) => y[1] - x[1])[0]?.[0] || mats[0];
    const couleur = TEINTES.find(([re]) => re.test(principal))?.[1];

    if (lot.has(id) || structures.has(id)) journal.fusions.push(`${fichier} : ${nom} -> ${id}`);
    if (structures.has(id)) return; // même identifiant dans deux fichiers : on garde le premier
    if (!lot.has(id)) lot.set(id, { id, base: slug(base), cat: c.cat, cote, coteStrict: coteGeo, fichier, chemin, nomBase: base, sources: [], geos: [], couleur });
    const S = lot.get(id); S.sources.push(nom); S.geos.push(geo);
  });

  let n = 0;
  for (const S of lot.values()) {
    const geo = mergeGeos(S.geos); delete S.geos;
    const m = measureGeo(geo);
    Object.assign(S, { min: m.min, max: m.max, centre: m.centre, aire: m.area, coteGeo: m.centre[0] < 0 ? 'd' : 'g', ouvert: m.aretesOuvertes > 0, source: { triangles: m.tris, areteMm: +(m.arete * 10).toFixed(2) } });
    S.echantillon = samplePoints(geo, S.cat === 'os' || S.cat === 'cartilage' ? 600 : 180);
    S.mixte = geo.tissu.some((t) => t === 1) && geo.tissu.some((t) => t === 0);
    if (S.id === 'diaphragm') diaphragme = { pos: Float32Array.from(geo.pos), idx: geo.idx.slice() };
    S.geo = budgeter(geo, m, S.cat);
    structures.set(S.id, S); n++;
    if (n % 150 === 0) process.stdout.write(`\r${fichier} : ${n}/${lot.size} structures   `);
  }
  process.stdout.write(`\r${fichier} : ${lot.size} structures (${chrono()})          \n`);
}

// Paires bancales : un côté publié sans suffixe alors que son vis-à-vis en porte un
// (« Cochlear_nerve » et « Cochlear_nervel »). La géométrie donne le côté manquant.
{
  const parBase = new Map(); for (const S of structures.values()) { if (!parBase.has(S.base)) parBase.set(S.base, []); parBase.get(S.base).push(S); }
  for (const liste of parBase.values()) {
    if (liste.length !== 2) continue;
    const nu = liste.find((S) => !S.cote), autre = liste.find((S) => S.cote); if (!nu || !autre) continue;
    const oppose = autre.cote === 'd' ? 'g' : 'd'; if (nu.coteStrict !== oppose) continue;
    structures.delete(nu.id); nu.cote = oppose; nu.id = `${nu.base}.${oppose}`; structures.set(nu.id, nu);
    journal.coteDeduit.push(`${nu.fichier} : ${nu.sources.join(' + ')} -> ${nu.id}`);
  }
}

// --------------------------------------------------------------- 2. régions

/** Grille spatiale des points d'os, pour trouver l'os le plus proche d'un point. */
const CELL = 3; const grille = new Map(); const VOTES = ['tronc', ...REGIONS.map((r) => r.id)];
const cle = (ix, iy, iz) => (ix + 200) * 1048576 + (iy + 200) * 1024 + (iz + 200);
function semer(x, y, z, label) {
  const k = cle(Math.floor(x / CELL), Math.floor(y / CELL), Math.floor(z / CELL));
  let b = grille.get(k); if (!b) { b = []; grille.set(k, b); } b.push(x, y, z, label);
}
function plusProche(x, y, z) {
  const ix = Math.floor(x / CELL), iy = Math.floor(y / CELL), iz = Math.floor(z / CELL); let best = Infinity, label = 0;
  for (let r = 0; r <= 8; r++) {
    if (best < ((r - 1) * CELL) ** 2) break; // l'anneau suivant ne peut plus faire mieux
    for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) {
      if (Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) !== r) continue;
      const b = grille.get(cle(ix + dx, iy + dy, iz + dz)); if (!b) continue;
      for (let i = 0; i < b.length; i += 4) { const d = (b[i] - x) ** 2 + (b[i + 1] - y) ** 2 + (b[i + 2] - z) ** 2; if (d < best) { best = d; label = b[i + 3]; } }
    }
  }
  return label;
}

const parHierarchie = (S) => { for (const [f, re, region] of REGION_PAR_HIERARCHIE) if (f === S.fichier && [...S.chemin, S.nomBase].some((seg) => re.test(seg))) return region; return null; };

// a. les règles de hiérarchie, et les os des membres par leur nom
for (const S of structures.values()) {
  S.region = parHierarchie(S);
  if (!S.region && S.fichier === 'SkeletalSystem100.fbx') S.region = VOTE_DES_OS.find(([re]) => re.test(S.nomBase))?.[1] || null;
}
// b. les os votent
for (const S of structures.values()) {
  if (S.fichier !== 'SkeletalSystem100.fbx' || !S.region) continue;
  let vote = S.region;
  if (vote === 'dos') vote = S.chemin.includes('Cervical_vertebraeg') ? 'cou' : 'tronc';
  else if (vote === 'thorax' || vote === 'bassin') vote = 'tronc';
  const genou = S.nomBase === 'Femur' ? S.min[1] + GENOU_SUR_FEMUR * (S.max[1] - S.min[1]) : -Infinity;
  const e = S.echantillon;
  for (let i = 0; i < e.length; i += 3) semer(e[i], e[i + 1], e[i + 2], VOTES.indexOf(e[i + 1] < genou ? 'jambe' : vote));
}
// c. cavités du tronc : sous le diaphragme ? sous le détroit supérieur du bassin ?
const sacrum = structures.get('sacrum'), pubis = structures.get('pubic-symphysis');
const detroit = sacrum && pubis ? { y1: sacrum.max[1], z1: sacrum.max[2], y2: pubis.max[1], z2: (pubis.min[2] + pubis.max[2]) / 2 } : { y1: 98, z1: -0.4, y2: 85.4, z2: 4.3 };
const sousLeDetroit = (c) => { const t = Math.max(0, Math.min(1, (c[2] - detroit.z1) / (detroit.z2 - detroit.z1))); return c[1] < detroit.y1 + t * (detroit.y2 - detroit.y1); };
let bvhDiaphragme = null;
if (diaphragme) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(diaphragme.pos, 3)); g.setIndex(new THREE.BufferAttribute(diaphragme.idx, 1)); bvhDiaphragme = new MeshBVH(g); }
else console.warn('Diaphragme introuvable : thorax et abdomen seront départagés par la hauteur.');
const rayon = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
// Un point est sous le diaphragme s'il est plus bas que son insertion la plus basse, ou si la
// verticale qui en monte traverse la coupole (le diaphragme n'est pas une nappe continue : ses
// piliers et ses orifices laissent passer les verticales proches de la colonne).
let basDuDiaphragme = Infinity; if (diaphragme) for (let i = 1; i < diaphragme.pos.length; i += 3) basDuDiaphragme = Math.min(basDuDiaphragme, diaphragme.pos[i]);
function sousLeDiaphragme(S) {
  if (!bvhDiaphragme) return S.centre[1] < 118;
  const e = S.echantillon; let sous = 0, n = 0;
  for (let i = 0; i < e.length; i += 3 * Math.max(1, Math.floor(e.length / 3 / 40))) { rayon.origin.set(e[i], e[i + 1], e[i + 2]); n++; if (e[i + 1] < basDuDiaphragme || bvhDiaphragme.raycastFirst(rayon, THREE.DoubleSide)) sous++; }
  return sous * 2 > n;
}
for (const S of structures.values()) {
  if (S.region) continue;
  const voix = new Array(VOTES.length).fill(0); const e = S.echantillon;
  for (let i = 0; i < e.length; i += 3) voix[plusProche(e[i], e[i + 1], e[i + 2])]++;
  const gagnant = VOTES[voix.indexOf(Math.max(...voix))];
  S.regionVote = true;
  if (gagnant !== 'tronc') { S.region = gagnant; continue; }
  if (S.cat === 'snc') { S.region = 'dos'; continue; } // méninges spinales : avec la moelle
  S.region = !sousLeDiaphragme(S) ? 'thorax' : sousLeDetroit(S.centre) ? 'bassin' : 'abdomen';
}

// ----------------------------------------------- 3. segments de la vue éclatée
// Un repère par région (et par côté pour les membres) : une origine et un axe.
// Les pièces s'écartent de l'axe et s'étalent le long de lui ; pour la tête,
// elles s'écartent d'un point, comme un crâne éclaté.

const segments = {};
const TRONC = new Set(['cou', 'thorax', 'abdomen', 'bassin', 'dos']);
for (const S of structures.values()) { S.segment = REGION_PAR_ID[S.region].pair ? `${S.region}.${S.coteGeo}` : S.region; (segments[S.segment] ??= { membres: [] }).membres.push(S); }
for (const [cleSeg, seg] of Object.entries(segments)) {
  const region = cleSeg.split('.')[0];
  const os = seg.membres.filter((S) => S.cat === 'os'); const base = os.length ? os : seg.membres;
  // nuage de points : échantillons des os du segment, sinon centres des structures
  const pts = []; for (const S of base) { if (os.length) for (let i = 0; i < S.echantillon.length; i += 3) pts.push([S.echantillon[i], S.echantillon[i + 1], S.echantillon[i + 2]]); else pts.push(S.centre); }
  const o = [0, 0, 0]; for (const p of pts) { o[0] += p[0]; o[1] += p[1]; o[2] += p[2]; } o[0] /= pts.length; o[1] /= pts.length; o[2] /= pts.length;
  let axe = [0, 1, 0]; let type = 'axe';
  if (region === 'tete') { type = 'point'; o[0] = 0; }
  else if (region === 'epaule') type = 'point'; // ceinture scapulaire : clavicule et scapula s'écartent d'un centre
  else if (TRONC.has(region)) o[0] = 0;
  else if (region !== 'pied') {
    // axe principal du nuage : vecteur propre dominant de la covariance, par itération de puissance
    const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (const p of pts) { const d = [p[0] - o[0], p[1] - o[1], p[2] - o[2]]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[i][j] += d[i] * d[j]; }
    let v = [0.1, 1, 0.1];
    for (let it = 0; it < 60; it++) { const w = [0, 1, 2].map((i) => C[i][0] * v[0] + C[i][1] * v[1] + C[i][2] * v[2]); const l = Math.hypot(...w) || 1; v = w.map((x) => x / l); }
    axe = v[1] < 0 ? v.map((x) => -x) : v;
  }
  Object.assign(seg, { type, origine: o, axe });
  for (const S of seg.membres) {
    // portée : distance moyenne à l'axe (ou au point) du segment
    const e = S.echantillon; let somme = 0, n = 0;
    for (let i = 0; i < e.length; i += 3) {
      const d = [e[i] - o[0], e[i + 1] - o[1], e[i + 2] - o[2]];
      if (type === 'axe') { const t = d[0] * axe[0] + d[1] * axe[1] + d[2] * axe[2]; d[0] -= t * axe[0]; d[1] -= t * axe[1]; d[2] -= t * axe[2]; }
      somme += Math.hypot(...d); n++;
    }
    S.portee = somme / n;
  }
}

// ------------------------------------------------------------------- bilan

const couchesDe = (cat) => CATEGORIE_PAR_ID[cat].couche;
const liste = [...structures.values()].sort((x, y) => x.id.localeCompare(y.id));
const bilan = {};
for (const S of liste) {
  const b = (bilan[couchesDe(S.cat)] ??= { structures: 0, source: 0, haute: 0, legere: 0, lissees: 0 });
  b.structures++; b.source += S.source.triangles; b.haute += S.geo.haute.idx.length / 3; b.legere += S.geo.legere.idx.length / 3; if (S.geo.haute.niveaux) b.lissees++;
}
const nf = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
console.log(`\n${liste.length} structures (${chrono()}). Triangles par couche :`);
console.log(`  ${'couche'.padEnd(16)} ${'struct.'.padStart(7)} ${'source'.padStart(11)} ${'détaillé'.padStart(11)} ${'léger'.padStart(11)}  lissées`);
const total = { structures: 0, source: 0, haute: 0, legere: 0 };
for (const c of COUCHES) { const b = bilan[c.id]; if (!b) continue; for (const k of Object.keys(total)) total[k] += b[k]; console.log(`  ${c.id.padEnd(16)} ${String(b.structures).padStart(7)} ${nf(b.source).padStart(11)} ${nf(b.haute).padStart(11)} ${nf(b.legere).padStart(11)}  ${b.lissees}`); }
console.log(`  ${'TOTAL'.padEnd(16)} ${String(total.structures).padStart(7)} ${nf(total.source).padStart(11)} ${nf(total.haute).padStart(11)} ${nf(total.legere).padStart(11)}`);
const parRegion = {}; for (const S of liste) parRegion[S.region] = (parRegion[S.region] || 0) + 1;
console.log('\nStructures par région : ' + REGIONS.map((r) => `${r.id} ${parRegion[r.id] || 0}`).join(', '));
console.log('Objets écartés : ' + Object.entries(ecartes).map(([k, v]) => `${v} × ${k}`).join(', '));
console.log(`Noms sans vis-à-vis : ${journal.sansVisAVis.length}. Côtés contredits par la géométrie : ${journal.coteContredit.length}, déduits de la géométrie : ${journal.coteDeduit.length}. Fusions : ${journal.fusions.length}.`);
if (mesureSeule) process.exit(0);

// ---------------------------------------------------------------- écriture

mkdirSync(outDir, { recursive: true });
const attribution = 'Modèle dérivé de Z-Anatomy (CC BY-SA 4.0), lui-même dérivé de BodyParts3D © The Database Center for Life Science (CC BY-SA 2.1 Japan).';
const fichiersCouche = {};
for (const couche of COUCHES) {
  const membres = liste.filter((S) => couchesDe(S.cat) === couche.id); if (!membres.length) continue;
  fichiersCouche[couche.id] = {};
  for (const variante of VARIANTES) {
    const materials = []; const matIndex = new Map();
    const materialFor = (S) => {
      const c = CATEGORIE_PAR_ID[S.cat]; const hex = S.couleur || c.couleur; const key = `${S.cat}|${S.ouvert}|${hex}`;
      if (matIndex.has(key)) return matIndex.get(key);
      const mat = { name: `${c.nom}${S.couleur ? ` ${hex}` : ''}${S.ouvert ? ' (double face)' : ''}`, pbrMetallicRoughness: { baseColorFactor: [...hexToLinear(hex), c.opacite], metallicFactor: 0, roughnessFactor: c.rugosite }, doubleSided: S.ouvert };
      if (c.opacite < 1) mat.alphaMode = 'BLEND';
      materials.push(mat); matIndex.set(key, materials.length - 1); return materials.length - 1;
    };
    let tris = 0, sommets = 0;
    const parts = membres.map((S) => {
      const g = S.geo[variante]; const nv = g.pos.length / 3;
      const pos = new Float64Array(g.pos.length); for (let i = 0; i < pos.length; i++) pos[i] = g.pos[i] * SCALE;
      tris += g.idx.length / 3; sommets += nv;
      return {
        name: S.id,
        extras: { id: S.id, categorie: S.cat, source: S.sources.join(' + ') },
        pos, nor: g.nor, idx: nv <= 65535 ? Uint16Array.from(g.idx) : g.idx,
        attrs: S.mixte ? { _SECOND: Float32Array.from(g.vt) } : undefined,
        material: materialFor(S),
      };
    });
    const glb = writeGlb({
      parts, materials, rootName: `corps-${couche.id}`, compression: { pas: PAS },
      sceneExtras: { titre: `Fabrica — corps entier, couche « ${couche.nom} »`, unites: 'mètres', axes: 'Y vers le haut (hauteur au-dessus du sol), Z vers l’avant, X vers la gauche du sujet', origine: 'plan médian, au niveau du sol', licence: 'CC BY-SA 4.0', attribution },
      asset: { generator: 'Fabrica tools/build-corps.mjs', copyright: 'Z-Anatomy (CC BY-SA 4.0) ; BodyParts3D © DBCLS (CC BY-SA 2.1 JP)' },
    });
    const nom = `${couche.id}${variante === 'legere' ? '-legere' : ''}.glb`;
    writeFileSync(join(outDir, nom), glb);
    // l'empreinte du contenu sert de numéro de version à l'adresse du fichier : tant qu'il ne change pas,
    // le navigateur du visiteur garde sa copie ; dès qu'il change, l'adresse change avec lui
    fichiersCouche[couche.id][variante] = { fichier: nom, octets: glb.length, triangles: tris, sommets, empreinte: createHash('sha256').update(glb).digest('hex').slice(0, 12) };
    console.log(`  ${nom.padEnd(28)} ${String(membres.length).padStart(5)} structures ${nf(tris).padStart(10)} triangles ${(glb.length / 1e6).toFixed(1).padStart(6)} Mo`);
  }
}

const m3 = (v) => v.map((x) => r4(x * SCALE));
const manifeste = {
  titre: 'Fabrica — corps entier',
  genere: new Date().toISOString(),
  unites: 'mètres',
  axes: 'Y vers le haut (hauteur au-dessus du sol), Z vers l’avant, X vers la gauche du sujet (le côté droit a des x négatifs)',
  licence: 'CC BY-SA 4.0', attribution,
  sources: FICHIERS,
  couches: COUCHES.filter((c) => fichiersCouche[c.id]).map((c) => ({ id: c.id, structures: bilan[c.id].structures, ...fichiersCouche[c.id] })),
  segments: Object.fromEntries(Object.entries(segments).map(([k, s]) => [k, { type: s.type, origine: m3(s.origine), axe: s.axe.map(r4) }])),
  structures: liste.map((S) => ({
    id: S.id, base: S.base, cat: S.cat, region: S.region, cote: S.cote || undefined, segment: S.segment,
    anglais: S.nomBase.replace(/_+/g, ' ').trim(), source: S.sources.join(' + '), fichier: FICHIERS.indexOf(S.fichier),
    triangles: [S.geo.haute.idx.length / 3, S.geo.legere.idx.length / 3],
    centre: m3(S.centre), min: m3(S.min), max: m3(S.max), portee: r4(S.portee * SCALE),
    couleur: S.couleur, ouvert: S.ouvert || undefined, tissus: S.mixte || undefined,
  })),
};
writeFileSync(join(outDir, 'manifeste.json'), JSON.stringify(manifeste));
writeFileSync(join(outDir, 'rapport.json'), JSON.stringify({
  genere: manifeste.genere, total, parCouche: bilan, parRegion, ecartes, journal,
  structures: liste.map((S) => ({ id: S.id, cat: S.cat, region: S.region, regionParVote: S.regionVote || undefined, sources: S.sources, fichier: S.fichier, hierarchie: S.chemin.join(' / '), source: S.source, detaille: { triangles: S.geo.haute.idx.length / 3, lissage: S.geo.haute.niveaux }, leger: { triangles: S.geo.legere.idx.length / 3 }, aire_cm2: +S.aire.toFixed(2) })),
}, null, 1));
console.log(`\nManifeste et rapport écrits dans ${outDir} (${chrono()}).`);
