// Panneau de droite en mode Explorer : la fiche de la structure sélectionnée,
// ou le mode d'emploi quand rien n'est sélectionné.
import { el, ico, touche, garnir, majuscule } from './dom.js';
import { liensStructure } from '../liens.js';
import { NOMS_LANGUES, decrire, articlesDe, separer, titreArticle, adresseArticle } from '../descriptions.js';

const WIKI = 'https://fr.wikipedia.org/wiki/';
const LICENCE_EXTRAITS = 'https://creativecommons.org/licenses/by-sa/4.0/deed.fr';
const DEHORS = { target: '_blank', rel: 'noopener noreferrer' };

/** Nœuds d'un extrait : paragraphes, listes, et intertitres rangés sous le titre de section de la fiche. */
const noeudsDe = (blocs) => blocs.map((b) => (typeof b === 'string' ? el('p', {}, b)
  : b.titre ? el(`h${Math.min(6, b.niveau + 2)}`, {}, b.titre)
    : el('ul', {}, b.liste.map((x) => el('li', {}, x)))));

/**
 * Choix de la langue des extraits, proposé là où le texte existe dans les deux.
 * C'est un réglage, pas un geste sur cette seule fiche : il vaut pour toutes
 * les structures et il est enregistré. Les blocs à l'écran se regarnissent
 * d'eux-mêmes (initFiche).
 * @param {object} d extrait rendu par `decrire`
 */
function choixLangue(app, d) {
  const choisir = (langue) => (e) => {
    if (app.store.get('langueExtraits') === langue) return;
    const boite = e.currentTarget.closest('.sans-fiche');
    app.store.set({ langueExtraits: langue }); app.savePrefs(); app.sons.clic();
    // le bouton pressé vient d'être remplacé par son successeur : le clavier reste sur le choix
    boite?.querySelector('.extrait-langues [aria-pressed="true"]')?.focus();
  };
  return el('div', { class: 'segment extrait-langues', role: 'group', 'aria-label': 'Langue des extraits de Wikipédia' },
    d.langues.map((l) => el('button', { type: 'button', class: 'touche', 'aria-pressed': String(d.langue === l), title: `Montrer les extraits en ${NOMS_LANGUES[l]} d’abord, sur toutes les fiches`, onclick: choisir(l) }, majuscule(NOMS_LANGUES[l]))));
}

/**
 * Extrait de Wikipédia montré à défaut de fiche : le texte, puis d'où il vient.
 * Le texte porte sa langue, pour la synthèse vocale et la césure.
 * @param {{langue:'fr'|'en', voulue:'fr'|'en', langues:string[], article:string, blocs:Array}} d
 */
function renderExtrait(app, d) {
  const { titre, partie } = titreArticle(d.article); const anglais = d.langue === 'en';
  const { debut, suite } = separer(d.blocs);
  // Avec le choix à côté, c'est lui qui dit la langue : le titre garde la même longueur
  // dans les deux, et le choix ne change pas de place sous le pointeur quand on bascule.
  const choix = d.langues.length > 1 ? choixLangue(app, d) : null;
  return el('section', { class: 'fiche-section extrait' },
    el('div', { class: 'extrait-tete' }, el('h3', {}, anglais && !choix ? 'D’après Wikipédia, en anglais' : 'D’après Wikipédia'), choix),
    el('div', { class: 'extrait-texte', lang: d.langue }, noeudsDe(debut), suite.length ? el('details', {}, el('summary', { lang: 'fr' }, 'Lire la suite'), noeudsDe(suite)) : null),
    el('p', { class: 'extrait-source' },
      d.langue !== d.voulue ? `Fabrica n’a pas d’extrait en ${NOMS_LANGUES[d.voulue]} pour cette structure. ` : null,
      'Extrait de l’article ', el('a', { href: adresseArticle(d.langue, d.article), hreflang: d.langue, ...DEHORS }, `« ${titre} »`),
      partie ? `, partie « ${partie} »,` : null, anglais ? ' de Wikipédia en anglais' : ' de Wikipédia',
      ', tel que Z-Anatomy l’a repris. Personne ne l’a relu pour Fabrica. Licence ', el('a', { href: LICENCE_EXTRAITS, ...DEHORS }, 'CC BY-SA 4.0'), '.'),
  );
}

