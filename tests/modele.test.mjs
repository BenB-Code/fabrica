// Chargement du corps entier par le chemin réel de l'application : manifeste,
// fichiers de couches compressés, chargeur glTF de three.js.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { corpsMiniature } from './aides/corps-miniature.mjs';
import { ecartMax } from './aides/formes.mjs';
import { fauxCaches } from './aides/faux-caches.mjs';
import { loadBody, ModelError } from '../js/model.js';
import { creerTelechargement } from '../js/telechargement.js';
import { PAS } from '../js/grille.js';

const corps = corpsMiniature();
before(() => corps.installer());
after(() => corps.retirer());
beforeEach(() => { corps.requetes.length = 0; corps.adresses.length = 0; corps.pannes.clear(); });
const couche = (model, id) => model.couches.find((c) => c.id === id);

/** Attend qu'une condition devienne vraie ; renvoie faux si elle ne l'est pas devenue à temps. */
async function jusqua(condition, delai = 2000) {
  const t0 = Date.now();
  while (!condition()) { if (Date.now() - t0 > delai) return false; await new Promise((r) => setTimeout(r, 5)); }
  return true;
}

test('une couche compressée se charge à sa place, en mètres', async () => {
  const model = await loadBody(corps.dossier, { quality: 'haute' });
  await model.loadLayer('squelette');
  for (const source of corps.sources.squelette.haute) {
    const s = model.get(source.name); const p = s.mesh.geometry.getAttribute('position');
    assert.ok(s.charge, `${source.name} : géométrie en mémoire`);
    assert.ok(p.array instanceof Float32Array && !p.isInterleavedBufferAttribute, `${source.name} : positions en nombres à virgule`);
    assert.equal(p.count * 3, source.pos.length, `${source.name} : nombre de sommets`);
    assert.ok(ecartMax(p.array, source.pos) <= PAS / 2 + 1e-7, `${source.name} : écart de ${ecartMax(p.array, source.pos)} m`);
    assert.equal(s.mesh.geometry.index.count, source.idx.length, `${source.name} : nombre d’indices`);
  }
});

test('le second tissu d’une pièce devient une couleur par sommet', async () => {
  const model = await loadBody(corps.dossier, { quality: 'haute' });
  await model.loadLayer('squelette');
  const mixte = model.get('os-a'), simple = model.get('os-b');
  assert.ok(mixte.mesh.geometry.getAttribute('color'), 'os-a porte deux tissus');
  assert.equal(mixte.mat.teinte, true);
  assert.equal(simple.mesh.geometry.getAttribute('color'), undefined, 'os-b n’en porte qu’un');
  assert.equal(simple.mat.teinte, false);
});

// ------------------------------------------------------------------ finesses
// Chaque couche existe en deux finesses. À l'ouverture, l'application montre la
// légère, vite reçue, puis la remplace par la détaillée quand celle-ci arrive.

test('l’adresse d’un fichier porte l’empreinte de son contenu', async () => {
  const model = await loadBody(corps.dossier, { quality: 'haute' });
  await model.loadLayer('squelette');
  const attendue = `${corps.dossier}squelette.glb?v=${corps.manifeste.couches[0].haute.empreinte}`;
  assert.ok(corps.adresses.includes(attendue), `adresses demandées : ${corps.adresses.join(', ')}`);
});

test('au réglage « léger », une couche se charge en finesse légère', async () => {
  const model = await loadBody(corps.dossier, { quality: 'legere' });
  await model.loadLayer('squelette');
  assert.deepEqual(corps.requetes, ['manifeste.json', 'squelette-legere.glb']);
  assert.equal(model.get('os-a').triangles, corps.triangles('os-a', 'legere'));
});

