// Extraits de Wikipédia montrés pour une structure sans fiche.
//
// Les textes viennent de Z-Anatomy, qui les a repris d'articles de Wikipédia
// (tools/build-descriptions.mjs, data/descriptions/). Personne ne les a relus :
// la fiche le dit, nomme l'article et y renvoie. Ils sont montrés dans la
// langue demandée (le français, sauf réglage contraire) quand un texte existe
// dans cette langue, sinon dans l'autre.
//
// Les deux fichiers ne sont demandés qu'après l'affichage du modèle. Sans eux,
// l'application garde ses liens de recherche (js/liens.js).

/** Langues des extraits. La première est celle que Fabrica montre faute de choix. */
export const LANGUES = ['fr', 'en'];

/** Nom de chaque langue, tel qu'il s'écrit dans une phrase : « en anglais ». */
export const NOMS_LANGUES = { fr: 'français', en: 'anglais' };

/**
 * Langue dans laquelle montrer les extraits. Le réglage enregistré peut manquer,
 * ou venir d'ailleurs : tout ce qui n'est pas une langue connue vaut le français.
 * @returns {'fr'|'en'}
 */
export const langueVoulue = (demandee) => (LANGUES.includes(demandee) ? demandee : LANGUES[0]);

/**
 * Adresse d'un article. Le site est fixé ici : les données ne fournissent que
 * ce qui suit « /wiki/ », déjà contrôlé à la construction.
 * @param {'fr'|'en'} langue
 * @param {string} article
 */
export function adresseArticle(langue, article) {
  if (!LANGUES.includes(langue)) throw new RangeError(`langue inconnue : ${langue}`);
  return `https://${langue}.wikipedia.org/wiki/${article}`;
}

/**
 * Titre lisible d'un article et, si son adresse porte une ancre, de la partie visée :
 * « Digastric_muscle#Intermediate_tendon » donne « Digastric muscle » et « Intermediate tendon ».
 * @returns {{titre:string, partie:string}}
 */
export function titreArticle(article) {
  const lisible = (t) => { let clair = t; try { clair = decodeURIComponent(t); } catch { /* codage invalide : le titre reste tel quel */ } return clair.replace(/_/g, ' '); };
  const [titre, partie = ''] = String(article).split('#');
  return { titre: lisible(titre), partie: lisible(partie) };
}

/**
 * Extrait à montrer pour une structure : celui de la langue demandée s'il a un
 * texte, sinon celui de l'autre langue. Un article connu sans texte ne compte pas.
 * @param {Object<string,object>|null} tables une table par langue, ou null tant qu'elles ne sont pas reçues
 * @param {string} base identifiant de base de la structure
 * @param {string} [demandee] langue demandée ; le français par défaut (langueVoulue)
 * @returns {{langue:'fr'|'en', voulue:'fr'|'en', langues:string[], article:string, blocs:Array}|null}
 *   `langue` est celle du texte rendu et `voulue` celle qui était demandée : elles diffèrent
 *   quand le texte manque dans la langue demandée. `langues` liste celles où un texte existe.
 */
export function decrire(tables, base, demandee) {
  const langues = LANGUES.filter((l) => tables?.[l]?.[base]?.blocs?.length);
  if (!langues.length) return null;
  const voulue = langueVoulue(demandee);
  const langue = langues.includes(voulue) ? voulue : langues[0];
  const { article, blocs } = tables[langue][base];
  return { langue, voulue, langues, article, blocs };
}

/** Articles que Z-Anatomy associe à une structure, par langue, qu'un texte en ait été gardé ou non. */
export function articlesDe(tables, base) {
  const articles = {};
  for (const langue of LANGUES) { const a = tables?.[langue]?.[base]?.article; if (a) articles[langue] = a; }
  return articles;
}

const estTitre = (b) => typeof b === 'object' && 'titre' in b;
const longueur = (b) => (typeof b === 'string' ? b.length : estTitre(b) ? 0 : b.liste.reduce((n, x) => n + x.length, 0));

/**
 * Partage un extrait entre ce qui est montré d'emblée et une suite repliée.
 * Le début est l'introduction de l'article : il s'arrête au premier titre de
 * section, ou entre deux blocs une fois le seuil passé, sans jamais séparer
 * une phrase de la liste qu'elle annonce.
 * @param {Array} blocs paragraphes, titres `{titre, niveau}` et listes `{liste}`
 * @param {number} [seuil] nombre de caractères à partir duquel on coupe
 * @returns {{debut:Array, suite:Array}}
 */
export function separer(blocs, seuil = 700) {
  let n = 0, i = 0;
  for (; i < blocs.length; i++) {
    if (estTitre(blocs[i]) && i > 0) break; // un texte qui commence par un titre montre sa première section
    const annonce = i > 0 && typeof blocs[i - 1] === 'string' && /:\s*$/.test(blocs[i - 1]);
    if (n >= seuil && !annonce) break;
    n += longueur(blocs[i]);
  }
  // une suite de quelques mots ne mérite pas un pli
  const reste = blocs.slice(i);
  if (reste.length && !reste.some(estTitre) && reste.reduce((t, b) => t + longueur(b), 0) < 200) i = blocs.length;
  return { debut: blocs.slice(0, i), suite: blocs.slice(i) };
}

/** Demande au serveur la table d'une langue. */
async function recevoir(langue) {
  const r = await fetch(new URL(`../data/descriptions/${langue}.json`, import.meta.url));
  if (!r.ok) throw new Error(`descriptions ${langue} : réponse ${r.status}`);
  return (await r.json()).descriptions;
}

/**
 * Garde les tables d'extraits et ne les demande qu'une fois.
 * @param {object} [o]
 * @param {(langue:string) => Promise<object>} [o.charger] ce qui va chercher la table d'une langue
 */
export function creerDescriptions({ charger: telecharger = recevoir } = {}) {
  let tables = null, attente = null;
  return {
    /** Les tables, une par langue, ou null tant qu'elles ne sont pas toutes reçues. */
    get tables() { return tables; },
    /**
     * Demande les tables. Rend null si l'une manque (hors ligne, fichier absent) :
     * l'application s'en passe, et la demande suivante réessaiera.
     * @returns {Promise<Object<string,object>|null>}
     */
    charger() {
      if (tables) return Promise.resolve(tables);
      attente ||= Promise.all(LANGUES.map((l) => telecharger(l)))
        .then((recues) => {
          if (!recues.every((t) => t && typeof t === 'object')) throw new TypeError('table de descriptions attendue');
          return (tables = Object.fromEntries(LANGUES.map((l, i) => [l, recues[i]])));
        })
        .catch(() => null)
        .finally(() => { attente = null; });
      return attente;
    },
  };
}
