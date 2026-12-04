// Téléchargement des fichiers du modèle, et copie gardée chez le visiteur.
//
// Les fichiers de géométrie pèsent plusieurs mégaoctets et ne changent que
// lorsque le modèle est reconstruit. Chacun porte dans son adresse l'empreinte de
// son contenu (« squelette.glb?v=3f9a… ») : une adresse désigne donc toujours le
// même contenu. On peut en garder une copie dans le navigateur (Cache Storage)
// sans jamais avoir à vérifier qu'elle est encore à jour, et jeter les copies
// dont l'adresse n'est plus publiée.
//
// Ce stockage n'existe pas partout (navigation privée, page servie en http hors
// de localhost) et peut être plein : dans tous ces cas on retombe sur le réseau,
// sans rien signaler. Le stockage est une commodité, jamais une condition.
import { ModelError } from './erreurs.js';

const absolue = (adresse) => { try { return new URL(adresse, globalThis.location?.href).href; } catch { return String(adresse); } };

/**
 * @param {object} [o]
 * @param {typeof fetch} [o.fetch]
 * @param {CacheStorage} [o.caches]  absent : pas de copie locale
 * @param {string} [o.nom]           nom du cache
 */
export function creerTelechargement({ fetch = (...a) => globalThis.fetch(...a), caches = globalThis.caches, nom = 'fabrica-modeles-v1' } = {}) {
  let ouvert = null; // promesse du cache, ou de null s'il est inutilisable
  const boite = () => (ouvert ??= (async () => { try { return caches ? await caches.open(nom) : null; } catch { return null; } })());
  /** Exécute une opération sur le cache ; `defaut` si le cache manque ou si elle échoue. */
  const avecBoite = async (operation, defaut) => { try { const b = await boite(); return b ? await operation(b) : defaut; } catch { return defaut; } };

  return {
    /** Faux quand le navigateur n'offre pas de stockage : rien ne sera gardé. */
    disponible: !!caches,

    /**
     * Lit un fichier : sa copie locale si elle existe, sinon le réseau.
     * @param {string} adresse
     * @param {object} [o]
     * @param {(p:number)=>void} [o.onProgress]  avancement, de 0 à 1
     * @param {number} [o.attendu]  taille du fichier en octets, si on la connaît. Un serveur qui
     *        compresse annonce la taille compressée : elle ne peut pas servir de total.
     * @param {string} [o.quoi]     nom du fichier dans les messages d'erreur
     * @param {boolean} [o.local]   faux : ignorer la copie locale
     * @returns {Promise<{octets: ArrayBuffer, source: 'cache'|'reseau'}>}
     */
    async lire(adresse, { onProgress, attendu = 0, quoi = 'du modèle', local = true } = {}) {
      if (local) {
        const copie = await avecBoite(async (b) => (await b.match(absolue(adresse)))?.arrayBuffer(), undefined);
        if (copie) { onProgress?.(1); return { octets: copie, source: 'cache' }; }
      }
      let res;
      try { res = await fetch(adresse); } catch (e) { throw new ModelError('reseau', `Le fichier ${quoi} est inaccessible.`, `${adresse} : ${String(e.message || e)}`); }
      if (res.status === 404) throw new ModelError('absent', `Le fichier ${quoi} est introuvable.`, adresse);
      if (!res.ok) throw new ModelError('reseau', `Le serveur a répondu ${res.status} pour le fichier ${quoi}.`, adresse);
      const compresse = !!res.headers.get('Content-Encoding');
      const total = attendu || (compresse ? 0 : Number(res.headers.get('Content-Length')) || 0);
      try {
        if (!(res.body && total)) { const tout = await res.arrayBuffer(); onProgress?.(1); return { octets: tout, source: 'reseau' }; }
        const lecteur = res.body.getReader(); const morceaux = []; let recu = 0;
        for (;;) { const { done, value } = await lecteur.read(); if (done) break; morceaux.push(value); recu += value.length; onProgress?.(Math.min(1, recu / total)); }
        const tout = new Uint8Array(recu); let o = 0; for (const m of morceaux) { tout.set(m, o); o += m.length; }
        return { octets: tout.buffer, source: 'reseau' };
      } catch (e) { throw new ModelError('reseau', `Le téléchargement du fichier ${quoi} a été interrompu.`, `${adresse} : ${String(e.message || e)}`); }
    },

    /**
     * Garde une copie d'un fichier. À n'appeler qu'une fois le fichier reconnu bon :
     * une copie ne sera plus jamais comparée à l'original.
     * @returns {Promise<boolean>} vrai si la copie est faite
     */
    garder(adresse, octets) {
      return avecBoite(async (b) => { await b.put(absolue(adresse), new Response(octets, { headers: { 'Content-Type': 'model/gltf-binary', 'Content-Length': String(octets.byteLength) } })); return true; }, false);
    },

    /** Jette la copie d'un fichier (elle s'est révélée abîmée, par exemple). */
    oublier(adresse) { return avecBoite((b) => b.delete(absolue(adresse)), false); },

    /** Une copie de ce fichier existe-t-elle ? */
    contient(adresse) { return avecBoite(async (b) => !!(await b.match(absolue(adresse))), false); },

    /**
     * Ménage : jette les copies dont l'adresse n'est pas dans la liste (anciennes versions des fichiers).
     * @param {Iterable<string>} publiees  adresses des fichiers publiés aujourd'hui
     * @returns {Promise<number>} nombre de copies jetées
     */
    purger(publiees) {
      const garde = new Set([...publiees].map(absolue));
      return avecBoite(async (b) => { let n = 0; for (const cle of await b.keys()) if (!garde.has(cle.url)) { await b.delete(cle.url); n++; } return n; }, 0);
    },

    /** Place occupée par les copies locales. */
    poids() {
      return avecBoite(async (b) => {
        let fichiers = 0, octets = 0;
        for (const cle of await b.keys()) { const r = await b.match(cle.url); if (!r) continue; fichiers++; octets += Number(r.headers.get('Content-Length')) || 0; }
        return { fichiers, octets };
      }, { fichiers: 0, octets: 0 });
    },

    /** Jette toutes les copies locales. */
    async vider() { ouvert = null; try { await caches?.delete(nom); } catch { /* rien à vider */ } },
  };
}
