// Épaisseur locale d'un maillage fermé, sommet par sommet.
//
// Depuis chaque sommet on lance quelques rayons vers l'intérieur (un cône autour
// de la normale inversée) et on retient la distance médiane jusqu'à la paroi
// opposée. Un tendon mesure quelques millimètres d'épaisseur, un corps charnu
// plusieurs centimètres : cette mesure sert à teinter les parties tendineuses des
// muscles, que le modèle source ne distingue pas.
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { positionIds } from './mesh-ops.mjs';

const CONE = Math.PI / 6; // demi-angle du cône de rayons : 30°

/**
 * @param {{pos:Float64Array, nor:Float32Array, idx:Uint32Array}} geo
 * @param {number} [smoothIterations] passes de lissage du résultat le long de la surface
 * @returns {Float32Array} épaisseur par sommet, dans l'unité du maillage
 */
export function localThickness(geo, smoothIterations = 4) {
  const nv = geo.pos.length / 3;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(geo.pos), 3));
  g.setIndex(new THREE.BufferAttribute(Uint32Array.from(geo.idx), 1));
  const bvh = new MeshBVH(g);
  const out = new Float32Array(nv);
  const ray = new THREE.Ray(); const n = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), d = new THREE.Vector3();
  const c = Math.cos(CONE), s = Math.sin(CONE);
  const size = new THREE.Box3().setFromBufferAttribute(g.getAttribute('position')).getSize(new THREE.Vector3()).length();
  for (let i = 0; i < nv; i++) {
    n.set(-geo.nor[i * 3], -geo.nor[i * 3 + 1], -geo.nor[i * 3 + 2]); // vers l'intérieur
    t1.set(Math.abs(n.x) < 0.9 ? 1 : 0, Math.abs(n.x) < 0.9 ? 0 : 1, 0).cross(n).normalize(); t2.crossVectors(n, t1);
    ray.origin.set(geo.pos[i * 3], geo.pos[i * 3 + 1], geo.pos[i * 3 + 2]).addScaledVector(n, 1e-3);
    const hits = [];
    for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (a === 0 && b === 0) d.copy(n); else d.copy(n).multiplyScalar(c).addScaledVector(t1, a * s).addScaledVector(t2, b * s);
      ray.direction.copy(d).normalize();
      const h = bvh.raycastFirst(ray, THREE.DoubleSide);
      if (h) hits.push(h.distance);
    }
    hits.sort((x, y) => x - y);
    out[i] = hits.length ? hits[Math.floor(hits.length / 2)] : size;
  }
  // lissage le long de la surface (les sommets dédoublés par les normales partagent leur position)
  const { ids, count } = positionIds(geo.pos);
  let val = new Float32Array(count); const cnt = new Float32Array(count);
  for (let i = 0; i < nv; i++) { val[ids[i]] += out[i]; cnt[ids[i]]++; }
  for (let p = 0; p < count; p++) val[p] /= cnt[p] || 1;
  for (let it = 0; it < smoothIterations; it++) {
    const acc = Float32Array.from(val); const w = new Float32Array(count).fill(1);
    for (let t = 0; t < geo.idx.length; t += 3) for (let k = 0; k < 3; k++) {
      const a = ids[geo.idx[t + k]], b = ids[geo.idx[t + ((k + 1) % 3)]];
      acc[a] += val[b]; w[a]++; acc[b] += val[a]; w[b]++;
    }
    for (let p = 0; p < count; p++) acc[p] /= w[p];
    val = acc;
  }
  for (let i = 0; i < nv; i++) out[i] = val[ids[i]];
  return out;
}

/** Part tendineuse (0 = charnu, 1 = tendon) d'après l'épaisseur en mm. */
export function tendonFactor(thicknessMm, lo, hi) {
  const t = Math.max(0, Math.min(1, (thicknessMm - lo) / (hi - lo)));
  return 1 - t * t * (3 - 2 * t);
}
