// Repères numérotés, à la manière d'une vue éclatée de notice technique.
//
// Chaque pastille porte le numéro de la structure dans la nomenclature ; un trait
// de rappel la relie à la pièce. Les repères sont dessinés sur un canvas 2D posé
// par-dessus la scène, recalculé à chaque image rendue.
import * as THREE from 'three';

const ENCRE = '#15233b';
const BLEU = '#1f4dff';
const R = 9.5;           // rayon d'une pastille
const ECART = 27;        // distance minimale entre deux pastilles
const MAXI = 46;         // au-delà, la planche devient illisible
const TAILLE_MIN = 52;   // px : une pièce plus petite à l'écran n'est numérotée qu'en zoomant

export class Callouts {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {object} o
   * @param {()=>THREE.Vector3} [o.centre]  centre de la planche, dont les pastilles s'écartent
   */
  constructor(canvas, { viewer, model, exploder, store, centre }) {
    this.canvas = canvas; this.g = canvas.getContext('2d');
    this.viewer = viewer; this.model = model; this.exploder = exploder; this.store = store;
    this.centre = centre || (() => this._a.set(0, exploder.yMid, 0));
    this.placed = [];         // pastilles affichées : { x, y, r, s }
    this.hidden = false;      // masqué pendant un quiz, pour ne pas souffler la réponse
    this.extra = null;        // dessin supplémentaire fourni par un mode (remontage, douleur)
    this.sansFil = false;     // en remontage, le pointillé vers l'emplacement donnerait la solution
    this._a = new THREE.Vector3(); this._b = new THREE.Vector3(); this._p = {}; this._q = {};
    document.fonts?.ready.then(() => viewer.invalidate());
  }