test('au réglage « détaillé », on peut demander d’abord la finesse légère', async () => {
  const model = await loadBody(corps.dossier, { quality: 'haute' });
  await model.loadLayer('squelette', { variante: 'legere' });
  assert.deepEqual(corps.requetes, ['manifeste.json', 'squelette-legere.glb']);
  assert.equal(couche(model, 'squelette').variante, 'legere');
  assert.equal(model.get('os-a').triangles, corps.triangles('os-a', 'legere'));
});

test('la finesse détaillée remplace la légère, sans toucher à ce qui est affiché', async () => {
  const model = await loadBody(corps.dossier, { quality: 'haute' });
  await model.loadLayer('squelette', { variante: 'legere' });
  const a = model.get('os-a'), b = model.get('os-b');
  b.visible = false; // un choix de l'utilisateur, fait pendant que la suite se télécharge
  const ancienne = a.mesh.geometry; let liberee = false; ancienne.addEventListener('dispose', () => { liberee = true; });

  await model.loadLayer('squelette');

  assert.equal(couche(model, 'squelette').variante, 'haute');
  assert.notEqual(a.mesh.geometry, ancienne, 'nouvelle géométrie');
  assert.ok(liberee, 'l’ancienne géométrie est rendue au processeur graphique');
  assert.equal(a.triangles, corps.triangles('os-a', 'haute'));
  assert.equal(a.mesh.geometry.index.count / 3, corps.triangles('os-a', 'haute'));
  assert.equal(a.visible, true); assert.equal(b.visible, false);
  assert.equal(model.triangles, corps.triangles('os-a', 'haute') + corps.triangles('os-b', 'haute'), 'compte des triangles en mémoire');
});

test('une finesse déjà en mémoire n’est pas téléchargée de nouveau', async () => {
  const model = await loadBody(corps.dossier, { quality: 'haute' });
  await model.loadLayer('squelette');
  await model.loadLayer('squelette');
  await model.loadLayer('squelette', { variante: 'legere' }); // la détaillée est là : rien à faire
  assert.deepEqual(corps.requetes, ['manifeste.json', 'squelette.glb']);
  assert.equal(couche(model, 'squelette').variante, 'haute');
});

test('deux demandes simultanées ne font qu’un téléchargement', async () => {
  const model = await loadBody(corps.dossier, { quality: 'haute' });
  await Promise.all([model.loadLayer('squelette'), model.loadLayer('squelette')]);
  assert.deepEqual(corps.requetes, ['manifeste.json', 'squelette.glb']);
});

test('si la finesse détaillée n’arrive pas, la couche légère reste utilisable', async () => {
  const model = await loadBody(corps.dossier, { quality: 'haute' });
  await model.loadLayer('squelette', { variante: 'legere' });
  corps.pannes.add('squelette.glb');
  await assert.rejects(model.loadLayer('squelette'));
  const c = couche(model, 'squelette');
  assert.equal(c.etat, 'charge'); assert.equal(c.variante, 'legere');
  assert.ok(c.affinage?.erreur, 'l’échec est signalé à part, sans faire passer la couche pour absente');
  assert.equal(model.get('os-a').triangles, corps.triangles('os-a', 'legere'));

  corps.pannes.clear();
  await model.loadLayer('squelette'); // nouvel essai
  assert.equal(c.variante, 'haute'); assert.equal(c.affinage, null);
});

test('le panneau des couches suit le premier chargement, puis le remplacement', async () => {
  const model = await loadBody(corps.dossier, { quality: 'haute' });
  const c = couche(model, 'squelette'); const vus = [];
  const noter = () => vus.push(`${c.etat}${c.affinage ? '+affinage' : ''}`);
  assert.equal(c.etat, 'vide');
  await model.loadLayer('squelette', { variante: 'legere', onChange: noter });
  assert.equal(vus[0], 'chargement'); assert.equal(vus.at(-1), 'charge');
  vus.length = 0;
  await model.loadLayer('squelette', { onChange: noter });
  assert.equal(vus[0], 'charge+affinage', 'pendant le remplacement, la couche reste « chargée »');
  assert.ok(vus.every((v) => v.startsWith('charge')), vus.join(' '));
  assert.equal(vus.at(-1), 'charge');
});

