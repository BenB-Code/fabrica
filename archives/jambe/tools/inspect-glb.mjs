// Audit d'un fichier GLB (glTF 2.0 binaire) sans dépendance.
// usage : node inspect-glb.mjs <fichier.glb> [dossier-de-sortie]
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const file = process.argv[2];
const outDir = process.argv[3];
if (!file) { console.error('usage: node inspect-glb.mjs <file.glb> [outDir]'); process.exit(2); }
const buf = readFileSync(file);
const log = (...a) => console.log(...a);
const problems = [];
const warn = (m) => { problems.push(m); };

// ---------- conteneur ----------
const magic = buf.toString('latin1', 0, 4);
const version = buf.readUInt32LE(4);
const declaredLength = buf.readUInt32LE(8);
log(`== CONTENEUR ==`);
log(`octets=${buf.length} magic=${JSON.stringify(magic)} version=${version} longueurDeclaree=${declaredLength}`);
if (magic !== 'glTF') warn('magic != glTF');
if (version !== 2) warn('version != 2');
if (declaredLength !== buf.length) warn(`longueur declaree ${declaredLength} != taille fichier ${buf.length}`);

let off = 12; let json = null; let bin = null; let jsonLen = 0;
while (off + 8 <= buf.length) {
  const len = buf.readUInt32LE(off); const type = buf.readUInt32LE(off + 4);
  const data = buf.subarray(off + 8, off + 8 + len);
  log(`chunk @${off} type=0x${type.toString(16)} len=${len}`);
  if (type === 0x4E4F534A) { json = JSON.parse(data.toString('utf8')); jsonLen = len; }
  else if (type === 0x004E4942) bin = data;
  else warn(`chunk de type inconnu 0x${type.toString(16)}`);
  off += 8 + len;
}
if (!json) { log('PAS DE CHUNK JSON'); process.exit(1); }
const g = json;
if (outDir) writeFileSync(join(outDir, 'gltf.json'), JSON.stringify(g, null, 1));

log(`\n== EN-TETE glTF ==`);
log('asset:', JSON.stringify(g.asset));
log('cles racine:', Object.keys(g).join(', '));
log('extensionsUsed:', JSON.stringify(g.extensionsUsed), 'extensionsRequired:', JSON.stringify(g.extensionsRequired));
log('effectifs:', JSON.stringify(Object.fromEntries(Object.entries(g).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, v.length]))));
log('scene par defaut:', g.scene, 'scenes:', JSON.stringify(g.scenes));
log('buffers:', JSON.stringify(g.buffers), 'tailleBIN:', bin ? bin.length : null);

// ---------- accesseurs ----------
const CT = { 5120: ['getInt8', 1, 'i8'], 5121: ['getUint8', 1, 'u8'], 5122: ['getInt16', 2, 'i16'], 5123: ['getUint16', 2, 'u16'], 5125: ['getUint32', 4, 'u32'], 5126: ['getFloat32', 4, 'f32'] };
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
const dv = bin ? new DataView(bin.buffer, bin.byteOffset, bin.byteLength) : null;
function readAccessor(i) {
  const a = g.accessors[i];
  const [fn, sz] = CT[a.componentType]; const n = NC[a.type];
  const res = new Float64Array(a.count * n);
  if (a.sparse) warn(`accessor ${i} sparse (non decode)`);
  if (a.bufferView === undefined) return res;
  const bv = g.bufferViews[a.bufferView];
  if (bv.buffer !== 0) warn(`accessor ${i} utilise le buffer ${bv.buffer}`);
  const base = (bv.byteOffset || 0) + (a.byteOffset || 0);
  const stride = bv.byteStride || sz * n;
  const end = base + (a.count - 1) * stride + sz * n;
  if (end > (bv.byteOffset || 0) + bv.byteLength) warn(`accessor ${i} depasse sa bufferView`);
  if (end > bin.length) { warn(`accessor ${i} depasse le buffer BIN`); return res; }
  for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) res[k * n + c] = dv[fn](base + k * stride + c * sz, true);
  return res;
}

