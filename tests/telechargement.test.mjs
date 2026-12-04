// Téléchargement des fichiers du modèle, et copie gardée chez le visiteur pour
// ne pas les recevoir de nouveau à chaque visite.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creerTelechargement } from '../js/telechargement.js';
import { ModelError } from '../js/erreurs.js';
import { fauxCaches } from './aides/faux-caches.mjs';

const A = 'https://exemple.test/corps/squelette.glb?v=aaaa', B = 'https://exemple.test/corps/squelette.glb?v=bbbb';
const CONTENU = Uint8Array.from({ length: 5000 }, (_, i) => i % 251);

/** Un serveur d'essai : sert CONTENU à toute adresse connue, et compte les demandes. */
function serveur({ connues = [A, B], statut = 200, panne = false, coupure = false } = {}) {
  const demandes = [];
  const fetch = async (adresse) => {
    demandes.push(String(adresse));
    if (panne) throw new TypeError('fetch failed');
    if (statut !== 200) return new Response('non', { status: statut });
    if (!connues.includes(String(adresse))) return new Response('introuvable', { status: 404 });
    if (coupure) return new Response(new ReadableStream({ start(c) { c.enqueue(CONTENU.slice(0, 1000)); c.error(new TypeError('connexion coupée')); } }), { headers: { 'Content-Length': String(CONTENU.length) } });
    // le corps arrive en plusieurs morceaux, comme sur le réseau
    const flux = new ReadableStream({ start(c) { for (let o = 0; o < CONTENU.length; o += 1024) c.enqueue(CONTENU.slice(o, o + 1024)); c.close(); } });
    return new Response(flux, { headers: { 'Content-Length': String(CONTENU.length) } });
  };
  return { fetch, demandes };
}
const octetsDe = (lu) => new Uint8Array(lu.octets);

test('sans copie locale, le fichier vient du réseau', async () => {
  const s = serveur(); const t = creerTelechargement({ fetch: s.fetch, caches: fauxCaches() });
  const lu = await t.lire(A);
  assert.equal(lu.source, 'reseau');
  assert.deepEqual(octetsDe(lu), CONTENU);
  assert.deepEqual(s.demandes, [A]);
});

test('un fichier gardé est relu sans réseau', async () => {
  const s = serveur(); const t = creerTelechargement({ fetch: s.fetch, caches: fauxCaches() });
  const premier = await t.lire(A);
  assert.equal(await t.garder(A, premier.octets), true);
  const second = await t.lire(A);
  assert.equal(second.source, 'cache');
  assert.deepEqual(octetsDe(second), CONTENU);
  assert.deepEqual(s.demandes, [A], 'une seule demande au serveur');
});

test('la copie locale survit à la session : une autre visite la retrouve', async () => {
  const s = serveur(); const caches = fauxCaches();
  const visite1 = creerTelechargement({ fetch: s.fetch, caches });
  await visite1.garder(A, (await visite1.lire(A)).octets);
  const visite2 = creerTelechargement({ fetch: s.fetch, caches });
  assert.equal(await visite2.contient(A), true);
  assert.equal((await visite2.lire(A)).source, 'cache');
  assert.deepEqual(s.demandes, [A]);
});

test('rien n’est gardé d’office : un fichier reçu n’est conservé qu’une fois reconnu bon', async () => {
  const s = serveur(); const t = creerTelechargement({ fetch: s.fetch, caches: fauxCaches() });
  await t.lire(A); await t.lire(A);
  assert.deepEqual(s.demandes, [A, A]);
  assert.equal(await t.contient(A), false);
});

test('on peut demander le réseau même si une copie locale existe', async () => {
  const s = serveur(); const t = creerTelechargement({ fetch: s.fetch, caches: fauxCaches() });
  await t.garder(A, (await t.lire(A)).octets);
  assert.equal((await t.lire(A, { local: false })).source, 'reseau');
  assert.deepEqual(s.demandes, [A, A]);
});

test('oublier une copie la fait redemander au serveur', async () => {
  const s = serveur(); const t = creerTelechargement({ fetch: s.fetch, caches: fauxCaches() });
  await t.garder(A, (await t.lire(A)).octets);
  await t.oublier(A);
  assert.equal(await t.contient(A), false);
  assert.equal((await t.lire(A)).source, 'reseau');
});

