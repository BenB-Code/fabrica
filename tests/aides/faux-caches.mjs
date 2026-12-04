// Un « Cache Storage » de navigateur, en mémoire, pour les essais.

/**
 * @param {{panne?: 'ouverture'|'ecriture'}} [opt]  simule un stockage qui refuse de s'ouvrir, ou plein
 */
export function fauxCaches({ panne } = {}) {
  const boites = new Map(); // nom du cache -> Map(adresse -> { octets, entetes })
  return {
    boites,
    /** Contenu d'un cache, pour les vérifications : Map(adresse -> { octets, entetes }). */
    contenu: (nom) => boites.get(nom) || new Map(),
    async open(nom) {
      if (panne === 'ouverture') throw new DOMException('stockage indisponible', 'SecurityError');
      if (!boites.has(nom)) boites.set(nom, new Map());
      const boite = boites.get(nom);
      return {
        async match(adresse) { const e = boite.get(String(adresse)); return e ? new Response(e.octets, { headers: e.entetes }) : undefined; },
        async put(adresse, reponse) {
          if (panne === 'ecriture') throw new DOMException('quota dépassé', 'QuotaExceededError');
          boite.set(String(adresse), { octets: new Uint8Array(await reponse.arrayBuffer()), entetes: Object.fromEntries(reponse.headers) });
        },
        async delete(adresse) { return boite.delete(String(adresse)); },
        async keys() { return [...boite.keys()].map((url) => ({ url })); },
      };
    },
    async delete(nom) { return boites.delete(nom); },
  };
}
