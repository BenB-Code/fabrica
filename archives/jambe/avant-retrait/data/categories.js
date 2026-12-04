// Catégories anatomiques : libellés, couleurs et réglages d'affichage.
// Ce fichier est la source unique, lue par l'application ET par les outils de
// construction des modèles (tools/build-model.mjs, tools/build-corps.mjs).
//
//  couleur    teinte de base du tissu (sRGB)
//  second     teinte du tissu secondaire délimité dans le modèle (tendon d'un
//             muscle, cartilage d'un os, racine d'une dent) ; facultatif
//  rugosite   0 = brillant, 1 = mat
//  vernis     reflet humide superficiel (0 à 1)
//  opacite    opacité propre du tissu (1 = opaque)
//  visible    affiché au chargement de la jambe
//  discret    corps entier : reste éteint quand on allume sa couche (enveloppes qui
//             cacheraient les organes) ; s'affiche depuis la nomenclature
//  fin        structures fines : la sélection leur accorde une tolérance au clic
//  couche     couche du corps entier à laquelle la catégorie appartient
//
// L'ordre de cette liste est celui de la nomenclature.

/** Teinte des parties tendineuses des muscles. */
export const TEINTE_TENDON = '#ECE9DD';

export const CATEGORIES = [
  { id: 'os', nom: 'Os', couleur: '#E9DFC7', second: '#C3DCE4', rugosite: 0.62, vernis: 0.05, opacite: 1, visible: true, fin: false, couche: 'squelette' },
  { id: 'cartilage', nom: 'Cartilages', couleur: '#C3DCE4', rugosite: 0.4, vernis: 0.4, opacite: 1, visible: true, fin: false, couche: 'squelette' },
  { id: 'dent', nom: 'Dents', couleur: '#F6F3EA', second: '#E4D3AE', rugosite: 0.25, vernis: 0.7, opacite: 1, visible: true, fin: true, couche: 'squelette' },
  { id: 'articulation', nom: 'Ligaments et articulations', couleur: '#A9CDD1', rugosite: 0.45, vernis: 0.35, opacite: 1, visible: true, fin: true, couche: 'articulations' },
  { id: 'muscle', nom: 'Muscles de la jambe', couleur: '#B5483F', second: TEINTE_TENDON, rugosite: 0.5, vernis: 0.25, opacite: 1, visible: true, fin: false, couche: 'muscles' },
  { id: 'muscle-cuisse', nom: 'Muscles de la cuisse (terminaisons)', couleur: '#A2524B', second: TEINTE_TENDON, rugosite: 0.5, vernis: 0.25, opacite: 1, visible: true, fin: false, couche: 'muscles' },
  { id: 'tendon', nom: 'Tendons', couleur: '#E6E7DC', rugosite: 0.35, vernis: 0.5, opacite: 1, visible: true, fin: true, couche: 'muscles' },
  { id: 'bourse', nom: 'Bourses et gaines synoviales', couleur: '#7FC4EA', rugosite: 0.25, vernis: 0.6, opacite: 0.7, visible: true, fin: true, couche: 'muscles' },
  { id: 'fascia', nom: 'Fascias et rétinaculums', couleur: '#CFC6DD', rugosite: 0.5, vernis: 0.2, opacite: 0.8, visible: false, fin: true, couche: 'fascias' },
  { id: 'snc', nom: 'Encéphale et moelle spinale', couleur: '#E7C3B1', rugosite: 0.45, vernis: 0.35, opacite: 1, visible: true, fin: false, couche: 'nerveux' },
  { id: 'nerf', nom: 'Nerfs', couleur: '#F2C94C', rugosite: 0.45, vernis: 0.2, opacite: 1, visible: true, fin: true, couche: 'nerveux' },
  { id: 'sens', nom: 'Œil et oreille', couleur: '#ECE7DD', rugosite: 0.3, vernis: 0.6, opacite: 1, visible: true, fin: true, couche: 'nerveux' },
  { id: 'coeur', nom: 'Cœur', couleur: '#B03A4A', rugosite: 0.45, vernis: 0.4, opacite: 1, visible: true, fin: false, couche: 'visceres' },
  { id: 'artere', nom: 'Artères', couleur: '#D7263D', rugosite: 0.35, vernis: 0.45, opacite: 1, visible: true, fin: true, couche: 'arteres' },
  { id: 'veine', nom: 'Veines', couleur: '#2F6FDB', rugosite: 0.35, vernis: 0.45, opacite: 1, visible: true, fin: true, couche: 'veines' },
  { id: 'lymphe', nom: 'Organes lymphoïdes', couleur: '#8DBF6B', rugosite: 0.4, vernis: 0.4, opacite: 1, visible: true, fin: true, couche: 'lymphatique' },
  { id: 'viscere', nom: 'Viscères', couleur: '#D99A8B', rugosite: 0.45, vernis: 0.4, opacite: 1, visible: true, fin: false, couche: 'visceres' },
  { id: 'sereuse', nom: 'Séreuses (plèvre, péritoine)', couleur: '#D9D0EA', rugosite: 0.35, vernis: 0.5, opacite: 0.32, visible: false, discret: true, fin: false, couche: 'visceres' },
  { id: 'peau', nom: 'Peau (régions)', couleur: '#E2B79F', rugosite: 0.7, vernis: 0.1, opacite: 0.55, visible: false, fin: false, couche: 'peau' },
];

