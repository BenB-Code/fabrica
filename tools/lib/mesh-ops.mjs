// Opérations géométriques sur maillages triangulés indexés.
// Un « geo » est { pos: Float64Array(3n), nor: Float32Array(3n), idx: Uint32Array(3t) }.
import * as THREE from 'three';

const Q = 1e5; // précision de soudure des positions (1e-5 unité source = 0,1 µm)
const pkey = (x, y, z) => `${Math.round(x * Q)},${Math.round(y * Q)},${Math.round(z * Q)}`;

/**
 * Extrait la géométrie d'un Mesh three.js en coordonnées monde, soudée.
 * Deux coins de triangle sont fusionnés s'ils ont même position ET même normale :
 * les arêtes vives de la source sont ainsi conservées.
 */
export function extractWorldGeometry(mesh) {
  const g = mesh.geometry;
  const P = g.getAttribute('position');
  const N = g.getAttribute('normal');
  const index = g.index;
  const count = index ? index.count : P.count;
  const m = mesh.matrixWorld;
  const nm = new THREE.Matrix3().getNormalMatrix(m);
  const flip = m.determinant() < 0; // un miroir inverse le sens des triangles
  const v = new THREE.Vector3(); const n = new THREE.Vector3();

  const map = new Map(); const pos = []; const nor = []; const idx = new Uint32Array(count);
  for (let i = 0; i < count; i++) {
    const vi = index ? index.getX(i) : i;
    v.fromBufferAttribute(P, vi).applyMatrix4(m);
    let key = pkey(v.x, v.y, v.z);
    if (N) { n.fromBufferAttribute(N, vi).applyMatrix3(nm).normalize(); key += `|${Math.round(n.x * 100)},${Math.round(n.y * 100)},${Math.round(n.z * 100)}`; }
    let id = map.get(key);
    if (id === undefined) { id = pos.length / 3; map.set(key, id); pos.push(v.x, v.y, v.z); if (N) nor.push(n.x, n.y, n.z); }
    idx[i] = id;
  }
  if (flip) for (let t = 0; t < count; t += 3) { const a = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = a; }
  const geo = { pos: Float64Array.from(pos), nor: N ? Float32Array.from(nor) : null, idx };
  return dropDegenerate(geo);
}

/** Supprime les triangles dégénérés (deux sommets confondus ou aire nulle). */
export function dropDegenerate(geo) {
  const { pos, idx } = geo; const out = [];
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    if (a === b || b === c || a === c) continue;
    const ux = pos[b * 3] - pos[a * 3], uy = pos[b * 3 + 1] - pos[a * 3 + 1], uz = pos[b * 3 + 2] - pos[a * 3 + 2];
    const vx = pos[c * 3] - pos[a * 3], vy = pos[c * 3 + 1] - pos[a * 3 + 1], vz = pos[c * 3 + 2] - pos[a * 3 + 2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    if (cx * cx + cy * cy + cz * cz < 1e-20) continue;
    out.push(a, b, c);
  }
  return { ...geo, idx: Uint32Array.from(out) };
}

/** Identifiant topologique de chaque sommet (positions confondues = même identifiant). */
export function positionIds(pos) {
  const map = new Map(); const ids = new Uint32Array(pos.length / 3); let n = 0;
  for (let i = 0; i < ids.length; i++) { const k = pkey(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); let id = map.get(k); if (id === undefined) { id = n++; map.set(k, id); } ids[i] = id; }
  return { ids, count: n };
}

/** Mesures : boîte, centre de surface, aire, volume signé, arêtes ouvertes. */
export function measure(geo) {
  const { pos, idx } = geo; const nv = pos.length / 3;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < nv; i++) for (let c = 0; c < 3; c++) { const x = pos[i * 3 + c]; if (x < min[c]) min[c] = x; if (x > max[c]) max[c] = x; }
  const { ids } = positionIds(pos);
  const edges = new Map(); let area = 0, vol = 0; const cen = [0, 0, 0];
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2];
    const bx = pos[b * 3], by = pos[b * 3 + 1], bz = pos[b * 3 + 2];
    const cx = pos[c * 3], cy = pos[c * 3 + 1], cz = pos[c * 3 + 2];
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    const ar = 0.5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
    area += ar; cen[0] += ar * (ax + bx + cx) / 3; cen[1] += ar * (ay + by + cy) / 3; cen[2] += ar * (az + bz + cz) / 3;
    vol += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
    for (const [p, q] of [[ids[a], ids[b]], [ids[b], ids[c]], [ids[c], ids[a]]]) { if (p === q) continue; const k = p < q ? p * 4294967296 + q : q * 4294967296 + p; edges.set(k, (edges.get(k) || 0) + 1); }
  }
  let open = 0, nonManifold = 0; for (const n of edges.values()) { if (n === 1) open++; else if (n > 2) nonManifold++; }
  return { verts: nv, tris: idx.length / 3, min, max, centroid: area > 0 ? cen.map((x) => x / area) : [0, 0, 0], area, volume: vol, openEdges: open, nonManifoldEdges: nonManifold, edgeCount: edges.size };
}

