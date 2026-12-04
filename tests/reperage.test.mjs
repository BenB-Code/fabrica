// Repérage du mode « Localiser une douleur » : ce qui se trouve autour du point
// touché sur le modèle. C'est une mesure géométrique, rien de plus.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { corpsMiniature } from './aides/corps-miniature.mjs';
import { loadBody } from '../js/model.js';
import { voisinage, ancrage, premierPlan, regionCutanee, estEnveloppe, opacite, lieu, douleurADistance, lointain } from '../js/reperage.js';

// os-a : sphère de 8 cm de rayon centrée en (0 ; 1,6 ; 0). os-b : 5 cm, en (0,2 ; 1,2 ; 0,05).
// muscle-a.d : 6 cm, en (−0,2 ; 1 ; 0). peau-a.d : plage de peau devant os-a.
const corps = corpsMiniature({ peau: true });
before(() => corps.installer());
after(() => corps.retirer());

/** Le corps miniature en mémoire, avec ou sans arbres de sélection, avec ou sans certaines couches. */
async function charge({ arbres = true, sauf = [] } = {}) {
  const model = await loadBody(corps.dossier, { quality: 'haute' });
  for (const c of model.couches) if (!sauf.includes(c.id)) await model.loadLayer(c.id);
  if (arbres) for (const s of model.structures) if (s.charge) s.mesh.geometry.computeBoundsTree();
  return model;
}
const P = (x, y, z) => new THREE.Vector3(x, y, z);
const ids = (liste) => liste.map((v) => v.s.id);
const DEVANT_OS_A = P(0, 1.6, 0.13); // sur la peau, 5 cm en avant de la surface de os-a
const FACETTE = 0.004;               // les sphères d'essai sont à facettes : leur surface passe jusqu'à 3 mm sous la sphère idéale

test('les structures situées dans le rayon sont listées, de la plus proche à la plus lointaine', async () => {
  const model = await charge();
  const liste = voisinage(model.structures, P(0.1, 1.4, 0.02), 0.2);
  assert.deepEqual(ids(liste), ['os-a', 'os-b']);
  assert.ok(liste[0].d < liste[1].d);
});

test('la distance est mesurée jusqu’à la surface de la structure', async () => {
  const model = await charge();
  const [voisin] = voisinage(model.structures, DEVANT_OS_A, 0.06);
  assert.equal(voisin.s.id, 'os-a');
  assert.ok(voisin.d >= 0.05 - 1e-6 && voisin.d <= 0.05 + FACETTE, `distance de ${voisin.d} m`);
});

test('au-delà du rayon, rien n’est listé', async () => {
  const model = await charge();
  assert.deepEqual(ids(voisinage(model.structures, DEVANT_OS_A, 0.04)), []);
});

test('une nappe dont la boîte englobante est proche mais la surface lointaine n’est pas listée', () => {
  // un triangle étiré le long d'une diagonale : le coin opposé de sa boîte englobante est à 14 cm de lui
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.2, 0.2, 0, 0.2, 0.2, 0.01], 3));
  g.computeBoundingBox(); g.computeBoundsTree();
  const nappe = { id: 'nappe', cat: { id: 'muscle' }, charge: true, home: { box: g.boundingBox.clone() }, mesh: { geometry: g } };
  const coin = P(0.2, 0, 0);
  assert.deepEqual(ids(voisinage([nappe], coin, 0.05)), [], 'à 14 cm, elle est hors d’un rayon de 5 cm');
  const [voisin] = voisinage([nappe], coin, 0.15);
  assert.ok(Math.abs(voisin.d - Math.hypot(0.1, 0.1)) < 1e-6, `distance de ${voisin.d} m`);
});

test('la peau n’est jamais listée : elle sert à toucher, pas à décrire', async () => {
  const model = await charge();
  assert.ok(model.get('peau-a.d').charge);
  assert.deepEqual(ids(voisinage(model.structures, DEVANT_OS_A, 0.06)), ['os-a']);
});

test('une structure dont la couche n’est pas en mémoire est ignorée', async () => {
  const model = await charge({ sauf: ['squelette'] });
  assert.deepEqual(ids(voisinage(model.structures, DEVANT_OS_A, 0.06)), []);
});

test('sans arbre de sélection, la structure reste listée, à une distance estimée sur ses sommets', async () => {
  const exact = voisinage((await charge()).structures, DEVANT_OS_A, 0.1)[0].d;
  const [voisin] = voisinage((await charge({ arbres: false })).structures, DEVANT_OS_A, 0.1);
  assert.equal(voisin.s.id, 'os-a');
  assert.ok(voisin.d >= exact - 1e-6 && voisin.d <= exact + 0.03, `estimation de ${voisin.d} m pour ${exact} m`);
});

// -------------------------------------------------------------------- ancrage
// Le modèle n’a ni graisse ni tissu sous-cutané : sa peau flotte par endroits à
// plusieurs centimètres de la première structure. Le rayon se compte donc depuis
// cette première structure, pas depuis la peau.

