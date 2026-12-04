// Panneau de droite en mode Explorer : la fiche de la structure sélectionnée,
// ou le mode d'emploi quand rien n'est sélectionné.
import { el, ico, touche } from './dom.js';

const WIKI = 'https://fr.wikipedia.org/wiki/';

/** Construit la fiche d'une structure. Sert aussi au mode Douleur. */
export function renderFiche(app, s, { actions = true, retour = null } = {}) {
  const { store, exploder } = app; const f = s.fiche || {};
  const out = [];
  if (retour) out.push(el('button', { type: 'button', class: 'lien', onclick: retour.onclick, style: { marginBottom: '10px' } }, retour.label));
  const lieu = [s.cote === 'd' ? 'Côté droit' : s.cote === 'g' ? 'Côté gauche' : '', s.region?.nom].filter(Boolean);
  out.push(
    el('p', { class: 'fiche-repere' }, el('span', { class: 'num', title: 'Numéro de repère dans la nomenclature' }, s.numero), el('span', { class: 'cat-pastille', style: { background: s.cat.couleur } }), s.cat.nom),
    el('h3', { class: 'fiche-nom' }, s.nom),
    s.latin && el('p', { class: 'fiche-latin', lang: 'la' }, s.latin),
    lieu.length ? el('p', { class: 'fiche-lieu' }, lieu.join(' · ')) : null,
  );

  if (actions) {
    const isole = store.get('isoler') && store.get('selectedId') === s.id;
    out.push(el('div', { class: 'fiche-actions' },
      touche('Centrer', { icon: 'i-cible', title: 'Amener la caméra sur cette structure', onclick: () => app.focus(s) }),
      touche('Isoler', { icon: 'i-isoler', pressed: isole, title: 'N’afficher que cette structure', onclick: () => { store.set({ isoler: !store.get('isoler') }); app.sons.clic(); app.refresh(); } }),
      touche('Masquer', { icon: 'i-oeil-barre', title: 'Retirer cette structure de la vue (touche H). Le bouton « masquées », en haut de la scène, la rendra.', onclick: () => app.masquer([s]) }),
      touche('Estomper le reste', { icon: 'i-fantome', pressed: store.get('attenuer'), title: 'Rendre les autres structures translucides', onclick: () => { store.set({ attenuer: !store.get('attenuer') }); app.savePrefs(); app.sons.clic(); app.refresh(); } }),
      exploder.hasUser(s) && touche('Replacer', { icon: 'i-retour', title: 'Remettre cette pièce à sa place', onclick: () => { exploder.resetUser(s); store.emit('deplacement'); app.sons.clac(); app.refresh(); } }),
    ));
  }

  const section = (titre, ...corps) => { const c = corps.flat().filter(Boolean); return c.length ? el('section', { class: 'fiche-section' }, el('h3', {}, titre), c) : null; };
  const paras = (t) => (t ? String(t).split('\n').filter(Boolean).map((p) => el('p', {}, p)) : []);

  out.push(section('Description', paras(f.description)));
  const attaches = [['Origine', f.origine], ['Terminaison', f.terminaison], ['Innervation', f.innervation], ['Action', f.action]].filter(([, v]) => v);
  if (attaches.length) out.push(section('Attaches et commande', el('dl', { class: 'attaches' }, attaches.map(([k, v]) => [el('dt', {}, k), el('dd', {}, v)]))));
  out.push(section('Fonction', paras(f.fonction)));
  out.push(section('Localisation et rapports', paras(f.rapports)));
  out.push(section('En clinique', paras(f.clinique)));

  if (!s.fiche) {
    // aucune information n’est inventée : on dit ce que l’on sait (le nom, sa provenance) et ce qui manque
    const origine = s.anglais || s.source || s.id;
    const provenance = {
      table: `Ses noms français et latin viennent de la table de traduction de Z-Anatomy. Aucun professionnel ne les a validés, et cette table contient des erreurs. Nom d’origine dans le modèle : « ${origine} ».`,
      relu: `Son nom a été corrigé lors d’une relecture faite par une IA, sans validation par un professionnel ; la table de traduction de Z-Anatomy en donnait un autre. Nom d’origine dans le modèle : « ${origine} ».`,
      source: 'Elle porte son nom d’origine, en anglais : la table de traduction de Z-Anatomy ne la connaît pas.',
    }[s.origineNom] || `Nom d’origine dans le modèle : « ${origine} ».`;
    out.push(el('p', { class: 'note inconnue' }, el('b', {}, 'Structure non documentée. '), 'Cet objet existe bien dans le modèle 3D, mais aucune fiche n’a encore été rédigée pour lui : ni description, ni fonction, ni repère clinique. ', provenance));
  }
  const second = { muscle: 'tendineuses', os: 'cartilagineuses', dent: 'radiculaires' }[s.cat.id];
  const notes = (app.corps
    ? [s.charge && s.mesh.geometry.getAttribute('_second') && second && `La teinte claire des parties ${second} reprend la délimitation du modèle source.`]
    : [f.modele, s.coupe && 'Cette structure se prolonge au-dessus du genou : le modèle la coupe net, à 50 cm du sol.', s.mesh.geometry.getAttribute('_tendon') && 'La teinte claire des parties tendineuses est une estimation calculée d’après l’épaisseur du muscle, pas un tracé anatomique.']).filter(Boolean);
  if (app.corps && f.partielle) out.push(el('p', { class: 'note' }, el('b', {}, 'Fiche partielle. '), 'Ce texte a été écrit pour le modèle de la jambe droite, où cette structure est coupée au-dessus du genou. Il décrit surtout sa partie basse ; ici, la structure est entière.'));
  if (notes.length) out.push(el('p', { class: 'note' }, el('b', {}, 'Dans ce modèle. '), notes.join(' ')));
  if (f.incertain) out.push(el('p', { class: 'note' }, el('b', {}, 'À vérifier. '), f.incertain));

  if (f.wiki) out.push(el('a', { class: 'wiki', href: WIKI + encodeURIComponent(f.wiki.replace(/ /g, '_')), target: '_blank', rel: 'noopener noreferrer' }, 'Lire l’article Wikipédia', ico('i-lien')), el('small', {}, navigator.onLine === false ? 'Vous êtes hors ligne : ce lien ne s’ouvrira qu’une fois connecté.' : 'Lien externe, s’ouvre dans un nouvel onglet.'));
  return out.filter(Boolean);
}

