// Vue éclatée : écarte les structures tout en gardant leur ordre anatomique.
//
// Principe. Chaque structure garde sa forme et son orientation ; seule sa
// position change. Elle appartient à un segment du corps, qui a son repère : une
// origine et un axe (l'axe du tibia pour la jambe, celui de l'humérus pour le
// bras, la verticale pour le tronc), ou un simple centre pour la tête et
// l'épaule. Ces repères viennent du manifeste du modèle, où ils ont été
// calculés sur les os de chaque segment. Le déplacement combine quatre mouvements :
//   - radial : on s'éloigne de l'axe du segment, dans la direction où la
//     structure se trouve réellement, et d'autant plus loin qu'elle est
//     superficielle. Les couches se « pèlent » sans se croiser : l'os reste au
//     centre, les muscles forment une couronne, la peau est dehors ;
//   - axial : on s'écarte du milieu du segment le long de son axe, comme les
//     pièces d'une notice de montage alignées sur leur axe ;
//   - d'ensemble : les nerfs, les artères et les veines sortent en bloc. Chaque
//     arbre reste entier et reconnaissable, au lieu de se disperser en tronçons ;
//   - de segment : la tête monte, les membres s'écartent du tronc, chaque
//     segment s'éloigne du précédent, comme un mannequin démonté.
// S'y ajoute le déplacement manuel de chaque pièce, que l'on peut annuler.
//
// Le mouvement est porté par des ressorts légèrement sous-amortis : les pièces
// arrivent avec un petit rebond, les plus extérieures avec un peu de retard.
import * as THREE from 'three';

/**
 * Schéma du corps entier : un segment par région, et par côté pour les membres.
 *   regles    : par catégorie.
 *               radial : multiple de la portée de la pièce, à l'écart de l'axe de son segment
 *               axial  : multiple de sa hauteur sur cet axe, par rapport à l'origine du segment
 *               bloc   : déplacement d'ensemble de la catégorie, en mètres,
 *                        [vers le dehors, le long de l'axe, vers l'avant]
 *   decalages : déplacement de chaque segment, en mètres, [vers le dehors, vers le haut, vers l'avant]
 */
export const SCHEMA_CORPS = {
  segments: (model) => model.segments,
  regles: {
    os: { radial: 0.9, axial: 0.4 },
    cartilage: { radial: 1.0, axial: 0.4 },
    dent: { radial: 1.5, axial: 0.4 },
    articulation: { radial: 1.3, axial: 0.4 },
    bourse: { radial: 1.9, axial: 0.4 },
    muscle: { radial: 2.0, axial: 0.2 },
    tendon: { radial: 2.0, axial: 0.2 },
    fascia: { radial: 3.0, axial: 0.3 },
    peau: { radial: 3.8, axial: 0.35 },
    snc: { radial: 0.9, axial: 0.4 },
    sens: { radial: 1.3, axial: 0.3 },
    nerf: { radial: 0.35, axial: 0.1, bloc: [0.16, 0, -0.2] },
    artere: { radial: 0.35, axial: 0.1, bloc: [0.1, 0, 0.2] },
    veine: { radial: 0.35, axial: 0.1, bloc: [0.22, 0, 0.1] },
    lymphe: { radial: 0.5, axial: 0.15, bloc: [0.3, 0, 0.22] },
    coeur: { radial: 1.0, axial: 0.4, bloc: [0, 0, 0.18] },
    viscere: { radial: 1.1, axial: 0.4, bloc: [0, 0, 0.18] },
    sereuse: { radial: 2.2, axial: 0.4, bloc: [0, 0, 0.18] },
  },
  defaut: { radial: 1.5, axial: 0.4 },
  decalages: {
    tete: [0, 0.34, 0], cou: [0, 0.2, 0], thorax: [0, 0.08, 0], dos: [0, 0.04, -0.16], abdomen: [0, -0.04, 0], bassin: [0, -0.16, 0],
    epaule: [0.12, 0.1, 0], bras: [0.26, 0.02, 0], 'avant-bras': [0.36, -0.12, 0], main: [0.44, -0.3, 0],
    cuisse: [0.1, -0.34, 0], jambe: [0.14, -0.6, 0], pied: [0.16, -0.86, 0],
  },
};

const NUL = [0, 0, 0];

