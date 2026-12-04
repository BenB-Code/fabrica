// Fichiers GLB du modèle : ce qui est écrit doit se relire, à la précision promise.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { writeGlb } from '../tools/lib/glb-writer.mjs';
import { readGlb } from '../tools/lib/glb-reader.mjs';
import { PAS } from '../js/grille.js';
import { sphere, nappe } from './aides/formes.mjs';


const boule = sphere([0.1234567, 1.0456789, -0.0345678], 0.05);
const second = Float32Array.from({ length: boule.pos.length / 3 }, (_, i) => (i % 3 === 0 ? 1 : 0));
// une pièce voisine : ses deux premiers sommets sont deux sommets de la boule
const voisine = {
  pos: Float32Array.from([...boule.pos.slice(15, 21), 0.4, 1.3, 0.2, 0.41, 1.02, -0.3]),
  nor: Float32Array.from([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]),
  idx: Uint16Array.from([0, 1, 2, 2, 1, 3]),
};
const pieces = [
  { name: 'boule.d', extras: { id: 'boule.d', categorie: 'muscle' }, ...boule, attrs: { _SECOND: second }, material: 0 },
  { name: 'voisine', extras: { id: 'voisine' }, ...voisine, material: 1 },
  { name: 'nappe', extras: { id: 'nappe' }, ...nappe(300), material: 0 },
];
const materiaux = [{ name: 'un' }, { name: 'deux' }];
const COMPRESSE = { compression: { pas: PAS } };
const ecrire = (parts, options = COMPRESSE) => writeGlb({ parts, materials: materiaux, asset: { generator: 'essai' }, ...options });

let lu;
before(async () => { lu = await readGlb(ecrire(pieces)); });

/**
 * Triangles ramenés à une écriture unique : le plus petit indice en tête, le sens
 * conservé. La compression peut faire tourner les trois sommets d'un triangle
 * (a, b, c devient b, c, a) : c'est le même triangle, vu du même côté.
 */
function triangles(idx) {
  const out = new Uint32Array(idx.length);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    out.set(a < b && a < c ? [a, b, c] : b < c ? [b, c, a] : [c, a, b], t);
  }
  return out;
}

test('relit les mêmes triangles, dans le même ordre et dans le même sens', () => {
  for (const [i, p] of pieces.entries()) {
    assert.equal(lu.parts[i].idx.constructor, p.idx.constructor, `${p.name} : largeur des indices`);
    assert.deepEqual(triangles(lu.parts[i].idx), triangles(p.idx), p.name);
  }
});

test('retrouve chaque sommet à moins d’un demi-pas de grille', () => {
  for (const [i, p] of pieces.entries()) {
    assert.equal(lu.parts[i].pos.length, p.pos.length, p.name);
    let pire = 0; for (let k = 0; k < p.pos.length; k++) pire = Math.max(pire, Math.abs(lu.parts[i].pos[k] - p.pos[k]));
    assert.ok(pire <= PAS / 2 + 1e-7, `${p.name} : écart de ${pire} m`);
  }
});

test('place au même endroit un point partagé par deux pièces', () => {
  const [a, b] = lu.parts;
  assert.deepEqual([...b.pos.slice(0, 6)], [...a.pos.slice(15, 21)]);
});

test('garde l’orientation des normales à moins de deux degrés', () => {
  const p = pieces[0], r = lu.parts[0]; let pire = 0;
  for (let k = 0; k < p.nor.length; k += 3) {
    const l = Math.hypot(r.nor[k], r.nor[k + 1], r.nor[k + 2]);
    const cos = (p.nor[k] * r.nor[k] + p.nor[k + 1] * r.nor[k + 1] + p.nor[k + 2] * r.nor[k + 2]) / l;
    pire = Math.max(pire, (Math.acos(Math.min(1, cos)) * 180) / Math.PI);
  }
  assert.ok(pire < 2, `écart de ${pire.toFixed(2)}°`);
});

test('conserve le second tissu là où il existe, et seulement là', () => {
  assert.deepEqual(lu.parts[0].attrs._SECOND, second);
  assert.deepEqual(Object.keys(lu.parts[1].attrs), []);
});

test('conserve le nom, l’identifiant et le matériau de chaque pièce', () => {
  assert.deepEqual(lu.parts.map((p) => [p.name, p.extras.id, p.material]), pieces.map((p) => [p.name, p.extras.id, p.material]));
});

test('déclare les extensions dont dépend la lecture', () => {
  for (const e of ['EXT_meshopt_compression', 'KHR_mesh_quantization']) {
    assert.ok(lu.json.extensionsUsed.includes(e), `${e} utilisée`);
    assert.ok(lu.json.extensionsRequired.includes(e), `${e} requise`);
  }
});

test('réunit les pièces dans quelques flux, quel que soit leur nombre', async () => {
  const beaucoup = Array.from({ length: 40 }, (_, i) => ({ name: `b${i}`, extras: { id: `b${i}` }, ...sphere([i * 0.01, 1, 0], 0.02), material: 0 }));
  const { json, parts } = await readGlb(ecrire(beaucoup));
  assert.equal(parts.length, 40);
  assert.ok(json.bufferViews.length <= 5, `${json.bufferViews.length} flux pour 40 pièces`);
});

test('pèse au moins trois fois moins que le même fichier sans compression', () => {
  const avec = ecrire([pieces[2]]).length, sans = ecrire([pieces[2]], {}).length;
  assert.ok(avec * 3 < sans, `${avec} octets avec compression, ${sans} sans`);
});

test('refuse une pièce trop grande pour la grille', () => {
  const geante = { name: 'geante', extras: { id: 'geante' }, pos: Float32Array.from([0, 0, 0, 4, 0, 0, 0, 1, 0]), nor: Float32Array.from([0, 0, 1, 0, 0, 1, 0, 0, 1]), idx: Uint16Array.from([0, 1, 2]), material: 0 };
  assert.throws(() => ecrire([geante]), (e) => e instanceof RangeError && /geante/.test(e.message));
});

test('sans compression, relit les positions exactes', async () => {
  const { parts } = await readGlb(ecrire([pieces[0]], {}));
  assert.deepEqual(parts[0].pos, pieces[0].pos);
  assert.deepEqual(parts[0].idx, pieces[0].idx);
  assert.deepEqual(parts[0].attrs._SECOND, second);
});

test('refuse un fichier qui n’est pas un GLB', async () => {
  await assert.rejects(() => readGlb(Buffer.from('<!doctype html><title>404</title>')), /GLB/);
});
