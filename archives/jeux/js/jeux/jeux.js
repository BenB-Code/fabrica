// Mode « Jouer » : le menu des jeux, et ce qu'ils ont en commun (mise en scène,
// mémoire de l'affichage, écran de bilan).
import { el, ico, touche, etoiles } from '../ui/dom.js';
import { THEMES, KITS } from '../../data/jeux.js';
import { startTrouve, startCestQuoi } from './quiz.js';
import { startRemontage } from './remontage.js';

export function initJeux(app) {
  const { $, store, model, viewer } = app; const box = $('detail'); const root = $('app');
  let memo = null;      // visibilité avant d'entrer dans le mode
  let partie = null;    // { stop() } : partie en cours

  /** N'affiche que les structures voulues (identifiants ou catégories entières). */
  app.montrerSeulement = (liste) => {
    const set = new Set(liste);
    for (const s of model.structures) s.visible = set.has(s.id) || set.has(s.cat.id);
    store.emit('visibilite'); viewer.invalidate();
  };

  /** Arrête la partie en cours et remet la scène à neuf. */
  function finPartie() {
    partie?.stop?.(); partie = null;
    delete root.dataset.partie;
    app.pickHandler = null; app.dragAllowed = null; app.opacityOverride = null; app.accent = null; app.accentOpacite = 0.24;
    app.onDragStart = app.onDrag = app.onDragEnd = null;
    app.callouts.hidden = false; app.callouts.extra = null; app.callouts.sansFil = false;
    app.interaction.hoverEnabled = true;
    app.exploder.resetUser(); app.bandeau(null); viewer.setOutlined([]);
    $('manette').hidden = false; $('dissection').hidden = false;
    for (const s of model.structures) s.glowTarget = 0;
  }
  app.finPartie = finPartie;

  /** Lance un jeu : `lancer` reçoit les outils communs et renvoie { stop }. */
  function jouer(lancer, ...args) {
    finPartie(); root.dataset.partie = '1';
    app.select(null, { silent: true });
    partie = lancer(app, { box, menu, bilan }, ...args) || {};
  }

  app.jouer = jouer;

  /** Écran de fin, commun aux trois jeux. */
  function bilan({ titre, nb, texte, valeur, unite, cle, resultat, rejouer, lignes = [] }) {
    const record = app.carnet.score(cle, resultat);
    if (nb >= 3) app.fete(); else if (nb >= 1) app.sons.juste();
    $('detail-titre').textContent = 'Résultat';
    box.replaceChildren(
      el('div', { class: 'bilan' }, etoiles(nb), el('p', { class: 'bilan-score' }, valeur, unite ? el('small', {}, ` ${unite}`) : null), el('h3', { class: 'titre-jeu' }, titre), el('p', { class: 'sous-titre', style: { margin: '0 auto' } }, texte)),
      record ? el('p', { class: 'retour juste', style: { textAlign: 'center' } }, el('b', {}, 'Nouveau record'), 'Il est noté dans votre carnet.') : null,
      lignes.length ? el('ul', { class: 'pieces' }, lignes) : null,
      el('div', { class: 'rangee' }, touche('Rejouer', { cls: 'principal', icon: 'i-retour', onclick: rejouer }), touche('Choisir un autre jeu', { onclick: () => { finPartie(); menu(); } })),
    );
    box.scrollTop = 0;
  }

  function menu() {
    if (store.get('mode') !== 'jouer') return;
    $('detail-titre').textContent = 'Jouer';
    const rec = (cle) => { const r = app.carnet.record(cle); return r ? el('span', { class: 'jeu-record' }, etoiles(r.etoiles || 0)) : el('span', { class: 'jeu-record' }); };
    const carte = (icon, nom, texte, cle, onclick) => el('button', { type: 'button', class: 'jeu', onclick }, el('span', { class: 'jeu-ico' }, ico(icon)), el('span', {}, el('b', {}, nom), el('span', {}, texte)), rec(cle));
    box.replaceChildren(
      el('h3', { class: 'titre-jeu' }, 'À vous de jouer'),
      el('p', { class: 'sous-titre' }, 'Trois façons d’apprendre la jambe avec les mains.'),

      el('section', { class: 'fiche-section' }, el('h3', {}, 'Remontage'),
        el('p', {}, 'Les pièces sont sorties de leur place. Faites-les glisser là où elles vont : elles s’enclenchent.'),
        el('div', { class: 'jeux' }, KITS.map((k) => carte('i-puzzle', k.nom, `${k.niveau}, ${k.pieces.length} pièces`, `remontage:${k.id}`, () => jouer(startRemontage, k))))),

      el('section', { class: 'fiche-section' }, el('h3', {}, 'Trouve-la'),
        el('p', {}, 'Un nom s’affiche : touchez la bonne structure sur le modèle. Éclatez-le si elle se cache.'),
        el('div', { class: 'jeux' }, THEMES.map((t) => carte('i-doigt', t.nom, `${Math.min(10, t.questions.length)} questions`, `trouve:${t.id}`, () => jouer(startTrouve, t))))),

      el('section', { class: 'fiche-section' }, el('h3', {}, 'C’est quoi ?'),
        el('p', {}, 'Une structure s’illumine : retrouvez son nom parmi quatre propositions.'),
        el('div', { class: 'jeux' }, THEMES.map((t) => carte('i-question', t.nom, `${Math.min(10, t.questions.length)} questions`, `quoi:${t.id}`, () => jouer(startCestQuoi, t))))),
    );
    box.scrollTop = 0;
  }

  store.on('mode', (mode, old) => {
    if (old === 'jouer') { finPartie(); if (memo) { model.structures.forEach((s, i) => { s.visible = memo[i]; }); memo = null; store.emit('visibilite'); } viewer.invalidate(); }
    if (mode === 'jouer') { memo = model.structures.map((s) => s.visible); menu(); }
  });
}