  resize(w, h) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`; this.canvas.style.height = `${h}px`;
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0); this.w = w; this.h = h;
  }

  /** Structure dont la pastille se trouve sous ce point (coordonnées du canvas). */
  hitTest(x, y) {
    for (const p of this.placed) if (Math.hypot(x - p.x, y - p.y) <= p.r + 3) return p.s;
    return null;
  }

  draw() {
    const g = this.g, st = this.store.get(); g.clearRect(0, 0, this.w, this.h); this.placed.length = 0;
    if (this.hidden) { this.extra?.(g, this); return; }
    const sel = st.selectedId ? this.model.get(st.selectedId) : null;
    const showNumbers = st.reperes && (st.explode >= 0.12 || st.reperesToujours);

    // fil d'Ariane : une pièce déplacée à la main reste reliée à son emplacement
    g.setLineDash([4, 4]); g.lineWidth = 1.25; g.strokeStyle = 'rgba(31,77,255,.75)';
    for (const s of (this.sansFil ? [] : this.exploder.moved())) {
      if (s.opacity < 0.05) continue;
      const slot = this._a.copy(s.home.centre).add(this.exploder.targetOf(s, this.exploder.factor, false, this._b));
      const a = this.viewer.toScreen(slot, this._p), b = this.viewer.toScreen(this.exploder.centreOf(s, this._b), this._q);
      if (a.behind || b.behind) continue;
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      g.beginPath(); g.arc(a.x, a.y, 5, 0, 6.2832); g.stroke();
    }
    g.setLineDash([]);

    if (showNumbers || sel) {
      // centre apparent du modèle : les pastilles s'en écartent, comme sur une planche
      const mid = this.viewer.toScreen(this.centre(), {});
      const camDist = this.viewer.distance; const pxPerUnit = this.h / (2 * Math.tan(THREE.MathUtils.degToRad(this.viewer.camera.fov / 2)));
      const items = [];
      for (const s of this.model.structures) {
        if (!s.charge) continue;
        if (s !== sel && (!showNumbers || s.opacity < 0.3)) continue;
        if (s.opacity < 0.05 && s !== sel) continue;
        const a = this.viewer.toScreen(this.exploder.centreOf(s, this._b), {});
        if (a.behind || a.x < -20 || a.y < -20 || a.x > this.w + 20 || a.y > this.h + 20) continue;
        let dx = a.x - mid.x, dy = a.y - mid.y; const l = Math.hypot(dx, dy);
        if (l < 8) { dx = 0.8; dy = -0.6; } else { dx /= l; dy /= l; }
        // taille apparente de la pièce : les repères se multiplient à mesure que l'on zoome
        const px = (s.home.box.getSize(this._a).length() / camDist) * pxPerUnit;
        if (px < TAILLE_MIN && s !== sel) continue;
        items.push({ s, ax: a.x, ay: a.y, dx, dy, prio: (s === sel ? 1e6 : 0) + px });
      }
      items.sort((p, q) => q.prio - p.prio);
      g.font = '700 13px "Sofia Sans Extra Condensed", "Sofia Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const it of items) {
        if (this.placed.length >= MAXI && it.s !== sel) break;
        const isSel = it.s === sel; const r = isSel ? R + 3 : R;
        // la pastille cherche une place libre en s'éloignant de la pièce
        let x = 0, y = 0, ok = false;
        for (let d = 28; d <= 76; d += 16) {
          x = it.ax + it.dx * d; y = it.ay + it.dy * d;
          if (x < r + 4 || y < r + 4 || x > this.w - r - 4 || y > this.h - r - 4) continue;
          ok = !this.placed.some((p) => Math.hypot(p.x - x, p.y - y) < ECART + (isSel ? 3 : 0)); if (ok) break;
        }
        if (!ok && !isSel) continue;
        if (!ok) { x = THREE.MathUtils.clamp(it.ax + it.dx * 34, r + 4, this.w - r - 4); y = THREE.MathUtils.clamp(it.ay + it.dy * 34, r + 4, this.h - r - 4); }
        // trait de rappel, point d'ancrage, puis pastille : blanche cerclée d'encre comme sur un plan,
        // pleine et bleue pour la pièce sélectionnée
        g.strokeStyle = isSel ? BLEU : 'rgba(21,35,59,.62)'; g.lineWidth = isSel ? 1.75 : 1;
        g.beginPath(); g.moveTo(it.ax, it.ay); g.lineTo(x - it.dx * r, y - it.dy * r); g.stroke();
        g.fillStyle = isSel ? BLEU : ENCRE; g.beginPath(); g.arc(it.ax, it.ay, isSel ? 3 : 2, 0, 6.2832); g.fill();
        g.fillStyle = isSel ? BLEU : '#fff'; g.strokeStyle = isSel ? '#fff' : ENCRE; g.lineWidth = isSel ? 1.75 : 1.25;
        g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); g.stroke();
        g.fillStyle = isSel ? '#fff' : ENCRE; g.font = `700 ${isSel ? 15 : 13.5}px "Sofia Sans Extra Condensed", "Sofia Sans", sans-serif`;
        g.fillText(String(it.s.numero), x, y + 0.5);
        this.placed.push({ x, y, r, s: it.s });
        if (isSel) this._tag(g, it.s.nom, x, y, r, it.dx);
      }
    }
    this.extra?.(g, this);
  }

  /** Étiquette du nom, à côté de la pastille sélectionnée. */
  _tag(g, text, x, y, r, dx) {
    g.font = '600 13px "Sofia Sans", system-ui, sans-serif';
    const w = Math.min(260, g.measureText(text).width) + 18; const h = 24;
    let left = dx >= 0 ? x + r + 5 : x - r - 5 - w; left = THREE.MathUtils.clamp(left, 4, this.w - w - 4);
    const top = THREE.MathUtils.clamp(y - h / 2, 4, this.h - h - 4);
    g.fillStyle = '#fff'; g.strokeStyle = BLEU; g.lineWidth = 1.5;
    g.beginPath(); g.roundRect(left, top, w, h, 7); g.fill(); g.stroke();
    g.fillStyle = ENCRE; g.textAlign = 'left'; g.fillText(text, left + 9, top + h / 2 + 0.5, 260); g.textAlign = 'center';
  }
}