/** Mode d'emploi affiché quand aucune structure n'est sélectionnée. */
function renderGuide(app) {
  const tactile = window.matchMedia('(pointer: coarse)').matches;
  const geste = (icon, titre, texte) => el('li', {}, ico(icon), el('div', {}, el('b', {}, titre), el('span', {}, texte)));
  const nb = new Intl.NumberFormat('fr-FR').format(app.model.structures.length);
  return [
    el('div', { class: 'guide' },
      el('h3', {}, app.corps ? 'Un corps à démonter' : 'Une jambe à démonter'),
      el('p', {}, app.corps ? `${nb} pièces réelles, de la peau jusqu’à l’os. Touchez-en une pour voir ce que l’on sait d’elle.` : `${nb} pièces réelles, du genou aux orteils. Touchez-en une pour ouvrir sa fiche.`),
      el('ul', { class: 'gestes' },
        geste('i-orbite', 'Tourner, zoomer', tactile ? 'Un doigt pour tourner, deux pour zoomer et déplacer la vue.' : 'Glisser pour tourner, molette pour zoomer, clic droit pour déplacer la vue.'),
        geste('i-eclate', 'Éclater', 'La manette du bas écarte les pièces, comme sur une notice de montage. Les numéros renvoient à la nomenclature.'),
        geste('i-doigt', 'Toucher', tactile ? 'Touchez une pièce pour la sélectionner. Retouchez au même endroit pour atteindre celle de derrière.' : 'Cliquez une pièce pour la sélectionner. Recliquez au même endroit pour atteindre celle de derrière.'),
        geste('i-main', 'Déplacer', 'Avec l’outil Déplacer, sortez une pièce à la main. Un pointillé la relie à sa place.'),
        geste('i-oeil-barre', 'Masquer', 'Le bouton Masquer d’une fiche retire la pièce de la vue. Un bouton « masquées » apparaît alors en haut de la scène : il liste ce qui est masqué et le rend d’un clic.'),
        app.corps
          ? geste('i-couches', 'Choisir les couches', 'Peau, muscles, squelette, nerfs, vaisseaux, viscères : chaque couche s’allume d’un clic et se charge à ce moment-là.')
          : geste('i-couches', 'Disséquer', 'Le curseur de gauche retire les couches une à une, de la peau jusqu’à l’os.'),
      ),
      app.corps ? el('p', { class: 'note inconnue' }, el('b', {}, 'Ce qui est documenté. '), 'Seules les deux jambes, du genou aux orteils, ont une fiche. Partout ailleurs, Fabrica donne le nom et la catégorie de la structure, et signale qu’elle n’est pas documentée.') : null,
      el('p', { class: 'note' }, 'Outil pédagogique. Les fiches résument l’anatomie classique ; elles ne remplacent ni un ouvrage de référence ni un avis médical.'),
    ),
  ];
}

export function initFiche(app) {
  const { $, store, model } = app; const box = $('detail');

  function render() {
    if (store.get('mode') !== 'explorer') return;
    const s = store.get('selectedId') ? model.get(store.get('selectedId')) : null;
    $('detail-titre').textContent = s ? 'Fiche' : 'Mode d’emploi';
    box.replaceChildren(...(s ? renderFiche(app, s) : renderGuide(app)));
    box.scrollTop = 0;
    if (s) { app.carnet.decouvre(s); if (app.$('app').dataset.detail === 'ferme' && window.innerWidth > 760) app.$('app').dataset.detail = 'ouvert'; }
  }
  store.on('selectedId', render); store.on('mode', render);
  store.on('isoler', render); store.on('attenuer', render); store.on('deplacement', render);
  app.renderExplorer = render;
  render();
}
