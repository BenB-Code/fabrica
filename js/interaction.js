// Pointeur sur la scène : survol, clic de sélection et glisser-déposer d'une pièce.
//
// La sélection lance un rayon depuis la caméra. Deux raffinements la rendent
// agréable sur un modèle anatomique dense :
//   - tolérance : un nerf ou une artère de 2 mm est presque impossible à viser.
//     Si le clic tombe juste à côté d'une structure fine, c'est elle qu'on retient ;
//   - profondeur : recliquer au même endroit sélectionne la structure située
//     juste derrière, ce qui permet d'atteindre les plans profonds sans rien masquer.
//
// Avec des milliers de structures, on ne teste pas chaque maillage : un premier
// tri écarte ceux dont la boîte englobante n'est pas sur le trajet du rayon.
import * as THREE from 'three';

const CLICK_MOVE = 6;      // px : au-delà, le geste est un déplacement de caméra
const CLICK_TIME = 650;    // ms
const RING = [[1, 0], [0.71, 0.71], [0, 1], [-0.71, 0.71], [-1, 0], [-0.71, -0.71], [0, -1], [0.71, -0.71]];

export class Interaction {
  /**
   * @param {object} o
   * @param {import('./viewer.js').Viewer} o.viewer
   * @param {import('./model.js').Model} o.model
   * @param {(s:object)=>boolean} o.pickable   la structure peut-elle être touchée ?
   * @param {(s:object)=>boolean} o.draggable  la structure peut-elle être déplacée à la main ?
   */
  constructor({ viewer, model, pickable, draggable }) {
    this.viewer = viewer; this.model = model; this.pickable = pickable; this.draggable = draggable;
    this.ray = new THREE.Raycaster(); this.ndc = new THREE.Vector2();
    this.enabled = true; this.hoverEnabled = true;
    this.on = { hover: null, pick: null, dblpick: null, dragStart: null, drag: null, dragEnd: null };
    this._down = null; this._drag = null; this._last = null; this._hoverPending = null; this._hovered = null;
    this._box = new THREE.Box3();
    const stage = viewer.canvas.parentElement; const c = viewer.canvas;
    // phase de capture sur le parent : on passe avant OrbitControls, pour pouvoir lui retirer le geste
    stage.addEventListener('pointerdown', (e) => this._onDown(e), true);
    c.addEventListener('pointermove', (e) => this._onMove(e));
    c.addEventListener('pointerup', (e) => this._onUp(e));
    c.addEventListener('pointercancel', (e) => this._onUp(e, true));
    c.addEventListener('pointerleave', () => this._setHover(null));
    c.addEventListener('dblclick', (e) => { if (!this.enabled) return; const r = this.pick(e.clientX, e.clientY); if (r.structure) this.on.dblpick?.(r, e); });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    viewer.onFrame(() => { this._flushHover(); return false; });
  }

