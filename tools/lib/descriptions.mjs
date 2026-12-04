// Lecture et appariement des descriptions de Z-Anatomy (voir tools/build-descriptions.mjs).
//
// Un fichier de la source tient en trois parties : un titre en capitales, le
// texte d'un article de Wikipédia ou d'un de ses passages, puis, en dernière
// ligne, l'adresse de cet article. Personne ne les a relus ici. Ce module ne
// garde donc que ce dont la provenance est écrite dans le fichier, et rien de
// ce qu'il faudrait deviner : pas d'adresse, pas de texte.
//
// Rien ici ne touche au disque : tout se teste avec de courts textes.

/** Les deux dossiers repris. `etendue` : ce que l'on garde du texte dans cette langue. */
export const SOURCES = {
  // définitions courtes, choisies pour Z-Anatomy : gardées en entier
  fr: { dossier: 'French definitions', hote: 'fr.wikipedia.org', suffixe: true, etendue: 'tout' },
  // articles entiers (12 Mo) : seule l'introduction est gardée, le lien mène au reste
  en: { dossier: 'OriginalDescriptions', hote: 'en.wikipedia.org', suffixe: false, etendue: 'introduction' },
};

/** Sections d'un article qui ne font que renvoyer ailleurs : retirées avec leur contenu. */
const RENVOIS = {
  fr: ['notes et références', 'notes', 'références', 'référence', 'bibliographie', 'articles connexes', 'article connexe', 'liens externes', 'lien externe', 'voir aussi', 'annexes', 'sources', 'galerie', 'illustrations supplémentaires'],
  en: ['references', 'notes', 'footnotes', 'bibliography', 'further reading', 'external links', 'see also', 'sources', 'gallery', 'additional images'],
};
/** Lignes qui renvoient ailleurs au lieu de décrire : bas de page d'un article, « voir tel autre ». */
const NAVIGATION = { fr: /^(portail d|voir\b)/i, en: /^see\b/i };
/** Mention que Z-Anatomy laisse sur un texte dont il doute lui-même. */
const A_VERIFIER = /\bto be verified\b|\bà vérifier\b/i;
/** Première phrase d'une page d'homonymie : la page liste des sujets, elle n'en décrit aucun. */
const HOMONYMIE = { fr: /page d[’']homonymie|\bpeu(t|vent) (désigner|faire référence à|se référer à)\s*:\s*$/i, en: /\brefers? to\s*:\s*$/i };
/** Restes de la syntaxe de Wikipédia qu'une conversion en texte aurait dû retirer. */
const RESTE_DE_SYNTAXE = /\{\{|\}\}|\[\[|\]\]|<\/?[a-z][^>]*>|\\[a-z]+\{|\\displaystyle/i;
/** Signes attendus dans le titre d'un article, tel qu'il suit « /wiki/ » dans son adresse. */
const SIGNES = "[\\p{L}\\p{N}_.,:()'%-]+";
/** Un titre d'article, suivi au plus d'une ancre : l'application bâtit son lien dessus. */
const ARTICLE = new RegExp(`^${SIGNES}(#${SIGNES})?$`, 'u');
const articleValide = (a) => { if (typeof a !== 'string' || !ARTICLE.test(a)) return false; try { decodeURIComponent(a); return true; } catch { return false; } };

/**
 * Nom de structure que porte un fichier : « Long thoracic nerve-FR.txt » donne
 * « Long thoracic nerve ». Rend null pour ce qui n'est pas un fichier de
 * description de cette langue.
 * @param {string} fichier
 * @param {'fr'|'en'} langue
 */
export function nomDuFichier(fichier, langue) {
  if (!/\.txt$/i.test(fichier)) return null;
  const radical = fichier.slice(0, -4);
  if (!SOURCES[langue].suffixe) return radical;
  // « -FR » en toute casse, ou « FR » collé au dernier mot : les trois graphies de la source
  const m = /-fr$/i.exec(radical) || /(?<=\p{Ll})FR$/u.exec(radical);
  return m ? radical.slice(0, m.index) : null;
}

/**
 * Clé de rapprochement entre deux graphies d'un même nom : casse, espaces,
 * parenthèses et astérisque (marques de Z-Anatomy pour un terme non officiel)
 * ne comptent pas. Aucun mot n'est retiré.
 */
export const cle = (nom) => nom.toLowerCase().replace(/[()*]/g, ' ').replace(/[_\s]+/g, ' ').trim();

const estTitre = (b) => typeof b === 'object' && 'titre' in b;
const texteDe = (b) => (typeof b === 'string' ? b : estTitre(b) ? b.titre : b.liste.join('\n'));

/**
 * Texte d'une ligne, débarrassé de ce que la conversion de l'article a laissé :
 * appels de note, caractères invisibles, parenthèses vidées de leur
 * prononciation (« The basilar artery () is… ») et ponctuation décollée.
 * Aucun mot n'est changé.
 */
function nettoie(ligne) {
  return ligne.replace(/\s*\[\d+\]/g, '').replace(/\p{Cc}/gu, ' ').replace(/\p{Cf}/gu, '')
    .replace(/\(\s*[;,]\s*/g, '(').replace(/\s*\(\s*\)/g, '').replace(/\s+([,.])(?=\s|$)/g, '$1')
    .replace(/\s+/g, ' ').trim();
}

/** Ligne écrite tout en capitales : un titre, jamais une phrase. Un « / » initial marque un second nom. */
const enCapitales = (l) => (l.match(/\p{L}/gu) || []).length >= 3 && l === l.toUpperCase();

/** Découpe le corps d'un fichier en blocs : paragraphes, titres de section, listes. */
function blocsDe(lignes, langue) {
  const blocs = []; // une liste garde en plus `puces` : vrai dès qu'un de ses éléments portait une puce
  for (const brute of lignes) {
    const retrait = /^[ \t]+\S/.test(brute);
    let l = nettoie(brute); if (!l) continue;
    if (/https?:\/\/|www\./i.test(l) || NAVIGATION[langue].test(l)) continue;
    const titre = /^(=+)\s*(.+?)\s*=+$/.exec(l);
    if (titre) { blocs.push({ titre: titre[2], niveau: Math.min(4, Math.max(2, titre[1].length)) }); continue; }
    // signes « = » d'un titre coupé en deux lignes : ce n'est plus qu'un paragraphe
    l = l.replace(/^=+\s*/, '').replace(/\s*=+$/, ''); if (!l) continue;
    if (enCapitales(l)) {
      // en tête, c'est le titre de l'article répété ; plus loin, un titre de section
      const t = l.replace(/^\/\s*/, '');
      if (blocs.length) blocs.push({ titre: t[0] + t.slice(1).toLowerCase(), niveau: 2 });
      continue;
    }
    const puce = /^[-•]\s*/.exec(l);
    if (puce || retrait) {
      const item = puce ? l.slice(puce[0].length) : l; if (!item) continue;
      const dernier = blocs[blocs.length - 1];
      if (dernier?.liste) { dernier.liste.push(item); dernier.puces ||= !!puce; } else blocs.push({ liste: [item], puces: !!puce });
      continue;
    }
    blocs.push(l);
  }
  // une ligne en retrait isolée, sans puce, n'est qu'un paragraphe décalé
  return blocs.map((b) => (b.liste ? (b.liste.length === 1 && !b.puces ? b.liste[0] : { liste: b.liste }) : b));
}

/** Retire les sections de renvoi (avec leurs sous-sections), puis les titres restés sans texte. */
function elague(blocs, langue) {
  const gardes = []; let saute = 0; // niveau de la section de renvoi en cours, 0 hors d'une telle section
  for (const b of blocs) {
    if (estTitre(b)) {
      if (saute && b.niveau > saute) continue;
      saute = RENVOIS[langue].includes(b.titre.toLowerCase()) ? b.niveau : 0;
      if (saute) continue;
    } else if (saute) continue;
    gardes.push(b);
  }
  return gardes.filter((b, i) => {
    if (!estTitre(b)) return true;
    for (let j = i + 1; j < gardes.length; j++) { const s = gardes[j]; if (!estTitre(s)) return true; if (s.niveau <= b.niveau) return false; }
    return false;
  });
}

/**
 * Lit un fichier de description.
 * @param {string} texte contenu du fichier
 * @param {'fr'|'en'} langue langue du dossier d'où il vient
 * @returns {{article:string, blocs:Array}|{ecart:'adresse'|'titre'|'homonymie'|'verifier'|'syntaxe'}}
 *   `article` : ce qui suit « /wiki/ » dans l'adresse, tel quel. `blocs` : un
 *   paragraphe (chaîne), un titre `{titre, niveau}` ou une liste `{liste}`. Un
 *   fichier écarté rend le motif : `adresse` (pas d'article Wikipédia de cette
 *   langue en dernière ligne), `titre` (première ligne inattendue),
 *   `homonymie`, `verifier` (texte dont Z-Anatomy doute lui-même), `syntaxe`
 *   (restes de mise en forme dans le texte gardé).
 */
export function lireDescription(texte, langue) {
  const source = SOURCES[langue];
  const lignes = texte.split(/\r?\n/);
  const pleines = lignes.map((l, i) => [l.trim(), i]).filter(([l]) => l);
  if (pleines.length < 2) return { ecart: 'adresse' };
  const [derniere, iAdresse] = pleines[pleines.length - 1];
  // l'adresse entière est contrôlée : protocole, site de la langue, puis un titre d'article
  const debut = `https://${source.hote}/wiki/`;
  // Wikipédia écrit ses titres avec l'apostrophe droite : la typographique d'une adresse recopiée ne mène à aucun article
  const article = derniere.startsWith(debut) ? derniere.slice(debut.length).replace(/%E2%80%99|’/gi, '%27') : null;
  if (!articleValide(article)) return { ecart: 'adresse' };
  const [titre, iTitre] = pleines[0];
  if (titre !== titre.toUpperCase() || !/\p{L}/u.test(titre)) return { ecart: 'titre' };

  let blocs = blocsDe(lignes.slice(iTitre + 1, iAdresse), langue);
  if (source.etendue === 'introduction') { const i = blocs.findIndex(estTitre); if (i >= 0) blocs = blocs.slice(0, i); }
  blocs = elague(blocs, langue);
  if (blocs.length && HOMONYMIE[langue].test(texteDe(blocs[0]))) return { ecart: 'homonymie' };
  if (blocs.some((b) => A_VERIFIER.test(texteDe(b)))) return { ecart: 'verifier' };
  if (blocs.some((b) => RESTE_DE_SYNTAXE.test(texteDe(b)))) return { ecart: 'syntaxe' };
  return { article, blocs };
}

/** Ce qui cloche dans un texte que la fiche affichera tel quel, ou null. */
function defautDuTexte(t) {
  if (typeof t !== 'string') return 'texte attendu';
  if (!t) return 'texte vide';
  if (/^\s|\s$|\s\s/.test(t)) return `espaces en trop : ${JSON.stringify(t.slice(0, 40))}`;
  if (/\p{Cc}|\p{Cf}/u.test(t)) return `caractère invisible : ${JSON.stringify(t.slice(0, 40))}`;
  if (/https?:\/\/|www\./i.test(t)) return `adresse dans le texte : ${JSON.stringify(t.slice(0, 40))}`;
  if (RESTE_DE_SYNTAXE.test(t)) return `reste de syntaxe : ${JSON.stringify(t.slice(0, 40))}`;
  return null;
}

/** Ce qui cloche dans un bloc, ou null : un paragraphe, un titre `{titre, niveau}` ou une liste `{liste}`, rien d'autre. */
function defautDuBloc(b, langue) {
  if (typeof b === 'string') return defautDuTexte(b);
  const champs = b && typeof b === 'object' ? Object.keys(b).sort().join(',') : '';
  if (champs === 'niveau,titre') {
    if (SOURCES[langue].etendue === 'introduction') return 'titre de section, alors que seule l’introduction est gardée dans cette langue';
    if (![2, 3, 4].includes(b.niveau)) return `niveau de titre inattendu : ${JSON.stringify(b.niveau)}`;
    return defautDuTexte(b.titre);
  }
  if (champs === 'liste') {
    if (!Array.isArray(b.liste) || !b.liste.length) return 'liste vide ou mal formée';
    return b.liste.map(defautDuTexte).find(Boolean) ?? null;
  }
  return 'paragraphe, titre ou liste attendu';
}

/**
 * Défauts d'une description prête à publier ; liste vide si elle est saine.
 * La fiche affiche ces données telles quelles et bâtit un lien sur le titre de
 * l'article : « npm run check » refait ici, sur le fichier publié, ce que la
 * lecture garantit à la construction.
 * @param {{article:string, blocs:Array}} d
 * @param {'fr'|'en'} langue
 * @returns {string[]}
 */
export function defauts(d, langue) {
  if (!d || typeof d !== 'object') return ['description attendue'];
  const trouves = [];
  if (!articleValide(d.article)) trouves.push(`titre d’article inattendu : ${JSON.stringify(d.article)}`);
  if (!Array.isArray(d.blocs)) return [...trouves, 'liste de blocs attendue'];
  d.blocs.forEach((b, i) => { const m = defautDuBloc(b, langue); if (m) trouves.push(`bloc ${i + 1} : ${m}`); });
  return trouves;
}

/**
 * Range des descriptions par nom, pour les retrouver depuis le nom d'une structure.
 * @param {{nom:string}[]} descriptions
 * @returns {{exact:Map, voisin:Map, ambigus:string[][]}} `ambigus` : noms de fichiers qui ne diffèrent que par la graphie
 */
export function indexer(descriptions) {
  const exact = new Map(), voisin = new Map();
  for (const d of descriptions) {
    exact.set(d.nom, d);
    const k = cle(d.nom); if (!voisin.has(k)) voisin.set(k, []); voisin.get(k).push(d);
  }
  return { exact, voisin, ambigus: [...voisin.values()].filter((v) => v.length > 1).map((v) => v.map((d) => d.nom)) };
}

/** Description d'une structure : celle qui porte son nom exact, sinon la seule de graphie voisine. Jamais un choix entre deux. */
export function trouver(index, anglais) {
  const e = index.exact.get(anglais); if (e) return e;
  const v = index.voisin.get(cle(anglais));
  return v?.length === 1 ? v[0] : null;
}

/** Titre lisible d'un article, sans son ancre : « Rib_cage#Ribs » donne « Rib cage ». */
export const titreArticle = (article) => decodeURIComponent(article.split('#')[0]).replace(/_/g, ' ');

/**
 * Assemble les descriptions à publier.
 * @param {object} o
 * @param {{base:string, anglais:string}[]} o.bases un nom anglais par structure du modèle, côté mis à part
 * @param {Object<string,object>} [o.fiches] structures qui ont leur fiche : elles ne reçoivent rien
 * @param {{articles?:object, associations?:object}} [o.ecarts] ce que la relecture a écarté, par langue, avec son motif
 * @param {Object<string,{fichier:string, texte:string}[]>} o.fichiers contenu des dossiers de la source, par langue
 * @returns {{descriptions:Object<string,object>, bilan:Object<string,object>}}
 */
export function construire({ bases, fiches = {}, ecarts = {}, fichiers }) {
  const descriptions = {}, bilan = {};
  const triees = [...bases].sort((a, b) => (a.base < b.base ? -1 : a.base > b.base ? 1 : 0));
  for (const langue of Object.keys(SOURCES)) {
    const b = { fichiers: 0, ecartes: {}, retenus: 0, apparies: 0, sansTexte: 0, avecFiche: 0, sansStructure: 0, relecture: [], ambigus: [], reglesInutiles: [] };
    const compte = (motif) => { b.ecartes[motif] = (b.ecartes[motif] || 0) + 1; };
    const lus = [];
    for (const { fichier, texte } of fichiers[langue] || []) {
      if (!/\.txt$/i.test(fichier)) continue;
      b.fichiers++;
      const nom = nomDuFichier(fichier, langue);
      if (nom === null) { compte('nom'); continue; }
      const d = lireDescription(texte, langue);
      if (d.ecart) compte(d.ecart); else lus.push({ nom, ...d });
    }
    b.retenus = lus.length;
    const index = indexer(lus); b.ambigus = index.ambigus;
    const articles = ecarts.articles?.[langue] || {}, associations = ecarts.associations?.[langue] || {};
    const servis = new Set(), reglesVues = new Set(), sortie = {};
    for (const { base, anglais } of triees) {
      const d = trouver(index, anglais); if (!d) continue;
      servis.add(d);
      if (fiches[base]) { b.avecFiche++; continue; }
      const titre = titreArticle(d.article);
      const regle = anglais in associations ? `association « ${anglais} »` : titre in articles ? `article « ${titre} »` : null;
      if (regle) { reglesVues.add(regle); b.relecture.push({ nom: anglais, article: d.article, motif: associations[anglais] ?? articles[titre] }); continue; }
      sortie[base] = { article: d.article, blocs: d.blocs };
      b.apparies++; if (!d.blocs.length) b.sansTexte++;
    }
    b.sansStructure = lus.length - servis.size;
    b.reglesInutiles = [...Object.keys(articles).map((a) => `article « ${a} »`), ...Object.keys(associations).map((a) => `association « ${a} »`)].filter((r) => !reglesVues.has(r));
    descriptions[langue] = sortie; bilan[langue] = b;
  }
  return { descriptions, bilan };
}

/**
 * Ce que les descriptions apportent aux structures sans fiche. Chaque nom de
 * base tombe dans une seule classe, celle que la fiche montrera : un texte
 * français, sinon un texte anglais, sinon un article connu sans texte, sinon rien.
 * @param {object} o
 * @param {{base:string}[]} o.bases noms de base du modèle ; les entrées sont rendues telles quelles
 * @param {Object<string,object>} [o.fiches] structures qui ont leur fiche : elles ne comptent pas
 * @param {Object<string,Object<string,{article:string, blocs:Array}>>} o.descriptions une table par langue
 * @returns {{sansFiche:object[], francais:object[], anglais:object[], lienSeul:object[], rien:object[]}}
 */
export function couverture({ bases, fiches = {}, descriptions }) {
  const texte = (langue, base) => descriptions[langue]?.[base]?.blocs?.length > 0;
  const classes = { sansFiche: [], francais: [], anglais: [], lienSeul: [], rien: [] };
  for (const b of bases) {
    if (fiches[b.base]) continue;
    classes.sansFiche.push(b);
    const connu = Object.keys(SOURCES).some((langue) => descriptions[langue]?.[b.base]);
    classes[texte('fr', b.base) ? 'francais' : texte('en', b.base) ? 'anglais' : connu ? 'lienSeul' : 'rien'].push(b);
  }
  return classes;
}
