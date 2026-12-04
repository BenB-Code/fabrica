// Essais des petits outils de construction du DOM (js/ui/dom.js).
// Node n'a pas de document : on vérifie la règle de tri des enfants, et ce que
// reçoit un nœud qu'on regarnit, avec un nœud factice.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { enfants, garnir, majuscule } from '../js/ui/dom.js';

const noeud = (nom) => ({ nodeType: 1, nom });
const factice = () => ({ recu: null, replaceChildren(...a) { this.recu = a; } });

test('les enfants absents sont sautés : null, undefined et false', () => {
  const a = noeud('a');
  assert.deepEqual(enfants(null, a, undefined, false), [a]);
});

test('les tableaux sont aplatis, à toute profondeur, sans changer l’ordre', () => {
  const [a, b, c] = [noeud('a'), noeud('b'), noeud('c')];
  assert.deepEqual(enfants(a, [b, [c, null]], [[['texte']]]), [a, b, c, 'texte']);
});

test('ce qui n’est pas un nœud devient du texte, zéro compris', () => {
  assert.deepEqual(enfants(0, 12, 'mm'), ['0', '12', 'mm']);
});

test('garnir remplace le contenu d’un nœud selon la même règle', () => {
  const cible = factice(); const [a, b] = [noeud('a'), noeud('b')];
  const rendu = garnir(cible, a, null, [b, false], 3);
  assert.deepEqual(cible.recu, [a, b, '3']);
  assert.equal(rendu, cible);
});

test('garnir sans enfant vide le nœud', () => {
  const cible = factice();
  garnir(cible, null, []);
  assert.deepEqual(cible.recu, []);
});

test('un libellé prend une capitale à sa première lettre, accentuée ou non', () => {
  assert.equal(majuscule('français'), 'Français');
  assert.equal(majuscule('états-unis d’Amérique'), 'États-unis d’Amérique');
});

test('un libellé vide ou absent reste vide', () => {
  assert.equal(majuscule(''), '');
  assert.equal(majuscule(undefined), '');
});