// ---------- matrices (colonnes d'abord, comme glTF) ----------
const I4 = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function mul(a, b) { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }
function trs(n) {
  if (n.matrix) return n.matrix.slice();
  const t = n.translation || [0, 0, 0], q = n.rotation || [0, 0, 0, 1], s = n.scale || [1, 1, 1];
  const [x, y, z, w] = q;
  const m = [
    (1 - 2 * (y * y + z * z)) * s[0], (2 * (x * y + z * w)) * s[0], (2 * (x * z - y * w)) * s[0], 0,
    (2 * (x * y - z * w)) * s[1], (1 - 2 * (x * x + z * z)) * s[1], (2 * (y * z + x * w)) * s[1], 0,
    (2 * (x * z + y * w)) * s[2], (2 * (y * z - x * w)) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0,
    t[0], t[1], t[2], 1];
  return m;
}
const xf = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];

// ---------- hierarchie ----------
const nodes = g.nodes || [];
const parent = new Array(nodes.length).fill(-1);
nodes.forEach((n, i) => (n.children || []).forEach((c) => { if (parent[c] !== -1) warn(`noeud ${c} a plusieurs parents`); parent[c] = i; }));
const world = new Array(nodes.length).fill(null);
const depth = new Array(nodes.length).fill(0);
const inScene = new Array(nodes.length).fill(false);
function walk(i, pm, d) { world[i] = mul(pm, trs(nodes[i])); depth[i] = d; inScene[i] = true; (nodes[i].children || []).forEach((c) => walk(c, world[i], d + 1)); }
const sc = (g.scenes || [])[g.scene ?? 0];
(sc?.nodes || []).forEach((r) => walk(r, I4(), 0));

log(`\n== ARBRE DES NOEUDS (${nodes.length}) ==`);
function printTree(i) {
  const n = nodes[i];
  const tr = [];
  if (n.translation) tr.push(`T=[${n.translation.map((v) => +v.toFixed(4)).join(',')}]`);
  if (n.rotation) tr.push(`R=[${n.rotation.map((v) => +v.toFixed(4)).join(',')}]`);
  if (n.scale) tr.push(`S=[${n.scale.map((v) => +v.toFixed(4)).join(',')}]`);
  if (n.matrix) tr.push('MATRIX');
  const extra = n.extras ? ` extras=${JSON.stringify(n.extras)}` : '';
  log(`${'  '.repeat(depth[i])}[${i}] ${JSON.stringify(n.name ?? null)}${n.mesh !== undefined ? ` mesh=${n.mesh}` : ''}${n.skin !== undefined ? ` skin=${n.skin}` : ''}${n.camera !== undefined ? ' camera' : ''} ${tr.join(' ')}${extra}`);
  (n.children || []).forEach(printTree);
}
(sc?.nodes || []).forEach(printTree);
nodes.forEach((n, i) => { if (!inScene[i]) log(`(hors scene) [${i}] ${JSON.stringify(n.name ?? null)}`); });

// ---------- materiaux ----------
log(`\n== MATERIAUX (${(g.materials || []).length}) ==`);
(g.materials || []).forEach((m, i) => {
  const p = m.pbrMetallicRoughness || {};
  log(`[${i}] ${JSON.stringify(m.name ?? null)} base=${JSON.stringify(p.baseColorFactor)} metal=${p.metallicFactor} rough=${p.roughnessFactor} alpha=${m.alphaMode ?? 'OPAQUE'} double=${!!m.doubleSided} tex=${p.baseColorTexture ? 'oui' : 'non'} emis=${JSON.stringify(m.emissiveFactor)} ext=${JSON.stringify(m.extensions ? Object.keys(m.extensions) : [])}${m.extras ? ' extras=' + JSON.stringify(m.extras) : ''}`);
});
log(`textures=${(g.textures || []).length} images=${(g.images || []).length} animations=${(g.animations || []).length} skins=${(g.skins || []).length} cameras=${(g.cameras || []).length}`);

