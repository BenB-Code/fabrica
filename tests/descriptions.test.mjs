// Extraits de Wikipédia montrés pour une structure sans fiche (js/descriptions.js).
// La donnée ne fournit que le titre d'un article : le site est fixé par le code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LANGUES, NOMS_LANGUES, langueVoulue, adresseArticle, titreArticle, decrire, articlesDe, separer, creerDescriptions } from '../js/descriptions.js';

const TABLES = {
  fr: {
    humerus: { article: 'Hum%C3%A9rus', blocs: ['L’humérus est un os du bras.'] },
    'fifth-rib': { article: 'C%C3%B4te_(anatomie)', blocs: [] },
    'globus-pallidus': { article: 'Globus_pallidus', blocs: ['Le globus pallidus est une structure du cerveau.'] },
    'left-atrium': { article: 'Atrium_(c%C5%93ur)', blocs: [] },
  },
  en: {
    humerus: { article: 'Humerus', blocs: ['The humerus is a long bone.'] },
    'fifth-rib': { article: 'Rib_cage', blocs: [] },
    vomer: { article: 'Vomer', blocs: ['The vomer is an unpaired bone.'] },
    'left-atrium': { article: 'Atrium_(heart)', blocs: ['The atrium is a chamber.'] },
  },
};

// ------------------------------------------------------------------ articles

test('l’adresse d’un article est bâtie sur le site Wikipédia de sa langue', () => {
  assert.equal(adresseArticle('fr', 'Nerf_thoracique_long'), 'https://fr.wikipedia.org/wiki/Nerf_thoracique_long');
  assert.equal(adresseArticle('en', 'Fornix_(neuroanatomy)#Commissure'), 'https://en.wikipedia.org/wiki/Fornix_(neuroanatomy)#Commissure');
});

test('une langue inconnue ne donne pas d’adresse', () => {
  assert.throws(() => adresseArticle('evil.example/', 'x'));
});

test('le titre d’un article se lit sans codage ni tiret bas', () => {
  assert.deepEqual(titreArticle('Muscle_abducteur_de_l%27hallux'), { titre: 'Muscle abducteur de l\'hallux', partie: '' });
  assert.deepEqual(titreArticle('Sinus_coronaire_(c%C5%93ur)'), { titre: 'Sinus coronaire (cœur)', partie: '' });
});

test('une ancre désigne la partie de l’article visée', () => {
  assert.deepEqual(titreArticle('Digastric_muscle#Intermediate_tendon'), { titre: 'Digastric muscle', partie: 'Intermediate tendon' });
});

test('un titre au codage invalide reste lisible au lieu de faire échouer la fiche', () => {
  assert.deepEqual(titreArticle('Hum%E9rus_droit'), { titre: 'Hum%E9rus droit', partie: '' });
});

// -------------------------------------------------------------- choix du texte

test('le texte français est montré quand il existe', () => {
  assert.deepEqual(decrire(TABLES, 'humerus'), { langue: 'fr', voulue: 'fr', langues: ['fr', 'en'], article: 'Hum%C3%A9rus', blocs: ['L’humérus est un os du bras.'] });
});

test('à défaut de texte français, le texte anglais sert', () => {
  assert.equal(decrire(TABLES, 'vomer').langue, 'en');
});

test('si l’anglais est demandé, le texte anglais est montré quand il existe', () => {
  const d = decrire(TABLES, 'humerus', 'en');
  assert.equal(d.langue, 'en');
  assert.equal(d.article, 'Humerus');
  assert.deepEqual(d.blocs, ['The humerus is a long bone.']);
});

test('si l’anglais est demandé, le texte français sert à défaut de texte anglais', () => {
  const d = decrire(TABLES, 'globus-pallidus', 'en');
  assert.equal(d.langue, 'fr');
  assert.equal(d.article, 'Globus_pallidus');
});

test('l’extrait rappelle la langue demandée, pour dire quand il n’est pas dans cette langue', () => {
  assert.equal(decrire(TABLES, 'vomer').voulue, 'fr');
  assert.equal(decrire(TABLES, 'vomer', 'en').voulue, 'en');
  assert.equal(decrire(TABLES, 'globus-pallidus', 'en').voulue, 'en');
});

test('l’extrait dit dans quelles langues un texte existe, pour proposer le choix', () => {
  assert.deepEqual(decrire(TABLES, 'humerus', 'en').langues, ['fr', 'en']);
  assert.deepEqual(decrire(TABLES, 'vomer').langues, ['en']);
  assert.deepEqual(decrire(TABLES, 'globus-pallidus').langues, ['fr']);
});

test('un article connu sans texte n’ouvre pas de choix de langue', () => {
  assert.deepEqual(decrire(TABLES, 'left-atrium').langues, ['en']);
});

test('une langue demandée que Fabrica ne connaît pas revient au français', () => {
  for (const abimee of ['de', '', 'EN', null, undefined, 42, ['en'], '__proto__']) {
    assert.equal(langueVoulue(abimee), 'fr');
    assert.equal(decrire(TABLES, 'humerus', abimee).langue, 'fr');
    assert.equal(decrire(TABLES, 'humerus', abimee).voulue, 'fr');
  }
});

test('une langue que Fabrica connaît est gardée', () => {
  assert.equal(langueVoulue('fr'), 'fr');
  assert.equal(langueVoulue('en'), 'en');
});

test('chaque langue des extraits a un nom à montrer', () => {
  for (const l of LANGUES) assert.match(NOMS_LANGUES[l], /^\p{Ll}+$/u);
});

