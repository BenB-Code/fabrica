// Profils de modèle : la jambe droite (documentée, avec le repérage des douleurs)
// et le corps entier (toutes les couches, exploration seule). Un profil réunit tout ce qui
// distingue les deux : fichiers, vues, vue éclatée, modes proposés, textes.
import { SCHEMA_JAMBE, SCHEMA_CORPS } from './explode.js';

/** Ordre de dissection de la jambe : catégories retirées à chaque cran, de la peau vers l'os. */
const DISSECTION_JAMBE = [
  { nom: 'Tout', retire: [] },
  { nom: 'Sans peau', retire: ['peau'] },
  { nom: 'Sans fascias', retire: ['peau', 'fascia'] },
  { nom: 'Sans muscles', retire: ['peau', 'fascia', 'muscle', 'muscle-cuisse', 'tendon', 'bourse'] },
  { nom: 'Sans vaisseaux', retire: ['peau', 'fascia', 'muscle', 'muscle-cuisse', 'tendon', 'bourse', 'nerf', 'artere', 'veine'] },
  { nom: 'Os seuls', retire: ['peau', 'fascia', 'muscle', 'muscle-cuisse', 'tendon', 'bourse', 'nerf', 'artere', 'veine', 'articulation'] },
];

export const PROFILS = {
  corps: {
    id: 'corps',
    nom: 'Corps entier',
    sousTitre: 'toutes les couches',
    titrePage: 'Fabrica : le corps humain en vue éclatée',
    objet: 'le corps',                    // « éclater le corps », « quand le corps est remonté »
    canvas: 'Modèle 3D du corps humain. Faites glisser pour tourner, pincez ou utilisez la molette pour zoomer.',
    dossier: 'assets/models/corps/',      // manifeste et un GLB par couche
    espace: 'corps',                      // carnet rangé à part de celui de la jambe
    modes: ['explorer'],
    libelles: { muscle: 'Muscles' },
    schema: SCHEMA_CORPS,
    dissection: null,                     // remplacée par le panneau des couches
    recul: 16,
    /** Vues : direction de la caméra depuis le centre du modèle. Le côté droit du sujet est vers −X. */
    vues: {
      initiale: { nom: 'Vue initiale', dir: [-0.42, 0.1, 1] },
      face: { nom: 'Face', dir: [0, 0.04, 1] },
      arriere: { nom: 'Dos', dir: [0, 0.04, -1] },
      droite: { nom: 'Droite', titre: 'Profil droit', dir: [-1, 0.04, 0] },
      gauche: { nom: 'Gauche', titre: 'Profil gauche', dir: [1, 0.04, 0] },
    },
    boutons: ['face', 'arriere', 'droite', 'gauche'],
    recherche: 'Chercher parmi 3 000 structures',
  },
  jambe: {
    id: 'jambe',
    nom: 'Jambe droite',
    sousTitre: 'du genou à la cheville',
    titrePage: 'Fabrica : la jambe en vue éclatée',
    objet: 'la jambe',
    canvas: 'Modèle 3D de la jambe. Faites glisser pour tourner, pincez ou utilisez la molette pour zoomer.',
    modeles: { haute: 'assets/models/jambe.glb', legere: 'assets/models/jambe-legere.glb' },
    espace: '',
    modes: ['explorer', 'douleur'],
    libelles: {},
    schema: SCHEMA_JAMBE,
    dissection: DISSECTION_JAMBE,
    coucheInitiale: 2,
    recul: 9,
    /** Le modèle est une jambe DROITE : son côté interne (médial) regarde vers +X. */
    vues: {
      initiale: { nom: 'Vue initiale', dir: [-0.5, 0.14, 1] },
      face: { nom: 'Face', dir: [0, 0.05, 1] },
      arriere: { nom: 'Arrière', dir: [0, 0.05, -1] },
      interne: { nom: 'Interne', titre: 'Profil interne', dir: [1, 0.05, 0] },
      externe: { nom: 'Externe', titre: 'Profil externe', dir: [-1, 0.05, 0] },
    },
    boutons: ['face', 'arriere', 'interne', 'externe'],
    recherche: 'Chercher un os, un muscle, un nerf',
  },
};

/**
 * Profil à ouvrir : paramètre « modele » de l'adresse, sinon dernier choix
 * enregistré, sinon le corps entier sur ordinateur et la jambe sur un petit appareil.
 */
export function choisirProfil(saved, petit) {
  const q = new URLSearchParams(location.search).get('modele');
  if (PROFILS[q]) return PROFILS[q];
  if (PROFILS[saved.modele]) return PROFILS[saved.modele];
  return petit ? PROFILS.jambe : PROFILS.corps;
}

/** Adresse de la page pour un autre profil (et éventuellement un mode à ouvrir). */
export function adresseProfil(id, mode) {
  const u = new URL(location.href); u.searchParams.set('modele', id);
  if (mode) u.searchParams.set('mode', mode); else u.searchParams.delete('mode');
  return u.href;
}
