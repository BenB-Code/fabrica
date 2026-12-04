// Remontage : les pièces d'un kit sont sorties et rangées de part et d'autre du
// modèle. Le joueur les fait glisser à leur place ; une pièce bien présentée
// s'enclenche d'elle-même.
//
// Le glisser se fait dans le plan de l'écran : on ne règle pas la profondeur à la
// main. Une pièce est donc jugée « à sa place » quand elle recouvre son
// emplacement vu depuis la caméra, et c'est l'enclenchement qui la ramène à la
// bonne profondeur.
import * as THREE from 'three';
import { el, touche, duree } from '../ui/dom.js';

export function startRemontage(app, { box, menu, bilan }, kit) {
  const { viewer, model, exploder, sons, store } = app;
  const pieces = kit.pieces.map((id) => model.get(id)).filter(Boolean);
  const ids = new Set(pieces.map((s) => s.id)); const places = new Set();
  const partie = { debut: null, indices: 0, fini: false, actif: null, indice: null, timer: null };
  app.$('detail-titre').textContent = 'Remontage';
  app.$('manette').hidden = true; app.$('dissection').hidden = true;
  if (store.get('explode') > 0.001) app.setExplode(0, { keepFraming: false });

  // ------------------------------------------------------------ mise en scène
  app.montrerSeulement([...ids, ...kit.decor, ...(kit.gabarit ? ['peau'] : [])]);
  app.opacityOverride = (s) => (s.cat.id === 'peau' ? (kit.gabarit && s.visible ? 0.1 : 0) : undefined);
  app.callouts.hidden = false; app.callouts.sansFil = true; // pas de pointillé vers l'emplacement : ce serait la solution
  app.interaction.hoverEnabled = true;

  // rangement : deux colonnes, à gauche et à droite du modèle, les grandes pièces en premier
  const fixe = new THREE.Box3();
  for (const s of model.structures) if (s.visible && s.cat.id !== 'peau') fixe.union(s.home.box);
  const centre = fixe.getCenter(new THREE.Vector3()); const demi = fixe.getSize(new THREE.Vector3()).x / 2;
  const tri = [...pieces].sort((a, b) => b.home.box.getSize(new THREE.Vector3()).y - a.home.box.getSize(new THREE.Vector3()).y);
  const colonnes = [{ sens: -1, y: 0 }, { sens: 1, y: 0 }]; const haut = fixe.max.y; const ecart = 0.022;
  const taille = new THREE.Vector3(), milieu = new THREE.Vector3();
  let largeurMax = 0; for (const s of tri) largeurMax = Math.max(largeurMax, s.home.box.getSize(taille).x);
  for (const s of tri) {
    s.home.box.getSize(taille); s.home.box.getCenter(milieu);
    const col = colonnes[0].y <= colonnes[1].y ? colonnes[0] : colonnes[1];
    const cible = new THREE.Vector3(centre.x + col.sens * (demi + 0.07 + largeurMax / 2), haut - col.y - taille.y / 2, centre.z + 0.03);
    col.y += taille.y + ecart;
    exploder.setUser(s, cible.sub(milieu));
  }
  // si une colonne descend sous le sol, on remonte l'ensemble
  const bas = haut - Math.max(colonnes[0].y, colonnes[1].y);
  if (bas < 0.02) for (const s of pieces) s.x.user.y += 0.02 - bas;
  sons.souffle(true);
  setTimeout(() => app.frameAll({ dir: [0, 0.06, 1], margin: 1.12 }), 60);

  // ---------------------------------------------------------------- panneau
  const temps = () => (partie.debut ? (performance.now() - partie.debut) / 1000 : 0);
  let cellTemps = null;
  function render() {
    if (partie.fini) return;
    cellTemps = el('b', {}, duree(temps()));
    box.replaceChildren(
      el('h3', { class: 'titre-jeu' }, kit.nom),
      el('p', { class: 'sous-titre' }, 'Faites glisser chaque pièce à sa place. Bien présentée, elle s’enclenche. Tournez la vue en glissant dans le vide.'),
      el('div', { class: 'tableau' }, el('div', {}, el('b', {}, `${places.size}/${pieces.length}`), el('small', {}, 'Pièces')), el('div', {}, cellTemps, el('small', {}, 'Temps')), el('div', {}, el('b', {}, partie.indices), el('small', {}, 'Indices'))),
      el('div', { class: 'avance' }, el('span', { style: { width: `${(places.size / pieces.length) * 100}%` } })),
      el('ul', { class: 'pieces' }, pieces.map((s) => el('li', { data: { place: String(places.has(s.id)), actif: String(partie.actif === s) } }, el('span', { class: 'num' }, s.numero), s.nom))),
      el('div', { class: 'rangee' }, touche('Indice', { icon: 'i-ampoule', title: 'Montre où va la pièce en main, ou la prochaine', onclick: indice }), touche('Abandonner', { onclick: () => { app.finPartie(); menu(); } })),
    );
  }
  partie.timer = setInterval(() => { if (cellTemps && partie.debut && !partie.fini) cellTemps.textContent = duree(temps()); }, 500);

  // -------------------------------------------------------------- mécanique
  const a = new THREE.Vector3(), b = new THREE.Vector3(), pa = {}, pb = {};
  /** Écart à l'écran entre une pièce et son emplacement, et tolérance d'enclenchement, en pixels. */
  function ecartEcran(s) {
    viewer.toScreen(exploder.centreOf(s, a), pa); viewer.toScreen(b.copy(s.home.centre), pb);
    const px = (s.home.box.getSize(taille).length() / viewer.camera.position.distanceTo(b)) * (viewer.height / (2 * Math.tan(THREE.MathUtils.degToRad(viewer.camera.fov / 2))));
    return { d: Math.hypot(pa.x - pb.x, pa.y - pb.y), tol: THREE.MathUtils.clamp(px * 0.3, 24, 64) };
  }

  function enclenche(s) {
    places.add(s.id); exploder.setUser(s, new THREE.Vector3()); model.flash(s, '#12a66a', 1); sons.clac();
    partie.actif = null; if (partie.indice === s) partie.indice = null;
    if (places.size === pieces.length) finir(); else render();
    viewer.invalidate();
  }

  app.dragAllowed = (s) => !partie.fini && ids.has(s.id) && !places.has(s.id);
  app.pickHandler = (r) => { const s = r.structure; if (s && ids.has(s.id) && !places.has(s.id)) { partie.actif = s; render(); } return true; };
  app.onDragStart = (s) => { partie.debut ??= performance.now(); partie.actif = s; render(); };
  app.onDragEnd = (s, info) => { if (!info.moved) return; const { d, tol } = ecartEcran(s); if (d <= tol) enclenche(s); };

  function indice() {
    const s = (partie.actif && !places.has(partie.actif.id) ? partie.actif : pieces.find((p) => !places.has(p.id))); if (!s) return;
    partie.indices++; partie.indice = s; partie.indiceFin = performance.now() + 2600; partie.actif = s; sons.clic(); render();
    const stop = viewer.onFrame(() => { if (performance.now() > partie.indiceFin) { if (partie.indice === s) partie.indice = null; stop(); viewer.invalidate(); return false; } return true; });
  }

  // l'indice : un cercle pulsant à l'emplacement de la pièce, relié à elle par un pointillé
  app.callouts.extra = (g) => {
    const s = partie.indice; if (!s) return;
    viewer.toScreen(exploder.centreOf(s, a), pa); viewer.toScreen(b.copy(s.home.centre), pb); if (pb.behind) return;
    const t = (performance.now() % 900) / 900;
    g.save(); g.strokeStyle = '#f5b82e'; g.lineWidth = 2.5; g.setLineDash([6, 5]);
    g.beginPath(); g.moveTo(pa.x, pa.y); g.lineTo(pb.x, pb.y); g.stroke(); g.setLineDash([]);
    g.globalAlpha = 1 - t; g.beginPath(); g.arc(pb.x, pb.y, 10 + t * 26, 0, 6.2832); g.stroke();
    g.globalAlpha = 1; g.fillStyle = '#f5b82e'; g.beginPath(); g.arc(pb.x, pb.y, 6, 0, 6.2832); g.fill(); g.restore();
  };

  function finir() {
    partie.fini = true; clearInterval(partie.timer); app.bandeau(null);
    const t = temps(); const parPiece = t / pieces.length;
    let nb = parPiece <= 5 ? 3 : parPiece <= 11 ? 2 : 1; if (partie.indices > 0) nb = Math.min(nb, 2); if (partie.indices > pieces.length / 2) nb = 1;
    app.carnet.gagne('remonteur'); if (nb === 3) app.carnet.gagne('horloger');
    app.opacityOverride = null;
    setTimeout(() => app.frameAll({ dir: app.VUES.initiale.dir }), 250);
    bilan({
      titre: nb === 3 ? 'Monté comme une horloge' : nb === 2 ? 'Remontage réussi' : 'C’est remonté',
      nb, valeur: duree(t), unite: '',
      texte: `${pieces.length} pièces replacées${partie.indices ? `, avec ${partie.indices} indice${partie.indices > 1 ? 's' : ''}` : ', sans indice'}. Trois étoiles : moins de 5 secondes par pièce, sans indice.`,
      cle: `remontage:${kit.id}`, resultat: { etoiles: nb, temps: Math.round(t), nom: `Remontage, ${kit.nom.toLowerCase()}` },
      rejouer: () => app.jouer(startRemontage, kit),
    });
  }

  app.bandeau([el('span', {}, 'Remettez chaque pièce à sa place'), el('small', {}, `${pieces.length} pièces à replacer`)]);
  render();
  return { stop() { partie.fini = true; clearInterval(partie.timer); } };
}
