// Liens vers l'extérieur proposés pour une structure sans fiche (js/liens.js).
// Ce sont des recherches sur Wikipédia : Fabrica ne devine pas d'article.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { termes, rechercheWikipedia, liensStructure } from '../js/liens.js';

const requete = (href) => new URL(href).searchParams;

test('une recherche Wikipédia mène à la page de résultats des articles, jamais à un article deviné', () => {
  const u = new URL(rechercheWikipedia('fr', 'Fascia transversalis anatomie'));
  assert.equal(u.origin, 'https://fr.wikipedia.org');
  assert.equal(u.pathname, '/w/index.php');
  assert.equal(u.searchParams.get('search'), 'Fascia transversalis anatomie');
  assert.equal(u.searchParams.get('title'), 'Special:Search');
  assert.equal(u.searchParams.get('fulltext'), '1', 'sans cela, Wikipédia saute à l’article du même titre, homonyme compris');
  assert.equal(u.searchParams.get('ns0'), '1', 'articles seulement');
});

test('les accents, apostrophes et guillemets d’un nom passent dans l’adresse sans la casser', () => {
  const href = rechercheWikipedia('fr', 'Abducteur de l’hallux & « cœur »');
  assert.doesNotMatch(href, /[ «»’&](?!title|ns0|fulltext)/, href);
  assert.equal(requete(href).get('search'), 'Abducteur de l’hallux & « cœur »');
});

test('les termes cherchés laissent de côté les codes entre parenthèses', () => {
  assert.equal(termes('Nerf abducens (VI)'), 'Nerf abducens');
  assert.equal(termes('Bronche segmentaire latérale (BIV)'), 'Bronche segmentaire latérale');
  assert.equal(termes('Racine postérieure (sensitive) du nerf spinal'), 'Racine postérieure du nerf spinal');
});

test('un nom tout entier entre parenthèses garde ses mots', () => {
  assert.equal(termes('(Partie abdominale du grand pectoral)'), 'Partie abdominale du grand pectoral');
});

test('les termes cherchés laissent de côté les niveaux vertébraux', () => {
  assert.equal(termes('Disque intervertébral L2-L3'), 'Disque intervertébral');
  assert.equal(termes('Noyau pulpeux L5-S1'), 'Noyau pulpeux');
  assert.equal(termes('Nucleus pulposus T7-T8'), 'Nucleus pulposus');
  assert.equal(termes('Atlas (C1)'), 'Atlas');
  assert.equal(termes('Vertèbre T2'), 'Vertèbre');
});

test('un nom qui ne serait plus rien une fois nettoyé est cherché tel quel', () => {
  assert.equal(termes('C1'), 'C1');
  assert.equal(termes(''), '');
  assert.equal(termes(undefined), '');
});

test('une structure sans fiche reçoit une recherche en français et une en anglais, avec le mot qui écarte les homonymes', () => {
  const liens = liensStructure({ nom: 'Langue', anglais: 'Tongue', origineNom: 'table', fiche: null });
  assert.deepEqual(liens.map((l) => l.langue), ['fr', 'en']);
  assert.equal(liens[0].texte, 'Chercher « Langue » sur Wikipédia');
  assert.equal(new URL(liens[0].href).hostname, 'fr.wikipedia.org');
  assert.equal(requete(liens[0].href).get('search'), 'Langue anatomie');
  assert.equal(liens[1].texte, 'Chercher « Tongue » sur Wikipédia en anglais');
  assert.equal(new URL(liens[1].href).hostname, 'en.wikipedia.org');
  assert.equal(requete(liens[1].href).get('search'), 'Tongue anatomy');
});

test('un nom identique dans les deux langues garde ses deux recherches', () => {
  const liens = liensStructure({ nom: 'Vomer', anglais: 'Vomer', origineNom: 'table', fiche: null });
  assert.deepEqual(liens.map((l) => l.langue), ['fr', 'en']);
});

test('une structure restée sous son nom anglais ne reçoit que la recherche en anglais', () => {
  const liens = liensStructure({ nom: 'Intraglandular parotid nodes', anglais: 'Intraglandular parotid nodes', origineNom: 'source', fiche: null });
  assert.deepEqual(liens.map((l) => l.langue), ['en']);
});

test('sans nom anglais connu, seule la recherche en français est proposée', () => {
  const liens = liensStructure({ nom: 'Fascia pectoral', anglais: '', origineNom: 'table', fiche: null });
  assert.deepEqual(liens.map((l) => l.langue), ['fr']);
});

test('une structure documentée ne reçoit pas de recherche : sa fiche cite son article', () => {
  assert.deepEqual(liensStructure({ nom: 'Fémur', anglais: 'Femur', fiche: { wiki: 'Fémur' } }), []);
  assert.deepEqual(liensStructure({ nom: 'Fémur', anglais: 'Femur', fiche: { wiki: 'Fémur' } }, { fr: 'F%C3%A9mur' }), []);
});

// Quand Z-Anatomy associe un article à la structure (data/descriptions), le lien y mène tout droit.

test('un article connu remplace la recherche dans sa langue', () => {
  const liens = liensStructure({ nom: 'Humérus', anglais: 'Humerus', origineNom: 'table', fiche: null }, { fr: 'Hum%C3%A9rus', en: 'Humerus' });
  assert.deepEqual(liens.map((l) => [l.langue, l.type]), [['fr', 'article'], ['en', 'article']]);
  assert.equal(liens[0].href, 'https://fr.wikipedia.org/wiki/Hum%C3%A9rus');
  assert.equal(liens[0].texte, 'Lire l’article « Humérus » sur Wikipédia');
  assert.equal(liens[1].href, 'https://en.wikipedia.org/wiki/Humerus');
  assert.equal(liens[1].texte, 'Lire l’article « Humerus » sur Wikipédia en anglais');
});

test('un article connu dans une seule langue laisse la recherche dans l’autre', () => {
  const liens = liensStructure({ nom: 'Vomer', anglais: 'Vomer', origineNom: 'table', fiche: null }, { en: 'Vomer' });
  assert.deepEqual(liens.map((l) => [l.langue, l.type]), [['fr', 'recherche'], ['en', 'article']]);
  assert.equal(requete(liens[0].href).get('search'), 'Vomer anatomie');
});

test('le lien nomme l’article, qui peut être plus large que la structure, et la partie visée', () => {
  const liens = liensStructure({ nom: 'Tendon intermédiaire du digastrique', anglais: 'Intermediate tendon of digastric muscle', origineNom: 'table', fiche: null }, { en: 'Digastric_muscle#Intermediate_tendon' });
  assert.equal(liens[1].texte, 'Lire l’article « Digastric muscle », partie « Intermediate tendon », sur Wikipédia en anglais');
});

test('un article français connu est proposé même si la structure garde son nom anglais', () => {
  const liens = liensStructure({ nom: 'Intraglandular parotid nodes', anglais: 'Intraglandular parotid nodes', origineNom: 'source', fiche: null }, { fr: 'Ganglion_parotidien' });
  assert.deepEqual(liens.map((l) => [l.langue, l.type]), [['fr', 'article'], ['en', 'recherche']]);
});

test('sans article connu, les liens sont des recherches', () => {
  const liens = liensStructure({ nom: 'Langue', anglais: 'Tongue', origineNom: 'table', fiche: null }, {});
  assert.deepEqual(liens.map((l) => l.type), ['recherche', 'recherche']);
});
