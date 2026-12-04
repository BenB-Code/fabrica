// Télécharge les fichiers sources du modèle (Z-Anatomy) dans sources/ :
//   sources/z-anatomy-fbx/      les huit fichiers FBX (232 Mo)
//   sources/z-anatomy-textes/   la table de traduction des noms et les listes de couches
// Ils ne servent qu'à reconstruire les modèles et la table des noms :
// l'application n'en a pas besoin pour fonctionner.
//
//   node tools/fetch-sources.mjs
//
// Source : dépôt GitHub public LluisV/Z-Anatomy, dossier Resources.
// Licence : CC BY-SA 4.0 (voir assets/models/LICENCE.md).
import { createWriteStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';

const base = 'https://raw.githubusercontent.com/LluisV/Z-Anatomy/PC-Version/Resources/';
const racine = join(dirname(fileURLToPath(import.meta.url)), '..', 'sources');

/** [dossier local, chemin dans le dépôt, taille attendue en octets] */
const fichiers = [
  ['z-anatomy-fbx', 'Models/FBX/SkeletalSystem100.fbx', 41339660],
  ['z-anatomy-fbx', 'Models/FBX/MuscularSystem100.fbx', 37343180],
  ['z-anatomy-fbx', 'Models/FBX/Joints100.fbx', 9804796],
  ['z-anatomy-fbx', 'Models/FBX/NervousSystem100.fbx', 53887724],
  ['z-anatomy-fbx', 'Models/FBX/CardioVascular41.fbx', 64889388],
  ['z-anatomy-fbx', 'Models/FBX/VisceralSystem100.fbx', 18401708],
  ['z-anatomy-fbx', 'Models/FBX/LymphoidOrgans100.fbx', 2130876],
  ['z-anatomy-fbx', 'Models/FBX/Regions of human body100.fbx', 4433260],
  ['z-anatomy-textes', 'Translations0.txt', 981947],
];

let echecs = 0;
for (const [dossier, chemin, taille] of fichiers) {
  const nom = chemin.split('/').pop();
  const dir = join(racine, dossier); mkdirSync(dir, { recursive: true });
  const cible = join(dir, nom);
  if (existsSync(cible) && statSync(cible).size === taille) { console.log(`déjà présent  ${nom}`); continue; }
  process.stdout.write(`téléchargement ${nom} (${(taille / 1e6).toFixed(1)} Mo)… `);
  const r = await fetch(base + chemin.split('/').map(encodeURIComponent).join('/'));
  if (!r.ok) { console.log(`échec (HTTP ${r.status})`); echecs++; continue; }
  await pipeline(Readable.fromWeb(r.body), createWriteStream(cible));
  const recu = statSync(cible).size;
  console.log(recu === taille ? 'ok' : `taille inattendue (${recu} octets) : le fichier source a peut-être changé`);
}
process.exitCode = echecs ? 1 : 0;
console.log('\nPour reconstruire le modèle : npm run build:corps');