test('un article connu sans texte ne compte pas comme une description', () => {
  assert.equal(decrire(TABLES, 'fifth-rib'), null);
});

test('une structure inconnue, ou des tables absentes, ne donnent rien', () => {
  assert.equal(decrire(TABLES, 'inconnue'), null);
  assert.equal(decrire(null, 'humerus'), null);
  assert.equal(decrire({}, 'humerus'), null);
});

test('les articles connus sont rendus par langue, texte ou non', () => {
  assert.deepEqual(articlesDe(TABLES, 'humerus'), { fr: 'Hum%C3%A9rus', en: 'Humerus' });
  assert.deepEqual(articlesDe(TABLES, 'fifth-rib'), { fr: 'C%C3%B4te_(anatomie)', en: 'Rib_cage' });
  assert.deepEqual(articlesDe(TABLES, 'vomer'), { en: 'Vomer' });
  assert.deepEqual(articlesDe(TABLES, 'inconnue'), {});
  assert.deepEqual(articlesDe(null, 'humerus'), {});
});

// ------------------------------------------------------------ début et suite

const para = (n, c = 'a') => c.repeat(n);
const T = (titre, niveau = 2) => ({ titre, niveau });

test('un texte court est montré en entier', () => {
  assert.deepEqual(separer(['Un.', 'Deux.']), { debut: ['Un.', 'Deux.'], suite: [] });
});

test('l’introduction s’arrête au premier titre de section', () => {
  const blocs = ['Introduction.', T('Origine'), 'Il naît du tibia.'];
  assert.deepEqual(separer(blocs), { debut: ['Introduction.'], suite: [T('Origine'), 'Il naît du tibia.'] });
});

test('une longue introduction est coupée entre deux paragraphes, une fois le seuil passé', () => {
  const blocs = [para(400), para(400, 'b'), para(400, 'c'), para(400, 'd')];
  assert.deepEqual(separer(blocs, 700), { debut: blocs.slice(0, 2), suite: blocs.slice(2) });
});

test('le premier paragraphe est toujours montré, même très long', () => {
  const blocs = [para(2000), para(400, 'b')];
  assert.deepEqual(separer(blocs, 700), { debut: [blocs[0]], suite: [blocs[1]] });
});

test('une phrase qui annonce une liste n’en est pas séparée', () => {
  const blocs = [para(690), 'Il donne trois branches :', { liste: [para(100), para(100)] }, para(300, 'z')];
  assert.deepEqual(separer(blocs, 700), { debut: blocs.slice(0, 3), suite: blocs.slice(3) });
});

test('une suite trop courte pour mériter un pli reste avec le début', () => {
  const blocs = [para(720), 'Fin brève.'];
  assert.deepEqual(separer(blocs, 700), { debut: blocs, suite: [] });
});

test('un texte qui commence par un titre montre sa première section', () => {
  const blocs = [T('Description'), 'Il est long.', T('Action'), 'Il fléchit.'];
  assert.deepEqual(separer(blocs), { debut: blocs.slice(0, 2), suite: blocs.slice(2) });
});

test('un texte vide ne donne rien', () => {
  assert.deepEqual(separer([]), { debut: [], suite: [] });
});

// ---------------------------------------------------------------- chargement

/** Faux chargeur : compte les demandes, répond ce qu'on lui a préparé. */
function faux(reponses) {
  const demandes = [];
  return { demandes, charger: async (langue) => { demandes.push(langue); const r = reponses[langue]; if (r instanceof Error) throw r; return r; } };
}

test('les tables ne sont pas là tant qu’on ne les a pas demandées', () => {
  const d = creerDescriptions({ charger: faux(TABLES).charger });
  assert.equal(d.tables, null);
});

test('le chargement rend une table par langue et la garde', async () => {
  const f = faux(TABLES); const d = creerDescriptions({ charger: f.charger });
  const tables = await d.charger();
  assert.deepEqual(Object.keys(tables), LANGUES);
  assert.equal(tables.fr, TABLES.fr);
  assert.equal(d.tables, tables);
});

test('chaque fichier n’est demandé qu’une fois, même si plusieurs fiches attendent en même temps', async () => {
  const f = faux(TABLES); const d = creerDescriptions({ charger: f.charger });
  const [a, b] = await Promise.all([d.charger(), d.charger()]);
  await d.charger();
  assert.equal(a, b);
  assert.deepEqual(f.demandes.sort(), ['en', 'fr']);
});

test('un fichier qui manque laisse l’application sans description, sans erreur', async () => {
  const d = creerDescriptions({ charger: faux({ fr: TABLES.fr, en: new Error('hors ligne') }).charger });
  assert.equal(await d.charger(), null);
  assert.equal(d.tables, null);
});

test('après un échec, la demande suivante réessaie', async () => {
  const reponses = { fr: TABLES.fr, en: new Error('hors ligne') };
  const f = faux(reponses); const d = creerDescriptions({ charger: f.charger });
  assert.equal(await d.charger(), null);
  reponses.en = TABLES.en;
  const tables = await d.charger();
  assert.equal(tables.en, TABLES.en);
  assert.equal(f.demandes.length, 4);
});

test('une réponse qui n’est pas une table est traitée comme un échec', async () => {
  const d = creerDescriptions({ charger: faux({ fr: TABLES.fr, en: 'pas une table' }).charger });
  assert.equal(await d.charger(), null);
});
