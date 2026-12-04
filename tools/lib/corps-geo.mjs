// Géométrie du corps entier : extraction, soudure, décimation, normales.
//
// Mêmes principes que mesh-ops.mjs, avec deux différences imposées par le volume
// (9 millions de triangles sources) :
//   - la soudure passe par une table de hachage sur tableaux typés, sans créer
//     une chaîne de caractères par sommet ;
//   - chaque triangle garde son « tissu » (0 = principal, 1 = secondaire),
//     d'après le matériau que le modèle source lui attribue : tendon d'un
//     muscle, cartilage d'un os, racine d'une dent. Cette information vient de
//     la source, elle n'est pas estimée.
//
// Un « geo » est ici { pos: Float64Array(3n), idx: Uint32Array(3t), tissu: Uint8Array(t) }.
import * as THREE from 'three';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';

const Q = 1e5; // précision de soudure : 1e-5 cm

/**
 * Soude des points : deux points de même position quantifiée (et de même clé
 * supplémentaire, si elle est fournie) reçoivent le même numéro.
 * @returns {{remap:Uint32Array, count:number, first:Uint32Array}} first[k] = un point source du sommet k
 */
export function weldPoints(pos, extra = null) {
  const n = pos.length / 3; let cap = 16; while (cap < n * 2) cap <<= 1; const mask = cap - 1;
  const table = new Int32Array(cap).fill(-1); const q = new Int32Array(n * 3);
  for (let i = 0; i < n * 3; i++) q[i] = Math.round(pos[i] * Q);
  const remap = new Uint32Array(n); const first = new Uint32Array(n); let count = 0;
  for (let i = 0; i < n; i++) {
    const a = q[i * 3], b = q[i * 3 + 1], c = q[i * 3 + 2], e = extra ? extra[i] : 0;
    let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791) ^ Math.imul(e + 1, 2654435761)) & mask;
    for (;;) {
      const j = table[h];
      if (j < 0) { table[h] = count; first[count] = i; remap[i] = count++; break; }
      const s = first[j];
      if (q[s * 3] === a && q[s * 3 + 1] === b && q[s * 3 + 2] === c && (!extra || extra[s] === e)) { remap[i] = j; break; }
      h = (h + 1) & mask;
    }
  }
  return { remap, count, first: first.subarray(0, count) };
}

/** Supprime les triangles dégénérés, en gardant le tissu aligné. */
function dropDegenerate(pos, idx, tissu) {
  const oi = new Uint32Array(idx.length); const ot = new Uint8Array(tissu.length); let n = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    if (a === b || b === c || a === c) continue;
    const ux = pos[b * 3] - pos[a * 3], uy = pos[b * 3 + 1] - pos[a * 3 + 1], uz = pos[b * 3 + 2] - pos[a * 3 + 2];
    const vx = pos[c * 3] - pos[a * 3], vy = pos[c * 3 + 1] - pos[a * 3 + 1], vz = pos[c * 3 + 2] - pos[a * 3 + 2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    if (cx * cx + cy * cy + cz * cz < 1e-20) continue;
    oi[n * 3] = a; oi[n * 3 + 1] = b; oi[n * 3 + 2] = c; ot[n] = tissu[t / 3]; n++;
  }
  return { idx: oi.slice(0, n * 3), tissu: ot.slice(0, n) };
}

/**
 * Extrait un Mesh three.js en coordonnées monde, soudé par position.
 * @param {THREE.Mesh} mesh
 * @param {(nomMateriau:string)=>boolean} estSecondaire  le matériau désigne-t-il le tissu secondaire ?
 */
