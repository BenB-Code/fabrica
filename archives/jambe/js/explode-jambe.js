// Extrait de js/explode.js, tel qu'il était avant le retrait du modèle de la
// jambe seule (décembre 2026) : le schéma de vue éclatée de la jambe, et ce que
// la classe Exploder faisait pour lui. Ce fichier n'est pas un module prêt à
// l'emploi : il garde le code retiré.

/**
 * Schéma de la jambe : un seul segment, l'axe du tibia.
 *   radial   : multiple de la distance moyenne à l'axe
 *   axial    : multiple de la hauteur par rapport au milieu de la jambe
 *   bloc     : déplacement d'ensemble de la catégorie, en mètres (x vers le côté interne, z vers l'avant)
 */
export const SCHEMA_JAMBE = {
  segments(model) {
    const tibia = model.get('tibia');
    const y = tibia ? tibia.home.centre.y : model.bounds.getCenter(new THREE.Vector3()).y;
    return { jambe: { type: 'axe', origine: [0, y, 0], axe: [0, 1, 0] } };
  },
  regles: {
    os: { radial: 1.5, axial: 0.85 },
    articulation: { radial: 1.9, axial: 0.85 },
    bourse: { radial: 2.6, axial: 0.85 },
    muscle: { radial: 3.0, axial: 0.35 },
    tendon: { radial: 3.0, axial: 0.35 },
    'muscle-cuisse': { radial: 2.6, axial: 0.8, bloc: [0, 0.07, 0] },
    fascia: { radial: 4.4, axial: 0.5 },
    peau: { radial: 5.4, axial: 0.6 },
    nerf: { radial: 0.35, axial: 0.1, bloc: [-0.34, 0, 0.04] },
    artere: { radial: 0.35, axial: 0.1, bloc: [0.31, 0, 0.12] },
    veine: { radial: 0.35, axial: 0.1, bloc: [0.42, 0, -0.1] },
  },
  defaut: { radial: 2.3, axial: 0.6 },
  /** Structures qui enveloppent toute la jambe : leur centre est sur l'axe, on leur donne une direction. */
  particuliers: {
    'crural-fascia': { dir: [-1, 0, 0.2], portee: 0.075 },
    'interosseous-membrane-of-leg': { dir: [-0.5, 0, -1], portee: 0.035 },
  },
};

// Le schéma du corps entier portait `blocLocal: true` et `particuliers: {}`.
// Dans le constructeur d'Exploder (schéma par défaut : SCHEMA_JAMBE) :
//
//   this.yMid = secours.origine.y; // milieu du segment principal (jambe), lu par js/callouts.js
//   ...
//   const seg = this.segments[s.segment] || secours; const special = schema.particuliers?.[s.id];
//   ...
//   // déplacement d'ensemble : dans le repère du monde (jambe) ou du segment (corps : dehors, axe, avant)
//   const b = regle.bloc || NUL; const bloc = new THREE.Vector3();
//   if (schema.blocLocal) { const dehors = seg.cote || (Math.abs(s.home.centre.x) > 0.01 ? Math.sign(s.home.centre.x) : 0); bloc.set(b[0] * dehors, 0, b[2]).addScaledVector(seg.axe, b[1]); }
//   else bloc.set(b[0], b[1], b[2]);
//   s.x = {
//     ...
//     dir: special ? new THREE.Vector3(...special.dir).normalize() : (r > 0.006 ? rel.clone().divideScalar(r) : new THREE.Vector3()),
//     reach: special ? special.portee : s.home.rayon,
//     ...
//   };