test('après le remplacement, l’arbre de sélection est reconstruit sur la nouvelle géométrie', async () => {
  const model = await loadBody(corps.dossier, { quality: 'haute' });
  await model.loadLayer('squelette', { variante: 'legere' });
  await new Promise((fin) => model.buildAcceleration(fin));
  const a = model.get('os-a');
  assert.ok(a.mesh.geometry.boundsTree, 'arbre sur la géométrie légère');
  await model.loadLayer('squelette');
  assert.ok(await jusqua(() => !!a.mesh.geometry.boundsTree), 'arbre sur la géométrie détaillée');
});

// ------------------------------------------------------- copie chez le visiteur

const NOM_CACHE = 'fabrica-modeles-v1';
const visite = (caches, quality = 'haute') => loadBody(corps.dossier, { quality, telechargement: creerTelechargement({ fetch: corps.fetch, caches }) });
const adresseDe = (id, finesse) => { const f = corps.manifeste.couches.find((c) => c.id === id)[finesse]; return `${corps.dossier}${f.fichier}?v=${f.empreinte}`; };

test('une couche chargée est gardée chez le visiteur, et relue sans réseau à la visite suivante', async () => {
  const caches = fauxCaches();
  await (await visite(caches)).loadLayer('squelette');
  assert.deepEqual(corps.requetes, ['manifeste.json', 'squelette.glb']);

  corps.requetes.length = 0;
  const model = await visite(caches);
  await model.loadLayer('squelette');
  assert.deepEqual(corps.requetes, ['manifeste.json'], 'la géométrie ne repasse pas par le réseau');
  assert.equal(model.get('os-a').triangles, corps.triangles('os-a', 'haute'));
});

test('une copie locale abîmée est écartée, et le fichier redemandé au serveur', async () => {
  const caches = fauxCaches();
  await (await visite(caches)).loadLayer('squelette');
  const adresse = adresseDe('squelette', 'haute'); const entier = corps.fichiers.get('squelette.glb').length;
  assert.ok(await jusqua(() => caches.contenu(NOM_CACHE).has(adresse)), 'copie faite');
  const copie = caches.contenu(NOM_CACHE).get(adresse);
  copie.octets = copie.octets.slice(0, 300); // copie tronquée

  corps.requetes.length = 0;
  const model = await visite(caches);
  await model.loadLayer('squelette');
  assert.deepEqual(corps.requetes, ['manifeste.json', 'squelette.glb']);
  assert.equal(model.get('os-a').charge, true);
  assert.ok(await jusqua(() => caches.contenu(NOM_CACHE).get(adresse)?.octets.length === entier), 'la bonne copie remplace l’abîmée');
});

test('un fichier reçu incomplet n’est ni accepté ni gardé', async () => {
  const caches = fauxCaches(); const entier = corps.fichiers.get('squelette.glb');
  corps.fichiers.set('squelette.glb', entier.subarray(0, entier.length - 200));
  try {
    const model = await visite(caches);
    await assert.rejects(model.loadLayer('squelette'), (e) => e instanceof ModelError && e.code === 'invalide');
    assert.equal(caches.contenu(NOM_CACHE).size, 0);
  } finally { corps.fichiers.set('squelette.glb', entier); }
});

test('à l’ouverture, les copies de fichiers qui ne sont plus publiés sont jetées', async () => {
  const caches = fauxCaches(); const perimee = `${corps.dossier}squelette.glb?v=000000000000`;
  await creerTelechargement({ fetch: corps.fetch, caches }).garder(perimee, new Uint8Array(40).buffer);
  await (await visite(caches)).loadLayer('squelette');
  assert.ok(await jusqua(() => caches.contenu(NOM_CACHE).has(adresseDe('squelette', 'haute'))), 'copie de la version publiée');
  assert.deepEqual([...caches.contenu(NOM_CACHE).keys()], [adresseDe('squelette', 'haute')]);
});