  _setRay(clientX, clientY) {
    const r = this.viewer.canvas.getBoundingClientRect();
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.viewer.camera);
  }

  /** Structures que l'on peut toucher en ce moment. */
  _targets() { const out = []; for (const s of this.model.structures) if (s.charge && this.pickable(s)) out.push(s); return out; }

  /** Maillages dont la boîte englobante, à sa position actuelle, est sur le trajet du rayon. */
  _near(targets) {
    const out = []; const b = this._box; const ray = this.ray.ray;
    for (const s of targets) { b.copy(s.home.box).translate(s.offset); if (ray.intersectsBox(b)) out.push(s.mesh); }
    return out;
  }

  /** Structures traversées par le rayon, de la plus proche à la plus lointaine. */
  _stack(targets) {
    this.ray.firstHitOnly = false;
    const seen = new Map();
    for (const h of this.ray.intersectObjects(this._near(targets), false)) { const s = h.object.userData.structure; if (s && !seen.has(s)) seen.set(s, h); }
    return [...seen.entries()].map(([structure, h]) => ({ structure, point: h.point, distance: h.distance, face: h.face })).sort((a, b) => a.distance - b.distance);
  }

  _first(targets) {
    this.ray.firstHitOnly = true;
    const h = this.ray.intersectObjects(this._near(targets), false)[0];
    return h ? { structure: h.object.userData.structure, point: h.point, distance: h.distance, face: h.face } : null;
  }

  /**
   * Structure sous un point de l'écran.
   * @returns {{structure:object|null, point:THREE.Vector3|null, distance:number, stack:Array, near:boolean}}
   *          `near` : la structure a été retenue par tolérance, pas par impact direct.
   */
  pick(clientX, clientY, { tolerance = 7, stack = true } = {}) {
    const targets = this._targets();
    this._setRay(clientX, clientY);
    const list = stack ? this._stack(targets) : [this._first(targets)].filter(Boolean);
    let hit = list[0] || null; let near = false;
    if (tolerance > 0 && (!hit || !hit.structure.cat.fin)) {
      // autour du point : une structure fine au premier plan l'emporte
      let best = null;
      for (const [dx, dy] of RING) {
        this._setRay(clientX + dx * tolerance, clientY + dy * tolerance);
        const h = this._first(targets); if (!h) continue;
        const ok = hit ? (h.structure.cat.fin && h.structure !== hit.structure && h.distance < hit.distance + 0.004) : true;
        if (ok && (!best || (h.structure.cat.fin && !best.structure.cat.fin) || (h.structure.cat.fin === best.structure.cat.fin && h.distance < best.distance))) best = h;
      }
      if (best) { hit = best; near = true; if (stack) list.unshift(best); }
    }
    return { structure: hit?.structure || null, point: hit?.point || null, distance: hit?.distance ?? Infinity, face: hit?.face || null, stack: list, near };
  }

  // ----------------------------------------------------------------- gestes

  _onDown(e) {
    if (!this.enabled || e.target !== this.viewer.canvas || (e.pointerType === 'mouse' && e.button !== 0)) return;
    this._down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
    this._setHover(null);
    const r = this.pick(e.clientX, e.clientY, { tolerance: e.pointerType === 'touch' ? 14 : 7, stack: false });
    if (r.structure && this.draggable(r.structure)) {
      const s = r.structure; const cam = this.viewer.camera;
      const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(cam.getWorldDirection(new THREE.Vector3()), r.point);
      this._drag = { s, plane, grab: r.point.clone(), start: s.x.user.clone(), moved: false };
      s.x.grabbed = true; this.viewer.controls.enabled = false;
      try { this.viewer.canvas.setPointerCapture(e.pointerId); } catch { /* pointeur déjà relâché */ }
      this.viewer.canvas.style.cursor = 'grabbing';
      this.on.dragStart?.(s, e);
    }
  }

  _onMove(e) {
    if (this._drag) {
      this._setRay(e.clientX, e.clientY);
      const p = this.ray.ray.intersectPlane(this._drag.plane, new THREE.Vector3());
      if (p) { const d = this._drag; d.s.x.user.copy(d.start).add(p).sub(d.grab); d.moved = true; this.viewer.invalidate(); this.on.drag?.(d.s, e); }
      return;
    }
    if (e.pointerType === 'mouse' && e.buttons === 0 && this.enabled && this.hoverEnabled) this._hoverPending = { x: e.clientX, y: e.clientY };
    else this._hoverPending = null;
  }

  _onUp(e, cancelled = false) {
    const down = this._down; this._down = null;
    if (this._drag) {
      const d = this._drag; this._drag = null; d.s.x.grabbed = false; this.viewer.controls.enabled = true;
      this.viewer.canvas.style.cursor = ''; this.viewer.invalidate();
      this.on.dragEnd?.(d.s, { moved: d.moved, cancelled }, e);
      if (d.moved) return; // un vrai déplacement n'est pas un clic
    }
    if (cancelled || !down || !this.enabled) return;
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > CLICK_MOVE || performance.now() - down.t > CLICK_TIME) return;
    const r = this.pick(e.clientX, e.clientY, { tolerance: e.pointerType === 'touch' ? 14 : 7 });
    // reclic au même endroit : on descend d'un plan
    const ids = r.stack.map((h) => h.structure.id).join('|'); const L = this._last;
    if (L && r.stack.length > 1 && L.ids === ids && Math.hypot(e.clientX - L.x, e.clientY - L.y) < 5) {
      L.index = (L.index + 1) % r.stack.length; const h = r.stack[L.index];
      r.structure = h.structure; r.point = h.point; r.distance = h.distance; r.depth = L.index;
    } else this._last = { x: e.clientX, y: e.clientY, ids, index: 0 };
    this.on.pick?.(r, e);
  }

  // ----------------------------------------------------------------- survol

  _flushHover() {
    const p = this._hoverPending; if (!p) return; this._hoverPending = null;
    const r = this.pick(p.x, p.y, { stack: false });
    this._setHover(r.structure, p.x, p.y);
    this.viewer.canvas.style.cursor = r.structure ? (this.draggable(r.structure) ? 'grab' : 'pointer') : '';
  }

  _setHover(s, x, y) {
    if (s === this._hovered && !s) return;
    this._hovered = s; this.on.hover?.(s, x, y);
  }

  /** Oublie le dernier clic (après un changement de vue, par exemple). */
  forget() { this._last = null; }
}