/**
 * Coupe un maillage par le plan horizontal y = planeY et garde la partie basse.
 * Chaque contour de coupe fermé reçoit un bouchon plan (normale vers le haut).
 * Renvoie le maillage coupé et un compte rendu de l'opération.
 */
export function clipAbove(geo, planeY, { cap = true } = {}) {
  const { pos, nor, idx } = geo; const nv = pos.length / 3;
  let anyAbove = false, anyBelow = false;
  for (let i = 0; i < nv; i++) { if (pos[i * 3 + 1] > planeY) anyAbove = true; else anyBelow = true; }
  if (!anyAbove) return { geo, report: { clipped: false } };
  if (!anyBelow) return { geo: null, report: { clipped: true, empty: true } };

  const oPos = Array.from(pos); const oNor = nor ? Array.from(nor) : null; const oIdx = [];
  const inside = (i) => oPos[i * 3 + 1] <= planeY;
  const cutCache = new Map();
  const cutVertex = (a, b) => { // a dedans, b dehors (ou l'inverse) : point d'intersection, mis en cache par arête
    const k = a < b ? a * 4294967296 + b : b * 4294967296 + a; let id = cutCache.get(k); if (id !== undefined) return id;
    const ya = oPos[a * 3 + 1], yb = oPos[b * 3 + 1]; const t = (planeY - ya) / (yb - ya);
    id = oPos.length / 3;
    oPos.push(oPos[a * 3] + (oPos[b * 3] - oPos[a * 3]) * t, planeY, oPos[a * 3 + 2] + (oPos[b * 3 + 2] - oPos[a * 3 + 2]) * t);
    if (oNor) {
      let nx = oNor[a * 3] + (oNor[b * 3] - oNor[a * 3]) * t, ny = oNor[a * 3 + 1] + (oNor[b * 3 + 1] - oNor[a * 3 + 1]) * t, nz = oNor[a * 3 + 2] + (oNor[b * 3 + 2] - oNor[a * 3 + 2]) * t;
      const l = Math.hypot(nx, ny, nz) || 1; oNor.push(nx / l, ny / l, nz / l);
    }
    cutCache.set(k, id); return id;
  };
  const segments = []; // arêtes de coupe orientées pour le bouchon : [de, vers]
  for (let t = 0; t < idx.length; t += 3) {
    const tri = [idx[t], idx[t + 1], idx[t + 2]]; const inn = tri.map(inside); const n = inn[0] + inn[1] + inn[2];
    if (n === 3) { oIdx.push(tri[0], tri[1], tri[2]); continue; }
    if (n === 0) continue;
    // Sutherland–Hodgman sur le triangle : polygone résultant (3 ou 4 sommets), dans l'ordre
    const poly = []; const isNew = [];
    for (let e = 0; e < 3; e++) {
      const a = tri[e], b = tri[(e + 1) % 3]; const ia = inn[e], ib = inn[(e + 1) % 3];
      if (ia) { poly.push(a); isNew.push(false); }
      if (ia !== ib) { poly.push(cutVertex(a, b)); isNew.push(true); }
    }
    for (let k = 1; k + 1 < poly.length; k++) oIdx.push(poly[0], poly[k], poly[k + 1]);
    for (let k = 0; k < poly.length; k++) { const k2 = (k + 1) % poly.length; if (isNew[k] && isNew[k2]) segments.push([poly[k2], poly[k]]); } // sens inverse pour le bouchon
  }

  if (!cap) return { geo: compact({ pos: Float64Array.from(oPos), nor: oNor ? Float32Array.from(oNor) : null, idx: Uint32Array.from(oIdx) }), report: { clipped: true, loops: 0, openChains: 0, capTris: 0 } };

  // chaînage des segments en contours, par position (les arêtes vives dédoublent les sommets)
  const pid = new Map(); const pidOf = (i) => { const k = pkey(oPos[i * 3], 0, oPos[i * 3 + 2]); let id = pid.get(k); if (id === undefined) { id = pid.size; pid.set(k, id); } return id; };
  const next = new Map(); const rep = new Map();
  for (const [a, b] of segments) { const pa = pidOf(a), pb = pidOf(b); if (pa === pb) continue; if (!next.has(pa)) next.set(pa, []); next.get(pa).push(pb); rep.set(pa, a); rep.set(pb, b); }
  const loops = []; let openChains = 0;
  for (const start of [...next.keys()]) {
    while (next.get(start)?.length) {
      const loop = [start]; let cur = next.get(start).pop(); let closed = false; let guard = 0;
      while (guard++ < 1e6) {
        if (cur === start) { closed = true; break; }
        loop.push(cur); const outs = next.get(cur); if (!outs || !outs.length) break; cur = outs.pop();
      }
      if (closed && loop.length >= 3) loops.push(loop); else openChains++;
    }
  }

  // bouchons : sommets dédiés (normale +Y), triangulés par découpage d'oreilles
  let capTris = 0;
  for (const loop of loops) {
    const contour = loop.map((p) => { const i = rep.get(p); return new THREE.Vector2(oPos[i * 3], oPos[i * 3 + 2]); });
    let areaAbs = Math.abs(THREE.ShapeUtils.area(contour)); if (areaAbs < 1e-8) continue;
    let faces; try { faces = THREE.ShapeUtils.triangulateShape(contour, []); } catch { continue; }
    const base = oPos.length / 3;
    for (const c of contour) { oPos.push(c.x, planeY, c.y); if (oNor) oNor.push(0, 1, 0); }
    for (const [a, b, c] of faces) {
      const A = contour[a], B = contour[b], C = contour[c];
      // normale Y du triangle (x, z) : (B-A) x (C-A) projetée ; on impose +Y
      const ny = (B.y - A.y) * (C.x - A.x) - (B.x - A.x) * (C.y - A.y);
      if (ny >= 0) oIdx.push(base + a, base + b, base + c); else oIdx.push(base + a, base + c, base + b);
      capTris++;
    }
  }
  const out = compact({ pos: Float64Array.from(oPos), nor: oNor ? Float32Array.from(oNor) : null, idx: Uint32Array.from(oIdx) });
  return { geo: out, report: { clipped: true, loops: loops.length, openChains, capTris } };
}