test('le ménage retire les copies des fichiers qui ne sont plus publiés', async () => {
  const s = serveur(); const t = creerTelechargement({ fetch: s.fetch, caches: fauxCaches() });
  await t.garder(A, (await t.lire(A)).octets); // ancienne version du fichier
  await t.garder(B, (await t.lire(B)).octets); // version publiée
  assert.equal(await t.purger([B]), 1);
  assert.equal(await t.contient(A), false);
  assert.equal(await t.contient(B), true);
});

test('le poids des copies locales se compte, et tout se vide d’un geste', async () => {
  const s = serveur(); const t = creerTelechargement({ fetch: s.fetch, caches: fauxCaches() });
  assert.deepEqual(await t.poids(), { fichiers: 0, octets: 0 });
  await t.garder(A, (await t.lire(A)).octets); await t.garder(B, (await t.lire(B)).octets);
  assert.deepEqual(await t.poids(), { fichiers: 2, octets: 2 * CONTENU.length });
  await t.vider();
  assert.deepEqual(await t.poids(), { fichiers: 0, octets: 0 });
  assert.equal((await t.lire(A)).source, 'reseau', 'après le vidage, le fichier revient du réseau');
});

test('sans stockage (navigation privée, page non sécurisée), tout passe par le réseau', async () => {
  const s = serveur(); const t = creerTelechargement({ fetch: s.fetch, caches: undefined });
  assert.equal(t.disponible, false);
  const lu = await t.lire(A);
  assert.equal(await t.garder(A, lu.octets), false);
  assert.equal(await t.contient(A), false);
  assert.equal(await t.purger([]), 0);
  assert.deepEqual(await t.poids(), { fichiers: 0, octets: 0 });
  await t.vider(); await t.oublier(A);
  assert.equal((await t.lire(A)).source, 'reseau');
});

test('un stockage qui refuse de s’ouvrir n’empêche pas de charger', async () => {
  const s = serveur(); const t = creerTelechargement({ fetch: s.fetch, caches: fauxCaches({ panne: 'ouverture' }) });
  const lu = await t.lire(A);
  assert.deepEqual(octetsDe(lu), CONTENU);
  assert.equal(await t.garder(A, lu.octets), false);
  assert.equal(await t.contient(A), false);
});

test('un stockage plein n’empêche pas de charger', async () => {
  const s = serveur(); const t = creerTelechargement({ fetch: s.fetch, caches: fauxCaches({ panne: 'ecriture' }) });
  const lu = await t.lire(A);
  assert.equal(await t.garder(A, lu.octets), false);
  assert.equal((await t.lire(A)).source, 'reseau');
});

test('le téléchargement annonce sa progression, jusqu’à la fin', async () => {
  const s = serveur(); const t = creerTelechargement({ fetch: s.fetch, caches: fauxCaches() }); const vus = [];
  await t.lire(A, { attendu: CONTENU.length, onProgress: (p) => vus.push(p) });
  assert.ok(vus.length >= 3, `${vus.length} annonces`);
  assert.deepEqual(vus, [...vus].sort((a, b) => a - b), 'progression croissante');
  assert.equal(vus.at(-1), 1);
});

test('une copie locale est annoncée d’un coup', async () => {
  const s = serveur(); const t = creerTelechargement({ fetch: s.fetch, caches: fauxCaches() }); const vus = [];
  await t.garder(A, (await t.lire(A)).octets);
  await t.lire(A, { attendu: CONTENU.length, onProgress: (p) => vus.push(p) });
  assert.deepEqual(vus, [1]);
});

test('un fichier introuvable est signalé comme absent', async () => {
  const s = serveur({ connues: [] }); const t = creerTelechargement({ fetch: s.fetch, caches: fauxCaches() });
  await assert.rejects(t.lire(A), (e) => e instanceof ModelError && e.code === 'absent');
});

test('un serveur injoignable, en erreur ou une connexion coupée sont des erreurs de réseau', async () => {
  for (const cas of [{ panne: true }, { statut: 503 }, { coupure: true }]) {
    const s = serveur(cas); const t = creerTelechargement({ fetch: s.fetch, caches: fauxCaches() });
    await assert.rejects(t.lire(A, { attendu: CONTENU.length }), (e) => e instanceof ModelError && e.code === 'reseau', JSON.stringify(cas));
  }
});

test('une erreur de réseau nomme le fichier demandé', async () => {
  for (const cas of [{ panne: true }, { statut: 503 }, { coupure: true }]) {
    const s = serveur(cas); const t = creerTelechargement({ fetch: s.fetch, caches: fauxCaches() });
    await assert.rejects(t.lire(A, { attendu: CONTENU.length }), (e) => e.detail.includes(A), JSON.stringify(cas));
  }
});