export const CATEGORIE_PAR_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

/**
 * Couches du corps entier, de la surface vers la profondeur. Chaque couche est
 * un fichier GLB distinct, chargé quand on l'allume pour la première fois.
 *   defaut : allumée à l'ouverture
 */
export const COUCHES = [
  { id: 'peau', nom: 'Peau', couleur: '#E2B79F', defaut: false },
  { id: 'fascias', nom: 'Fascias', couleur: '#CFC6DD', defaut: false },
  { id: 'muscles', nom: 'Muscles', couleur: '#B5483F', defaut: true },
  { id: 'squelette', nom: 'Squelette', couleur: '#E9DFC7', defaut: true },
  { id: 'articulations', nom: 'Articulations', couleur: '#A9CDD1', defaut: true },
  { id: 'visceres', nom: 'Viscères', couleur: '#D99A8B', defaut: false },
  { id: 'nerveux', nom: 'Système nerveux', couleur: '#F2C94C', defaut: false },
  { id: 'arteres', nom: 'Artères', couleur: '#D7263D', defaut: false },
  { id: 'veines', nom: 'Veines', couleur: '#2F6FDB', defaut: false },
  { id: 'lymphatique', nom: 'Lymphatique', couleur: '#8DBF6B', defaut: false },
];

/**
 * Régions du corps entier : groupes de la nomenclature et segments de la vue
 * éclatée. `pair` : la région existe à droite et à gauche.
 */
export const REGIONS = [
  { id: 'tete', nom: 'Tête' },
  { id: 'cou', nom: 'Cou' },
  { id: 'thorax', nom: 'Thorax' },
  { id: 'abdomen', nom: 'Abdomen' },
  { id: 'bassin', nom: 'Bassin et périnée' },
  { id: 'dos', nom: 'Dos et colonne vertébrale' },
  { id: 'epaule', nom: 'Épaule', pair: true },
  { id: 'bras', nom: 'Bras', pair: true },
  { id: 'avant-bras', nom: 'Avant-bras', pair: true },
  { id: 'main', nom: 'Main', pair: true },
  { id: 'cuisse', nom: 'Cuisse', pair: true },
  { id: 'jambe', nom: 'Genou et jambe', pair: true },
  { id: 'pied', nom: 'Pied', pair: true },
];
export const REGION_PAR_ID = Object.fromEntries(REGIONS.map((r) => [r.id, r]));