// ---------- geometrie par noeud ----------
const meshUse = new Map();
nodes.forEach((n, i) => { if (n.mesh !== undefined) { if (!meshUse.has(n.mesh)) meshUse.set(n.mesh, []); meshUse.get(n.mesh).push(i); } });
const rows = [];
const gb = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
let totV = 0, totT = 0;
nodes.forEach((n, i) => {
  if (n.mesh === undefined) return;
  const mesh = g.meshes[n.mesh];
  mesh.primitives.forEach((pr, pi) => {
    const row = { node: i, name: n.name ?? null, meshIdx: n.mesh, meshName: mesh.name ?? null, prim: pi, mode: pr.mode ?? 4, attrs: Object.keys(pr.attributes), material: pr.material, matName: pr.material !== undefined ? (g.materials[pr.material].name ?? null) : null, targets: pr.targets ? pr.targets.length : 0, extras: mesh.extras || null };
    if (pr.attributes.POSITION === undefined) { warn(`noeud ${i} prim ${pi} sans POSITION`); rows.push(row); return; }
    const pos = readAccessor(pr.attributes.POSITION);
    const acc = g.accessors[pr.attributes.POSITION];
    const nv = acc.count; row.verts = nv;
    let idx = null;
    if (pr.indices !== undefined) { idx = readAccessor(pr.indices); row.idxType = CT[g.accessors[pr.indices].componentType][2]; }
    const nt = (idx ? idx.length : nv) / 3; row.tris = nt;
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity], cen = [0, 0, 0];
    const wp = new Float64Array(nv * 3); let nan = 0;
    for (let k = 0; k < nv; k++) {
      const p = xf(world[i] || I4(), [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]]);
      for (let c = 0; c < 3; c++) { if (!Number.isFinite(p[c])) nan++; wp[k * 3 + c] = p[c]; mn[c] = Math.min(mn[c], p[c]); mx[c] = Math.max(mx[c], p[c]); cen[c] += p[c] / nv; gb.min[c] = Math.min(gb.min[c], p[c]); gb.max[c] = Math.max(gb.max[c], p[c]); }
    }
    if (nan) warn(`noeud ${i}: ${nan} coordonnees non finies`);
    // min/max declares vs reels (espace local)
    if (acc.min && acc.max) {
      const lmn = [Infinity, Infinity, Infinity], lmx = [-Infinity, -Infinity, -Infinity];
      for (let k = 0; k < nv; k++) for (let c = 0; c < 3; c++) { lmn[c] = Math.min(lmn[c], pos[k * 3 + c]); lmx[c] = Math.max(lmx[c], pos[k * 3 + c]); }
      for (let c = 0; c < 3; c++) if (Math.abs(lmn[c] - acc.min[c]) > 1e-4 || Math.abs(lmx[c] - acc.max[c]) > 1e-4) { warn(`noeud ${i}: min/max POSITION declares incoherents`); break; }
    } else warn(`noeud ${i}: POSITION sans min/max`);
    // indices, triangles degeneres, aire, volume signe, aretes
    let badIdx = 0, degen = 0, area = 0, vol = 0;
    const edge = new Map();
    // fusion des sommets identiques en position (pour tester l'etancheite malgre les coutures de normales)
    const key = new Map(); const remap = new Int32Array(nv); let uniq = 0;
    for (let k = 0; k < nv; k++) { const s = `${Math.round(wp[k * 3] * 1e5)},${Math.round(wp[k * 3 + 1] * 1e5)},${Math.round(wp[k * 3 + 2] * 1e5)}`; let id = key.get(s); if (id === undefined) { id = uniq++; key.set(s, id); } remap[k] = id; }
    row.uniqPos = uniq;
    for (let t = 0; t < nt; t++) {
      const a = idx ? idx[t * 3] : t * 3, b = idx ? idx[t * 3 + 1] : t * 3 + 1, c = idx ? idx[t * 3 + 2] : t * 3 + 2;
      if (a >= nv || b >= nv || c >= nv) { badIdx++; continue; }
      const A = [wp[a * 3], wp[a * 3 + 1], wp[a * 3 + 2]], B = [wp[b * 3], wp[b * 3 + 1], wp[b * 3 + 2]], C = [wp[c * 3], wp[c * 3 + 1], wp[c * 3 + 2]];
      const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
      const cr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const ar = 0.5 * Math.hypot(...cr); if (ar < 1e-14) degen++; area += ar;
      vol += (A[0] * (B[1] * C[2] - B[2] * C[1]) - A[1] * (B[0] * C[2] - B[2] * C[0]) + A[2] * (B[0] * C[1] - B[1] * C[0])) / 6;
      const ra = remap[a], rb = remap[b], rc = remap[c];
      for (const [p, q] of [[ra, rb], [rb, rc], [rc, ra]]) { if (p === q) continue; const e = p < q ? `${p}_${q}` : `${q}_${p}`; edge.set(e, (edge.get(e) || 0) + 1); }
    }
    let open = 0, nonMan = 0; for (const c of edge.values()) { if (c === 1) open++; else if (c > 2) nonMan++; }
    if (badIdx) warn(`noeud ${i}: ${badIdx} triangles avec indices hors bornes`);
    row.degen = degen; row.area = area; row.vol = vol; row.openEdges = open; row.nonManifold = nonMan;
    // normales
    if (pr.attributes.NORMAL !== undefined) {
      const nr = readAccessor(pr.attributes.NORMAL); let bad = 0;
      for (let k = 0; k < nv; k++) { const l = Math.hypot(nr[k * 3], nr[k * 3 + 1], nr[k * 3 + 2]); if (Math.abs(l - 1) > 0.02) bad++; }
      row.badNormals = bad;
    }
    row.min = mn; row.max = mx; row.size = mx.map((v, c) => v - mn[c]); row.centroid = cen;
    totV += nv; totT += nt;
    rows.push(row);
  });
});

