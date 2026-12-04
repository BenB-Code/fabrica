// Complétion du modèle : ce que le témoin de la scène doit montrer pendant que
// la finesse détaillée remplace, en arrière-plan, la finesse légère de l'ouverture.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { corpsMiniature } from './aides/corps-miniature.mjs';
import { loadBody } from '../js/model.js';
import { creerCompletion } from '../js/completion.js';

const corps = corpsMiniature();
before(() => corps.installer());
after(() => corps.retirer());
beforeEach(() => { corps.requetes.length = 0; corps.pannes.clear(); });

/** Un modèle ouvert comme à une première visite : ses deux couches en mémoire. */
async function ouvert(quality = 'haute') {
  const model = await loadBody(corps.dossier, { quality });
  await model.ouvrir(['squelette', 'muscles']);
  corps.requetes.length = 0;
  return model;
}
/** Une complétion dont on note chaque état annoncé. */
function suivie(model) {
  const etats = [], couches = [];
  const completion = creerCompletion(model, { onEtat: (e) => etats.push(e), onChange: (c) => couches.push(`${c.id} ${c.variante}`) });
  return { completion, etats, couches, phases: () => etats.map((e) => e.phase).filter((p, i, a) => p !== a[i - 1]) };
}

test('avant d’être lancée, la complétion est au repos', async () => {
  const { completion, etats } = suivie(await ouvert());
  assert.deepEqual(completion.etat, { phase: 'repos', progres: 0, echecs: [] });
  assert.equal(etats.length, 0);
});

test('la complétion annonce son avancement, puis que le modèle est complet', async () => {
  const model = await ouvert(); const { completion, etats, phases } = suivie(model);
  const fin = await completion.lancer();
  assert.deepEqual(phases(), ['cours', 'complet']);
  assert.deepEqual(etats[0], { phase: 'cours', progres: 0, echecs: [] });
  const progres = etats.filter((e) => e.phase === 'cours').map((e) => e.progres);
  assert.deepEqual(progres, [...progres].sort((a, b) => a - b), 'avancement croissant');
  assert.ok(progres.some((p) => p > 0 && p < 1), 'des étapes intermédiaires sont annoncées');
  assert.deepEqual(fin, { phase: 'complet', progres: 1, echecs: [] });
  assert.deepEqual(completion.etat, fin);
  assert.equal(model.incomplet().length, 0);
});

test('chaque couche remplacée est signalée, pour redessiner la scène et le panneau des couches', async () => {
  const { completion, couches } = suivie(await ouvert());
  await completion.lancer();
  assert.ok(couches.includes('muscles haute') && couches.includes('squelette haute'), couches.join(', '));
});

test('quand il n’y a rien à compléter, rien n’est annoncé', async () => {
  const { completion, etats } = suivie(await ouvert('legere'));
  const fin = await completion.lancer();
  assert.equal(fin.phase, 'repos');
  assert.equal(etats.length, 0, 'le témoin ne s’allume pas pour rien');
  assert.deepEqual(corps.requetes, []);
});

test('une couche qui n’arrive pas laisse la complétion « incomplète », en nommant la couche', async () => {
  const model = await ouvert(); const { completion, phases } = suivie(model);
  corps.pannes.add('muscles.glb');
  const fin = await completion.lancer();
  assert.deepEqual(phases(), ['cours', 'incomplet']);
  assert.deepEqual(fin.echecs, ['muscles']);
  assert.equal(model.get('muscle-a.d').charge, true, 'la couche légère reste en mémoire');
});

test('relancer ne reprend que les couches restées légères', async () => {
  const { completion, phases } = suivie(await ouvert());
  corps.pannes.add('muscles.glb');
  await completion.lancer();
  corps.pannes.clear(); corps.requetes.length = 0;
  const fin = await completion.lancer();
  assert.deepEqual(corps.requetes, ['muscles.glb']);
  assert.deepEqual(fin, { phase: 'complet', progres: 1, echecs: [] });
  assert.deepEqual(phases(), ['cours', 'incomplet', 'cours', 'complet']);
});

test('deux lancements simultanés ne font qu’une complétion', async () => {
  const { completion, etats } = suivie(await ouvert());
  await Promise.all([completion.lancer(), completion.lancer()]);
  assert.deepEqual([...corps.requetes].sort(), ['muscles.glb', 'squelette.glb']);
  assert.equal(etats.filter((e) => e.phase === 'complet').length, 1, 'une seule annonce de fin');
  assert.equal(etats.filter((e) => e.phase === 'cours' && e.progres === 0).length, 1, 'un seul départ');
});

test('une couche ouverte en léger après coup relance la complétion', async () => {
  const model = await loadBody(corps.dossier, { quality: 'haute' });
  await model.ouvrir(['squelette']);
  const { completion, phases } = suivie(model);
  await completion.lancer();
  await model.loadLayer('muscles', { variante: 'legere' });
  corps.requetes.length = 0;
  const fin = await completion.lancer();
  assert.deepEqual(corps.requetes, ['muscles.glb']);
  assert.equal(fin.phase, 'complet');
  assert.deepEqual(phases(), ['cours', 'complet', 'cours', 'complet']);
});
