// Registre des structures masquées à la main.   npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creerMasquage } from '../js/masquage.js';

/** Un petit corps : une couche de muscles allumée, une couche de viscères éteinte. */
function corps() {
  const piece = (id, couche, visible) => ({ id, couche, visible });
  const muscles = ['biceps', 'triceps', 'deltoide'].map((id) => piece(id, 'muscles', true));
  const visceres = ['foie', 'rate'].map((id) => piece(id, 'visceres', false));
  const registre = creerMasquage([{ id: 'muscles', structures: muscles }, { id: 'visceres', structures: visceres }]);
  /** Ce que fait l'application : elle change la visibilité, puis tient le registre au courant. */
  const masquer = (liste) => { for (const s of liste) s.visible = false; registre.masquer(liste); };
  const afficher = (liste) => { for (const s of liste) s.visible = true; registre.oublier(liste); };
  const eteindre = (liste) => { for (const s of liste) s.visible = false; registre.oublier(liste); };
  const ids = () => registre.liste().map((s) => s.id);
  return { muscles, visceres, registre, masquer, afficher, eteindre, ids };
}

test('une structure masquée à la main est listée', () => {
  const c = corps();
  c.masquer([c.muscles[0]]);
  assert.deepEqual(c.ids(), ['biceps']);
});

test('réafficher une structure la retire de la liste', () => {
  const c = corps();
  c.masquer([c.muscles[0], c.muscles[1]]);
  c.afficher([c.muscles[0]]);
  assert.deepEqual(c.ids(), ['triceps']);
});

test('éteindre la couche entière ne laisse rien de « masqué à la main »', () => {
  const c = corps();
  c.masquer([c.muscles[0]]);
  c.eteindre(c.muscles);
  assert.deepEqual(c.ids(), []);
  c.afficher(c.muscles); // la couche rallumée revient entière
  assert.deepEqual(c.ids(), []);
});

test('afficher une seule structure d’une couche éteinte ne fait pas du reste des structures masquées', () => {
  const c = corps();
  c.afficher([c.visceres[0]]);
  assert.deepEqual(c.ids(), []);
});

test('masquer la dernière structure visible d’une couche revient à l’éteindre', () => {
  const c = corps();
  for (const s of c.muscles) c.masquer([s]);
  assert.deepEqual(c.ids(), []);
});

test('annuler rend le dernier masquage, puis le précédent', () => {
  const c = corps();
  c.masquer([c.muscles[0]]);
  c.masquer([c.muscles[1]]);
  assert.deepEqual(c.registre.annuler().map((s) => s.id), ['triceps']);
  assert.deepEqual(c.registre.annuler().map((s) => s.id), ['biceps']);
  assert.equal(c.registre.annuler(), null);
});

test('annuler ignore ce qui a déjà été réaffiché autrement', () => {
  const c = corps();
  c.masquer([c.muscles[0]]);
  c.masquer([c.muscles[1]]);
  c.afficher([c.muscles[1]]);
  assert.deepEqual(c.registre.annuler().map((s) => s.id), ['biceps']);
});

test('sans couches (un modèle d’un seul tenant), tout masquage à la main est listé', () => {
  const a = { id: 'a', couche: null, visible: true }, b = { id: 'b', couche: null, visible: true };
  const registre = creerMasquage([]);
  a.visible = false; registre.masquer([a]);
  assert.deepEqual(registre.liste().map((s) => s.id), ['a']);
  b.visible = false; registre.masquer([b]);
  assert.deepEqual(registre.liste().map((s) => s.id), ['a', 'b']);
});