const f = (v, d = 3) => (v === undefined || v === null ? '-' : (+v).toFixed(d));
log(`\n== OBJETS MAILLES (${rows.length}) — coordonnees MONDE ==`);
log('noeud | nom | sommets (pos. uniques) | triangles | materiau | taille X,Y,Z | centre X,Y,Z | aretes ouvertes | degeneres | attrs');
rows.forEach((r) => {
  log(`[${r.node}] ${JSON.stringify(r.name)} | v=${r.verts} (u=${r.uniqPos}) | t=${r.tris} | mat=${r.material}:${JSON.stringify(r.matName)} | taille=${r.size ? r.size.map((v) => f(v)).join(',') : '-'} | centre=${r.centroid ? r.centroid.map((v) => f(v)).join(',') : '-'} | ouvertes=${r.openEdges} nonMan=${r.nonManifold} | degen=${r.degen} | ${r.attrs.join('+')}${r.mode !== 4 ? ' MODE=' + r.mode : ''}${r.badNormals ? ' normalesKO=' + r.badNormals : ''}${r.extras ? ' extras=' + JSON.stringify(r.extras) : ''}`);
});
log(`\nTOTAL sommets=${totV} triangles=${totT}`);
log(`BOITE GLOBALE min=[${gb.min.map((v) => f(v)).join(', ')}] max=[${gb.max.map((v) => f(v)).join(', ')}] taille=[${gb.max.map((v, c) => f(v - gb.min[c])).join(', ')}]`);
const shared = [...meshUse.entries()].filter(([, v]) => v.length > 1);
log(`maillages partages par plusieurs noeuds: ${shared.length ? JSON.stringify(shared) : 'aucun'}`);
const unnamed = rows.filter((r) => !r.name).length;
const names = rows.map((r) => r.name); const dup = names.filter((n, i) => n && names.indexOf(n) !== i);
log(`objets sans nom: ${unnamed} | noms dupliques: ${dup.length ? JSON.stringify([...new Set(dup)]) : 'aucun'}`);
log(`\n== PROBLEMES (${problems.length}) ==`);
problems.forEach((p) => log(' - ' + p));
if (outDir) writeFileSync(join(outDir, 'rows.json'), JSON.stringify({ rows, gb, totV, totT }, null, 1));
