// Complétion du modèle. À l'ouverture, l'application montre la finesse légère,
// vite reçue ; ce module conduit ensuite le remplacement par la finesse du
// réglage de qualité, et dit à l'interface quoi montrer pendant ce temps.
//
// L'état annoncé :
//   phase   : 'repos'     rien n'a été lancé, ou il n'y avait rien à compléter
//             'cours'     des couches sont en train d'être remplacées
//             'complet'   tout ce qui est en mémoire est à la finesse voulue
//             'incomplet' des couches sont restées légères (réseau coupé…)
//   progres : de 0 à 1, au poids des fichiers
//   echecs  : identifiants des couches restées légères

/**
 * @param {import('./model.js').Model} model
 * @param {object} [o]
 * @param {(etat:{phase:string, progres:number, echecs:string[]})=>void} [o.onEtat]  à chaque changement d'état
 * @param {(couche:object)=>void} [o.onChange]  à chaque étape d'une couche (panneau des couches, scène à redessiner)
 */
export function creerCompletion(model, { onEtat, onChange } = {}) {
  let etat = { phase: 'repos', progres: 0, echecs: [] }; let enCours = null;
  const dire = (suivant) => { etat = suivant; onEtat?.(etat); };
  return {
    get etat() { return etat; },
    /**
     * Complète ce qui est en mémoire. Sans effet s'il n'y a rien à compléter ;
     * relancée après un échec, ne reprend que les couches restées légères.
     * @returns {Promise<{phase:string, progres:number, echecs:string[]}>} l'état final
     */
    lancer() {
      if (enCours) return enCours;
      if (!model.incomplet().length) return Promise.resolve(etat);
      dire({ phase: 'cours', progres: 0, echecs: [] });
      enCours = model.completer({ onProgress: (p) => { if (p > etat.progres) dire({ phase: 'cours', progres: p, echecs: [] }); }, onChange }).then(({ echecs }) => {
        enCours = null;
        dire(echecs.length ? { phase: 'incomplet', progres: etat.progres, echecs } : { phase: 'complet', progres: 1, echecs: [] });
        return etat;
      });
      return enCours;
    },
  };
}