export class Exploder {
  /**
   * @param {import('./model.js').Model} model
   * @param {object} [schema]  règles de déplacement (voir SCHEMA_CORPS)
   */
  constructor(model, schema = SCHEMA_CORPS, { reducedMotion = false } = {}) {
    this.model = model; this.schema = schema; this.reducedMotion = reducedMotion;
    this.factor = 0;          // cible, de 0 (assemblé) à 1 (éclaté)
    this.floating = !reducedMotion;
    this.time = 0;

    // repères des segments
    this.segments = {};
    for (const [cle, def] of Object.entries(schema.segments(model) || {})) {
      const origine = new THREE.Vector3(...def.origine); const cote = Math.abs(origine.x) > 0.005 ? Math.sign(origine.x) : 0;
      const d = schema.decalages?.[cle.split('.')[0]] || NUL;
      this.segments[cle] = { cle, type: def.type || 'axe', origine, axe: new THREE.Vector3(...(def.axe || [0, 1, 0])).normalize(), cote, decalage: new THREE.Vector3(d[0] * cote, d[1], d[2]) };
    }
    const centre = model.bounds.getCenter(new THREE.Vector3());
    // une structure dont le segment est inconnu du manifeste suit le premier segment, sinon l'axe vertical du modèle
    const secours = Object.values(this.segments)[0] || { cle: 'modele', type: 'axe', origine: centre, axe: new THREE.Vector3(0, 1, 0), cote: 0, decalage: new THREE.Vector3() };

    let maxReach = 0.001; const rel = new THREE.Vector3();
    for (const s of model.structures) {
      const seg = this.segments[s.segment] || secours;
      const regle = schema.regles[s.cat.id] || schema.defaut;
      rel.copy(s.home.centre).sub(seg.origine);
      const axial = seg.type === 'axe' ? rel.dot(seg.axe) : 0;
      if (seg.type === 'axe') rel.addScaledVector(seg.axe, -axial); // composante perpendiculaire à l'axe
      const r = rel.length();
      // déplacement d'ensemble, dans le repère du segment : vers le dehors (du côté du segment, sinon de la pièce), le long de l'axe, vers l'avant
      const b = regle.bloc || NUL; const dehors = seg.cote || (Math.abs(s.home.centre.x) > 0.01 ? Math.sign(s.home.centre.x) : 0);
      const bloc = new THREE.Vector3(b[0] * dehors, 0, b[2]).addScaledVector(seg.axe, b[1]);
      s.x = {
        radial: regle.radial, kv: regle.axial, bloc, axe: seg.axe, decalage: seg.decalage,
        dir: r > 0.006 ? rel.clone().divideScalar(r) : new THREE.Vector3(), // posée sur l'axe : aucune direction
        reach: s.home.rayon,
        vertical: axial,
        user: new THREE.Vector3(),   // déplacement manuel (cible)
        vel: new THREE.Vector3(),
        grabbed: false,              // tenue par le pointeur : suit sans ressort
        phase: Math.random() * Math.PI * 2,
      };
      maxReach = Math.max(maxReach, s.x.reach);
    }
    // raideur : les pièces proches de l'axe répondent vite, les plus extérieures traînent un peu
    for (const s of model.structures) { s.x.stiff = 150 - 75 * Math.min(1, s.x.reach / maxReach); s.x.damp = 2 * Math.sqrt(s.x.stiff) * 0.62; }
    this._t = new THREE.Vector3(); this._a = new THREE.Vector3();
  }

  /** Position cible d'une structure pour un niveau d'éclatement donné. */
  targetOf(s, f = this.factor, withUser = true, out = new THREE.Vector3()) {
    const x = s.x;
    out.copy(x.dir).multiplyScalar(f * x.radial * x.reach).addScaledVector(x.bloc, f).addScaledVector(x.axe, f * x.kv * x.vertical).addScaledVector(x.decalage, f);
    if (withUser) out.add(x.user);
    return out;
  }

  /** Centre actuel d'une structure dans la scène. */
  centreOf(s, out = new THREE.Vector3()) { return out.copy(s.home.centre).add(s.offset); }

  /** Boîte englobant les structures retenues, pour un niveau d'éclatement donné. */
  boundsAt(f = this.factor, keep = (s) => s.visible, withUser = true) {
    const box = new THREE.Box3(); const b = new THREE.Box3(); const t = new THREE.Vector3();
    for (const s of this.model.structures) { if (!keep(s)) continue; this.targetOf(s, f, withUser, t); b.copy(s.home.box).translate(t); box.union(b); }
    return box;
  }

  setUser(s, v) { s.x.user.copy(v); }
  hasUser(s) { return s.x.user.lengthSq() > 1e-8; }
  moved() { return this.model.structures.filter((s) => this.hasUser(s)); }
  /** Remet une structure (ou toutes) à sa place. */
  resetUser(s) { if (s) s.x.user.set(0, 0, 0); else for (const o of this.model.structures) o.x.user.set(0, 0, 0); }

  /** Avance les ressorts. Renvoie vrai tant qu'une pièce bouge. */
  update(dt) {
    this.time += dt; let moving = false; const t = this._t, a = this._a;
    const bob = this.floating && this.factor > 0.02 ? 0.0016 * this.factor : 0;
    for (const s of this.model.structures) {
      const x = s.x; this.targetOf(s, this.factor, true, t);
      if (bob && !x.grabbed) { t.x += Math.sin(this.time * 0.9 + x.phase) * bob; t.y += Math.sin(this.time * 0.7 + x.phase * 1.7) * bob * 1.4; t.z += Math.cos(this.time * 0.8 + x.phase) * bob; }
      if (x.grabbed || this.reducedMotion) { if (!s.offset.equals(t)) { s.offset.copy(t); moving = true; } x.vel.set(0, 0, 0); }
      else {
        a.copy(t).sub(s.offset).multiplyScalar(x.stiff).addScaledVector(x.vel, -x.damp);
        x.vel.addScaledVector(a, dt); s.offset.addScaledVector(x.vel, dt);
        if (x.vel.lengthSq() > 1e-9 || s.offset.distanceToSquared(t) > 1e-10) moving = true; else s.offset.copy(t);
      }
      if (!s.mesh.position.equals(s.offset)) { s.mesh.position.copy(s.offset); s.mesh.updateMatrix(); }
    }
    return moving || bob > 0;
  }
}