test('ce qu’on peut montrer tout de suite : la finesse légère, sauf si la détaillée est déjà chez le visiteur', async () => {
  const caches = fauxCaches();
  const premiere = await visite(caches);
  assert.equal(await premiere.finesseImmediate(['squelette', 'muscles']), 'legere');
  await premiere.loadLayer('squelette'); await premiere.loadLayer('muscles');

  const suivante = await visite(caches);
  assert.equal(await suivante.finesseImmediate(['squelette', 'muscles']), 'haute');
  assert.equal(await (await visite(caches, 'legere')).finesseImmediate(['squelette']), 'legere', 'au réglage « léger », la finesse légère suffit');
});

test('une seule couche détaillée manquante suffit à commencer par la finesse légère', async () => {
  const caches = fauxCaches();
  await (await visite(caches)).loadLayer('squelette');
  assert.equal(await (await visite(caches)).finesseImmediate(['squelette', 'muscles']), 'legere');
});

// ------------------------------------------------------------------ ouverture

test('à la première visite, l’ouverture charge les couches en finesse légère et annonce leur poids', async () => {
  const model = await visite(fauxCaches());
  corps.requetes.length = 0; const vus = [];
  const bilan = await model.ouvrir(['squelette', 'muscles'], { onProgress: (p, octets) => vus.push([p, octets]) });
  const poids = corps.fichiers.get('squelette-legere.glb').length + corps.fichiers.get('muscles-legere.glb').length;
  assert.deepEqual(bilan, { finesse: 'legere', octets: poids });
  assert.deepEqual([...corps.requetes].sort(), ['muscles-legere.glb', 'squelette-legere.glb']);
  assert.deepEqual(model.couches.map((c) => `${c.id} ${c.variante}`), ['muscles legere', 'squelette legere']);
  assert.ok(vus.every(([, octets]) => octets === poids), 'le poids annoncé est celui des fichiers légers');
  const p = vus.map(([x]) => x);
  assert.equal(p[0], 0); assert.equal(p.at(-1), 1);
  assert.deepEqual(p, [...p].sort((a, b) => a - b), 'progression croissante');
});

test('quand le modèle détaillé est déjà chez le visiteur, l’ouverture le montre directement', async () => {
  const caches = fauxCaches();
  const premiere = await visite(caches);
  await premiere.ouvrir(['squelette', 'muscles']); await premiere.completer();
  assert.ok(await jusqua(() => ['muscles', 'squelette'].every((id) => caches.contenu(NOM_CACHE).has(adresseDe(id, 'haute')))), 'copies faites');

  corps.requetes.length = 0;
  const model = await visite(caches);
  const bilan = await model.ouvrir(['squelette', 'muscles']);
  assert.equal(bilan.finesse, 'haute');
  assert.equal(bilan.octets, corps.fichiers.get('squelette.glb').length + corps.fichiers.get('muscles.glb').length);
  assert.deepEqual(corps.requetes, ['manifeste.json'], 'aucune géométrie ne repasse par le réseau');
  assert.equal(model.incomplet().length, 0, 'rien à compléter');
});

test('l’ouverture ne charge que les couches demandées', async () => {
  const model = await visite(fauxCaches());
  await model.ouvrir(['squelette']);
  assert.equal(couche(model, 'squelette').etat, 'charge');
  assert.equal(couche(model, 'muscles').etat, 'vide');
});

test('si une couche manque à l’ouverture, l’erreur nomme son fichier', async () => {
  const model = await visite(fauxCaches());
  corps.pannes.add('muscles-legere.glb');
  await assert.rejects(model.ouvrir(['squelette', 'muscles']), (e) => e instanceof ModelError && e.code === 'reseau' && e.detail.includes('muscles-legere.glb'));
});

