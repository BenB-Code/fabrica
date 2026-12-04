// Grille sur laquelle sont rangées les positions du modèle.
//
// Dans les fichiers du corps entier, une coordonnée n'est pas un nombre à virgule
// mais un entier de 16 bits : un nombre de pas de 0,05 mm, compté depuis le coin
// bas de la boîte de la pièce. La grille est la même pour toutes les pièces et
// part de l'origine du modèle : un point commun à deux pièces voisines tombe sur
// le même nœud dans l'une et dans l'autre, et aucun jour n'apparaît entre elles.
//
// L'écart avec la position d'origine ne dépasse pas un demi-pas, soit 0,025 mm.

/** Pas de la grille, en mètres. */
export const PAS = 0.00005;

const PLAFOND = 65535; // plus grand entier de 16 bits

/**
 * Range des positions sur la grille.
 * @param {ArrayLike<number>} pos  trois coordonnées par sommet, en mètres
 * @returns {{q: Uint16Array, base: number[], etendue: number[]}}
 *          `q` : quatre entiers par sommet (x, y, z et un zéro d'alignement), comptés depuis `base` ;
 *          `base` : coin bas de la pièce, en pas de grille depuis l'origine du modèle ;
 *          `etendue` : plus grand entier de chaque axe.
 */
export function quantifier(pos, pas = PAS) {
  const n = pos.length / 3; const entiers = new Int32Array(pos.length);
  const base = [Infinity, Infinity, Infinity], haut = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i++) { const v = Math.round(pos[i] / pas); entiers[i] = v; const c = i % 3; if (v < base[c]) base[c] = v; if (v > haut[c]) haut[c] = v; }
  const etendue = haut.map((h, c) => h - base[c]);
  if (etendue.some((e) => e > PLAFOND)) throw new RangeError(`pièce de ${(Math.max(...etendue) * pas).toFixed(2)} m, trop grande pour une grille de ${pas * 1000} mm (au plus ${(PLAFOND * pas).toFixed(2)} m)`);
  const q = new Uint16Array(n * 4);
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) q[i * 4 + c] = entiers[i * 3 + c] - base[c];
  return { q, base, etendue };
}

/**
 * Rend des positions en mètres à partir des entiers de la grille.
 * @param {ArrayLike<number>} q  entiers lus dans le fichier
 * @param {number} n             nombre de sommets
 * @param {number} pasSommet     nombre d'entiers d'un sommet au suivant dans `q`
 * @param {number[]} base        coin bas de la pièce, en pas de grille
 * @returns {Float32Array}       trois coordonnées par sommet
 */
export function dequantifier(q, n, pasSommet, base, pas = PAS) {
  const out = new Float32Array(n * 3);
  // l'entier complet d'abord, la multiplication ensuite : deux pièces qui partagent un point obtiennent le même nombre
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) out[i * 3 + c] = (q[i * pasSommet + c] + base[c]) * pas;
  return out;
}
