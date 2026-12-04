// Ce que le site publie, et comment il doit être servi.
//
// Trois endroits ont besoin de le savoir et doivent dire la même chose : le petit
// serveur local (tools/serve.mjs), le contrôle du projet (tools/check-data.mjs)
// et l'image Docker (Dockerfile, docker/fabrica.conf), que tests/deploiement.test.mjs
// confronte à ce fichier.
import { existsSync, statSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** La page et les dossiers qu'elle lit. Le reste du projet (outils, tests, sources, archives) n'est pas publié. */
export const RACINES_SERVIES = ['index.html', 'css', 'js', 'data', 'assets', 'vendor'];

/**
 * Fichiers publiés, en chemins relatifs à la racine du projet. Les rapports de
 * construction du modèle n'en font pas partie : l'application ne les lit pas.
 * @param {string} racine  dossier du projet
 * @returns {string[]}
 */
export function fichiersServis(racine) {
  const fichiersDe = (chemin) => {
    const abs = join(racine, chemin);
    if (!existsSync(abs)) return [];
    return statSync(abs).isDirectory() ? readdirSync(abs).flatMap((x) => fichiersDe(`${chemin}/${x}`)) : [chemin];
  };
  return RACINES_SERVIES.flatMap(fichiersDe).filter((f) => !/rapport\.json$/.test(f));
}

/** Type annoncé pour chaque extension. */
export const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.glb': 'model/gltf-binary',
  '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
};

/**
 * Extensions qui gagnent à voyager compressées. Les modèles en font partie : leur
 * format est prévu pour être compressé une seconde fois par le serveur. Les
 * caractères (.woff2) le sont déjà.
 */
export const COMPRESSIBLES = ['.html', '.js', '.mjs', '.css', '.json', '.svg', '.txt', '.md', '.glb'];

/** Une adresse qui porte l'empreinte de son contenu (« ?v=… ») ne changera jamais : le navigateur peut la garder un an. */
export const CACHE_EMPREINTE = 'public, max-age=31536000, immutable';
/** Tout le reste est revalidé à chaque visite : le serveur répond « inchangé » si rien n'a bougé. */
export const CACHE_REVALIDE = 'no-cache';