export function extractMesh(mesh, estSecondaire = () => false) {
  const g = mesh.geometry; const P = g.getAttribute('position'); const index = g.index;
  const count = index ? index.count : P.count; const nt = count / 3;
  const m = mesh.matrixWorld; const flip = m.determinant() < 0; // un miroir inverse le sens des triangles
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  const sec = mats.map((x) => (estSecondaire(x?.name || '') ? 1 : 0));
  const triTissu = new Uint8Array(nt).fill(sec[0] || 0);
  for (const gr of g.groups) {
    const a = Math.floor(gr.start / 3), b = Math.min(nt, Math.ceil((gr.start + gr.count) / 3)); const v = sec[gr.materialIndex] || 0;
    for (let t = a; t < b; t++) triTissu[t] = v;
  }
  const v = new THREE.Vector3(); const raw = new Float64Array(count * 3);
  for (let i = 0; i < count; i++) { v.fromBufferAttribute(P, index ? index.getX(i) : i).applyMatrix4(m); raw[i * 3] = v.x; raw[i * 3 + 1] = v.y; raw[i * 3 + 2] = v.z; }
  const { remap, count: nv, first } = weldPoints(raw);
  const pos = new Float64Array(nv * 3);
  for (let k = 0; k < nv; k++) { const s = first[k] * 3; pos[k * 3] = raw[s]; pos[k * 3 + 1] = raw[s + 1]; pos[k * 3 + 2] = raw[s + 2]; }
  const idx = new Uint32Array(count); for (let i = 0; i < count; i++) idx[i] = remap[i];
  if (flip) for (let t = 0; t < count; t += 3) { const a = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = a; }
  return { pos, ...dropDegenerate(pos, idx, triTissu) };
}

/** Réunit plusieurs geos (objets sources d'une même structure). */
export function mergeGeos(list) {
  if (list.length === 1) return list[0];
  let nv = 0, ni = 0; for (const g of list) { nv += g.pos.length / 3; ni += g.idx.length; }
  const pos = new Float64Array(nv * 3), idx = new Uint32Array(ni), tissu = new Uint8Array(ni / 3); let vo = 0, io = 0;
  for (const g of list) { pos.set(g.pos, vo * 3); for (let i = 0; i < g.idx.length; i++) idx[io + i] = g.idx[i] + vo; tissu.set(g.tissu, io / 3); vo += g.pos.length / 3; io += g.idx.length; }
  return { pos, idx, tissu };
}

/** Mesures : boîte, centre de surface, aire, longueur moyenne d'arête, arêtes ouvertes. */
export function measureGeo(geo) {
  const { pos, idx } = geo; const nv = pos.length / 3;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < nv; i++) for (let c = 0; c < 3; c++) { const x = pos[i * 3 + c]; if (x < min[c]) min[c] = x; if (x > max[c]) max[c] = x; }
  let area = 0, len = 0; const cen = [0, 0, 0]; const edges = new Map(); const K = 4294967296;
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2], bx = pos[b * 3], by = pos[b * 3 + 1], bz = pos[b * 3 + 2], cx = pos[c * 3], cy = pos[c * 3 + 1], cz = pos[c * 3 + 2];
    const ar = 0.5 * Math.hypot((by - ay) * (cz - az) - (bz - az) * (cy - ay), (bz - az) * (cx - ax) - (bx - ax) * (cz - az), (bx - ax) * (cy - ay) - (by - ay) * (cx - ax));
    area += ar; cen[0] += ar * (ax + bx + cx) / 3; cen[1] += ar * (ay + by + cy) / 3; cen[2] += ar * (az + bz + cz) / 3;
    len += Math.hypot(bx - ax, by - ay, bz - az) + Math.hypot(cx - bx, cy - by, cz - bz) + Math.hypot(ax - cx, ay - cy, az - cz);
    for (const [p, q] of [[a, b], [b, c], [c, a]]) { const k = p < q ? p * K + q : q * K + p; edges.set(k, (edges.get(k) || 0) + 1); }
  }
  let open = 0; for (const n of edges.values()) if (n === 1) open++;
  const centre = area > 0 ? cen.map((x) => x / area) : [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  return { verts: nv, tris: idx.length / 3, min, max, centre, area, arete: idx.length ? len / idx.length : 0, aretesOuvertes: open };
}

/**
 * Dédouble les sommets situés à la frontière entre deux tissus : chaque sommet
 * n'appartient plus qu'à un tissu, ce qui donne une limite nette à l'affichage.
 * @returns {{pos:Float64Array, idx:Uint32Array, vt:Uint8Array}} vt = tissu de chaque sommet
 */