/**
 * Ce que Fabrica peut dire d'une structure sans fiche. Aucune information
 * n'est inventée : un extrait de Wikipédia quand Z-Anatomy en associe un,
 * présenté comme tel ; la provenance du nom ; des liens pour aller plus loin.
 * @param {object} s structure sans fiche
 * @param {object|null} tables extraits reçus (js/descriptions.js), ou null
 */
function contenuSansFiche(app, s, tables) {
  const extrait = decrire(tables, s.base, app.store.get('langueExtraits'));
  const origine = s.anglais || s.source || s.id;
  const provenance = {
    table: `Ses noms français et latin viennent de la table de traduction de Z-Anatomy. Aucun professionnel ne les a validés, et cette table contient des erreurs. Nom d’origine dans le modèle : « ${origine} ».`,
    relu: `Son nom a été corrigé lors d’une relecture faite par une IA, sans validation par un professionnel ; la table de traduction de Z-Anatomy en donnait un autre. Nom d’origine dans le modèle : « ${origine} ».`,
    source: 'Elle porte son nom d’origine, en anglais : la table de traduction de Z-Anatomy ne la connaît pas.',
  }[s.origineNom] || `Nom d’origine dans le modèle : « ${origine} ».`;
  // dans chaque langue : l'article que Z-Anatomy associe à la structure, sinon une recherche (js/liens.js)
  const liens = liensStructure(s, articlesDe(tables, s.base));
  const recherches = liens.filter((l) => l.type === 'recherche').length;
  const aide = navigator.onLine === false ? 'Vous êtes hors ligne : ces liens ne s’ouvriront qu’une fois connecté.'
    : recherches === liens.length ? 'Ce sont des recherches, ouvertes dans un nouvel onglet : Fabrica ne sait pas d’avance si un article existe, ni lequel.'
      : recherches ? 'Liens ouverts dans un nouvel onglet. « Chercher » lance une recherche : dans cette langue, Fabrica ne connaît pas d’article pour cette structure.'
        : 'Articles que Z-Anatomy associe à cette structure, ouverts dans un nouvel onglet.';
  return [
    extrait && renderExtrait(app, extrait),
    el('p', { class: 'note inconnue' }, extrait
      ? [el('b', {}, 'Structure sans fiche. '), 'Fabrica n’a rien rédigé pour cet objet du modèle 3D : ni fonction, ni repère clinique. Le texte ci-dessus vient de Wikipédia, et l’article dont il est tiré peut porter sur un ensemble plus large que cette pièce. ']
      : [el('b', {}, 'Structure non documentée. '), 'Cet objet existe bien dans le modèle 3D, mais aucune fiche n’a encore été rédigée pour lui : ni description, ni fonction, ni repère clinique. '],
    provenance),
    liens.length ? el('section', { class: 'fiche-section' },
      el('h3', {}, 'Pour en savoir plus'),
      el('ul', { class: 'liens' }, liens.map((l) => el('li', {}, el('a', { class: 'wiki', href: l.href, hreflang: l.langue, ...DEHORS }, l.texte, ico('i-lien'))))),
      el('small', {}, aide),
    ) : null,
  ];
}

/**
 * Bloc d'une structure sans fiche. Les extraits arrivent après l'ouverture de
 * l'application : s'ils ne sont pas encore là, le bloc se complète à leur
 * arrivée, tant que la fiche est encore à l'écran. Il porte l'identifiant de
 * sa structure : c'est ce qui permet de le regarnir quand la langue des
 * extraits change (initFiche).
 */
