// La scène : studio clair, éclairage, caméra, navigation et halo de sélection.
//
// Le rendu est « à la demande » : une image n'est calculée que si quelque chose a
// changé (caméra, animation, état). L'application reste ainsi légère au repos.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutlinePass } from 'three/addons/postprocessing/OutlinePass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export class ViewerError extends Error { constructor(code, message) { super(message); this.code = code; } }

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export class Viewer {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {{quality?:'haute'|'legere', padding?:{top:number,bottom:number}, ombres?:boolean, recul?:number}} [opt]
   *        ombres : ombres portées (coûteuses : toute la scène est dessinée une seconde fois)
   *        recul  : distance maximale de la caméra, en mètres
   */
  constructor(canvas, { quality = 'haute', padding = { top: 24, bottom: 120 }, ombres = quality === 'haute', recul = 9 } = {}) {
    this.canvas = canvas; this.quality = quality; this.padding = padding; this.ombres = ombres;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    try {
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    } catch (e) { throw new ViewerError('webgl', 'WebGL 2 n’est pas disponible dans ce navigateur.'); }
    const r = this.renderer;
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = ombres; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, quality === 'haute' ? 2 : 1.25);
    r.setPixelRatio(this.pixelRatio);

    this.scene = new THREE.Scene();
    this.scene.background = this._backdrop();
    const pmrem = new THREE.PMREMGenerator(r);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; pmrem.dispose();
    this.scene.environmentIntensity = 0.62;

    this.camera = new THREE.PerspectiveCamera(30, 1, 0.01, Math.max(30, recul * 3));
    this.camera.position.set(-0.6, 0.4, 1.4);
    this.scene.add(this.camera);

    // Lumière principale : suit la caméra, décalée en haut à gauche, comme un studio
    // où l'on ferait tourner la pièce sur un plateau. Elle porte les ombres.
    this.key = new THREE.DirectionalLight(0xffffff, 2.35);
    this.key.castShadow = ombres;
    this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.bias = -0.00025; this.key.shadow.normalBias = 0.0025; this.key.shadow.radius = 5;
    this.scene.add(this.key, this.key.target);
    this.fill = new THREE.DirectionalLight(0xdfe8ff, 0.55); this.camera.add(this.fill); this.fill.position.set(0.9, -0.2, 0.6);
    this._keyOffset = new THREE.Vector3(-0.55, 0.85, 0.75).normalize();
    this.sceneRadius = 0.5;

    // Sol : reçoit seulement l'ombre portée, pour ancrer le modèle sans le poser sur un socle.
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity: 0.16 }));
    this.floor.rotation.x = -Math.PI / 2; this.floor.position.y = -0.004; this.floor.receiveShadow = true; this.floor.visible = ombres;
    this.scene.add(this.floor);

    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, { enableDamping: !this.reducedMotion, dampingFactor: 0.085, rotateSpeed: 0.9, zoomSpeed: 1.1, panSpeed: 0.9, minDistance: 0.06, maxDistance: recul, zoomToCursor: true, autoRotateSpeed: 1.6 });
    this.controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    this.controls.addEventListener('change', () => { this._dirty = true; this.onCameraChange?.(); });
    this.controls.addEventListener('start', () => { this._tween = null; this._userMoved = true; this.onUserMove?.(); });

    // Post-traitement : rendu, halo de sélection, conversion de couleur finale.
    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: quality === 'haute' ? 4 : 0 });
    this.composer = new EffectComposer(r, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    // Le halo est calculé sur une scène à part, qui ne contient que des doubles des pièces
    // sélectionnées. OutlinePass dessine sinon la profondeur de toute la scène pour distinguer
    // contours visibles et cachés : ici les deux ont la même couleur, cette passe ne servirait à rien.
    this._halo = new THREE.Scene(); this._doubles = []; this._matHalo = new THREE.MeshBasicMaterial();
    this.outline = new OutlinePass(new THREE.Vector2(4, 4), this._halo, this.camera, []);
    Object.assign(this.outline, { edgeStrength: 5.5, edgeGlow: 0.55, edgeThickness: 2.2, pulsePeriod: 0, enabled: false });
    this.outline.visibleEdgeColor.set('#1f4dff'); this.outline.hiddenEdgeColor.set('#1f4dff');
    this.composer.addPass(this.outline);
    this.composer.addPass(new OutputPass());

    this._frame = new Set(); this._after = new Set(); this._dirty = true; this._tween = null; this._last = performance.now();
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.onContextLost?.(); });
    canvas.addEventListener('webglcontextrestored', () => { this._dirty = true; this.onContextRestored?.(); });
    this._ro = new ResizeObserver(() => this.resize()); this._ro.observe(canvas.parentElement);
    this.resize();
    this._raf = requestAnimationFrame((t) => this._loop(t));
  }

  /** Fond de studio : dégradé radial clair, plus lumineux derrière le modèle. */
  _backdrop() {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
    const grad = g.createRadialGradient(256, 215, 20, 256, 256, 400);
    grad.addColorStop(0, '#f6f7f8'); grad.addColorStop(0.55, '#e7eaed'); grad.addColorStop(1, '#cfd5da');
    g.fillStyle = grad; g.fillRect(0, 0, 512, 512);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }

  resize() {
    const el = this.canvas.parentElement; const w = Math.max(2, el.clientWidth), h = Math.max(2, el.clientHeight);
    if (w === this.width && h === this.height) return;
    this.width = w; this.height = h;
    this.renderer.setSize(w, h, false); this.composer.setPixelRatio(this.pixelRatio); this.composer.setSize(w, h);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this._dirty = true; this.onResize?.(w, h);
  }

  /** Demande le calcul d'une nouvelle image. */
  invalidate() { this._dirty = true; }
  /** Fonction appelée à chaque image ; elle renvoie vrai tant qu'elle anime quelque chose. */
  onFrame(fn) { this._frame.add(fn); return () => this._frame.delete(fn); }
  /** Fonction appelée après chaque image effectivement rendue. */
  afterRender(fn) { this._after.add(fn); return () => this._after.delete(fn); }

  _loop(now) {
    const dt = Math.min(0.05, (now - this._last) / 1000); this._last = now;
    let active = false;
    if (this._tween) active = this._stepTween(dt) || active;
    this.controls.update(dt);
    for (const fn of this._frame) active = fn(dt, now) || active;
    if (active || this._dirty) {
      this._dirty = false;
      // la lumière principale accompagne la caméra et vise le centre de la scène
      this.key.position.copy(this._keyOffset).applyQuaternion(this.camera.quaternion).multiplyScalar(this.sceneRadius * 4 + 1).add(this.controls.target);
      this.key.target.position.copy(this.controls.target);
      for (const d of this._doubles) { const src = d.userData.source; if (d.geometry !== src.geometry) d.geometry = src.geometry; d.matrix.copy(src.matrixWorld); d.matrixWorldNeedsUpdate = true; } // les doubles suivent leurs pièces (et leur géométrie, si la couche vient d’arriver)
      this.composer.render(dt);
      for (const fn of this._after) fn();
    }
    this._raf = requestAnimationFrame((t) => this._loop(t));
  }

  /**
   * Rayon de la scène : règle l'étendue des ombres (grandit avec l'éclatement).
   * Les décalages qui évitent les taches d'auto-ombrage suivent la taille d'un
   * point de la carte d'ombre : réglés pour une jambe, ils marbreraient un corps entier.
   */
  setSceneRadius(radius) {
    if (Math.abs(radius - this.sceneRadius) < 0.01) return;
    this.sceneRadius = radius; const sh = this.key.shadow; const c = sh.camera; const e = radius * 1.25;
    c.left = -e; c.right = e; c.top = e; c.bottom = -e; c.near = 0.05; c.far = radius * 8 + 3; c.updateProjectionMatrix();
    const point = (2 * e) / sh.mapSize.x; // côté d'un point de la carte d'ombre, en mètres
    sh.normalBias = Math.max(0.0025, point * 3); sh.bias = -Math.max(0.00025, point * 0.35);
    this._dirty = true;
  }

  /** Hauteur du sol : il descend sous les pièces quand la vue éclatée les fait passer plus bas. */
  setFloor(y) { const v = Math.min(-0.004, y - 0.004); if (Math.abs(v - this.floor.position.y) > 1e-4) { this.floor.position.y = v; this._dirty = true; } }

  // ----------------------------------------------------------------- caméra

  /** Distance à laquelle une boîte tient dans le cadre, quelle que soit l'orientation autour de la verticale. */
  fitDistance(box, margin = 1.1) {
    const s = box.getSize(new THREE.Vector3()); const wide = Math.max(s.x, s.z);
    const usable = Math.max(0.3, (this.height - this.padding.top - this.padding.bottom) / this.height);
    const tv = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)); const th = tv * this.camera.aspect;
    return Math.max((s.y / 2) / (tv * usable), (wide / 2) / th) * margin + wide / 2;
  }

  /** Décalage vertical de la cible pour centrer le modèle dans la zone libre (au-dessus de la manette). */
  _padShift(distance) {
    const perPixel = (2 * distance * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))) / this.height;
    return ((this.padding.bottom - this.padding.top) / 2) * perPixel;
  }

  /**
   * Amène la caméra sur une boîte.
   * @param {THREE.Box3} box
   * @param {{dir?:number[]|THREE.Vector3, animate?:boolean, margin?:number, distance?:number}} [opt]
   */
  frame(box, { dir, animate = true, margin = 1.1, distance } = {}) {
    const centre = box.getCenter(new THREE.Vector3());
    const d = distance ?? this.fitDistance(box, margin);
    const direction = dir ? (Array.isArray(dir) ? new THREE.Vector3(...dir) : dir.clone()).normalize() : this.camera.position.clone().sub(this.controls.target).normalize();
    centre.y -= this._padShift(d);
    this.moveTo(centre, direction, d, animate);
  }

  /** Déplace la caméra en tournant autour de la cible, plutôt qu'en ligne droite à travers le modèle. */
  moveTo(target, direction, distance, animate = true) {
    const to = new THREE.Spherical().setFromVector3(direction); to.radius = distance; to.makeSafe();
    if (!animate || this.reducedMotion) { this._apply(target, to); this._tween = null; return; }
    const from = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target));
    let dTheta = to.theta - from.theta; dTheta = Math.atan2(Math.sin(dTheta), Math.cos(dTheta)); // chemin le plus court
    this._tween = { t: 0, dur: 0.75, from, dTheta, dPhi: to.phi - from.phi, dR: to.radius - from.radius, t0: this.controls.target.clone(), t1: target.clone() };
  }

  _apply(target, sph) {
    this.controls.target.copy(target);
    this.camera.position.setFromSpherical(sph).add(target);
    this.camera.lookAt(target); this._dirty = true;
  }

  _stepTween(dt) {
    const w = this._tween; w.t = Math.min(1, w.t + dt / w.dur); const k = ease(w.t);
    const s = new THREE.Spherical(w.from.radius + w.dR * k, w.from.phi + w.dPhi * k, w.from.theta + w.dTheta * k); s.makeSafe();
    this._apply(w.t0.clone().lerp(w.t1, k), s);
    if (w.t >= 1) { this._tween = null; return false; }
    return true;
  }

  get distance() { return this.camera.position.distanceTo(this.controls.target); }

  /** Rapproche (facteur < 1) ou éloigne (facteur > 1) la caméra. */
  zoomBy(factor) {
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    const d = THREE.MathUtils.clamp(this.distance * factor, this.controls.minDistance, this.controls.maxDistance);
    this.moveTo(this.controls.target.clone(), dir, d, true); if (this._tween) this._tween.dur = 0.28;
  }

  /** Règle directement la distance (utilisé pendant l'éclatement). */
  setDistance(d) {
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    this.camera.position.copy(this.controls.target).addScaledVector(dir, THREE.MathUtils.clamp(d, this.controls.minDistance, this.controls.maxDistance)); this._dirty = true;
  }

  /** Tourne autour de la verticale d'un angle donné (radians). */
  rotateBy(angle) {
    const s = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target)); s.theta += angle;
    this.moveTo(this.controls.target.clone(), new THREE.Vector3().setFromSpherical(s).normalize(), s.radius, true); if (this._tween) this._tween.dur = 0.4;
  }

  setAutoRotate(on) { this.controls.autoRotate = !!on; this._dirty = true; if (on) this._autoStop ??= this.onFrame(() => this.controls.autoRotate); }

  // ------------------------------------------------------------ sélection

  /** Halo autour des maillages donnés (tableau vide pour l'éteindre). */
  setOutlined(meshes, color = '#1f4dff') {
    this._halo.remove(...this._doubles);
    this._doubles = meshes.map((m) => { const d = new THREE.Mesh(m.geometry, this._matHalo); d.matrixAutoUpdate = false; d.frustumCulled = false; d.userData.source = m; return d; });
    if (this._doubles.length) this._halo.add(...this._doubles);
    this.outline.selectedObjects = this._doubles; this.outline.enabled = meshes.length > 0;
    this.outline.visibleEdgeColor.set(color); this.outline.hiddenEdgeColor.set(color);
    this._dirty = true;
  }

  /** Position écran (pixels CSS) d'un point de la scène ; `behind` si derrière la caméra. */
  toScreen(v, out = {}) {
    const p = this._p ??= new THREE.Vector3(); p.copy(v).project(this.camera);
    out.x = (p.x * 0.5 + 0.5) * this.width; out.y = (-p.y * 0.5 + 0.5) * this.height; out.behind = p.z > 1 || p.z < -1; out.depth = p.z;
    return out;
  }

  dispose() { cancelAnimationFrame(this._raf); this._ro.disconnect(); this.controls.dispose(); this.renderer.dispose(); }
}
