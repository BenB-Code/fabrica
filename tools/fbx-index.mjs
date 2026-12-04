// Inventaire des fichiers FBX sources : pour chaque objet, son nom, sa place dans
// la hiérarchie, sa boîte englobante monde et son nombre de triangles.
// usage : node tools/fbx-index.mjs [dossier-sources] [dossier-sortie] [--tout]
// Un fichier déjà inventorié est passé, sauf avec --tout.
import { readdirSync, writeFileSync, mkdirSync, statSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadFbx, pathOf, worldBox } from './lib/fbx-node.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const tout = process.argv.includes('--tout');
const srcDir = resolve(args[0] || join(here, '..', 'sources', 'z-anatomy-fbx'));
const outDir = resolve(args[1] || join(here, '..', 'sources', 'index'));
mkdirSync(outDir, { recursive: true });

const r = (v) => Math.round(v * 1e4) / 1e4;
const files = readdirSync(srcDir).filter((f) => f.toLowerCase().endsWith('.fbx')).sort((a, b) => statSync(join(srcDir, a)).size - statSync(join(srcDir, b)).size);

for (const f of files) {
  if (!tout && existsSync(join(outDir, f.replace(/.fbx$/i, '.json')))) { console.log(`déjà inventorié : ${f}`); continue; }
  const t0 = Date.now();
  let res;
  try { res = loadFbx(join(srcDir, f)); } catch (e) { console.log(`ECHEC ${f}: ${e.message}`); continue; }
  const { root, warnings } = res;
  const items = [];
  let meshes = 0, tris = 0, others = 0;
  const types = {};
  root.traverse((o) => {
    if (o === root) return;
    types[o.type] = (types[o.type] || 0) + 1;
    const item = { name: o.name, type: o.type, path: pathOf(o, root) };
    if (o.isMesh && o.geometry?.getAttribute('position')) {
      const g = o.geometry; const pos = g.getAttribute('position');
      const b = worldBox(o);
      item.verts = pos.count;
      item.tris = (g.index ? g.index.count : pos.count) / 3;
      item.min = b.min.toArray().map(r); item.max = b.max.toArray().map(r);
      item.attrs = Object.keys(g.attributes);
      const m = Array.isArray(o.material) ? o.material : [o.material];
      item.mats = m.map((x) => ({ name: x?.name, color: x?.color ? '#' + x.color.getHexString() : null, opacity: x?.opacity }));
      meshes++; tris += item.tris;
    } else { others++; if (o.children.length === 0) { const p = o.getWorldPosition(new (o.position.constructor)()); item.pos = p.toArray().map(r); } }
    items.push(item);
  });
  const us = root.userData || {};
  writeFileSync(join(outDir, f.replace(/\.fbx$/i, '.json')), JSON.stringify({ file: f, userData: us, types, items }));
  console.log(`${f}: ${meshes} maillages, ${Math.round(tris)} triangles, ${others} autres noeuds, types=${JSON.stringify(types)}, userData=${JSON.stringify(us)}, ${warnings.length} avertissements, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  const uniq = [...new Set(warnings.map((w) => w.slice(0, 110)))].slice(0, 4);
  uniq.forEach((w) => console.log('   ! ' + w));
}
