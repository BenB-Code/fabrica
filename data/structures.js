// Fiches anatomiques : assemblage des fichiers par catégorie.
//
// La clé de chaque fiche est l'identifiant de l'objet 3D correspondant dans
// assets/models/jambe.glb. Dans le corps entier, la même fiche sert aux deux
// côtés : « tibia » documente « tibia.d » et « tibia.g ». L'application signale
// toute structure du modèle sans fiche, et toute fiche sans objet 3D (voir
// « À propos », contrôle de cohérence).
import { OS } from './fiches/os.js';
import { ARTICULATIONS } from './fiches/articulations.js';
import { MUSCLES } from './fiches/muscles.js';
import { BOURSES } from './fiches/bourses.js';
import { FASCIAS } from './fiches/fascias.js';
import { NERFS } from './fiches/nerfs.js';
import { VAISSEAUX } from './fiches/vaisseaux.js';
import { PEAU } from './fiches/peau.js';
import { LIENS } from './fiches/liens.js';
import { PARTIELLES } from './fiches/partielles.js';

export const FICHES = { ...OS, ...ARTICULATIONS, ...MUSCLES, ...BOURSES, ...FASCIAS, ...NERFS, ...VAISSEAUX, ...PEAU };

// liens Wikipédia vérifiés : complètent ou corrigent ceux des fiches
for (const [id, titre] of Object.entries(LIENS)) if (FICHES[id]) FICHES[id].wiki = titre;

// fiches qui ne décrivent que la partie basse d'une structure de la cuisse (voir fiches/partielles.js)
for (const [id, entier] of Object.entries(PARTIELLES)) if (FICHES[id]) FICHES[id].partielle = entier;
