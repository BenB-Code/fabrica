// Registre des structures masquées à la main.
//
// « Masquée à la main » : une structure que l'on a retirée de la vue alors que
// le reste de sa couche est affiché. C'est ce que l'interface doit pouvoir
// compter, lister et rendre d'un geste. Une couche éteinte en entier n'en fait
// pas partie : la rallumer la ramène complète.
//
// Le registre ne change pas la visibilité lui-même. L'application le tient au
// courant : de ce qu'elle masque à la demande (masquer), et de ce qu'elle
// réaffiche ou éteint par ailleurs (oublier).

/**
 * @param {{id:string, structures:object[]}[]} couches  couches du modèle ; vide pour un modèle d'un seul tenant
 */
export function creerMasquage(couches) {
  const masquees = new Set();  // dans l'ordre des gestes
  const pile = [];             // un lot par geste, pour « Annuler »
  const parId = new Map(couches.map((c) => [c.id, c]));

  /** Retire ce qui n'est plus « masqué à la main » : réaffiché entre-temps, ou dans une couche dont plus rien n'est affiché. */
  function elaguer() {
    const allumee = new Map();
    for (const s of masquees) {
      const c = parId.get(s.couche);
      if (c && !allumee.has(c)) allumee.set(c, c.structures.some((x) => x.visible));
      if (s.visible || (c && !allumee.get(c))) masquees.delete(s);
    }
  }

  return {
    /** Note un masquage demandé par l'utilisateur (la visibilité a déjà été changée). */
    masquer(liste) {
      const lot = liste.filter((s) => !s.visible); if (!lot.length) return;
      for (const s of lot) masquees.add(s);
      pile.push(lot); if (pile.length > 50) pile.shift();
    },
    /** Ces structures ont été réaffichées, ou éteintes avec leur couche. */
    oublier(liste) { for (const s of liste) masquees.delete(s); },
    vider() { masquees.clear(); pile.length = 0; },
    /** Structures masquées à la main, dans l'ordre où elles l'ont été. */
    liste() { elaguer(); return [...masquees]; },
    /** Dernier lot masqué dont il reste quelque chose à rendre, ou null. Le lot quitte la pile. */
    annuler() {
      elaguer();
      while (pile.length) { const lot = pile.pop().filter((s) => masquees.has(s)); if (lot.length) return lot; }
      return null;
    },
  };
}