export function splitByTissue(geo) {
  const { pos, idx, tissu } = geo; const nv = pos.length / 3;
  const slot = new Int32Array(nv * 2).fill(-1); const oPos = []; const vt = []; const oIdx = new Uint32Array(idx.length);
  for (let i = 0; i < idx.length; i++) {
    const v = idx[i], t = tissu[(i / 3) | 0]; let id = slot[v * 2 + t];
    if (id < 0) { id = vt.length; slot[v * 2 + t] = id; oPos.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); vt.push(t); }
    oIdx[i] = id;
  }
  return { pos: Float64Array.from(oPos), idx: oIdx, vt: Uint8Array.from(vt) };
}

/**
 * Décime un maillage sans s'écarter de la surface de plus de `erreur` (unité du
 * maillage), sans descendre sous `minTris` ni dépasser `maxTris` triangles.
 * Les sommets d'origine sont conservés : seuls des triangles disparaissent.
 */
export function simplifyGeo(geo, { erreur, minTris = 24, maxTris = Infinity, bordFixe = false }) {
  const { pos, idx, vt } = geo; const nt = idx.length / 3;
  if (nt <= minTris) return geo;
  const p32 = Float32Array.from(pos); const flags = ['ErrorAbsolute']; if (bordFixe) flags.push('LockBorder');
  let [out] = MeshoptSimplifier.simplify(idx, p32, 3, minTris * 3, erreur, flags);
  if (out.length / 3 > maxTris) [out] = MeshoptSimplifier.simplify(out, p32, 3, Math.floor(maxTris) * 3, erreur * 40, flags);
  if (out.length < 9 || out.length >= idx.length) return geo; // rien à gagner, ou maillage réduit à néant
  // compactage : seuls les sommets encore utilisés sont gardés
  const remap = new Int32Array(pos.length / 3).fill(-1); const oPos = []; const oVt = []; const oIdx = new Uint32Array(out.length);
  for (let i = 0; i < out.length; i++) { const v = out[i]; let r = remap[v]; if (r < 0) { r = oVt.length; remap[v] = r; oPos.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); oVt.push(vt ? vt[v] : 0); } oIdx[i] = r; }
  return { pos: Float64Array.from(oPos), idx: oIdx, vt: Uint8Array.from(oVt) };
}

/**
 * Normales lissées (pondérées par l'angle au sommet), avec angle de pli : au-delà
 * de `pliDeg` entre deux faces, l'arête reste vive. Les sommets sont dédoublés
 * là où la normale ou le tissu diffère.
 * @returns {{pos:Float32Array, nor:Float32Array, idx:Uint32Array, vt:Uint8Array}}
 */