test('l’ancrage est le point de la structure la plus proche du point touché', async () => {
  const model = await charge();
  const a = ancrage(model.structures, DEVANT_OS_A);
  assert.equal(a.s.id, 'os-a');
  assert.ok(a.profondeur >= 0.05 - 1e-6 && a.profondeur <= 0.05 + FACETTE, `profondeur de ${a.profondeur} m`);
  assert.ok(a.point.distanceTo(P(0, 1.6, 0.08)) <= 0.012, `ancrage en ${a.point.toArray()}`);
  assert.ok(Math.abs(a.point.distanceTo(DEVANT_OS_A) - a.profondeur) < 1e-9, 'la profondeur est la distance du point touché à l’ancrage');
});

test('la peau ne sert jamais d’ancrage, même au contact du point touché', async () => {
  const model = await charge();
  assert.ok(model.get('peau-a.d').charge);
  assert.notEqual(ancrage(model.structures, DEVANT_OS_A).s.cat.id, 'peau');
});

test('sans structure à portée, le point touché reste le centre du repérage', async () => {
  const model = await charge();
  const a = ancrage(model.structures, DEVANT_OS_A, 0.04);
  assert.equal(a.s, null);
  assert.equal(a.profondeur, 0);
  assert.deepEqual(a.point.toArray(), DEVANT_OS_A.toArray());
  assert.notEqual(a.point, DEVANT_OS_A, 'le point rendu est une copie');
});

test('une structure dont la couche n’est pas en mémoire ne sert pas d’ancrage', async () => {
  const model = await charge({ sauf: ['squelette'] });
  assert.equal(ancrage(model.structures, DEVANT_OS_A).s, null);
});

test('sans arbre de sélection, l’ancrage est le sommet le plus proche', async () => {
  const model = await charge({ arbres: false });
  const a = ancrage(model.structures, DEVANT_OS_A);
  assert.equal(a.s.id, 'os-a');
  assert.ok(a.point.distanceTo(P(0, 1.6, 0.08)) <= 0.03, `ancrage en ${a.point.toArray()}`);
});

test('depuis l’ancrage, une structure à 5 cm sous la peau se liste avec un rayon de 1 cm', async () => {
  const model = await charge();
  assert.deepEqual(ids(voisinage(model.structures, DEVANT_OS_A, 0.01)), [], 'depuis la peau, rien');
  const liste = voisinage(model.structures, ancrage(model.structures, DEVANT_OS_A).point, 0.01);
  assert.deepEqual(ids(liste), ['os-a']);
  assert.ok(liste[0].d < 0.0015, 'la première structure est au contact');
});

test('le point touché est celui du premier plan, même quand un reclic a fait descendre la sélection', () => {
  const peau = { id: 'peau-a.d' }, muscle = { id: 'muscle-a.d' };
  const pile = [{ structure: peau, point: P(0, 0, 2) }, { structure: muscle, point: P(0, 0, 1) }];
  const reclic = { structure: muscle, point: P(0, 0, 1), stack: pile };
  assert.equal(premierPlan(reclic).structure, peau);
  assert.deepEqual(premierPlan(reclic).point.toArray(), [0, 0, 2]);
});

test('sans empilement sous le clic, le point touché est celui du clic', () => {
  const muscle = { id: 'muscle-a.d' };
  const clic = { structure: muscle, point: P(0, 0, 1), stack: [] };
  assert.equal(premierPlan(clic), clic);
  const vide = { structure: null, point: null, stack: [] };
  assert.equal(premierPlan(vide).structure, null);
});

// --------------------------------------------------------------------- région

test('la région est la plage de peau que l’on a touchée', async () => {
  const model = await charge(); const peau = model.inCategory('peau');
  assert.equal(regionCutanee(peau, DEVANT_OS_A, model.get('peau-a.d')).id, 'peau-a.d');
});

test('si l’on touche autre chose que la peau, la région est la plage de peau la plus proche', async () => {
  const model = await charge(); const peau = model.inCategory('peau');
  assert.equal(regionCutanee(peau, P(0, 1.6, 0.085), model.get('os-a')).id, 'peau-a.d');
  assert.equal(regionCutanee(peau, P(0.2, 1.2, 0.09), model.get('os-b')).id, 'peau-b.g');
});

test('loin de toute peau, le point n’a pas de région', async () => {
  const model = await charge(); const peau = model.inCategory('peau');
  assert.equal(regionCutanee(peau, P(-0.2, 1.0, 0), model.get('muscle-a.d')), null);
});

test('une enveloppe est une nappe qui entoure toute une région : fascia ouvert, ou séreuse', () => {
  const fascia = { id: 'fascia' }, sereuse = { id: 'sereuse', discret: true }, muscle = { id: 'muscle' };
  assert.equal(estEnveloppe({ cat: fascia, mat: { ouvert: true } }), true, 'fascia en nappe');
  assert.equal(estEnveloppe({ cat: fascia, mat: { ouvert: false } }), false, 'rétinaculum : une bande fermée');
  assert.equal(estEnveloppe({ cat: sereuse, mat: { ouvert: false } }), true, 'séreuse');
  assert.equal(estEnveloppe({ cat: muscle, mat: { ouvert: true } }), false, 'un muscle en nappe reste un muscle');
});

