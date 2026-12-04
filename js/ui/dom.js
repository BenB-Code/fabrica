// Petits outils de construction du DOM. Tout le texte passe par des nœuds de
// texte : aucune chaîne n'est jamais interprétée comme du HTML.

const SVG = 'http://www.w3.org/2000/svg';

/**
 * Met des enfants à plat : les tableaux sont dépliés, les absents (null,
 * undefined, false) sautés, et ce qui n'est pas un nœud devient du texte.
 * C'est la règle de `el` et de `garnir` ; `append` et `replaceChildren`, eux,
 * écriraient « null » ou « [object HTMLElement] ».
 */
export const enfants = (...valeurs) => valeurs.flat(Infinity)
  .filter((c) => c !== null && c !== undefined && c !== false)
  .map((c) => (c.nodeType ? c : String(c)));

/** Remplace le contenu d'un nœud, avec la règle de `el` pour les enfants. */
export function garnir(node, ...valeurs) { node.replaceChildren(...enfants(...valeurs)); return node; }

/**
 * Crée un élément.
 *   el('button', { class: 'touche', title: 'Fermer', onclick: fn }, 'Texte', autreNoeud)
 * Les clés commençant par « on » sont des écouteurs ; « data » est un objet de data-*.
 */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'data') for (const [d, val] of Object.entries(v)) node.dataset[d] = val;
    else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else if (k in node && k !== 'list' && typeof v !== 'string') node[k] = v;
    else node.setAttribute(k, v === true ? '' : v);
  }
  node.append(...enfants(...children));
  return node;
}

/** Pictogramme du jeu défini dans index.html (identifiant sans le « # »). */
export function ico(id, cls = 'ico') {
  const svg = document.createElementNS(SVG, 'svg'); svg.setAttribute('class', cls); svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(SVG, 'use'); use.setAttribute('href', `#${id}`); svg.append(use);
  return svg;
}

/** Bouton « touche », avec pictogramme et libellé facultatifs. */
export function touche(label, { icon, cls = '', title, onclick, pressed } = {}) {
  return el('button', { type: 'button', class: `touche ${cls}`.trim(), title, onclick, 'aria-pressed': pressed === undefined ? undefined : String(pressed) }, icon && ico(icon), label && el('span', {}, label));
}

/** Libellé avec une capitale à sa première lettre : « anglais » sur un bouton devient « Anglais ». */
export const majuscule = (texte) => { const t = String(texte ?? ''); return t.charAt(0).toLocaleUpperCase('fr') + t.slice(1); };

/** Texte sans accents ni majuscules, pour chercher « perone » comme « péroné ». */
export const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
