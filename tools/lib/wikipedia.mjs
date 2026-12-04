// Vérification de titres d'articles auprès de Wikipédia (« npm run check:wiki »).
//
// Rien ici ne touche au réseau : l'adresse de la requête et le dépouillement de
// la réponse se testent seuls. C'est tools/check-data.mjs qui fait la demande.

/** Les deux Wikipédia dont viennent les articles cités. Aucune requête ne part ailleurs. */
const HOTES = ['fr.wikipedia.org', 'en.wikipedia.org'];

/** Nombre de titres par requête : l'API en accepte 50 d'un client anonyme. */
export const LOT = 50;

/**
 * Écart entre deux requêtes, tous sites confondus. Wikimedia limite à dix
 * requêtes par minute un client qui ne s'identifie pas, et ce contrôle n'envoie
 * volontairement aucune coordonnée (https://www.mediawiki.org/wiki/Wikimedia_APIs/Rate_limits).
 */
export const ECART_MS = 6500;

/**
 * Secondes à attendre avant de redemander, après un refus pour excès de
 * requêtes (429) ou surcharge (503). Le délai annoncé par le site fait foi ;
 * sans lui, l'attente double à chaque essai. Toujours entre 1 s et 2 min.
 * @param {string|null|undefined} retryAfter valeur de l'en-tête Retry-After
 * @param {number} essai nombre de refus déjà essuyés pour cette requête
 */
export function delaiAvantReprise(retryAfter, essai) {
  const annonce = String(retryAfter ?? '').trim();
  const secondes = /^\d+$/.test(annonce) ? Number(annonce) : 10 * 2 ** essai;
  return Math.min(120, Math.max(1, secondes));
}

/**
 * Adresse de la requête qui demande à l'API si ces articles existent.
 * Seuls des titres d'articles y figurent.
 * @param {string} hote
 * @param {string[]} titres un lot de titres lisibles (« Rib cage », pas « Rib_cage »)
 */
export function adresseRequete(hote, titres) {
  if (!HOTES.includes(hote)) throw new RangeError(`site inattendu : ${hote}`);
  const u = new URL(`https://${hote}/w/api.php`);
  u.search = new URLSearchParams({ action: 'query', format: 'json', redirects: '1', titles: titres.join('|') });
  return u.href;
}

/**
 * Lit la réponse de l'API pour un lot de titres.
 * @param {string[]} lot titres demandés
 * @param {object} reponse réponse de l'API (action=query, redirects=1)
 * @returns {{absents:string[], rediriges:[string, string][]}} `absents` : titres
 *   sans article, refusés par l'API ou dont elle ne dit rien. `rediriges` : titre
 *   demandé et article atteint, quand une redirection y mène. Une simple remise
 *   en forme du titre (majuscule initiale) n'en est pas une.
 */
export function depouiller(lot, reponse) {
  const q = reponse?.query || {};
  const forme = new Map((q.normalized || []).map((x) => [x.from, x.to]));
  const suite = new Map((q.redirects || []).map((x) => [x.from, x.to]));
  const presents = new Set(Object.values(q.pages || {}).filter((p) => p.missing === undefined && p.invalid === undefined).map((p) => p.title));
  const absents = [], rediriges = [];
  for (const t of lot) {
    const depart = forme.get(t) ?? t;
    let cible = depart; for (let k = 0; k < 4 && suite.has(cible); k++) cible = suite.get(cible);
    if (!presents.has(cible)) absents.push(t);
    else if (cible !== depart) rediriges.push([t, cible]);
  }
  return { absents, rediriges };
}