// ------------------------------------------------------------------ affichage
// Ce que le mode montre : la peau pour toucher, puis les voisines du point en
// clair et le reste en retrait. Des structures factices suffisent ici.

const CATS = {
  peau: { id: 'peau', opacite: 0.55 }, os: { id: 'os', opacite: 1 }, bourse: { id: 'bourse', opacite: 0.7 },
  fascia: { id: 'fascia', opacite: 0.8 }, sereuse: { id: 'sereuse', opacite: 0.32, discret: true },
};
const piece = (id, cat, { visible = true, ouvert = false } = {}) => ({ id, cat: CATS[cat], visible, mat: { ouvert } });
const zone = (...voisines) => ({ ids: new Set(voisines.map((s) => s.id)) });

test('avant de toucher, la peau est opaque et le reste garde son affichage habituel', () => {
  assert.equal(opacite(piece('p', 'peau', { visible: false })), 1, 'la peau se montre même si sa couche est éteinte');
  assert.equal(opacite(piece('o', 'os')), undefined);
});

test('une fois le point choisi, la peau s’efface et les voisines ressortent', () => {
  const os = piece('o', 'os'), bourse = piece('b', 'bourse'), loin = piece('l', 'os'), eteinte = piece('e', 'os', { visible: false });
  const z = { zone: zone(os, bourse) };
  assert.equal(opacite(piece('p', 'peau'), z), 0.13);
  assert.equal(opacite(os, z), 1);
  assert.equal(opacite(bourse, z), 0.85, 'un tissu translucide est renforcé pour se lire');
  assert.equal(opacite(loin, z), 0.1, 'le reste de ce qui est affiché reste en retrait, comme contexte');
  assert.equal(opacite(eteinte, z), 0, 'ce qui était éteint le reste');
});

test('une voisine s’affiche même si sa couche était éteinte', () => {
  const nerf = piece('n', 'os', { visible: false });
  assert.equal(opacite(nerf, { zone: zone(nerf) }), 1);
});

test('une enveloppe voisine reste translucide, sinon elle cacherait tout le reste', () => {
  const nappe = piece('f', 'fascia', { ouvert: true }), plevre = piece('s', 'sereuse'), bande = piece('r', 'fascia');
  const z = { zone: zone(nappe, plevre, bande) };
  assert.equal(opacite(nappe, z), 0.16);
  assert.equal(opacite(plevre, z), 0.16);
  assert.equal(opacite(bande, z), 0.85, 'un rétinaculum est une bande : il se montre comme les autres voisines');
  assert.equal(opacite(piece('g', 'fascia', { ouvert: true }), z), 0, 'une enveloppe hors du rayon disparaît');
});

test('quand une fiche est ouverte depuis la liste, sa structure est seule en clair', () => {
  const os = piece('o', 'os'), autre = piece('a', 'os'), loin = piece('l', 'os'), eteinte = piece('e', 'os', { visible: false }), nappe = piece('f', 'fascia', { ouvert: true });
  const etat = { zone: zone(os, autre, nappe), fiche: os };
  assert.equal(opacite(os, etat), 1);
  assert.equal(opacite(autre, etat), 0.2, 'les autres voisines restent devinables');
  assert.equal(opacite(piece('p', 'peau'), etat), 0.07);
  assert.equal(opacite(loin, etat), 0.08);
  assert.equal(opacite(eteinte, etat), 0);
  assert.equal(opacite(nappe, { ...etat, fiche: nappe }), 0.8, 'une enveloppe dont on lit la fiche se montre à l’opacité de son tissu');
});

// --------------------------------------------------------------------- textes

test('le point est situé dans la région de sa plage de peau, sinon dans celle de la structure la plus proche', () => {
  const thorax = { id: 'thorax', nom: 'Thorax' }, bras = { id: 'bras', nom: 'Bras' };
  assert.equal(lieu({ region: thorax }, [{ s: { region: bras }, d: 0.01 }]), thorax);
  assert.equal(lieu(null, [{ s: { region: bras }, d: 0.01 }, { s: { region: thorax }, d: 0.02 }]), bras);
  assert.equal(lieu(null, []), null);
});

test('la tête, le cou et le tronc sont les régions où une douleur se ressent souvent loin de sa cause', () => {
  for (const id of ['tete', 'cou', 'thorax', 'abdomen', 'bassin', 'dos']) assert.equal(douleurADistance({ id }), true, id);
  for (const id of ['epaule', 'bras', 'avant-bras', 'main', 'cuisse', 'jambe', 'pied']) assert.equal(douleurADistance({ id }), false, id);
  assert.equal(douleurADistance(null), false);
});

test('une distance se dit en clair : au contact, en millimètres, puis en centimètres', () => {
  assert.equal(lointain(0), 'au contact');
  assert.equal(lointain(0.001), 'au contact');
  assert.equal(lointain(0.004), 'à 4 mm');
  assert.equal(lointain(0.0096), 'à 1,0 cm', 'pas de « 10 mm »');
  assert.equal(lointain(0.0314), 'à 3,1 cm');
});
