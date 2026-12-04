// Point d'entrée : choisit le modèle (corps entier ou jambe), le charge, crée la
// scène et relie les modules.
import * as THREE from 'three';
import { createStore, loadSaved, save } from './store.js';
import { Viewer, ViewerError } from './viewer.js';
import { loadModel, loadBody, ModelError } from './model.js';
import { Exploder } from './explode.js';
import { Interaction } from './interaction.js';
import { Callouts } from './callouts.js';
import { creerMasquage } from './masquage.js';
import { PROFILS, choisirProfil, adresseProfil } from './profils.js';
import { sons } from './sons.js';
import { confettis } from './confettis.js';
import { initNomenclature } from './ui/nomenclature.js';
import { initCouches } from './ui/couches.js';
import { initFiche } from './ui/fiche.js';
import { initCommandes } from './ui/commandes.js';
import { initCarnet } from './ui/carnet.js';
import { initMasquees } from './ui/masquees.js';
import { initCompletion } from './ui/completion.js';
import { initDouleur } from './douleur.js';
import { el, ico } from './ui/dom.js';

const $ = (id) => document.getElementById(id);

function fatal(titre, texte, detail) {
  $('chargement').hidden = true; $('app').hidden = true;
  $('erreur-titre').textContent = titre; $('erreur-texte').textContent = texte;
  const d = $('erreur-detail'); d.hidden = !detail; d.textContent = detail || '';
  $('erreur').hidden = false;
}

/** Qualité du modèle : choix enregistré, sinon estimation d'après l'appareil. */
function chooseQuality(saved, petit) {
  const q = new URLSearchParams(location.search).get('qualite');
  if (q === 'haute' || q === 'legere') return q;
  if (saved.qualite === 'haute' || saved.qualite === 'legere') return saved.qualite;
  return petit ? 'legere' : 'haute';
}

/** Habille la page pour le profil : titres, sélecteur de modèle, boutons de vue. */
function habiller(profil) {
  document.title = profil.titrePage;
  $('app').dataset.profil = profil.id;
  $('gl').setAttribute('aria-label', profil.canvas);
  $('cartouche-sous').textContent = profil.sousTitre;
  $('cartouche-modeles').replaceChildren(...Object.values(PROFILS).map((p) => el('a', { class: 'cartouche-modele', href: adresseProfil(p.id), 'aria-current': p.id === profil.id ? 'page' : undefined, title: p.id === profil.id ? `Modèle affiché : ${p.nom}` : `Ouvrir le modèle : ${p.nom}` }, p.nom)));
  $('vues').replaceChildren(...profil.boutons.map((v) => el('button', { type: 'button', class: 'touche', title: profil.vues[v].titre || `Vue : ${profil.vues[v].nom.toLowerCase()}`, data: { vue: v } }, profil.vues[v].nom)));
  for (const b of document.querySelectorAll('.mode')) b.dataset.absent = String(!profil.modes.includes(b.dataset.mode));
  $('btn-eclater').title = `Éclater ${profil.objet}`; $('btn-assembler').title = `Remonter ${profil.objet}`;
}

