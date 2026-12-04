// Commandes de la scène : modes, manette d'éclatement, outils, vues, zoom,
// rotation, réglages, raccourcis clavier et panneaux repliables.
import { el, garnir, majuscule } from './dom.js';
import { LANGUES, NOMS_LANGUES } from '../descriptions.js';

export function initCommandes(app) {
  const { $, store, viewer, exploder, sons, VUES, BOUTONS } = app;
  const root = $('app');

  // ------------------------------------------------------------- panneaux
  const etroit = () => window.innerWidth <= 1180;
  const setPanel = (which, open) => {
    root.dataset[which] = open ? 'ouvert' : 'ferme';
    if (open && etroit()) root.dataset[which === 'liste' ? 'detail' : 'liste'] = 'ferme'; // un seul tiroir à la fois
    setTimeout(() => viewer.resize(), 320);
  };
  app.setPanel = setPanel;
  document.querySelectorAll('[data-fermer]').forEach((b) => { b.onclick = () => setPanel(b.dataset.fermer, false); });
  document.querySelectorAll('[data-ouvrir]').forEach((b) => { b.onclick = () => setPanel(b.dataset.ouvrir, true); });
  if (etroit()) { root.dataset.liste = 'ferme'; root.dataset.detail = 'ferme'; }

  // ---------------------------------------------------------------- modes
  const bandeau = $('bandeau');
  /** Affiche (ou retire, sans argument) le bandeau d'instruction au-dessus de la scène. */
  app.bandeau = (nodes, cls = '') => {
    if (!nodes) { bandeau.hidden = true; return; }
    bandeau.className = `bandeau ${cls}`.trim(); garnir(bandeau, nodes);
    bandeau.hidden = false; bandeau.style.animation = 'none'; void bandeau.offsetWidth; bandeau.style.animation = '';
  };

  app.setMode = (mode) => {
    if (mode === store.get('mode')) return;
    app.select(null, { silent: true });
    store.set({ mode }); root.dataset.mode = mode;
    document.querySelectorAll('.mode').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    if (mode !== 'explorer' && window.innerWidth > 760) setPanel('detail', true);
    sons.clic();
  };
  document.querySelectorAll('.mode').forEach((b) => { b.onclick = () => app.setMode(b.dataset.mode); });

  // -------------------------------------------------------------- manette
  const range = $('eclatement'), valeur = $('eclatement-valeur'); let dernier = 0;
  const montre = (v) => { range.value = v; range.style.setProperty('--v', `${v}%`); valeur.firstChild.textContent = v; };
  range.addEventListener('pointerdown', () => { app._ratio = null; });
  range.addEventListener('input', () => {
    const v = Number(range.value);
    if (Math.floor(v / 10) !== Math.floor(dernier / 10)) sons.cran();
    dernier = v; app.setExplode(v / 100);
  });
  store.on('explode', (f) => montre(Math.round(f * 100)));

  let anim = null;
  /** Amène l'éclatement à une valeur, en douceur. */
  app.animateExplode = (to, dur = 0.7) => {
    const from = store.get('explode'); if (Math.abs(to - from) < 0.005) return;
    app._ratio = null; sons.souffle(to > from);
    if (viewer.reducedMotion) { app.setExplode(to); return; }
    anim?.(); let t = 0;
    anim = viewer.onFrame((dt) => {
      t = Math.min(1, t + dt / dur); const k = 1 - (1 - t) ** 3;
      app.setExplode(from + (to - from) * k);
      if (t >= 1) { anim?.(); anim = null; return false; }
      return true;
    });
  };
  $('btn-eclater').onclick = () => app.animateExplode(1);
  $('btn-assembler').onclick = () => app.animateExplode(0, 0.55);

  // --------------------------------------------------------------- outils
  const tourner = $('outil-tourner'), deplacer = $('outil-deplacer'); let conseil = false;
  const setOutil = (o) => {
    store.set({ outil: o }); tourner.setAttribute('aria-pressed', String(o === 'tourner')); deplacer.setAttribute('aria-pressed', String(o === 'deplacer'));
    if (o === 'deplacer' && !conseil) { conseil = true; app.toast('Faites glisser une pièce pour la sortir. Glissez dans le vide pour tourner.', { icon: 'i-main' }); }
    sons.clic();
  };
  tourner.onclick = () => setOutil('tourner'); deplacer.onclick = () => setOutil('deplacer');
  const replacer = $('btn-replacer');
  replacer.onclick = () => { exploder.resetUser(); store.emit('deplacement'); sons.clac(); app.refresh(); };
  store.on('deplacement', () => { replacer.hidden = exploder.moved().length === 0; });

  // -------------------------------------------------- vues, zoom, rotation
  document.querySelectorAll('[data-vue]').forEach((b) => { b.onclick = () => { app._ratio = null; app.frameAll({ dir: VUES[b.dataset.vue].dir }); sons.clic(); }; });
  $('btn-zoom-plus').onclick = () => viewer.zoomBy(0.78);
  $('btn-zoom-moins').onclick = () => viewer.zoomBy(1.28);
  $('btn-tour-g').onclick = () => viewer.rotateBy(-Math.PI / 8);
  $('btn-tour-d').onclick = () => viewer.rotateBy(Math.PI / 8);
  const auto = $('btn-auto');
  auto.onclick = () => { const on = !store.get('autoRotation'); store.set({ autoRotation: on }); auto.setAttribute('aria-pressed', String(on)); viewer.setAutoRotate(on); sons.clic(); };

  const reperes = $('btn-reperes');
  const syncReperes = () => reperes.setAttribute('aria-pressed', String(store.get('reperes')));
  reperes.onclick = () => { store.set({ reperes: !store.get('reperes') }); syncReperes(); app.savePrefs(); app.refresh(); sons.clic(); if (store.get('reperes') && store.get('explode') < 0.12 && !store.get('reperesToujours')) app.toast('Les numéros apparaissent dès que le corps est éclaté.', { icon: 'i-reperes' }); };
  syncReperes();

  // ------------------------------------------------------------------ son
  const son = $('btn-son');
  const syncSon = () => { const on = store.get('son'); son.setAttribute('aria-pressed', String(on)); son.title = on ? 'Couper les sons' : 'Activer les sons'; son.firstElementChild.firstElementChild.setAttribute('href', on ? '#i-son' : '#i-son-coupe'); };
  son.onclick = () => { const on = !store.get('son'); store.set({ son: on }); sons.activer(on); syncSon(); app.savePrefs(); if (on) sons.pop(); };
  syncSon();

  // ------------------------------------------------------------- réglages
  const bascule = (titre, aide, key, apply) => {
    const input = el('input', { type: 'checkbox', class: 'bascule', role: 'switch', checked: !!store.get(key), 'aria-label': titre });
    input.addEventListener('change', () => { store.set({ [key]: input.checked }); apply?.(input.checked); app.savePrefs(); app.refresh(); sons.clic(); });
    return el('label', { class: 'reglage' }, el('span', {}, el('b', {}, titre), el('small', {}, aide)), input);
  };
  const recharger = () => setTimeout(() => { const u = new URL(location.href); u.searchParams.delete('qualite'); location.href = u.href; }, 180); // après l'enregistrement du réglage
  $('btn-reglages').onclick = () => {
    const q = store.get('qualite');
    const qualite = el('div', { class: 'reglage' }, el('span', {}, el('b', {}, 'Finesse du modèle'), el('small', {}, 'Le modèle léger convient aux tablettes et aux ordinateurs modestes. Le changement recharge la page.')),
      el('div', { class: 'segment' }, ['haute', 'legere'].map((v) => el('button', { type: 'button', class: 'touche', 'aria-pressed': String(q === v), onclick: () => { if (v === q) return; store.set({ qualite: v }); app.savePrefs(); recharger(); } }, v === 'haute' ? 'Détaillé' : 'Léger'))));
    // Langue des extraits de Wikipédia montrés sur les structures sans fiche (js/descriptions.js).
    // Une fiche ouverte derrière la boîte de dialogue suit le changement (js/ui/fiche.js).
    const boutonsLangue = LANGUES.map((l) => el('button', { type: 'button', class: 'touche', 'aria-pressed': String(store.get('langueExtraits') === l), onclick: () => { if (store.get('langueExtraits') === l) return; store.set({ langueExtraits: l }); boutonsLangue.forEach((b, k) => b.setAttribute('aria-pressed', String(LANGUES[k] === l))); app.savePrefs(); sons.clic(); } }, majuscule(NOMS_LANGUES[l])));
    const langue = el('div', { class: 'reglage' }, el('span', {}, el('b', {}, 'Langue des extraits de Wikipédia'), el('small', {}, 'Sur les structures sans fiche. Faute de texte dans cette langue, l’extrait est montré dans l’autre.')),
      el('div', { class: 'segment', role: 'group', 'aria-label': 'Langue des extraits de Wikipédia' }, boutonsLangue));
    // Les fichiers reçus sont gardés dans le navigateur (js/telechargement.js).
    // Le réglage dit ce qui est gardé, et permet de le rendre.
    const tele = app.model.telechargement;
    const nfMo = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const etat = el('small', { id: 'copie-etat' }, tele.disponible ? 'Calcul de la place occupée…' : 'Ce navigateur ne garde rien (navigation privée, ou page servie sans connexion sécurisée) : le modèle est téléchargé à chaque visite.');
    const dire = async () => {
      const { fichiers, octets } = await tele.poids();
      etat.textContent = fichiers ? `Gardé en ce moment : ${fichiers} fichier${fichiers > 1 ? 's' : ''}, ${nfMo.format(octets / 1e6)} Mo.` : 'Rien n’est gardé pour l’instant.';
      vider.disabled = !fichiers;
    };
    const vider = el('button', { type: 'button', class: 'touche', id: 'copie-vider', disabled: true, title: 'Rendre la place : le modèle sera téléchargé de nouveau à la prochaine visite', onclick: async () => { vider.disabled = true; await tele.vider(); sons.clic(); await dire(); } }, 'Vider');
    if (tele.disponible) dire();
    const copie = el('div', { class: 'reglage' }, el('span', {}, el('b', {}, 'Copie du modèle dans ce navigateur'), el('small', {}, 'Le modèle reçu est gardé ici, pour ne pas être téléchargé de nouveau à chaque visite.'), etat), tele.disponible ? vider : null);
    app.dialog('Réglages', el('div', {},
      bascule('Sons', 'Crans de la manette, sélections, pièces replacées, badges.', 'son', (on) => { sons.activer(on); syncSon(); }),
      bascule('Pièces flottantes', 'En vue éclatée, les pièces oscillent doucement.', 'flottement', (on) => { exploder.floating = on && !viewer.reducedMotion; }),
      bascule('Estomper le reste', 'À la sélection, les autres structures deviennent translucides.', 'attenuer'),
      bascule('Numéros de repère', 'Pastilles numérotées reliées aux pièces, en vue éclatée.', 'reperes', syncReperes),
      bascule('Numéros même assemblé', 'Garde les repères quand le corps est remonté.', 'reperesToujours'),
      q === 'haute' ? bascule('Ombres portées', 'Plus de relief, mais toute la scène est dessinée deux fois. À couper si l’affichage saccade. Le changement recharge la page.', 'ombres', recharger) : null,
      langue,
      qualite,
      copie,
    ));
  };

  // -------------------------------------------------------------- à propos
  $('btn-apropos').onclick = () => {
    const m = app.model; const nf = new Intl.NumberFormat('fr-FR');
    const lien = (href, texte) => el('a', { href, target: '_blank', rel: 'noopener noreferrer' }, texte);
    const diag = [];
    const sansFiche = m.issues.sansFiche.length;
    if (sansFiche) diag.push(`${nf.format(m.structures.length - sansFiche)} structures sont documentées par une fiche (les deux jambes, du genou aux orteils) ; les ${nf.format(sansFiche)} autres ne le sont pas encore : elles sont signalées comme telles. Leur fiche montre un extrait de Wikipédia quand Z-Anatomy leur associe un article, et propose sinon une recherche.`);
    if (m.issues.fichesSansObjet.length) diag.push(`${m.issues.fichesSansObjet.length} fiche(s) sans objet 3D correspondant.`);
    if (m.issues.categoriesInconnues.length) diag.push(`${m.issues.categoriesInconnues.length} objet(s) de catégorie inconnue.`);
    const chargees = m.couches.filter((c) => c.etat === 'charge').length;
    const voulu = store.get('qualite') === 'haute', leger = !voulu || m.incomplet().length > 0; // détaillé voulu, mais encore léger en mémoire : la complétion est en route
    app.dialog('À propos de Fabrica', el('div', {},
      el('p', {}, 'Fabrica est un explorateur anatomique du corps humain, couche par couche : peau, fascias, muscles, squelette, articulations, viscères, système nerveux, artères, veines, système lymphatique. Chaque pièce affichée est un véritable objet 3D du modèle, que l’on peut sélectionner, masquer et déplacer.'),
      el('h3', {}, 'Le modèle'),
      el('div', { class: 'chiffres' },
        el('div', {}, el('b', {}, nf.format(m.structures.length)), el('small', {}, 'structures')),
        el('div', {}, el('b', {}, nf.format(Math.round(m.triangles))), el('small', {}, 'triangles en mémoire')),
        el('div', {}, el('b', {}, `${chargees} / ${m.couches.length}`), el('small', {}, 'couches chargées')),
        el('div', {}, el('b', {}, leger ? 'Léger' : 'Détaillé'), el('small', {}, voulu && leger ? 'en attendant le détail' : 'modèle chargé'))),
      el('p', { style: { marginTop: '10px' } }, diag.length ? `Contrôle de cohérence : ${diag.join(' ')}` : 'Contrôle de cohérence : chaque structure du modèle a sa fiche, chaque fiche a son objet 3D.'),
      el('p', {}, 'Les noms français et latins des structures non documentées viennent de la table de traduction de Z-Anatomy, corrigée par endroits. Aucun professionnel ne les a validés, et cette table contient des erreurs : chaque fiche le rappelle.'),
      el('h3', {}, 'Sources et licences'),
      el('p', {}, 'Géométrie : ', lien('https://www.z-anatomy.com/', 'Z-Anatomy'), ', atlas libre sous licence ', lien('https://creativecommons.org/licenses/by-sa/4.0/deed.fr', 'CC BY-SA 4.0'), ', lui-même dérivé de ', lien('https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html', 'BodyParts3D'), ' (© The Database Center for Life Science, CC BY-SA 2.1 Japon).'),
      el('p', {}, 'Modifications apportées : tri des objets par couche et par région, lissage des maillages trop anguleux, décimation des maillages trop denses, conversion en mètres, compression des fichiers. Aucune structure n’a été inventée, déplacée ou redessinée. Le modèle dérivé est diffusé sous la même licence CC BY-SA 4.0.'),
      el('p', {}, 'Textes des structures sans fiche : extraits d’articles de ', lien('https://fr.wikipedia.org/', 'Wikipédia'), ', en français ou en anglais selon la langue choisie dans les réglages, tels que Z-Anatomy les a repris, sous licence', lien('https://creativecommons.org/licenses/by-sa/4.0/deed.fr', 'CC BY-SA 4.0'), '. Chaque extrait nomme son article et y renvoie. Modifications apportées : seule l’introduction des articles en anglais est gardée ; les sections de renvoi et les appels de note sont retirés. Personne n’a relu ces textes pour Fabrica.'),
      el('p', {}, 'Logiciels : three.js et three-mesh-bvh (licence MIT). Caractères : Sofia Sans (SIL Open Font License).'),
      el('h3', {}, 'Limites'),
      el('p', {}, 'Modèle type d’un homme adulte : l’anatomie réelle varie d’une personne à l’autre. Les fiches résument l’anatomie classique et ne constituent pas un avis médical. Les extraits de Wikipédia n’ont pas été relus, et leur article peut décrire un ensemble plus large que la pièce affichée. Le repérage des douleurs est pédagogique : il liste ce qui se trouve sous un point du modèle et ne pose aucun diagnostic.'),
      el('h3', {}, 'Raccourcis clavier'),
      el('p', {}, `E : éclater ou remonter. 1 à 4 : vues ${BOUTONS.map((v) => (VUES[v].titre || VUES[v].nom).toLowerCase()).join(', ')}. R : vue initiale. F : centrer la sélection. H : la masquer (Ctrl+Z : annuler). I : l’isoler. Flèches : tourner. + et − : zoomer. Échap : désélectionner.`),
    ));
  };

  // ---------------------------------------------------------------- clavier
  document.addEventListener('keydown', (e) => {
    const t = e.target; const saisie = t.matches?.('input:not([type=range]), textarea, select');
    // Ctrl+Z (Cmd+Z) : rend le dernier masquage
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'z' && !saisie && !$('dlg').open && store.get('mode') === 'explorer') {
      if (app.annulerMasquage()) { sons.clic(); e.preventDefault(); }
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || $('dlg').open) return;
    if (saisie) return;
    const sel = store.get('selectedId') ? app.model.get(store.get('selectedId')) : null;
    const k = e.key.toLowerCase(); const vue = BOUTONS[Number(k) - 1];
    if (k === 'escape') { if (sel) app.select(null); }
    else if (k === 'e' && store.get('mode') === 'explorer') app.animateExplode(store.get('explode') > 0.5 ? 0 : 1);
    else if (vue) app.frameAll({ dir: VUES[vue].dir });
    else if (k === 'r') app.frameAll({ dir: VUES.initiale.dir });
    else if (k === 'f' && sel) app.focus(sel);
    else if (k === 'h' && sel && store.get('mode') === 'explorer') app.masquer([sel]);
    else if (k === 'i' && sel) { store.set({ isoler: !store.get('isoler') }); app.refresh(); }
    else if (k === '+' || k === '=') viewer.zoomBy(0.78);
    else if (k === '-') viewer.zoomBy(1.28);
    else if (k === 'arrowleft' && t === viewer.canvas) viewer.rotateBy(-Math.PI / 12);
    else if (k === 'arrowright' && t === viewer.canvas) viewer.rotateBy(Math.PI / 12);
    else return;
    e.preventDefault();
  });
}
