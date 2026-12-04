// Erreurs que l'interface sait expliquer.

/**
 * Erreur de chargement du modèle.
 *   code : 'reseau' (serveur injoignable, connexion coupée), 'absent' (fichier
 *          introuvable), 'invalide' (fichier illisible ou incomplet), 'vide'
 *          (aucune structure exploitable)
 */
export class ModelError extends Error {
  constructor(code, message, detail = '') { super(message); this.code = code; this.detail = detail; }
}