async function start() {
  if (location.protocol === 'file:') return; // message déjà affiché par la page
  const saved = loadSaved();
  const petit = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4 || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  const profil = choisirProfil(saved, petit);
  const corps = profil.id === 'corps';
  const quality = chooseQuality(saved, petit);
  sons.activer(saved.son !== false);
  habiller(profil);

  let viewer;
  try { viewer = new Viewer($('gl'), { quality, recul: profil.recul, ombres: quality === 'haute' && saved.ombres !== false }); }
  catch (e) {
    if (e instanceof ViewerError) return fatal('Affichage 3D indisponible', 'Ce navigateur ou cet appareil ne permet pas l’affichage 3D (WebGL 2). Essayez un navigateur récent, ou activez l’accélération matérielle.');
    throw e;
  }

  const nfMo = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  /** Avancement du chargement (0 à 1), avec le poids total à recevoir quand on le connaît (en octets). */
  const jauge = (p, octets = 0) => {
    $('chargement-jauge').style.width = `${Math.round(4 + p * 96)}%`;
    $('chargement-chiffres').textContent = octets ? `${nfMo.format((p * octets) / 1e6)} sur ${nfMo.format(octets / 1e6)} Mo · ${Math.round(p * 100)} %` : `${Math.round(p * 100)} %`;
  };
  let model; let fichier = corps ? `${profil.dossier}manifeste.json` : profil.modeles[quality];
  try {
    if (corps) {
      // noms français et latins : table générée, puis corrections relues. Leur absence n'empêche rien.
      const [noms, corrections] = await Promise.all([
        import('../data/noms-corps.js').then((m) => m.NOMS, () => ({})),
        import('../data/noms-corrections.js').then((m) => m.CORRECTIONS, () => ({})),
      ]);
      model = await loadBody(profil.dossier, { quality, libelles: profil.libelles, noms, corrections });
      fichier = ''; // à partir d'ici, une erreur nomme elle-même le fichier de couche en cause
      // Seules les couches allumées à l'ouverture sont chargées maintenant, et dans la
      // finesse que l'on peut montrer tout de suite : la légère à une première visite,
      // la détaillée si elle est déjà gardée dans ce navigateur. Le poids est annoncé
      // et décompté : en ligne, c'est lui qui fait attendre.
      const initiales = model.couches.filter((c) => c.defaut);
      $('chargement-texte').textContent = `Chargement des couches : ${initiales.map((c) => c.nom.toLowerCase()).join(', ')}`;
      await model.ouvrir(initiales.map((c) => c.id), { onProgress: jauge });
    } else {
      model = await loadModel(fichier, { quality, libelles: profil.libelles, onProgress: jauge });
    }
  } catch (e) {
    if (!(e instanceof ModelError)) throw e;
    const commande = corps ? 'npm run build:corps' : 'npm run build:model';
    const aide = { absent: `Vérifiez que le fichier existe, ou reconstruisez-le avec « ${commande} ».`, invalide: `Le fichier est corrompu ou incomplet. Reconstruisez-le avec « ${commande} ».`, vide: 'Le fichier ne contient aucune structure anatomique.', reseau: 'Vérifiez que le serveur local tourne toujours, puis réessayez.' }[e.code] || '';
    const autre = corps ? ' La jambe droite reste disponible : ajoutez « ?modele=jambe » à l’adresse.' : '';
    return fatal(e.message, aide + autre, [fichier, e.detail].filter((v, i, a) => v && a.indexOf(v) === i).join('\n'));
  }
  viewer.scene.add(model.root);

  const store = createStore({
    mode: 'explorer',          // explorer | douleur
    outil: 'tourner',          // tourner | deplacer
    selectedId: null,
    hoveredId: null,
    explode: 0,                // 0 à 1
    couche: profil.coucheInitiale ?? 0,  // jambe : cran de dissection
    attenuer: saved.attenuer !== false,  // estomper les autres structures quand l'une est sélectionnée
    isoler: false,
    reperes: saved.reperes !== false,
    reperesToujours: false,
    flottement: saved.flottement !== false,
    ombres: saved.ombres !== false,
    autoRotation: false,
    son: saved.son !== false,
    qualite: quality,
    decouvertes: 0,
  });

  const exploder = new Exploder(model, profil.schema, { reducedMotion: viewer.reducedMotion });
  exploder.floating = store.get('flottement') && !viewer.reducedMotion;

  const app = {
    $, store, viewer, model, exploder, sons, saved, profil, corps,
    VUES: profil.vues, COUCHES: profil.dissection,
    fantomes: new Set(),       // catégories affichées en translucide
    accent: null,              // ensemble d'identifiants qu'un mode met en avant ; sinon la sélection
    accentOpacite: 0.24,       // opacité relative des autres structures quand `accent` est posé
    opacityOverride: null,     // (structure) => opacité imposée par un mode, ou undefined
    pickHandler: null,         // un mode peut intercepter le clic sur le modèle
    dragAllowed: null,         // un mode peut décider quelles pièces se déplacent
  };

  // ------------------------------------------------------------ apparence
  const visibleNow = (s) => s.visible && !(store.get('isoler') && store.get('selectedId') && s.id !== store.get('selectedId'));
  const targetOpacity = (s) => {
    const forced = app.opacityOverride?.(s); if (forced !== undefined) return forced;
    if (!visibleNow(s)) return 0;
    let o = s.cat.opacite;
    if (app.fantomes.has(s.cat.id)) o *= 0.2;
    const focus = app.accent || (store.get('attenuer') && store.get('selectedId') ? app._sel : null);
    if (focus && !focus.has(s.id)) {
      if (app.accent) o *= app.accentOpacite;
      else { const e = Math.max(0, Math.min(1, (store.get('explode') - 0.15) / 0.45)); o *= 0.34 + 0.66 * e; } // pièces écartées : inutile d'estomper
    }
    return o;
  };
  app._sel = new Set();
  app.isShown = (s) => targetOpacity(s) > 0.05;
  app.refresh = () => viewer.invalidate();

  viewer.onFrame((dt) => {
    const a = exploder.update(dt);
    const b = model.animateAppearance(dt, targetOpacity);
    return a || b;
  });

  // centre de la planche des repères : l'axe de la jambe, ou le milieu de ce qui est affiché du corps
  let centre = null;
  const centreAffiche = () => {
    if (!centre) { const b = exploder.boundsAt(exploder.factor, (s) => app.isShown(s)); centre = (b.isEmpty() ? model.bounds : b).getCenter(new THREE.Vector3()); }
    return centre;
  };
  const callouts = new Callouts($('reperes'), { viewer, model, exploder, store, centre: corps ? centreAffiche : undefined });
  app.callouts = callouts;
  viewer.onResize = (w, h) => callouts.resize(w, h);
  callouts.resize(viewer.width, viewer.height);
  viewer.afterRender(() => callouts.draw());

  const interaction = new Interaction({
    viewer, model,
    pickable: (s) => app.isShown(s),
    draggable: (s) => (app.dragAllowed ? app.dragAllowed(s) : store.get('outil') === 'deplacer'),
  });
  app.interaction = interaction;

  // ---------------------------------------------------------- actions communes
  /** Sélectionne une structure (ou rien). */
  app.select = (id, { focus = false, silent = false } = {}) => {
    const s = id ? model.get(id) : null;
    const prev = store.get('selectedId') ? model.get(store.get('selectedId')) : null;
    if (prev) prev.glowTarget = 0;
    app._sel = new Set(s ? [s.id] : []);
    if (s) { s.glowColor.set('#1f4dff'); s.glowTarget = 0.1; if (!s.visible) app.setVisible([s], true); }
    else if (store.get('isoler')) store.set({ isoler: false });
    viewer.setOutlined(s ? [s.mesh] : []);
    store.set({ selectedId: s ? s.id : null });
    if (s && !silent) sons.pop();
    if (s && focus) app.focus(s);
    viewer.invalidate();
  };

  /** Cadre la caméra sur une structure, là où elle se trouve actuellement. */
  app.focus = (s, { contexte = false } = {}) => {
    const box = s.home.box.clone().translate(exploder.targetOf(s));
    // avec « contexte », on recule assez pour voir où la structure se situe dans son voisinage
    const d = contexte ? Math.max(viewer.fitDistance(box, 3), 0.5) : Math.max(viewer.fitDistance(box, 1.7), 0.16);
    viewer.frame(box, { distance: d });
  };

  /** Cadre l'ensemble des structures visibles, à leur position cible. */
  app.frameAll = (opt = {}) => {
    const box = exploder.boundsAt(exploder.factor, (s) => app.isShown(s));
    if (box.isEmpty()) return;
    viewer.setSceneRadius(box.getSize(new THREE.Vector3()).length() / 2);
    viewer.frame(box, opt);
  };

  /** Charge une couche du corps entier, en tenant le panneau des couches au courant. */
  app.chargerCouche = (id) => model.loadLayer(id, { onChange: () => store.emit('couches') }).then(
    () => { store.emit('couches'); viewer.invalidate(); },
    (e) => {
      console.error(e);
      // rien n'est arrivé : les structures de la couche repassent à « masquées », et un clic sur la couche relancera le chargement
      for (const s of model.couches.find((c) => c.id === id)?.structures || []) if (!s.charge) s.visible = false;
      if (store.get('selectedId') && !model.get(store.get('selectedId'))?.charge) app.select(null, { silent: true });
      store.emit('visibilite'); store.emit('couches');
      app.toast(`La couche « ${model.couches.find((c) => c.id === id)?.nom || id} » n’a pas pu être chargée. ${e.message || ''}`, { duration: 6000 });
    },
  );

  // Ce que l'utilisateur masque à la main est tenu dans un registre : l'interface
  // peut ainsi le compter, le lister et le rendre (js/masquage.js).
  const masquage = creerMasquage(model.couches);
  let fermerAnnonce = null;

  /**
   * Affiche des structures, ou les éteint (une couche entière, par exemple).
   * Afficher une structure charge sa couche si elle ne l'est pas encore.
   * Pour retirer une pièce à la demande de l'utilisateur, voir `app.masquer`.
   */
  app.setVisible = (list, on) => {
    const aCharger = new Set();
    for (const s of list) { s.visible = on; if (on && !s.charge && s.couche) aCharger.add(s.couche); }
    masquage.oublier(list);
    for (const id of aCharger) app.chargerCouche(id);
    store.emit('visibilite'); viewer.invalidate();
  };

  /**
   * Masque des structures à la demande de l'utilisateur. Le geste s'annule
   * (bouton du message, Ctrl+Z) et ce qui est masqué reste listé sous le bouton
   * « N masquées » de la scène.
   * @param {object[]} list
   * @param {{annonce?:boolean}} [opt]  annonce : affiche le message avec « Annuler »
   */
  app.masquer = (list, { annonce = true } = {}) => {
    const lot = list.filter((s) => s.visible); if (!lot.length) return;
    if (lot.some((s) => s.id === store.get('selectedId'))) app.select(null, { silent: true });
    for (const s of lot) s.visible = false;
    masquage.masquer(lot);
    store.emit('visibilite'); viewer.invalidate();
    if (!annonce) return;
    fermerAnnonce?.();
    const quoi = lot.length > 1 ? `${lot.length} structures masquées` : `Structure masquée : ${lot[0].nom}${lot[0].cote === 'd' ? ', côté droit' : lot[0].cote === 'g' ? ', côté gauche' : ''}`;
    fermerAnnonce = app.toast(quoi, { icon: 'i-oeil-barre', duration: 7000, action: { label: 'Annuler', onclick: () => { app.setVisible(lot, true); sons.clic(); } } });
  };

  /** Structures masquées à la main (hors couches éteintes). */
  app.masquees = () => masquage.liste();
  /** Rend le dernier masquage. Renvoie faux s'il n'y avait rien à rendre. */
  app.annulerMasquage = () => { const lot = masquage.annuler(); if (!lot) return false; fermerAnnonce?.(); app.setVisible(lot, true); return true; };
  /** Rend tout ce qui a été masqué à la main, sans toucher aux couches éteintes. */
  app.reafficherMasquees = () => { const lot = masquage.liste(); if (lot.length) app.setVisible(lot, true); };

  /** Jambe : applique un cran de dissection, qui retire les catégories les plus superficielles. */
  app.setCouche = (i) => {
    if (!profil.dissection) return;
    const retire = new Set(profil.dissection[i].retire);
    for (const s of model.structures) s.visible = !retire.has(s.cat.id);
    masquage.vider();
    store.set({ couche: i }); store.emit('visibilite'); viewer.invalidate();
  };

  /**
   * Corps entier : allume ou éteint une couche (les enveloppes « discrètes » ne
   * s'allument que depuis la nomenclature). Une couche allumée en partie se
   * rallume en entier au premier clic, et s'éteint au suivant.
   */
  app.basculerCouche = (id, on) => {
    const c = model.couches.find((x) => x.id === id); if (!c) return;
    const membres = c.structures.filter((s) => !s.cat.discret);
    const allume = on ?? !membres.every((s) => s.visible);
    app.setVisible(allume ? membres : c.structures, allume);
  };

  /**
   * Œil d'un groupe de la nomenclature : affiche le groupe, ou le masque s'il est
   * déjà affiché. Dans le corps entier, le geste ne porte que sur les couches
   * allumées : montrer « la tête » ne doit pas la recouvrir de sa peau si la peau
   * est éteinte, et la masquer ne concerne que ce qui se voit. Les enveloppes
   * « discrètes » ne suivent que si le groupe n'est fait que d'elles.
   */
  app.basculerGroupe = (membres) => {
    const discrets = membres.every((s) => s.cat.discret);
    const utiles = corps ? membres.filter((s) => discrets || !s.cat.discret) : membres;
    const actives = new Set(model.couches.filter((c) => c.structures.some((s) => s.visible)).map((c) => c.id));
    const attendus = corps ? utiles.filter((s) => actives.has(s.couche)) : utiles;
    if (!attendus.length) return app.setVisible(utiles, true);               // aucune de ses couches n'est allumée : on les allume
    if (attendus.every((s) => s.visible)) return app.masquer(membres, { annonce: false });
    app.setVisible(attendus, true);
  };

  app.toutAfficher = () => { app.fantomes.clear(); masquage.vider(); app.setVisible(model.structures, true); if (profil.dissection) store.set({ couche: 0 }); };
  app.affichageInitial = () => {
    app.fantomes.clear(); masquage.vider();
    if (profil.dissection) return app.setCouche(profil.coucheInitiale);
    const defaut = new Set(model.couches.filter((c) => c.defaut).map((c) => c.id));
    for (const s of model.structures) s.visible = false;
    app.setVisible(model.structures.filter((s) => defaut.has(s.couche) && !s.cat.discret), true);
  };

  /** Règle l'éclatement (0 à 1) en gardant le cadrage relatif choisi par l'utilisateur. */
  app.setExplode = (f, { keepFraming = true } = {}) => {
    f = Math.max(0, Math.min(1, f));
    const visible = (s) => app.isShown(s);
    const after = exploder.boundsAt(f, visible);
    if (!after.isEmpty()) {
      if (keepFraming) {
        const before = exploder.boundsAt(exploder.factor, visible);
        if (!before.isEmpty()) { app._ratio ??= viewer.distance / viewer.fitDistance(before); viewer.setDistance(app._ratio * viewer.fitDistance(after)); }
      }
      viewer.setSceneRadius(after.getSize(new THREE.Vector3()).length() / 2);
      viewer.setFloor(after.min.y);
    }
    exploder.factor = f; centre = null; store.set({ explode: f }); viewer.invalidate();
  };
  store.on('visibilite', () => {
    centre = null;
    const b = exploder.boundsAt(exploder.factor, (s) => app.isShown(s));
    if (!b.isEmpty()) { viewer.setSceneRadius(b.getSize(new THREE.Vector3()).length() / 2); viewer.setFloor(b.min.y); }
  });
  viewer.onUserMove = () => { app._ratio = null; };
  viewer.onCameraChange = () => interaction.forget(); // la vue a bougé : le « reclic au même endroit » repart du premier plan

  /**
   * Message bref au bas de l'écran. Avec `action`, il porte un bouton (« Annuler »).
   * @returns {() => void} de quoi le refermer avant l'heure
   */
  app.toast = (text, { type = '', icon = '', duration = 2600, action = null } = {}) => {
    const t = el('div', { class: `toast ${type}`.trim() }, icon && ico(icon), el('span', {}, text));
    const fermer = () => { if (!t.isConnected || t.classList.contains('sort')) return; t.classList.add('sort'); setTimeout(() => t.remove(), 320); };
    if (action) t.append(el('button', { type: 'button', class: 'toast-action', onclick: () => { fermer(); action.onclick(); } }, action.label));
    $('toasts').append(t); setTimeout(fermer, duration);
    return fermer;
  };
  app.fete = () => { sons.fanfare(); confettis($('confettis')); };

  /** Ouvre la boîte de dialogue commune avec un contenu donné. */
  app.dialog = (titre, corpsDialogue) => {
    const dlg = $('dlg');
    const tete = el('div', { class: 'dialogue-tete' }, el('h2', {}, titre), el('button', { type: 'button', class: 'touche icone petit', title: 'Fermer', onclick: () => dlg.close() }, ico('i-fermer')));
    $('dlg-corps').replaceChildren(tete, corpsDialogue);
    if (!dlg.open) dlg.showModal();
    return dlg;
  };
  $('dlg').addEventListener('click', (e) => { if (e.target === $('dlg')) $('dlg').close(); });

  /** Enregistre les réglages (communs aux deux modèles), avec d'éventuels compléments. */
  app.savePrefs = (extra = {}) => save({ son: store.get('son'), attenuer: store.get('attenuer'), reperes: store.get('reperes'), flottement: store.get('flottement'), ombres: store.get('ombres'), qualite: store.get('qualite'), modele: profil.id, ...extra });
  app.adresseProfil = adresseProfil;

  // --------------------------------------------------------------- modules
  $('compte-pieces').textContent = new Intl.NumberFormat('fr-FR').format(model.structures.length);
  initCarnet(app);
  initNomenclature(app);
  if (corps) initCouches(app);
  initFiche(app);
  initCommandes(app);
  initMasquees(app);
  if (corps) initCompletion(app);
  if (profil.modes.includes('douleur')) initDouleur(app);

  // clic sur le modèle : une pastille de repère d'abord, sinon la structure touchée
  interaction.on.pick = (r, e) => {
    const rect = viewer.canvas.getBoundingClientRect();
    const badge = callouts.hitTest(e.clientX - rect.left, e.clientY - rect.top);
    if (badge) { r.structure = badge; r.viaRepere = true; }
    if (app.pickHandler?.(r, e)) return;
    app.select(r.structure ? r.structure.id : null);
  };
  interaction.on.dblpick = (r) => { if (store.get('mode') === 'explorer') { app.select(r.structure.id, { silent: true }); app.focus(r.structure); } };

  // survol : infobulle et légère lueur
  const bulle = $('infobulle'); let hovered = null;
  interaction.on.hover = (s, x, y) => {
    if (hovered && hovered.id !== store.get('selectedId')) hovered.glowTarget = 0;
    hovered = s; store.set({ hoveredId: s ? s.id : null });
    if (!s) { bulle.hidden = true; viewer.invalidate(); return; }
    if (s.id !== store.get('selectedId')) { s.glowColor.set('#1f4dff'); s.glowTarget = 0.2; }
    const rect = viewer.canvas.getBoundingClientRect();
    bulle.replaceChildren(el('span', { class: 'num' }, s.numero), s.nom, s.cote && el('span', { class: 'cote' }, s.cote === 'd' ? 'D' : 'G'), el('small', {}, s.cat.nom));
    bulle.hidden = false;
    const bw = bulle.offsetWidth; let bx = x - rect.left, by = y - rect.top;
    if (bx + bw + 20 > rect.width) bx -= bw + 28;
    bulle.style.left = `${bx}px`; bulle.style.top = `${Math.min(by, rect.height - 60)}px`;
    viewer.invalidate();
  };

  interaction.on.dragStart = (s) => { sons.prise(); app.onDragStart?.(s); };
  interaction.on.drag = (s) => app.onDrag?.(s);
  interaction.on.dragEnd = (s, info) => { store.emit('deplacement'); app.onDragEnd?.(s, info); };

  viewer.onContextLost = () => app.toast('L’affichage 3D a été interrompu par le système. Rechargez la page si le modèle ne revient pas.', { duration: 6000 });

  // ----------------------------------------------------------- mise en scène
  if (profil.dissection) app.setCouche(store.get('couche')); else store.emit('visibilite');
  const all = exploder.boundsAt(0, (s) => s.visible);
  viewer.setSceneRadius(all.getSize(new THREE.Vector3()).length() / 2);
  viewer.frame(all, { dir: profil.vues.initiale.dir, animate: false });

  $('chargement').hidden = true; $('app').hidden = false; viewer.resize();
  viewer.frame(all, { dir: profil.vues.initiale.dir, animate: false });

  // Entrée en scène : le modèle arrive légèrement éclaté et se remonte, ce qui
  // montre d'emblée que les pièces sont séparables.
  if (!viewer.reducedMotion) {
    for (const s of model.structures) s.offset.copy(exploder.targetOf(s, corps ? 0.1 : 0.32, false));
    setTimeout(() => sons.souffle(false), 150);
  }
  model.buildAcceleration();
  app.completion?.lancer(); // la finesse détaillée remplace la légère en arrière-plan : voir le témoin de la scène
  save({ modele: profil.id }); // le prochain démarrage rouvre ce modèle
  window.fabrica = app; // accès console pour le diagnostic

  // mode demandé par l'adresse (« ?mode=douleur »)
  const mode = new URLSearchParams(location.search).get('mode');
  if (mode && mode !== 'explorer' && profil.modes.includes(mode)) app.setMode(mode);

  if (!corps && (model.issues.sansFiche.length || model.issues.fichesSansObjet.length || model.issues.sansNom.length)) {
    console.info(`Fabrica : ${model.issues.sansFiche.length} structure(s) sans fiche, ${model.issues.fichesSansObjet.length} fiche(s) sans objet 3D, ${model.issues.sansNom.length} objet(s) sans nom.`, model.issues);
  }
}

start().catch((e) => {
  console.error(e);
  fatal('Fabrica a rencontré une erreur au démarrage', 'L’application n’a pas pu s’initialiser. Le détail technique ci-dessous peut aider au diagnostic.', String(e?.stack || e));
});
