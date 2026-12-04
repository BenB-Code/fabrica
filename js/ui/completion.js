// Témoin du modèle complet, dans le quai des outils de la scène.
//
// À l'ouverture, le corps s'affiche en finesse légère, vite reçue. La finesse
// détaillée arrive ensuite en arrière-plan et la remplace, couche par couche.
// Le témoin dit où en est ce remplacement, confirme « Modèle complet », puis
// s'efface. Si une couche n'arrive pas, il reste là avec de quoi réessayer :
// le modèle léger, lui, reste entièrement utilisable.
import { creerCompletion } from '../completion.js';

const CONFIRMATION = 3200; // durée d'affichage de « Modèle complet », en millisecondes

export function initCompletion(app) {
  const { $, store, viewer, model, sons } = app;
  const boite = $('temoin'), texte = $('temoin-texte'), chiffre = $('temoin-chiffre'), action = $('temoin-action'), annonce = $('temoin-annonce');
  const nomDe = (id) => model.couches.find((c) => c.id === id)?.nom || id;
  let retrait = 0, phase = 'repos';

  /** Texte du témoin, de son infobulle et de l'annonce faite aux lecteurs d'écran, pour chaque phase. */
  const libelles = (etat) => {
    if (etat.phase === 'cours') return ['Modèle détaillé', 'Le modèle est affiché en version légère. Sa version détaillée se charge en arrière-plan et la remplace, couche par couche.'];
    if (etat.phase === 'complet') return ['Modèle complet', 'Les couches affichées sont dans leur version détaillée.'];
    const noms = etat.echecs.map((id) => `« ${nomDe(id)} »`).join(', '); const plusieurs = etat.echecs.length > 1;
    return ['Détail incomplet', `La version détaillée ${plusieurs ? 'des couches' : 'de la couche'} ${noms} n’a pas pu être chargée : ${plusieurs ? 'elles restent' : 'elle reste'} en version légère. Le modèle reste utilisable.`];
  };

  const montrer = (etat) => {
    const pourcent = `${Math.round(etat.progres * 100)}`;
    boite.style.setProperty('--p', `${pourcent}%`); chiffre.textContent = `${pourcent} %`;
    if (etat.phase === phase) return; // seul l'avancement a changé : ni texte ni annonce à refaire
    phase = etat.phase;
    clearTimeout(retrait); boite.classList.remove('sort');
    boite.dataset.phase = phase; boite.hidden = phase === 'repos';
    if (phase === 'repos') return;
    const [titre, detail] = libelles(etat);
    texte.textContent = titre; boite.title = detail; annonce.textContent = detail;
    action.hidden = phase !== 'incomplet';
    if (phase === 'complet') retrait = setTimeout(() => { boite.classList.add('sort'); retrait = setTimeout(() => { boite.hidden = true; }, 320); }, CONFIRMATION);
  };

  const completion = creerCompletion(model, { onEtat: montrer, onChange: () => { store.emit('couches'); viewer.invalidate(); } });
  action.onclick = () => { sons.clic(); completion.lancer(); };
  app.completion = completion;
  return completion;
}
