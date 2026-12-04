// Mode « Localiser une douleur ».
//
// L'utilisateur touche un point sur la peau du modèle ; l'application liste les
// structures anatomiques situées autour de ce point, de la plus proche à la plus
// lointaine. C'est un repérage géométrique sur un modèle type (js/reperage.js) :
// il montre ce qui se trouve là, jamais ce qui fait mal. Aucun diagnostic n'est
// proposé.
//
// Le modèle n'a ni graisse ni tissu sous-cutané : sa peau flotte par endroits à
// plusieurs centimètres de la première structure. Le rayon exploré se compte donc
// depuis cette première structure (l'ancrage), pas depuis la peau.
//
// Le repérage porte sur le corps entier. Une liste à laquelle manqueraient les
// nerfs ou les viscères tromperait : à l'entrée dans le mode, toutes les couches
// sont donc mises en mémoire, y compris celles que l'utilisateur n'a pas
// allumées. Elles ne s'affichent pas pour autant : seules les voisines du point
// se montrent, et l'affichage choisi dans l'exploration revient à la sortie.
import * as THREE from 'three';
import { el, garnir, ico, touche } from './ui/dom.js';
import { renderFiche } from './ui/fiche.js';
import { voisinage, ancrage, premierPlan, regionCutanee, estEnveloppe, opacite, lieu, douleurADistance, lointain } from './reperage.js';

const ORANGE = '#ff5a36';
const RAYON = { min: 1, max: 10, pas: 0.5, defaut: 2.5 }; // rayon exploré autour du point, en centimètres
const CONTOURS = 14;                                      // voisines dont on trace le contour : au-delà, les traits se confondent

const AVERTISSEMENT = 'Ce repérage est éducatif. Il montre ce qui se trouve à cet endroit sur un modèle anatomique type, pas l’origine de votre douleur : une douleur peut venir d’une structure absente du modèle, ou être ressentie loin de sa cause. Si elle est intense, persistante, ou fait suite à un choc, consultez un professionnel de santé.';
const URGENCE = 'Douleur dans la poitrine, difficulté à respirer, mal de tête brutal et inhabituel, faiblesse ou trouble de la parole apparus soudainement, douleur du ventre intense, choc violent : appelez sans attendre le 15 ou le 112.';
const A_DISTANCE = 'À la tête, au cou et au tronc, une douleur est souvent ressentie à distance de sa cause (douleur dite « référée » ou « projetée »). La liste décrit ce qui se trouve sous le point touché : ce n’est pas la liste de ce qui peut faire mal à cet endroit.';