/** Retire les sommets inutilisés et renumérote. */
export function compact(geo) {
  const { pos, nor, idx } = geo; const remap = new Int32Array(pos.length / 3).fill(-1); const p = []; const n = []; const o = new Uint32Array(idx.length);
  for (let i = 0; i < idx.length; i++) { const v = idx[i]; let r = remap[v]; if (r < 0) { r = p.length / 3; remap[v] = r; p.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); if (nor) n.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]); } o[i] = r; }
  return { pos: Float64Array.from(p), nor: nor ? Float32Array.from(n) : null, idx: o };
}

/**
 * Normales lissées recalculées (pondérées par l'angle), avec angle de pli :
 * au-delà de creaseDeg entre deux faces, l'arête reste vive.
 */
export function recomputeNormals(geo, creaseDeg = 62) {
  const { pos, idx } = geo; const { ids, count } = positionIds(pos); const nt = idx.length / 3;
  const fn = new Float64Array(nt * 3); const cosT = Math.cos((creaseDeg * Math.PI) / 180);
  const corner = new Float64Array(idx.length); // angle au coin
  const facesOf = Array.from({ length: count }, () => []);
  const P = (i, c) => pos[i * 3 + c];
  for (let t = 0; t < nt; t++) {
    const v = [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]];
    const ux = P(v[1], 0) - P(v[0], 0), uy = P(v[1], 1) - P(v[0], 1), uz = P(v[1], 2) - P(v[0], 2);
    const wx = P(v[2], 0) - P(v[0], 0), wy = P(v[2], 1) - P(v[0], 1), wz = P(v[2], 2) - P(v[0], 2);
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1;
    fn[t * 3] = nx / l; fn[t * 3 + 1] = ny / l; fn[t * 3 + 2] = nz / l;
    for (let k = 0; k < 3; k++) {
      const a = v[k], b = v[(k + 1) % 3], c = v[(k + 2) % 3];
      const e1 = [P(b, 0) - P(a, 0), P(b, 1) - P(a, 1), P(b, 2) - P(a, 2)], e2 = [P(c, 0) - P(a, 0), P(c, 1) - P(a, 1), P(c, 2) - P(a, 2)];
      const d = (e1[0] * e2[0] + e1[1] * e2[1] + e1[2] * e2[2]) / ((Math.hypot(...e1) * Math.hypot(...e2)) || 1);
      corner[t * 3 + k] = Math.acos(Math.max(-1, Math.min(1, d)));
      facesOf[ids[a]].push(t * 3 + k);
    }
  }
  // un sommet de sortie par (position, groupe de lissage)
  const oPos = []; const oNor = []; const oIdx = new Uint32Array(idx.length); const cache = new Map();
  for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) {
    const vi = idx[t * 3 + k]; const p = ids[vi];
    let nx = 0, ny = 0, nz = 0;
    for (const c of facesOf[p]) { const f = (c / 3) | 0; const d = fn[f * 3] * fn[t * 3] + fn[f * 3 + 1] * fn[t * 3 + 1] + fn[f * 3 + 2] * fn[t * 3 + 2]; if (d >= cosT) { const w = corner[c]; nx += fn[f * 3] * w; ny += fn[f * 3 + 1] * w; nz += fn[f * 3 + 2] * w; } }
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const key = `${p}|${Math.round(nx * 50)},${Math.round(ny * 50)},${Math.round(nz * 50)}`;
    let id = cache.get(key);
    if (id === undefined) { id = oPos.length / 3; cache.set(key, id); oPos.push(P(vi, 0), P(vi, 1), P(vi, 2)); oNor.push(nx, ny, nz); }
    oIdx[t * 3 + k] = id;
  }
  return { pos: Float64Array.from(oPos), nor: Float32Array.from(oNor), idx: oIdx };
}

