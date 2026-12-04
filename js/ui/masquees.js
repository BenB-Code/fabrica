// Structures masquées à la main : le bouton « N masquées » de la scène, et la
// liste qui permet de les rendre une à une ou toutes ensemble.
//
// Masquer une pièce est un geste courant ; la retrouver ne doit pas demander de
// fouiller la nomenclature. Tant qu'il reste une pièce masquée, le bouton est là
// et dit combien.
import { el, ico } from './dom.js';

const MAXIMUM = 400; // lignes listées ; au-delà, « Tout réafficher » reste le geste utile

export function initMasquees(app) {
  const { $, store } = app;
  const bouton = $('btn-masquees'), compte = $('masquees-compte'), texte = $('masquees-texte');
  let ouvert = false;

  function contenu(liste) {
    const pluriel = liste.length > 1;
    return el('div', { class: 'masquees' },
      el('p', {}, `${pluriel ? 'Ces structures ont été retirées' : 'Cette structure a été retirée'} de la vue à la main. Les couches éteintes ne figurent pas ici : elles se rallument depuis le panneau des couches.`),
      el('div', { class: 'rangee' },
        el('button', { type: 'button', class: 'touche principal', onclick: () => { app.reafficherMasquees(); app.sons.clic(); } }, ico('i-oeil'), el('span', {}, pluriel ? `Tout réafficher (${liste.length})` : 'Réafficher'))),
      el('ul', { class: 'masquees-liste' }, liste.slice(0, MAXIMUM).map((s) => el('li', {},
        el('button', { type: 'button', class: 'voisin', title: 'Réafficher et ouvrir la fiche', onclick: () => { ouvert = false; $('dlg').close(); app.select(s.id); } },
          el('span', { class: 'num' }, s.numero),
          el('span', {}, s.nom, s.cote ? (s.cote === 'd' ? ', côté droit' : ', côté gauche') : ''),
          el('small', {}, s.cat.nom)),
        el('button', { type: 'button', class: 'mini', title: `Réafficher : ${s.nom}`, 'aria-label': `Réafficher : ${s.nom}`, onclick: () => { app.setVisible([s], true); app.sons.clic(); } }, ico('i-oeil-barre'))))),
      liste.length > MAXIMUM ? el('p', { class: 'note' }, `… et ${liste.length - MAXIMUM} autres, dans l’ordre de la nomenclature.`) : null,
    );
  }

  const triees = () => app.masquees().sort((a, b) => a.numero - b.numero);
  function ouvrir() {
    const liste = triees(); if (!liste.length) return;
    app.dialog(liste.length > 1 ? 'Structures masquées' : 'Structure masquée', contenu(liste)); ouvert = true;
  }
  $('dlg').addEventListener('close', () => { ouvert = false; });

  function sync() {
    const liste = app.masquees(); const n = liste.length;
    bouton.hidden = n === 0 || store.get('mode') !== 'explorer';
    compte.textContent = n; texte.textContent = n > 1 ? 'masquées' : 'masquée';
    bouton.title = n > 1 ? `${n} structures masquées : les voir et les réafficher` : 'Une structure masquée : la voir et la réafficher';
    bouton.setAttribute('aria-label', bouton.title);
    if (!ouvert) return;
    if (n) ouvrir(); else { ouvert = false; $('dlg').close(); } // la liste ouverte suit ce qui reste masqué
  }

  bouton.onclick = () => { ouvrir(); app.sons.clic(); };
  store.on('visibilite', sync); store.on('mode', sync);
  sync();
}