export function initDouleur(app) {
  const { $, store, model, viewer } = app; const box = $('detail');
  const peau = model.inCategory('peau');
  const nfMo = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const cm = (metres) => `${String(Math.round(metres * 1000) / 10).replace('.', ',')} cm`;

  let phase = 'repos';      // repos (hors du mode) | chargement | erreur | pret
  let jeton = 0;            // change à chaque entrée et sortie : une préparation en route ne parle plus à un mode quitté
  let erreur = null;        // ce qui a empêché la préparation
  let avance = null;        // { barre, chiffres, bandeau } : ce qui suit le chargement à l'écran
  let zone = null;          // { point, region, voisins:[{s, d}], ids:Set } une fois un point choisi
  let rayon = RAYON.defaut / 100; // mètres
  let fiche = null;         // structure dont la fiche est ouverte depuis la liste
  let recadre = false;      // le mode a rapproché la caméra du point : il la rendra
  let defile = 0;           // défilement de la liste au moment d'ouvrir une fiche, pour y revenir

  // repère 3D : un point plein et la sphère du rayon exploré
  const marker = new THREE.Group(); marker.visible = false; marker.renderOrder = 5;
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0032, 20, 14), new THREE.MeshBasicMaterial({ color: ORANGE, depthTest: false }));
  const halo = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.16, depthWrite: false }));
  const cercle = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.SphereGeometry(1, 16, 10)), new THREE.LineBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.35, depthWrite: false }));
  dot.renderOrder = 6; marker.add(halo, cercle, dot); viewer.scene.add(marker);
  /** La sphère du rayon s'efface pendant qu'on lit une fiche : elle cacherait la structure. */
  const montrerRayon = (on) => { halo.visible = cercle.visible = on; };

  // ------------------------------------------------------------- repérage

  const contour = () => zone.voisins.filter((v) => !estEnveloppe(v.s)).slice(0, CONTOURS).map((v) => v.s.mesh);

  /** Liste ce qui entoure un point (repère du modèle assemblé) et le montre dans la scène. */
  function analyser(point, region) {
    const voisins = voisinage(model.structures, point, rayon);
    zone = { point, region, voisins, ids: new Set(voisins.map((v) => v.s.id)) };
    marker.position.copy(point); halo.scale.setScalar(rayon); cercle.scale.setScalar(rayon); montrerRayon(true); marker.visible = true;
    viewer.setOutlined(contour(), ORANGE); viewer.invalidate();
  }

  /** Rapproche la caméra du point quand elle en est loin : sur un corps entier, une zone de 5 cm ne se lit pas. */
  function cadrer(point) {
    const cote = Math.max(0.25, rayon * 7);
    const cadre = new THREE.Box3().setFromCenterAndSize(point, new THREE.Vector3(cote, cote, cote));
    const d = viewer.fitDistance(cadre);
    if (viewer.distance > d * 1.35) { viewer.frame(cadre, { distance: d }); recadre = true; }
  }
  /** Rend la vue d'ensemble si le mode avait rapproché la caméra. */
  function decadrer() { if (recadre) { recadre = false; app.frameAll(); } }

  /** Quand le panneau est replié, la scène dit qu'une liste attend. */
  function annoncer() {
    if ($('app').dataset.detail !== 'ferme') { app.bandeau(null); return; }
    const n = zone.voisins.length;
    app.bandeau([
      el('span', {}, n ? `${n} structure${n > 1 ? 's' : ''} à cet endroit` : 'Aucune structure dans ce rayon'),
      el('button', { type: 'button', class: 'bandeau-action', onclick: () => { app.setPanel('detail', true); app.bandeau(null); } }, 'Voir la liste'),
    ], 'douleur');
  }

  /** Clic sur le modèle : le point touché devient le centre de la zone. */
  const toucher = (r) => {
    const t = premierPlan(r); // un reclic au même endroit ne descend pas d'un plan : on touche toujours la surface
    if (phase !== 'pret' || fiche || !t.structure || !t.point) return true;
    const touche = t.point.clone().sub(t.structure.offset); // ramené dans le modèle assemblé
    const { point } = ancrage(model.structures, touche);    // le rayon part de la première structure sous la peau
    analyser(point, regionCutanee(peau, touche, t.structure)); app.sons.pop();
    cadrer(point); annoncer(); render();
    return true;
  };

  function effacer() {
    zone = null; fiche = null; marker.visible = false; viewer.setOutlined([]);
    app.bandeau([el('span', {}, 'Touchez l’endroit douloureux sur le modèle'), el('small', {}, 'Tournez-le pour atteindre le dos ou le côté')], 'douleur');
    decadrer(); render(); viewer.invalidate();
  }

  /** Ouvre la fiche d'une structure de la liste ; elle seule reste en clair dans la scène. */
  function ouvrirFiche(s) { fiche = s; defile = box.scrollTop; montrerRayon(false); viewer.setOutlined([s.mesh], ORANGE); render(); viewer.invalidate(); }
  /** Revient de la fiche à la liste, là où on l'avait laissée. */
  function fermerFiche() { fiche = null; montrerRayon(true); viewer.setOutlined(contour(), ORANGE); render(); box.scrollTop = defile; viewer.invalidate(); }

  // ----------------------------------------------------------- préparation

  function suivre(p, octets) {
    if (!avance) return;
    const pourcent = Math.round(p * 100);
    const texte = octets ? `${nfMo.format((p * octets) / 1e6)} sur ${nfMo.format(octets / 1e6)} Mo · ${pourcent} %` : `${pourcent} %`;
    avance.barre.style.width = `${pourcent}%`; avance.barre.parentElement.setAttribute('aria-valuenow', pourcent);
    avance.chiffres.textContent = texte; avance.bandeau.textContent = texte;
  }

  /** Met en mémoire les couches qui manquent, puis ouvre le repérage. */
  async function preparer() {
    const moi = jeton; const manquantes = model.absentes().map((c) => c.id);
    if (manquantes.length) {
      phase = 'chargement'; erreur = null; render();
      try {
        // l'avancement va au panneau en place, même si l'on est sorti du mode puis revenu pendant le chargement
        await model.ouvrir(manquantes, { onProgress: (p, octets) => { if (phase === 'chargement') suivre(p, octets); store.emit('couches'); } });
      } catch (e) {
        store.emit('couches');
        if (moi !== jeton) return;
        console.error(e); phase = 'erreur'; erreur = e; app.bandeau(null); render();
        return;
      }
      store.emit('couches');
      app.completion.lancer(); // ces couches sont peut-être arrivées en version légère : le détail suit, comme à l'ouverture
      if (moi !== jeton) return;
    }
    phase = 'pret'; store.emit('visibilite'); effacer();
  }

  // ----------------------------------------------------------------- panneau

  const alerte = () => el('p', { class: 'note alerte' }, AVERTISSEMENT, ' ', el('b', {}, URGENCE));

  function rendreChargement() {
    const barre = el('span'); const chiffres = el('p', { class: 'preparation-chiffres' }); const bandeau = el('small', {});
    avance = { barre, chiffres, bandeau };
    garnir(box,
      el('h3', { class: 'titre-mode' }, 'Préparation du repérage'),
      el('p', { class: 'sous-titre' }, 'Pour lister tout ce qui se trouve sous un point, Fabrica met en mémoire toutes les couches du corps, y compris celles que vous n’avez pas allumées. Elles ne s’affichent pas pour autant.'),
      el('div', { class: 'preparation' }, el('div', { class: 'avance', role: 'progressbar', 'aria-label': 'Chargement des couches', 'aria-valuemin': '0', 'aria-valuemax': '100' }, barre), chiffres),
      alerte(),
    );
    app.bandeau([el('span', {}, 'Préparation du repérage'), bandeau], 'douleur');
    suivre(0, 0);
  }

  function rendreErreur() {
    garnir(box,
      el('h3', { class: 'titre-mode' }, 'Le repérage n’a pas pu être préparé'),
      el('p', { class: 'sous-titre' }, 'Une couche du modèle n’a pas pu être chargée. Sans elle, la liste de ce qui se trouve sous un point serait incomplète : le repérage attend.'),
      el('p', { class: 'note' }, [erreur?.message, erreur?.detail].filter(Boolean).join(' ')),
      el('div', { class: 'rangee' },
        touche('Réessayer', { icon: 'i-retour', cls: 'principal', onclick: () => { app.sons.clic(); preparer(); } }),
        touche('Revenir à l’exploration', { onclick: () => app.setMode('explorer') })),
    );
  }

  function rendreAccueil() {
    garnir(box,
      el('h3', { class: 'titre-mode' }, 'Où avez-vous mal ?'),
      el('p', { class: 'sous-titre' }, 'Touchez l’endroit sur le modèle. Fabrica liste ce qui se trouve à cet endroit, de la peau vers la profondeur.'),
      el('ul', { class: 'gestes' },
        el('li', {}, ico('i-doigt'), el('div', {}, el('b', {}, 'Touchez la peau'), el('span', {}, 'La peau est affichée pour vous repérer. Tournez le modèle pour atteindre le dos, le côté ou la plante du pied.'))),
        el('li', {}, ico('i-cible'), el('div', {}, el('b', {}, 'Réglez le rayon'), el('span', {}, `De ${RAYON.min} à ${RAYON.max} cm sous le point touché, selon l’étendue de la zone.`))),
        el('li', {}, ico('i-fiche'), el('div', {}, el('b', {}, 'Ouvrez les fiches'), el('span', {}, 'Chaque structure listée mène à sa fiche. Seules celles du genou, de la jambe et du pied ont une fiche rédigée pour l’instant ; ailleurs, la fiche donne le nom, la catégorie et un extrait de Wikipédia que personne n’a relu, ou à défaut une recherche.'))),
      ),
      alerte(),
    );
  }

  /** La liste des voisines, groupées par catégorie dans l'ordre où on les rencontre depuis le point. */
  function remplir(liste) {
    const n = zone.voisins.length;
    const groupes = new Map(); for (const v of zone.voisins) { if (!groupes.has(v.s.cat)) groupes.set(v.s.cat, []); groupes.get(v.s.cat).push(v); }
    const ligne = ({ s, d }) => el('button', {
      type: 'button', class: 'voisin',
      title: [s.latin || s.nom, s.cote === 'd' ? 'côté droit' : s.cote === 'g' ? 'côté gauche' : '', s.fiche ? '' : 'non documentée'].filter(Boolean).join(', '),
      onclick: () => ouvrirFiche(s),
    }, el('span', { class: s.fiche ? 'num' : 'num vide' }, s.numero), el('span', {}, s.nom, s.cote && el('span', { class: 'cote', title: s.cote === 'd' ? 'Côté droit' : 'Côté gauche' }, s.cote === 'd' ? 'D' : 'G')), el('small', {}, lointain(d)));
    garnir(liste,
      el('h3', {}, n ? `${n} structure${n > 1 ? 's' : ''} à cet endroit` : 'Aucune structure dans ce rayon'),
      n ? null : el('p', {}, 'Agrandissez le rayon, ou touchez un autre point.'),
      zone.voisins.some((v) => !v.s.fiche) ? el('p', { class: 'liste-legende' },
        el('span', {}, el('span', { class: 'num', 'aria-hidden': 'true' }, '1'), 'fiche rédigée'),
        el('span', {}, el('span', { class: 'num vide', 'aria-hidden': 'true' }, '1'), 'non documentée')) : null,
      [...groupes.entries()].map(([cat, membres]) => [
        el('h4', {}, el('span', { class: 'cat-pastille', style: { background: cat.couleur } }), cat.nom, el('small', {}, membres.length)),
        membres.map(ligne),
      ]),
    );
  }

  function rendreZone() {
    const r = zone.region; const f = r?.fiche || {}; const ou = lieu(r, zone.voisins);
    const situation = [r?.cote === 'd' ? 'Côté droit' : r?.cote === 'g' ? 'Côté gauche' : '', ou?.nom].filter(Boolean);
    const curseur = el('input', { type: 'range', id: 'rayon', min: String(RAYON.min), max: String(RAYON.max), step: String(RAYON.pas), value: String(rayon * 100) });
    const sortie = el('output', { for: 'rayon' }, cm(rayon));
    const liste = el('section', { class: 'fiche-section voisins' });
    // le curseur reste en place pendant qu'on le tire : seule la liste est refaite
    curseur.addEventListener('input', () => { rayon = Number(curseur.value) / 100; sortie.textContent = cm(rayon); analyser(zone.point, zone.region); remplir(liste); app.sons.cran(); });
    const section = (titre, texte) => (texte ? el('section', { class: 'fiche-section' }, el('h3', {}, titre), el('p', {}, texte)) : null);
    garnir(box,
      el('p', { class: 'fiche-repere' }, el('span', { class: 'cat-pastille', style: { background: ORANGE } }), 'Point touché'),
      el('h3', { class: 'fiche-nom' }, r ? r.nom : 'Zone sans repère cutané'),
      r?.latin ? el('p', { class: 'fiche-latin', lang: 'la' }, r.latin) : null,
      situation.length ? el('p', { class: 'fiche-lieu' }, situation.join(' · ')) : null,
      section('La région', f.description),
      section('Ce qui passe sous la peau', f.rapports),
      el('div', { class: 'rayon' }, el('label', { for: 'rayon' }, 'Rayon exploré sous le point touché'), sortie, curseur),
      douleurADistance(ou) ? el('p', { class: 'note' }, el('b', {}, 'À lire avec prudence. '), A_DISTANCE) : null,
      liste,
      section('Repères cliniques de la région', f.clinique),
      el('p', { class: 'note' }, 'Le modèle ne représente ni la graisse ni le tissu sous-cutané : le rayon et les distances se comptent à partir de la première structure rencontrée sous le point touché. Mesurés sur un modèle type, ils ne valent pas pour une personne donnée. Les noms des structures sans fiche viennent de la table de traduction de Z-Anatomy : aucun professionnel ne les a validés.'),
      alerte(),
      el('div', { class: 'rangee' }, touche('Toucher un autre point', { icon: 'i-doigt', onclick: () => effacer() })),
    );
    remplir(liste);
  }

  function render() {
    if (store.get('mode') !== 'douleur') return;
    $('detail-titre').textContent = 'Zone douloureuse';
    avance = null;
    if (phase === 'chargement') rendreChargement();
    else if (phase === 'erreur') rendreErreur();
    else if (fiche) garnir(box, renderFiche(app, fiche, { actions: false, retour: { label: 'Revenir à la zone', onclick: fermerFiche } }));
    else if (zone) rendreZone();
    else rendreAccueil();
    box.scrollTop = 0;
  }

  // ------------------------------------------------------- entrée et sortie

  function entrer() {
    jeton++; zone = null; fiche = null; recadre = false;
    if (store.get('explode') > 0.01) app.animateExplode(0, 0.5);
    // on touche, on ne déplace pas : l'outil « Déplacer » est mis de côté le temps du repérage
    if (store.get('outil') === 'deplacer') $('outil-tourner').click();
    $('outil-deplacer').disabled = true; app.dragAllowed = () => false;
    app.callouts.hidden = true;
    app.opacityOverride = (s) => (phase === 'pret' ? opacite(s, { zone, fiche }) : undefined);
    app.pickHandler = toucher;
    preparer();
  }

  function sortir() {
    jeton++; phase = 'repos'; zone = null; fiche = null; avance = null; marker.visible = false;
    $('outil-deplacer').disabled = false; app.dragAllowed = null;
    app.opacityOverride = null; app.pickHandler = null; app.callouts.hidden = false;
    viewer.setOutlined([]); app.bandeau(null); store.emit('visibilite');
    decadrer(); viewer.invalidate();
  }

  store.on('mode', (mode, old) => { if (old === 'douleur') sortir(); if (mode === 'douleur') entrer(); });
}
