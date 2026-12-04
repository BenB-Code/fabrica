// Lissage par subdivision de Loop, avec arêtes vives et conservation du volume.
//
// La subdivision de Loop arrondit un maillage triangulé. Elle le fait aussi
// légèrement rétrécir (de l'ordre de 1 à 4 % du volume sur ces maillages) : on
// compense en regonflant uniformément la surface le long de ses normales, jusqu'à
// retrouver le volume d'origine. Forcer la surface à repasser par chaque sommet
// d'origine a été essayé et écarté : sur des maillages décimés, cela recrée les
// facettes que l'on cherche à effacer.
//
// Les arêtes de bord et les arêtes très anguleuses (bords de coques, ménisques,
// rubans ligamentaires) sont traitées comme des plis : elles restent nettes.
import { positionIds, dropDegenerate } from './mesh-ops.mjs';

const KEY = 4294967296;
const ekey = (a, b) => (a < b ? a * KEY + b : b * KEY + a);

/** Soude les sommets de même position (les normales sont abandonnées). */
export function weldPositions(geo) {
  const { ids, count } = positionIds(geo.pos);
  const pos = new Float64Array(count * 3);
  for (let i = 0; i < ids.length; i++) { const d = ids[i] * 3; pos[d] = geo.pos[i * 3]; pos[d + 1] = geo.pos[i * 3 + 1]; pos[d + 2] = geo.pos[i * 3 + 2]; }
  const idx = new Uint32Array(geo.idx.length); for (let i = 0; i < idx.length; i++) idx[i] = ids[geo.idx[i]];
  return dropDegenerate({ pos, nor: null, idx });
}

const beta = (n) => (1 / n) * (5 / 8 - (3 / 8 + 0.25 * Math.cos((2 * Math.PI) / n)) ** 2);

/** Topologie : arêtes, faces adjacentes, arêtes vives, voisinages des sommets. */
function topology(pos, idx, sharpSet, creaseDeg) {
  const nv = pos.length / 3, nt = idx.length / 3;
  const emap = new Map(); const ev = []; const eopp = []; const efn = []; const ecount = [];
  const faceEdge = new Uint32Array(idx.length);
  for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) {
    const a = idx[t * 3 + k], b = idx[t * 3 + ((k + 1) % 3)], c = idx[t * 3 + ((k + 2) % 3)];
    const key = ekey(a, b); let e = emap.get(key);
    if (e === undefined) { e = ecount.length; emap.set(key, e); ev.push(a, b); eopp.push(c, -1); efn.push(t, -1); ecount.push(1); }
    else { ecount[e]++; if (ecount[e] === 2) { eopp[e * 2 + 1] = c; efn[e * 2 + 1] = t; } }
    faceEdge[t * 3 + k] = e;
  }
  const ne = ecount.length; const sharp = new Uint8Array(ne);
  let fnorm = null;
  if (!sharpSet) {
    fnorm = new Float64Array(nt * 3);
    for (let t = 0; t < nt; t++) {
      const a = idx[t * 3] * 3, b = idx[t * 3 + 1] * 3, c = idx[t * 3 + 2] * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], wx = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2];
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1;
      fnorm[t * 3] = nx / l; fnorm[t * 3 + 1] = ny / l; fnorm[t * 3 + 2] = nz / l;
    }
  }
  const cosC = Math.cos((creaseDeg * Math.PI) / 180);
  for (let e = 0; e < ne; e++) {
    if (ecount[e] !== 2) { sharp[e] = 1; continue; } // bord ou arête non variété
    if (sharpSet) { sharp[e] = sharpSet.has(ekey(ev[e * 2], ev[e * 2 + 1])) ? 1 : 0; continue; }
    const f0 = efn[e * 2] * 3, f1 = efn[e * 2 + 1] * 3;
    if (fnorm[f0] * fnorm[f1] + fnorm[f0 + 1] * fnorm[f1 + 1] + fnorm[f0 + 2] * fnorm[f1 + 2] < cosC) sharp[e] = 1;
  }
  // voisinages
  const valence = new Uint16Array(nv); const sharpN = new Uint8Array(nv); const sharpNb = new Int32Array(nv * 2).fill(-1);
  for (let e = 0; e < ne; e++) {
    const a = ev[e * 2], b = ev[e * 2 + 1]; valence[a]++; valence[b]++;
    if (sharp[e]) { if (sharpN[a] < 2) sharpNb[a * 2 + sharpN[a]] = b; sharpN[a]++; if (sharpN[b] < 2) sharpNb[b * 2 + sharpN[b]] = a; sharpN[b]++; }
  }
  return { nv, nt, ne, ev, eopp, ecount, sharp, valence, sharpN, sharpNb, faceEdge };
}

/** Somme des voisins de chaque sommet. */
function neighbourSums(pos, topo) {
  const s = new Float64Array(topo.nv * 3);
  for (let e = 0; e < topo.ne; e++) {
    const a = topo.ev[e * 2] * 3, b = topo.ev[e * 2 + 1] * 3;
    s[a] += pos[b]; s[a + 1] += pos[b + 1]; s[a + 2] += pos[b + 2]; s[b] += pos[a]; s[b + 1] += pos[a + 1]; s[b + 2] += pos[a + 2];
  }
  return s;
}

/** Volume signé et aire d'un maillage. */
function volumeArea(pos, idx) {
  let vol = 0, area = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ax = pos[a], ay = pos[a + 1], az = pos[a + 2], bx = pos[b], by = pos[b + 1], bz = pos[b + 2], cx = pos[c], cy = pos[c + 1], cz = pos[c + 2];
    vol += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
    area += 0.5 * Math.hypot((by - ay) * (cz - az) - (bz - az) * (cy - ay), (bz - az) * (cx - ax) - (bx - ax) * (cz - az), (bx - ax) * (cy - ay) - (by - ay) * (cx - ax));
  }
  return { vol, area };
}