function sansFiche(app, s) {
  const boite = el('div', { class: 'sans-fiche', data: { structure: s.id } });
  const d = app.descriptions;
  garnir(boite, contenuSansFiche(app, s, d?.tables || null));
  if (d && !d.tables) d.charger().then((tables) => { if (tables && boite.isConnected) garnir(boite, contenuSansFiche(app, s, tables)); });
  return boite;
}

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

  if (!s.fiche) out.push(sansFiche(app, s));
  const second = { muscle: 'tendineuses', os: 'cartilagineuses', dent: 'radiculaires' }[s.cat.id];
  if (f.partielle) out.push(el('p', { class: 'note' }, el('b', {}, 'Fiche partielle. '), 'Ce texte a été écrit quand Fabrica ne montrait que la jambe, où cette structure était coupée au-dessus du genou. Il décrit surtout sa partie basse ; ici, la structure est entière.'));
  if (second && s.charge && s.mesh.geometry.getAttribute('_second')) out.push(el('p', { class: 'note' }, el('b', {}, 'Dans ce modèle. '), `La teinte claire des parties ${second} reprend la délimitation du modèle source.`));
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
      el('h3', {}, 'Un corps à démonter'),
      el('p', {}, `${nb} pièces réelles, de la peau jusqu’à l’os. Touchez-en une pour voir ce que l’on sait d’elle.`),
      el('ul', { class: 'gestes' },
        geste('i-orbite', 'Tourner, zoomer', tactile ? 'Un doigt pour tourner, deux pour zoomer et déplacer la vue.' : 'Glisser pour tourner, molette pour zoomer, clic droit pour déplacer la vue.'),
        geste('i-eclate', 'Éclater', 'La manette du bas écarte les pièces, comme sur une notice de montage. Les numéros renvoient à la nomenclature.'),
        geste('i-doigt', 'Toucher', tactile ? 'Touchez une pièce pour la sélectionner. Retouchez au même endroit pour atteindre celle de derrière.' : 'Cliquez une pièce pour la sélectionner. Recliquez au même endroit pour atteindre celle de derrière.'),
        geste('i-main', 'Déplacer', 'Avec l’outil Déplacer, sortez une pièce à la main. Un pointillé la relie à sa place.'),
        geste('i-oeil-barre', 'Masquer', 'Le bouton Masquer d’une fiche retire la pièce de la vue. Un bouton « masquées » apparaît alors en haut de la scène : il liste ce qui est masqué et le rend d’un clic.'),
        geste('i-couches', 'Choisir les couches', 'Peau, muscles, squelette, nerfs, vaisseaux, viscères : chaque couche s’allume d’un clic et se charge à ce moment-là.'),
        geste('i-pouls', 'Localiser une douleur', 'Le second mode, en haut de l’écran, liste ce qui se trouve sous un point touché sur la peau. Il ne pose aucun diagnostic.'),
      ),
      el('p', { class: 'note inconnue' }, el('b', {}, 'Ce qui est documenté. '), 'Seules les deux jambes, du genou aux orteils, ont une fiche rédigée pour Fabrica. Ailleurs, Fabrica donne le nom et la catégorie de la structure. Quand Z-Anatomy lui associe un article de Wikipédia, il en montre aussi un extrait que personne n’a relu ; sinon, il propose une recherche. L’extrait est en français, ou à défaut en anglais : les réglages permettent de préférer l’anglais.'),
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
  // La langue des extraits se choisit dans une fiche ou dans les réglages. Seuls les blocs
  // sans fiche à l'écran sont regarnis, en mode Douleur aussi : la fiche garde sa position.
  store.on('langueExtraits', () => {
    for (const boite of document.querySelectorAll('.sans-fiche')) {
      const s = model.get(boite.dataset.structure);
      if (s) garnir(boite, contenuSansFiche(app, s, app.descriptions?.tables || null));
    }
  });
  app.renderExplorer = render;
  render();
}
