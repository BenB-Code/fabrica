// Vue éclatée : où va chaque pièce quand on écarte le modèle. La vue éclatée ne
// lit que la description du modèle (le manifeste) : ces essais n'ont besoin
// d'aucun fichier de géométrie.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Model } from '../js/model.js';
import { Exploder, SCHEMA_CORPS } from '../js/explode.js';

const fichier = (nom) => ({ fichier: nom, octets: 1, empreinte: 'essai', triangles: 1, sommets: 3 });
const PIECES = [
  // un os du thorax, un peu à côté de l'axe du tronc et 20 cm au-dessus de son origine
  { id: 'os-thorax', cat: 'os', segment: 'thorax', centre: [0.05, 1.4, 0], portee: 0.04 },
  // un viscère posé sur l'axe du tronc
  { id: 'viscere-axe', cat: 'viscere', segment: 'thorax', centre: [0, 1.2, 0], portee: 0.05 },
  // un nerf dans chaque bras
  { id: 'nerf.g', base: 'nerf', cote: 'g', cat: 'nerf', segment: 'bras.g', centre: [0.32, 1.2, 0], portee: 0.02 },
  { id: 'nerf.d', base: 'nerf', cote: 'd', cat: 'nerf', segment: 'bras.d', centre: [-0.32, 1.2, 0], portee: 0.02 },
];
function modele() {
  const model = new Model({ quality: 'haute' });
  model.fromManifest({
    titre: 'essai', licence: 'CC BY-SA 4.0', attribution: 'essai', genere: '2026-01-01T00:00:00.000Z',
    segments: {
      thorax: { type: 'axe', origine: [0, 1.2, 0], axe: [0, 1, 0] },
      'bras.g': { type: 'axe', origine: [0.3, 1.3, 0], axe: [0, -1, 0] },
      'bras.d': { type: 'axe', origine: [-0.3, 1.3, 0], axe: [0, -1, 0] },
    },
    couches: ['squelette', 'visceres', 'nerveux'].map((id) => ({ id, structures: 1, haute: fichier(`${id}.glb`), legere: fichier(`${id}-legere.glb`) })),
    structures: PIECES.map((p) => ({ base: p.id, region: p.segment.split('.')[0], anglais: p.id, source: p.id, fichier: 0, triangles: [1, 1], min: p.centre.map((c) => c - p.portee), max: p.centre.map((c) => c + p.portee), ...p })),
  }, 'https://exemple.test/corps/', {}, {});
  return model;
}
const proche = (v, attendu, quoi) => attendu.forEach((a, i) => assert.ok(Math.abs(v.getComponent(i) - a) < 1e-9, `${quoi} : ${v.toArray().map((x) => x.toFixed(4))} au lieu de ${attendu}`));

test('assemblé, aucune pièce ne bouge', () => {
  const model = modele(); const x = new Exploder(model, SCHEMA_CORPS);
  for (const s of model.structures) proche(x.targetOf(s, 0), [0, 0, 0], s.id);
});

test('une pièce s’écarte de l’axe de son segment, du côté où elle se trouve, et le long de cet axe', () => {
  const model = modele(); const x = new Exploder(model, SCHEMA_CORPS);
  // os : 0,9 fois sa portée (4 cm) vers +X ; 0,4 fois sa hauteur sur l'axe (20 cm) ; le thorax monte de 8 cm
  proche(x.targetOf(model.get('os-thorax'), 1), [0.9 * 0.04, 0.4 * 0.2 + 0.08, 0], 'os du thorax');
  proche(x.targetOf(model.get('os-thorax'), 0.5), [0.9 * 0.04 / 2, (0.4 * 0.2 + 0.08) / 2, 0], 'à mi-course');
});

test('une pièce posée sur l’axe ne part dans aucune direction, mais suit son système', () => {
  const model = modele(); const x = new Exploder(model, SCHEMA_CORPS);
  // viscère : sort en bloc de 18 cm vers l'avant, et suit le thorax (8 cm vers le haut)
  proche(x.targetOf(model.get('viscere-axe'), 1), [0, 0.08, 0.18], 'viscère');
});

test('les membres s’écartent du tronc, chacun de son côté, et leurs nerfs sortent vers le dehors', () => {
  const model = modele(); const x = new Exploder(model, SCHEMA_CORPS);
  // bras : le segment part de 26 cm vers le dehors et de 2 cm vers le haut. Nerf : 0,35 fois sa portée (2 cm) à
  // l'écart de l'axe du bras, 0,1 fois sa hauteur sur l'axe (10 cm, axe vers le bas), puis 16 cm en bloc vers le
  // dehors et 20 cm vers l'arrière.
  const g = x.targetOf(model.get('nerf.g'), 1), d = x.targetOf(model.get('nerf.d'), 1);
  proche(g, [0.35 * 0.02 + 0.16 + 0.26, -0.1 * 0.1 + 0.02, -0.2], 'nerf gauche');
  proche(d, [-(0.35 * 0.02 + 0.16 + 0.26), -0.1 * 0.1 + 0.02, -0.2], 'nerf droit : le miroir du gauche');
});

test('un déplacement fait à la main s’ajoute à l’éclatement, et se retire', () => {
  const model = modele(); const x = new Exploder(model, SCHEMA_CORPS); const os = model.get('os-thorax');
  const sans = x.targetOf(os, 1).clone();
  x.setUser(os, { x: 0.1, y: 0, z: 0 });
  assert.equal(x.hasUser(os), true); assert.deepEqual(x.moved().map((s) => s.id), ['os-thorax']);
  proche(x.targetOf(os, 1), [sans.x + 0.1, sans.y, sans.z], 'avec le déplacement');
  proche(x.targetOf(os, 1, false), sans.toArray(), 'sans le compter');
  x.resetUser();
  assert.equal(x.hasUser(os), false); assert.deepEqual(x.moved(), []);
});

test('l’emprise des pièces retenues suit l’éclatement', () => {
  const model = modele(); const x = new Exploder(model, SCHEMA_CORPS);
  const nerfs = (s) => s.cat.id === 'nerf';
  assert.ok(Math.abs(x.boundsAt(0, nerfs).max.x - 0.34) < 1e-9);
  assert.ok(Math.abs(x.boundsAt(1, nerfs).max.x - (0.34 + 0.35 * 0.02 + 0.16 + 0.26)) < 1e-9);
  assert.equal(x.boundsAt(1, () => false).isEmpty(), true);
});

test('sans autre précision, la vue éclatée est celle du corps entier', () => {
  const model = modele(); const x = new Exploder(model);
  proche(x.targetOf(model.get('viscere-axe'), 1), [0, 0.08, 0.18], 'viscère');
});