/** Décale chaque sommet de `d` le long de sa normale (moyenne des faces pondérée par l'aire). */
function offsetAlongNormals(pos, idx, d) {
  const n = new Float64Array(pos.length);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], wx = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    for (const v of [a, b, c]) { n[v] += nx; n[v + 1] += ny; n[v + 2] += nz; }
  }
  const out = new Float64Array(pos.length);
  for (let v = 0; v < pos.length; v += 3) { const l = Math.hypot(n[v], n[v + 1], n[v + 2]) || 1; out[v] = pos[v] + (n[v] / l) * d; out[v + 1] = pos[v + 1] + (n[v + 1] / l) * d; out[v + 2] = pos[v + 2] + (n[v + 2] / l) * d; }
  return out;
}

/** Un niveau de subdivision. Renvoie aussi l'ensemble des arêtes vives héritées. */
function subdivideOnce(pos, idx, topo) {
  const { nv, nt, ne, ev, eopp, sharp, valence, sharpN, sharpNb, faceEdge } = topo;
  const out = new Float64Array((nv + ne) * 3);
  const sum = neighbourSums(pos, topo);
  for (let v = 0; v < nv; v++) {
    const sN = sharpN[v], n = valence[v]; const o = v * 3;
    if (sN >= 3 || n < 3) { out[o] = pos[o]; out[o + 1] = pos[o + 1]; out[o + 2] = pos[o + 2]; }
    else if (sN === 2) { const a = sharpNb[v * 2] * 3, b = sharpNb[v * 2 + 1] * 3; out[o] = 0.75 * pos[o] + 0.125 * (pos[a] + pos[b]); out[o + 1] = 0.75 * pos[o + 1] + 0.125 * (pos[a + 1] + pos[b + 1]); out[o + 2] = 0.75 * pos[o + 2] + 0.125 * (pos[a + 2] + pos[b + 2]); }
    else { const b = beta(n), w = 1 - n * b; out[o] = w * pos[o] + b * sum[o]; out[o + 1] = w * pos[o + 1] + b * sum[o + 1]; out[o + 2] = w * pos[o + 2] + b * sum[o + 2]; }
  }
  const childSharp = new Set();
  for (let e = 0; e < ne; e++) {
    const a = ev[e * 2], b = ev[e * 2 + 1]; const A = a * 3, B = b * 3, o = (nv + e) * 3;
    if (sharp[e]) {
      out[o] = 0.5 * (pos[A] + pos[B]); out[o + 1] = 0.5 * (pos[A + 1] + pos[B + 1]); out[o + 2] = 0.5 * (pos[A + 2] + pos[B + 2]);
      childSharp.add(ekey(a, nv + e)); childSharp.add(ekey(b, nv + e));
    } else {
      const C = eopp[e * 2] * 3, D = eopp[e * 2 + 1] * 3;
      out[o] = 0.375 * (pos[A] + pos[B]) + 0.125 * (pos[C] + pos[D]); out[o + 1] = 0.375 * (pos[A + 1] + pos[B + 1]) + 0.125 * (pos[C + 1] + pos[D + 1]); out[o + 2] = 0.375 * (pos[A + 2] + pos[B + 2]) + 0.125 * (pos[C + 2] + pos[D + 2]);
    }
  }
  const oidx = new Uint32Array(nt * 12);
  for (let t = 0; t < nt; t++) {
    const a = idx[t * 3], b = idx[t * 3 + 1], c = idx[t * 3 + 2];
    const ab = nv + faceEdge[t * 3], bc = nv + faceEdge[t * 3 + 1], ca = nv + faceEdge[t * 3 + 2];
    oidx.set([a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca], t * 12);
  }
  return { pos: out, idx: oidx, childSharp };
}

/**
 * Lisse un maillage par `levels` niveaux de subdivision de Loop.
 * @param {{pos:Float64Array, idx:Uint32Array}} geo  maillage (sera soudé par position)
 * @param {number} levels  nombre de niveaux (chaque niveau multiplie les triangles par 4)
 * @param {{creaseDeg?:number, keepVolume?:boolean, maxOffset?:number, welded?:boolean}} [opt]
 *        maxOffset : décalage maximal de compensation, en unités source (cm)
 *        welded    : le maillage est déjà soudé et sans triangle dégénéré ; chaque
 *                    triangle d'entrée donne alors exactement quatre triangles
 *                    consécutifs en sortie, dans l'ordre
 */
export function smoothSubdivide(geo, levels, { creaseDeg = 75, keepVolume = true, maxOffset = 0.05, welded = false } = {}) {
  let { pos, idx } = welded ? geo : weldPositions(geo);
  if (levels <= 0 || idx.length === 0) return { pos, nor: null, idx };
  const before = volumeArea(pos, idx);
  let topo = topology(pos, idx, null, creaseDeg);
  const closed = topo.ecount.every((c) => c === 2);
  for (let l = 0; l < levels; l++) {
    const r = subdivideOnce(pos, idx, topo); pos = r.pos; idx = r.idx;
    if (l + 1 < levels) topo = topology(pos, idx, r.childSharp, creaseDeg);
  }
  let offset = 0;
  if (keepVolume && closed && before.vol > 0) {
    const after = volumeArea(pos, idx);
    offset = Math.max(0, Math.min(maxOffset, (before.vol - after.vol) / after.area));
    if (offset > 1e-6) pos = offsetAlongNormals(pos, idx, offset);
  }
  return { pos, nor: null, idx, offset };
}