/** Fusionne plusieurs geos en un seul. */
export function mergeGeos(list) {
  const hasNor = list.every((g) => g.nor); let nv = 0, ni = 0; for (const g of list) { nv += g.pos.length / 3; ni += g.idx.length; }
  const pos = new Float64Array(nv * 3), nor = hasNor ? new Float32Array(nv * 3) : null, idx = new Uint32Array(ni); let vo = 0, io = 0;
  for (const g of list) { pos.set(g.pos, vo * 3); if (hasNor) nor.set(g.nor, vo * 3); for (let i = 0; i < g.idx.length; i++) idx[io + i] = g.idx[i] + vo; vo += g.pos.length / 3; io += g.idx.length; }
  return { pos, nor, idx };
}

/** Transformation affine simple : p' = (p - origine) * échelle. */
export function rebase(geo, origin, scale) {
  const pos = new Float64Array(geo.pos.length);
  for (let i = 0; i < pos.length; i += 3) { pos[i] = (geo.pos[i] - origin[0]) * scale; pos[i + 1] = (geo.pos[i + 1] - origin[1]) * scale; pos[i + 2] = (geo.pos[i + 2] - origin[2]) * scale; }
  return { ...geo, pos };
}

/**
 * Finesse d'un maillage : longueur moyenne d'arête et angle dièdre entre faces
 * voisines (moyenne et 90e centile, en degrés). Un angle élevé = silhouette anguleuse.
 */
export function roughness(geo) {
  const { pos, idx } = geo; const { ids } = positionIds(pos); const nt = idx.length / 3;
  const fn = new Float64Array(nt * 3); const edges = new Map(); let lenSum = 0, lenN = 0;
  for (let t = 0; t < nt; t++) {
    const v = [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]];
    const ux = pos[v[1] * 3] - pos[v[0] * 3], uy = pos[v[1] * 3 + 1] - pos[v[0] * 3 + 1], uz = pos[v[1] * 3 + 2] - pos[v[0] * 3 + 2];
    const wx = pos[v[2] * 3] - pos[v[0] * 3], wy = pos[v[2] * 3 + 1] - pos[v[0] * 3 + 1], wz = pos[v[2] * 3 + 2] - pos[v[0] * 3 + 2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1;
    fn[t * 3] = nx / l; fn[t * 3 + 1] = ny / l; fn[t * 3 + 2] = nz / l;
    for (let k = 0; k < 3; k++) {
      const a = v[k], b = v[(k + 1) % 3]; const p = ids[a], q = ids[b]; if (p === q) continue;
      const key = p < q ? p * 4294967296 + q : q * 4294967296 + p;
      const e = edges.get(key); if (e) e.push(t); else { edges.set(key, [t]); lenSum += Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1], pos[a * 3 + 2] - pos[b * 3 + 2]); lenN++; }
    }
  }
  const angles = [];
  for (const f of edges.values()) { if (f.length !== 2) continue; const d = fn[f[0] * 3] * fn[f[1] * 3] + fn[f[0] * 3 + 1] * fn[f[1] * 3 + 1] + fn[f[0] * 3 + 2] * fn[f[1] * 3 + 2]; angles.push((Math.acos(Math.max(-1, Math.min(1, d))) * 180) / Math.PI); }
  angles.sort((a, b) => a - b);
  const mean = angles.length ? angles.reduce((s, a) => s + a, 0) / angles.length : 0;
  return { edgeMean: lenN ? lenSum / lenN : 0, dihedralMean: mean, dihedralP90: angles.length ? angles[Math.floor(angles.length * 0.9)] : 0 };
}
