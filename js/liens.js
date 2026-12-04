// Liens vers l'extérieur pour une structure que Fabrica ne documente pas.
//
// Quand Z-Anatomy associe un article de Wikipédia à la structure
// (js/descriptions.js), le lien y mène tout droit et nomme l'article, qui peut
// porter sur un ensemble plus large. Sinon, c'est une recherche : Fabrica ne
// sait pas d'avance si un article existe, ni lequel. L'adresse mène alors à la
// page de résultats, où le lecteur choisit. Un nom court a des homonymes
// (« Langue », « Atlas », « Étrier ») : le mot « anatomie » les écarte.
import { adresseArticle, titreArticle } from './descriptions.js';

/** Niveaux vertébraux accolés à un nom : « L2-L3 », « T7 », « L5-S1 ». */
const NIVEAU = /\b[CTLS]\d{1,2}(?:-[CTLS]?\d{1,2})?\b/g;

/**
 * Termes à chercher pour un nom de la nomenclature. Les codes entre parenthèses
 * (« (VI) », « (BIV) ») et les niveaux vertébraux sont laissés de côté : aucun
 * article ne porte « Noyau pulpeux T7-T8 » dans son texte. Un nom tout entier
 * entre parenthèses (terme non officiel) garde ses mots.
 */
export function termes(nom) {
  const brut = String(nom || '').trim();
  const sansCodes = /^\([^()]*\)$/.test(brut) ? brut.slice(1, -1) : brut.replace(/\([^()]*\)/g, ' ');
  return sansCodes.replace(NIVEAU, ' ').replace(/\s+/g, ' ').trim() || brut;
}

/**
 * Adresse d'une recherche parmi les articles de Wikipédia. `fulltext` impose
 * la page de résultats : sans lui, Wikipédia saute à l'article qui porte
 * exactement ce titre, homonyme compris.
 * @param {'fr'|'en'} langue
 * @param {string} texte
 */
export const rechercheWikipedia = (langue, texte) => `https://${langue}.wikipedia.org/w/index.php?search=${encodeURIComponent(texte)}&title=Special%3ASearch&ns0=1&fulltext=1`;

/** Lien vers l'article que Z-Anatomy associe à la structure. */
function lienArticle(langue, article) {
  const { titre, partie } = titreArticle(article);
  return { langue, type: 'article', texte: `Lire l’article « ${titre} »${partie ? `, partie « ${partie} »,` : ''} sur Wikipédia${langue === 'en' ? ' en anglais' : ''}`, href: adresseArticle(langue, article) };
}

/**
 * Liens proposés pour une structure sans fiche : un en français, un en anglais.
 * Dans chaque langue, l'article connu s'il y en a un, sinon une recherche (en
 * anglais, sur le nom d'origine du modèle, plus sûr que sa traduction). Une
 * structure documentée n'en reçoit pas : sa fiche cite son article.
 * @param {{nom:string, anglais?:string, origineNom?:string, fiche?:object|null}} s
 * @param {{fr?:string, en?:string}} [articles] articles connus, par langue (js/descriptions.js)
 * @returns {{langue:'fr'|'en', type:'article'|'recherche', texte:string, href:string}[]}
 */
export function liensStructure(s, articles = {}) {
  if (s.fiche) return [];
  const fr = termes(s.nom), en = termes(s.anglais);
  const liens = [];
  if (articles.fr) liens.push(lienArticle('fr', articles.fr));
  // « source » : la table de traduction ne connaît pas la structure, son nom affiché est déjà l'anglais
  else if (fr && s.origineNom !== 'source') liens.push({ langue: 'fr', type: 'recherche', texte: `Chercher « ${fr} » sur Wikipédia`, href: rechercheWikipedia('fr', `${fr} anatomie`) });
  if (articles.en) liens.push(lienArticle('en', articles.en));
  else if (en) liens.push({ langue: 'en', type: 'recherche', texte: `Chercher « ${en} » sur Wikipédia en anglais`, href: rechercheWikipedia('en', `${en} anatomy`) });
  return liens;
}
