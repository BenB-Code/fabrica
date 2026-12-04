// État partagé de l'application : un petit magasin observable.
// Les modules lisent l'état avec get(), le modifient avec set(), et s'abonnent
// aux changements d'une clé avec on('cle', fn).

export function createStore(initial) {
  const state = { ...initial };
  const listeners = new Map(); // clé -> Set de fonctions

  return {
    /** Valeur d'une clé, ou l'état entier sans argument. */
    get(key) { return key === undefined ? state : state[key]; },

    /** Fusionne `patch` dans l'état et prévient les abonnés des clés qui ont changé. */
    set(patch) {
      const changed = [];
      for (const [k, v] of Object.entries(patch)) { if (state[k] !== v) { const old = state[k]; state[k] = v; changed.push([k, v, old]); } }
      for (const [k, v, old] of changed) listeners.get(k)?.forEach((fn) => fn(v, old));
      if (changed.length) listeners.get('*')?.forEach((fn) => fn(state, changed.map((c) => c[0])));
    },

    /** Abonnement. Renvoie la fonction de désabonnement. */
    on(key, fn) {
      if (!listeners.has(key)) listeners.set(key, new Set());
      listeners.get(key).add(fn);
      return () => listeners.get(key).delete(fn);
    },

    /** Signale un événement sans valeur d'état (ex. « visibilite »). */
    emit(key, payload) { listeners.get(key)?.forEach((fn) => fn(payload)); },
  };
}

// ---------------------------------------------------------------------------
// Sauvegarde locale : réglages et carnet de découvertes.
// localStorage peut être indisponible (navigation privée, stockage plein) :
// l'application fonctionne alors sans mémoire, sans erreur.
//
// Les réglages sont sous la clé « fabrica.v1 ». Un « espace » range d'autres
// données à part : le carnet est sous « fabrica.v1.corps » (js/ui/carnet.js).

const KEY = 'fabrica.v1';
const cle = (espace) => (espace ? `${KEY}.${espace}` : KEY);

export function loadSaved(espace = '') {
  try { return JSON.parse(localStorage.getItem(cle(espace)) || '{}') || {}; } catch { return {}; }
}

export function save(patch, espace = '') {
  try { localStorage.setItem(cle(espace), JSON.stringify({ ...loadSaved(espace), ...patch })); return true; } catch { return false; }
}

export function clearSaved(espace = '') {
  try { localStorage.removeItem(cle(espace)); } catch { /* rien à effacer */ }
}
