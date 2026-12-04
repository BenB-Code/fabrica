// Dépouillement d'une réponse de l'API de Wikipédia (tools/lib/wikipedia.mjs).
// « npm run check:wiki » s'en sert pour savoir si les articles cités existent :
// ceux des fiches, et ceux vers lesquels mènent les liens des structures sans fiche.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LOT, ECART_MS, adresseRequete, depouiller, delaiAvantReprise } from '../tools/lib/wikipedia.mjs';

/** Réponse telle que l'API la rend : pages indexées par numéro, les absentes sous un numéro négatif. */
const reponse = ({ pages = [], normalized, redirects } = {}) => ({
  batchcomplete: '',
  query: { ...(normalized && { normalized }), ...(redirects && { redirects }), pages: Object.fromEntries(pages.map((p, i) => [p.pageid ?? -(i + 1), p])) },
});

test('un article qui existe n’est ni absent ni redirigé', () => {
  const r = depouiller(['Humérus'], reponse({ pages: [{ pageid: 12, ns: 0, title: 'Humérus' }] }));
  assert.deepEqual(r, { absents: [], rediriges: [] });
});

test('un article que Wikipédia ne connaît pas est absent', () => {
  const r = depouiller(['Os imaginaire'], reponse({ pages: [{ ns: 0, title: 'Os imaginaire', missing: '' }] }));
  assert.deepEqual(r.absents, ['Os imaginaire']);
});

test('un titre redirigé est suivi jusqu’à l’article, et signalé', () => {
  const r = depouiller(['Vomer bone'], reponse({ redirects: [{ from: 'Vomer bone', to: 'Vomer' }], pages: [{ pageid: 5, ns: 0, title: 'Vomer' }] }));
  assert.deepEqual(r, { absents: [], rediriges: [['Vomer bone', 'Vomer']] });
});

test('une simple remise en forme du titre n’est pas une redirection', () => {
  const r = depouiller(['rib cage'], reponse({ normalized: [{ from: 'rib cage', to: 'Rib cage' }], pages: [{ pageid: 7, ns: 0, title: 'Rib cage' }] }));
  assert.deepEqual(r, { absents: [], rediriges: [] });
});

test('remise en forme puis redirection : le titre demandé est suivi de bout en bout', () => {
  const r = depouiller(['biceps'], reponse({ normalized: [{ from: 'biceps', to: 'Biceps' }], redirects: [{ from: 'Biceps', to: 'Biceps brachii' }], pages: [{ pageid: 9, ns: 0, title: 'Biceps brachii' }] }));
  assert.deepEqual(r, { absents: [], rediriges: [['biceps', 'Biceps brachii']] });
});

test('une redirection vers un article absent laisse le titre absent', () => {
  const r = depouiller(['Ancien nom'], reponse({ redirects: [{ from: 'Ancien nom', to: 'Nouveau nom' }], pages: [{ ns: 0, title: 'Nouveau nom', missing: '' }] }));
  assert.deepEqual(r.absents, ['Ancien nom']);
});

test('un titre que l’API refuse, ou dont elle ne dit rien, est absent', () => {
  const r = depouiller(['Titre [refusé]', 'Oublié'], reponse({ pages: [{ title: 'Titre [refusé]', invalidreason: 'caractère interdit', invalid: '' }] }));
  assert.deepEqual(r.absents, ['Titre [refusé]', 'Oublié']);
});

test('chaque titre d’un lot est jugé pour lui-même', () => {
  const r = depouiller(['Humérus', 'Os imaginaire', 'Vomer bone'], reponse({
    redirects: [{ from: 'Vomer bone', to: 'Vomer' }],
    pages: [{ pageid: 12, ns: 0, title: 'Humérus' }, { ns: 0, title: 'Os imaginaire', missing: '' }, { pageid: 5, ns: 0, title: 'Vomer' }],
  }));
  assert.deepEqual(r, { absents: ['Os imaginaire'], rediriges: [['Vomer bone', 'Vomer']] });
});

test('une réponse sans résultat rend tous les titres absents, sans erreur', () => {
  assert.deepEqual(depouiller(['Humérus'], {}).absents, ['Humérus']);
  assert.deepEqual(depouiller(['Humérus'], { query: {} }).absents, ['Humérus']);
});

test('la requête porte les titres du lot, séparés et codés, sur le site demandé', () => {
  const u = new URL(adresseRequete('en.wikipedia.org', ['Rib cage', 'Atrium (heart)']));
  assert.equal(u.origin, 'https://en.wikipedia.org');
  assert.equal(u.pathname, '/w/api.php');
  assert.equal(u.searchParams.get('action'), 'query');
  assert.equal(u.searchParams.get('redirects'), '1', 'les redirections sont suivies');
  assert.equal(u.searchParams.get('titles'), 'Rib cage|Atrium (heart)');
});

test('la requête ne part que vers un site de Wikipédia', () => {
  assert.throws(() => adresseRequete('exemple.net', ['Humérus']));
  assert.throws(() => adresseRequete('fr.wikipedia.org.exemple.net', ['Humérus']));
});

// ------------------------------------------------------------------- cadence
// Wikimedia limite un client qui ne s’identifie pas à dix requêtes par minute, tous
// sites confondus, et annonce par Retry-After combien attendre après un refus.

test('un lot ne dépasse pas ce que l’API accepte d’un client anonyme', () => {
  assert.ok(LOT >= 1 && LOT <= 50, `lot de ${LOT} titres`);
});

test('l’écart entre deux requêtes tient la limite de dix par minute', () => {
  assert.ok(60000 / ECART_MS <= 10, `écart de ${ECART_MS} ms`);
});

test('après un refus, le délai annoncé par le site fait foi', () => {
  assert.equal(delaiAvantReprise('25', 0), 25);
  assert.equal(delaiAvantReprise(' 7 ', 2), 7);
});

test('sans délai annoncé, l’attente double à chaque essai', () => {
  assert.equal(delaiAvantReprise(null, 0), 10);
  assert.equal(delaiAvantReprise(undefined, 1), 20);
  assert.equal(delaiAvantReprise('Wed, 21 Oct 2026 07:28:00 GMT', 2), 40, 'une date n’est pas un nombre de secondes');
});

test('le délai reste entre une seconde et deux minutes', () => {
  assert.equal(delaiAvantReprise('0', 0), 1);
  assert.equal(delaiAvantReprise('3600', 0), 120);
  assert.equal(delaiAvantReprise(null, 9), 120);
});