export function withNormals(geo, pliDeg = 62) {
  const { pos, idx, vt } = geo; const nt = idx.length / 3;
  const { remap: ids, count } = weldPoints(pos);
  const fn = new Float32Array(nt * 3); const ang = new Float32Array(idx.length); const cosT = Math.cos((pliDeg * Math.PI) / 180);
  // faces autour de chaque position : listes chaînées dans des tableaux typés
  const head = new Int32Array(count).fill(-1); const next = new Int32Array(idx.length);
  for (let t = 0; t < nt; t++) {
    const a = idx[t * 3] * 3, b = idx[t * 3 + 1] * 3, c = idx[t * 3 + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], wx = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1;
    fn[t * 3] = nx / l; fn[t * 3 + 1] = ny / l; fn[t * 3 + 2] = nz / l;
    for (let k = 0; k < 3; k++) {
      const p = idx[t * 3 + k] * 3, q = idx[t * 3 + ((k + 1) % 3)] * 3, r = idx[t * 3 + ((k + 2) % 3)] * 3;
      const e1x = pos[q] - pos[p], e1y = pos[q + 1] - pos[p + 1], e1z = pos[q + 2] - pos[p + 2], e2x = pos[r] - pos[p], e2y = pos[r + 1] - pos[p + 1], e2z = pos[r + 2] - pos[p + 2];
      const d = (e1x * e2x + e1y * e2y + e1z * e2z) / ((Math.hypot(e1x, e1y, e1z) * Math.hypot(e2x, e2y, e2z)) || 1);
      ang[t * 3 + k] = Math.acos(Math.max(-1, Math.min(1, d)));
      const id = ids[idx[t * 3 + k]]; next[t * 3 + k] = head[id]; head[id] = t * 3 + k;
    }
  }
  const cn = new Float32Array(idx.length * 3); // normale de chaque coin
  for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) {
    const id = ids[idx[t * 3 + k]]; let nx = 0, ny = 0, nz = 0;
    for (let c = head[id]; c >= 0; c = next[c]) { const f = ((c / 3) | 0) * 3; if (fn[f] * fn[t * 3] + fn[f + 1] * fn[t * 3 + 1] + fn[f + 2] * fn[t * 3 + 2] >= cosT) { const w = ang[c]; nx += fn[f] * w; ny += fn[f + 1] * w; nz += fn[f + 2] * w; } }
    const l = Math.hypot(nx, ny, nz) || 1; const o = (t * 3 + k) * 3; cn[o] = nx / l; cn[o + 1] = ny / l; cn[o + 2] = nz / l;
  }
  // un sommet de sortie par (position, tissu, normale arrondie au 1/40) : la clé
  // est un entier, qui reste exact (sous 2^53) jusqu'à deux milliards de sommets
  const vus = new Map(); const oPos = []; const oNor = []; const oVt = []; const oIdx = new Uint32Array(idx.length);
  for (let i = 0; i < idx.length; i++) {
    const v = idx[i]; const t = vt ? vt[v] : 0;
    const k = ((Math.round(cn[i * 3] * 40) + 64) * 129 + (Math.round(cn[i * 3 + 1] * 40) + 64)) * 129 + (Math.round(cn[i * 3 + 2] * 40) + 64); // 0 à 2 146 688
    const cle = (ids[v] * 2 + t) * 2146689 + k;
    let out = vus.get(cle);
    if (out === undefined) { out = oVt.length; vus.set(cle, out); oPos.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); oNor.push(cn[i * 3], cn[i * 3 + 1], cn[i * 3 + 2]); oVt.push(t); }
    oIdx[i] = out;
  }
  return { pos: Float32Array.from(oPos), nor: Float32Array.from(oNor), idx: oIdx, vt: Uint8Array.from(oVt) };
}

/**
 * Réordonne triangles et sommets pour le processeur graphique : les triangles
 * voisins se suivent et réutilisent les sommets qu'il vient de traiter. Le
 * maillage est le même ; il se dessine plus vite.
 */
export function reorderGeo(geo) {
  const idx = Uint32Array.from(geo.idx); const [remap, n] = MeshoptEncoder.reorderMesh(idx, true, false);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), vt = new Uint8Array(n);
  for (let i = 0; i < remap.length; i++) {
    const r = remap[i]; if (r === 0xffffffff) continue; // sommet sans triangle
    pos[r * 3] = geo.pos[i * 3]; pos[r * 3 + 1] = geo.pos[i * 3 + 1]; pos[r * 3 + 2] = geo.pos[i * 3 + 2];
    nor[r * 3] = geo.nor[i * 3]; nor[r * 3 + 1] = geo.nor[i * 3 + 1]; nor[r * 3 + 2] = geo.nor[i * 3 + 2]; vt[r] = geo.vt[i];
  }
  return { pos, nor, idx, vt };
}

/** Échantillonne au plus `n` sommets d'un geo (pas régulier). Renvoie un Float64Array(3k). */
export function samplePoints(geo, n = 160) {
  const nv = geo.pos.length / 3; const step = Math.max(1, Math.floor(nv / n)); const out = [];
  for (let i = 0; i < nv; i += step) out.push(geo.pos[i * 3], geo.pos[i * 3 + 1], geo.pos[i * 3 + 2]);
  return Float64Array.from(out);
}

export const simplifierPret = Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready]);