test('les couches absentes sont celles dont rien n’est encore en mémoire', async () => {
  const model = await loadBody(corps.dossier, { quality: 'haute' });
  assert.deepEqual(model.absentes().map((c) => c.id), ['muscles', 'squelette']);
  await model.loadLayer('squelette', { variante: 'legere' });
  assert.deepEqual(model.absentes().map((c) => c.id), ['muscles'], 'une couche en version légère est déjà là');
  corps.pannes.add('muscles.glb');
  await assert.rejects(model.loadLayer('muscles'));
  assert.deepEqual(model.absentes().map((c) => c.id), ['muscles'], 'une couche en erreur reste à charger');
  corps.pannes.clear();
  await model.ouvrir(model.absentes().map((c) => c.id));
  assert.deepEqual(model.absentes(), []);
});

// -------------------------------------------------------------- modèle complet

test('compléter le modèle remplace, l’une après l’autre, les couches légères en mémoire', async () => {
  const model = await loadBody(corps.dossier, { quality: 'haute' });
  await model.loadLayer('squelette', { variante: 'legere' }); await model.loadLayer('muscles', { variante: 'legere' });
  corps.requetes.length = 0; const vus = [];
  const bilan = await model.completer({ onProgress: (p) => vus.push(p) });
  assert.deepEqual(corps.requetes, ['muscles.glb', 'squelette.glb'], 'dans l’ordre des couches, de la surface vers la profondeur');
  assert.deepEqual(bilan, { faites: ['muscles', 'squelette'], echecs: [] });
  assert.deepEqual(model.couches.map((c) => `${c.id} ${c.variante}`), ['muscles haute', 'squelette haute']);
  assert.deepEqual(vus, [...vus].sort((a, b) => a - b), 'progression croissante');
  assert.equal(vus.at(-1), 1);
});

test('compléter le modèle ne charge pas les couches que l’on n’a pas ouvertes', async () => {
  const model = await loadBody(corps.dossier, { quality: 'haute' });
  await model.loadLayer('squelette', { variante: 'legere' });
  corps.requetes.length = 0;
  assert.deepEqual(await model.completer(), { faites: ['squelette'], echecs: [] });
  assert.deepEqual(corps.requetes, ['squelette.glb']);
  assert.equal(couche(model, 'muscles').etat, 'vide');
});

test('l’échec d’une couche n’empêche pas de compléter les autres', async () => {
  const model = await loadBody(corps.dossier, { quality: 'haute' });
  await model.loadLayer('squelette', { variante: 'legere' }); await model.loadLayer('muscles', { variante: 'legere' });
  corps.pannes.add('muscles.glb');
  assert.deepEqual(await model.completer(), { faites: ['squelette'], echecs: ['muscles'] });
  assert.equal(model.incomplet().map((c) => c.id).join(), 'muscles');
  corps.pannes.clear();
  assert.deepEqual(await model.completer(), { faites: ['muscles'], echecs: [] });
  assert.equal(model.incomplet().length, 0);
});

test('au réglage « léger », il n’y a rien à compléter', async () => {
  const model = await loadBody(corps.dossier, { quality: 'legere' });
  await model.loadLayer('squelette');
  assert.equal(model.incomplet().length, 0);
  assert.deepEqual(await model.completer(), { faites: [], echecs: [] });
});

test('si le premier chargement échoue, la couche est en erreur et se recharge au nouvel essai', async () => {
  const model = await loadBody(corps.dossier, { quality: 'haute' });
  corps.pannes.add('squelette.glb');
  await assert.rejects(model.loadLayer('squelette'));
  const c = couche(model, 'squelette');
  assert.equal(c.etat, 'erreur'); assert.equal(model.get('os-a').charge, false);
  corps.pannes.clear();
  await model.loadLayer('squelette');
  assert.equal(c.etat, 'charge'); assert.equal(model.get('os-a').charge, true);
});
