// Repérage du mode « Localiser une douleur » : ce qui se trouve autour d'un
// point touché sur le modèle. C'est une mesure géométrique sur un modèle type ;
// elle dit ce qui est là, jamais ce qui fait mal.
import * as THREE from 'three';

const v = new THREE.Vector3();

/**
 * Point de la surface d'une structure le plus proche de `point`, dans le repère
 * du modèle assemblé : { d, point }. Null au-delà de `max`, ou si la géométrie
 * de la structure n'est pas en mémoire.
 */
function auPlusPres(point, s, max) {
  if (!s.charge || s.home.box.distanceToPoint(point) > max) return null;
  const g = s.mesh.geometry;
  // le seuil n'élague que les boîtes de l'arbre : le triangle rendu peut être plus loin que lui
  if (g.boundsTree) { const proche = g.boundsTree.closestPointToPoint(point, {}, 0, max); return proche && proche.distance <= max ? { d: proche.distance, point: proche.point } : null; }
  // arbre de sélection pas encore construit : estimation sur les sommets
  const pos = g.getAttribute('position'); let mini = Infinity, sommet = -1;
  for (let i = 0; i < pos.count; i++) { const d = v.fromBufferAttribute(pos, i).distanceToSquared(point); if (d < mini) { mini = d; sommet = i; } }
  mini = Math.sqrt(mini);
  return mini <= max ? { d: mini, point: new THREE.Vector3().fromBufferAttribute(pos, sommet) } : null;
}

/**
 * Distance d'un point à la surface d'une structure, dans le repère du modèle
 * assemblé. Renvoie Infinity au-delà de `max`, ou si la géométrie de la
 * structure n'est pas en mémoire.
 */
export const distance = (point, s, max) => auPlusPres(point, s, max)?.d ?? Infinity;

/**
 * Ancrage du repérage : le point de la structure la plus proche du point touché,
 * à moins de `portee`. Le modèle ne représente ni la graisse ni le tissu
 * sous-cutané, et sa peau flotte par endroits à plusieurs centimètres de la
 * première structure (fesse, hanche, genou). C'est de l'ancrage que se compte
 * le rayon exploré : compté depuis la peau, un petit rayon ne trouverait rien à
 * ces endroits. Sans structure à portée, le point touché reste le centre.
 * @returns {{point:THREE.Vector3, profondeur:number, s:object|null}}
 *          profondeur : distance du point touché à l'ancrage ; s : la structure qui le porte
 */
export function ancrage(structures, point, portee = 0.06) {
  let mini = portee, pied = null, premiere = null;
  for (const s of structures) {
    if (s.cat.id === 'peau') continue;
    const proche = auPlusPres(point, s, mini);
    if (proche && proche.d < mini) { mini = proche.d; pied = proche.point; premiere = s; }
  }
  return pied ? { point: pied.clone(), profondeur: mini, s: premiere } : { point: point.clone(), profondeur: 0, s: null };
}

/**
 * Structures situées à moins de `rayon` du point, de la plus proche à la plus
 * lointaine. La peau n'y figure pas : elle sert à toucher, pas à décrire.
 * @returns {{s:object, d:number}[]}
 */
export function voisinage(structures, point, rayon) {
  const liste = [];
  for (const s of structures) {
    if (s.cat.id === 'peau') continue;
    const d = distance(point, s, rayon);
    if (d !== Infinity) liste.push({ s, d });
  }
  return liste.sort((a, b) => a.d - b.d);
}

/**
 * Ce que le doigt touche : le premier plan sous le clic. Dans l'exploration, un
 * reclic au même endroit descend d'un plan (js/interaction.js) ; pour le
 * repérage, le point touché reste celui de la surface.
 * @param {{structure:object|null, point:THREE.Vector3|null, stack?:Array}} r  résultat d'un clic sur le modèle
 */
export const premierPlan = (r) => r.stack?.[0] || r;

/**
 * Région cutanée d'un point : la plage de peau touchée, sinon la plus proche à
 * moins de `portee` (on a touché un muscle entre deux plages, ou à travers une
 * peau rendue translucide). Null loin de toute peau.
 */
export function regionCutanee(peau, point, touchee, portee = 0.035) {
  if (touchee?.cat.id === 'peau') return touchee;
  let region = null, mini = portee;
  for (const s of peau) { const d = distance(point, s, mini); if (d < mini) { mini = d; region = s; } }
  return region;
}

/**
 * Enveloppe : nappe qui entoure toute une région (fascia ouvert, séreuse).
 * Elle est listée, mais jamais affichée pleine : elle cacherait tout le reste.
 */
export const estEnveloppe = (s) => !!s.cat.discret || (s.cat.id === 'fascia' && !!s.mat.ouvert);

/**
 * Opacité que le mode impose à une structure, ou `undefined` pour lui laisser
 * son affichage habituel.
 *   - avant de toucher : la peau est opaque, on touche un corps entier ;
 *   - point choisi : la peau s'efface, les voisines ressortent (même si leur
 *     couche était éteinte), le reste de ce qui est affiché passe en retrait ;
 *   - fiche ouverte depuis la liste : sa structure est seule en clair.
 * @param {object} s
 * @param {{zone?:{ids:Set<string>}|null, fiche?:object|null}} [etat]
 *        zone : les voisines du point choisi ; fiche : la structure dont on lit la fiche
 */
export function opacite(s, { zone = null, fiche = null } = {}) {
  const peau = s.cat.id === 'peau', voisine = !!zone?.ids.has(s.id);
  if (fiche) return s === fiche ? s.cat.opacite || 1 : peau ? 0.07 : voisine ? 0.2 : s.visible ? 0.08 : 0;
  if (peau) return zone ? 0.13 : 1;
  if (!zone) return undefined;
  if (estEnveloppe(s)) return voisine ? 0.16 : 0;
  if (voisine) return Math.max(0.85, s.cat.opacite);
  return s.visible ? 0.1 : 0;
}

/**
 * Région du corps où se trouve le point : celle de sa plage de peau, sinon
 * celle de la structure la plus proche. Null si le point n'a ni l'une ni l'autre.
 */
export const lieu = (regionPeau, voisins) => regionPeau?.region || voisins[0]?.s.region || null;

/** Régions où une douleur se ressent souvent loin de sa cause : la tête, le cou et le tronc. */
const A_DISTANCE = new Set(['tete', 'cou', 'thorax', 'abdomen', 'bassin', 'dos']);
export const douleurADistance = (region) => !!region && A_DISTANCE.has(region.id);

/** Une distance dite en clair : au contact, en millimètres sous le centimètre, en centimètres au-delà. */
export const lointain = (d) => (d < 0.0015 ? 'au contact' : Math.round(d * 1000) < 10 ? `à ${Math.round(d * 1000)} mm` : `à ${(d * 100).toFixed(1).replace('.', ',')} cm`);
