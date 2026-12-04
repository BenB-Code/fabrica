// Mode « Localiser une douleur ».
//
// L'utilisateur touche un point sur le modèle ; l'application liste les
// structures anatomiques situées à cet endroit, de la surface vers la
// profondeur. C'est un repérage géométrique sur un modèle type : il montre ce
// qui se trouve là, jamais ce qui fait mal. Aucun diagnostic n'est proposé.
import * as THREE from 'three';
import { el, ico, touche } from './ui/dom.js';
import { renderFiche } from './ui/fiche.js';

const ORANGE = '#ff5a36';
/** Structures qui enveloppent toute la jambe : listées, mais jamais affichées pleines, elles cacheraient le reste. */
const ENVELOPPES = new Set(['crural-fascia']);
const AVERTISSEMENT = 'Ce repérage est éducatif. Il montre ce qui se trouve à cet endroit sur un modèle anatomique type, pas l’origine de votre douleur : une douleur peut venir d’une structure absente du modèle, ou être ressentie loin de sa cause. Si elle est intense, persistante, ou fait suite à un choc, consultez un professionnel de santé.';

export function initDouleur(app) {
  const { $, store, model, viewer } = app; const box = $('detail');
  const peau = model.inCategory('peau');
  let memo = null;          // visibilité de la peau avant d'entrer dans le mode
  let etat = null;          // { point, region, voisins:[{s, d}], ids:Set }
  let rayon = 0.025;        // mètres
  let fiche = null;         // structure dont la fiche est ouverte depuis la liste

  // repère 3D : un point plein et la sphère du rayon exploré
  const marker = new THREE.Group(); marker.visible = false; marker.renderOrder = 5;
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0032, 20, 14), new THREE.MeshBasicMaterial({ color: ORANGE, depthTest: false }));
  const halo = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.16, depthWrite: false }));
  const cercle = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.SphereGeometry(1, 16, 10)), new THREE.LineBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.35, depthWrite: false }));
  dot.renderOrder = 6; marker.add(halo, cercle, dot); viewer.scene.add(marker);

  /** Distance d'un point (repère du modèle assemblé) à une structure, ou Infinity au-delà de `max`. */
  function distance(p, s, max) {
    if (s.home.box.distanceToPoint(p) > max) return Infinity;
    const g = s.mesh.geometry;
    if (g.boundsTree) { const hit = g.boundsTree.closestPointToPoint(p, {}, 0, max); return hit ? hit.distance : Infinity; }
    // arbre de sélection pas encore construit : estimation sur les sommets
    const pos = g.getAttribute('position'); const v = new THREE.Vector3(); let best = Infinity;
    for (let i = 0; i < pos.count; i++) { const d = v.fromBufferAttribute(pos, i).distanceToSquared(p); if (d < best) best = d; }
    best = Math.sqrt(best); return best <= max ? best : Infinity;
  }

  const contour = () => etat.voisins.filter((v) => !ENVELOPPES.has(v.s.id)).slice(0, 14).map((v) => v.s.mesh);

  function analyse(point, touche0) {
    let region = touche0 && touche0.cat.id === 'peau' ? touche0 : null;
    if (!region) { let best = 0.035; for (const s of peau) { const d = distance(point, s, best); if (d < best) { best = d; region = s; } } }
    const voisins = [];
    for (const s of model.structures) { if (s.cat.id === 'peau') continue; const d = distance(point, s, rayon); if (d !== Infinity) voisins.push({ s, d }); }
    voisins.sort((a, b) => a.d - b.d);
    etat = { point, region, voisins, ids: new Set(voisins.map((v) => v.s.id)) };
    marker.position.copy(point); halo.scale.setScalar(rayon); cercle.scale.setScalar(rayon); marker.visible = true;
    viewer.setOutlined(contour(), ORANGE);
    app.bandeau(null); viewer.invalidate();
  }

  const lointain = (d) => (d < 0.0015 ? 'au contact' : d < 0.01 ? `à ${Math.round(d * 1000)} mm` : `à ${(d * 100).toFixed(1).replace('.', ',')} cm`);

  function render() {
    if (store.get('mode') !== 'douleur') return;
    $('detail-titre').textContent = 'Zone douloureuse';
    if (fiche) { box.replaceChildren(...renderFiche(app, fiche, { actions: false, retour: { label: 'Revenir à la zone', onclick: () => { fiche = null; app.select(null, { silent: true }); viewer.setOutlined(contour(), ORANGE); render(); } } })); box.scrollTop = 0; return; }
    if (!etat) {
      box.replaceChildren(
        el('h3', { class: 'titre-mode' }, 'Où avez-vous mal ?'),
        el('p', { class: 'sous-titre' }, 'Touchez l’endroit sur le modèle. Fabrica liste ce qui se trouve à cet endroit, de la peau vers l’os.'),
        el('ul', { class: 'gestes' },
          el('li', {}, ico('i-doigt'), el('div', {}, el('b', {}, 'Touchez la peau'), el('span', {}, 'La peau est affichée pour vous repérer. Tournez le modèle pour atteindre l’arrière, le côté ou la plante du pied.'))),
          el('li', {}, ico('i-cible'), el('div', {}, el('b', {}, 'Réglez le rayon'), el('span', {}, 'De 1 à 5 cm autour du point touché, selon l’étendue de la zone.'))),
          el('li', {}, ico('i-fiche'), el('div', {}, el('b', {}, 'Ouvrez les fiches'), el('span', {}, 'Chaque structure listée mène à sa fiche : rôle, voisinage, repères cliniques.'))),
        ),
        el('p', { class: 'note alerte' }, AVERTISSEMENT),
      );
      return;
    }
    const r = etat.region; const f = r?.fiche || {};
    const groupes = new Map(); for (const v of etat.voisins) { if (!groupes.has(v.s.cat)) groupes.set(v.s.cat, []); groupes.get(v.s.cat).push(v); }
    const curseur = el('input', { type: 'range', id: 'rayon', min: '1', max: '5', step: '0.5', value: String(rayon * 100) });
    const sortie = el('output', { for: 'rayon' }, `${String(rayon * 100).replace('.', ',')} cm`);
    curseur.addEventListener('input', () => { rayon = Number(curseur.value) / 100; analyse(etat.point, etat.region); render(); app.sons.cran(); });
    box.replaceChildren(
      el('p', { class: 'fiche-repere' }, el('span', { class: 'cat-pastille', style: { background: ORANGE } }), 'Point touché'),
      el('h3', { class: 'fiche-nom' }, r ? r.nom : 'Zone sans repère cutané'),
      r?.latin ? el('p', { class: 'fiche-latin', lang: 'la' }, r.latin) : null,
      f.description ? el('section', { class: 'fiche-section' }, el('h3', {}, 'La région'), el('p', {}, f.description)) : null,
      f.rapports ? el('section', { class: 'fiche-section' }, el('h3', {}, 'Ce qui passe sous la peau'), el('p', {}, f.rapports)) : null,
      el('div', { class: 'rayon' }, el('label', { for: 'rayon' }, 'Rayon exploré autour du point'), sortie, curseur),
      el('section', { class: 'fiche-section voisins' },
        el('h3', {}, etat.voisins.length ? `${etat.voisins.length} structure${etat.voisins.length > 1 ? 's' : ''} à cet endroit` : 'Aucune structure dans ce rayon'),
        etat.voisins.length ? null : el('p', {}, 'Agrandissez le rayon, ou touchez un autre point.'),
        [...groupes.entries()].map(([cat, liste]) => [
          el('h4', {}, el('span', { class: 'cat-pastille', style: { background: cat.couleur } }), cat.nom),
          liste.map(({ s, d }) => el('button', { type: 'button', class: 'voisin', onclick: () => { fiche = s; app.select(s.id); render(); } }, el('span', { class: 'num' }, s.numero), el('span', {}, s.nom), el('small', {}, lointain(d)))),
        ]),
      ),
      f.clinique ? el('section', { class: 'fiche-section' }, el('h3', {}, 'Repères cliniques de la région'), el('p', {}, f.clinique)) : null,
      el('p', { class: 'note' }, 'Les distances sont mesurées sur le modèle type et ne valent pas pour une personne donnée.'),
      el('p', { class: 'note alerte' }, AVERTISSEMENT),
      el('div', { class: 'rangee' }, touche('Toucher un autre point', { icon: 'i-doigt', onclick: () => effacer() })),
    );
    box.scrollTop = 0;
  }

  function effacer() {
    etat = null; fiche = null; marker.visible = false; viewer.setOutlined([]);
    app.bandeau([el('span', {}, 'Touchez l’endroit douloureux sur le modèle'), el('small', {}, 'Tournez-le pour atteindre l’arrière ou le côté')], 'douleur');
    render(); viewer.invalidate();
  }

  function entrer() {
    memo = peau.map((s) => s.visible);
    for (const s of peau) s.visible = true;
    store.emit('visibilite');
    if (store.get('explode') > 0.01) app.animateExplode(0, 0.5);
    app.callouts.hidden = true;
    app.opacityOverride = (s) => {
      if (fiche) return s === fiche ? s.cat.opacite || 1 : s.cat.id === 'peau' ? 0.07 : etat?.ids.has(s.id) ? 0.2 : (s.visible ? 0.08 : 0);
      if (s.cat.id === 'peau') return etat ? 0.13 : 1; // peau opaque tant qu'aucun point n'est choisi : on touche une vraie jambe
      if (!etat) return undefined;
      if (ENVELOPPES.has(s.id)) return etat.ids.has(s.id) ? 0.16 : 0;
      if (etat.ids.has(s.id)) return Math.max(0.85, s.cat.opacite); // les voisines sont montrées même si leur catégorie était masquée
      return s.visible ? 0.1 : 0;
    };
    app.pickHandler = (r) => {
      if (fiche || !r.structure || !r.point) return true;
      const p = r.point.clone().sub(r.structure.offset); // point ramené dans le modèle assemblé
      analyse(p, r.structure); app.sons.pop(); render();
      return true;
    };
    effacer();
  }

  function sortir() {
    peau.forEach((s, i) => { s.visible = memo ? memo[i] : false; });
    memo = null; etat = null; fiche = null; marker.visible = false;
    app.opacityOverride = null; app.pickHandler = null; app.callouts.hidden = false;
    viewer.setOutlined([]); app.bandeau(null); store.emit('visibilite'); viewer.invalidate();
  }

  store.on('mode', (mode, old) => { if (old === 'douleur') sortir(); if (mode === 'douleur') entrer(); });
}
