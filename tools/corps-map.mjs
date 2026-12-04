// Règles de construction du modèle « corps entier » à partir des fichiers FBX
// de Z-Anatomy : quels objets retenir, dans quelle catégorie, de quel côté,
// dans quelle région, et avec quel budget de triangles.
//
// Le tri s'appuie sur trois informations de la source, par ordre de fiabilité :
//   1. le fichier et la place de l'objet dans sa hiérarchie ;
//   2. le nom des matériaux que la source lui attribue (« Bone », « Tendon »…) ;
//   3. sa géométrie (côté réel, os le plus proche).
// Le suffixe du nom (« r », « l ») n'est qu'un indice : « Vomer » ou « Liver »
// finissent par « r » sans être des côtés droits, et quelques objets portent un
// suffixe contraire à leur position. La géométrie tranche.

/** Fichiers sources, dans l'ordre de traitement (le squelette d'abord : il sert de repère aux autres). */
export const FICHIERS = [
  'SkeletalSystem100.fbx',
  'MuscularSystem100.fbx',
  'Joints100.fbx',
  'CardioVascular41.fbx',
  'NervousSystem100.fbx',
  'VisceralSystem100.fbx',
  'LymphoidOrgans100.fbx',
  'Regions of human body100.fbx',
];

const a = (mats, re) => mats.some((m) => re.test(m));
const tous = (mats, re) => mats.length > 0 && mats.every((m) => re.test(m));

/**
 * Objets écartés, avec le motif consigné dans le rapport.
 * @returns {string|null} motif d'exclusion, ou null si l'objet est une structure
 */
export function exclusion({ nom, chemin, mats, tris, noms }) {
  if (tris < 1) return 'vide';
  if (!/[a-z]{3}/i.test(nom)) return 'sans nom exploitable';
  const parent = chemin[chemin.length - 1] || '';
  // traits d'étiquette : « …j » ou « …i », rangés dans un groupe « …t » ou « …s », ou sans matériau
  // (ou portant le nom d'un autre objet, à ce suffixe près)
  if (/[ji]$/.test(nom) && (/[ts]$/.test(parent) || tous(mats, /^__DEFAULT$/) || noms?.has(nom.slice(0, -1)))) return 'trait d’étiquette';
  if (a(mats, /^(Origin|End|Muscular origin)/i)) return 'zone d’attache musculaire';
  if (chemin.includes('Hairsg')) return 'poils et cheveux';
  return null;
}

/**
 * Catégorie d'un objet retenu.
 * @returns {{cat:string}|null}
 */
export function categorie({ fichier, chemin, mats }) {
  switch (fichier) {
    case 'SkeletalSystem100.fbx':
      if (chemin.includes('Teethg')) return { cat: 'dent' };
      if (tous(mats, /^Cartilage/)) return { cat: 'cartilage' };
      return { cat: 'os' };
    case 'MuscularSystem100.fbx':
      if (a(mats, /^Fascia/) || tous(mats, /^Ligament/) || (a(mats, /^Cartilage/) && a(mats, /^Tendon/))) return { cat: 'fascia' };
      if (a(mats, /^(Bursa|Articular capsule)/)) return { cat: 'bourse' };
      if (tous(mats, /^(Tendon|Ligament)/)) return { cat: 'tendon' };
      return { cat: 'muscle' };
    case 'Joints100.fbx':
      return { cat: 'articulation' };
    case 'CardioVascular41.fbx':
      if (chemin.includes('Heartg')) return { cat: 'coeur' };
      return { cat: chemin[0] === 'Venous_systemg' ? 'veine' : 'artere' };
    case 'NervousSystem100.fbx':
      if (chemin[0] === 'Central_nervous_systemg') return { cat: 'snc' };
      if (chemin[0] === 'Sense_organsg') return { cat: 'sens' };
      return { cat: 'nerf' };
    case 'VisceralSystem100.fbx':
      if (a(mats, /^(Fascia|Peritoneum)/)) return { cat: 'sereuse' };
      return { cat: 'viscere' };
    case 'LymphoidOrgans100.fbx':
      return { cat: 'lymphe' };
    case 'Regions of human body100.fbx':
      return { cat: 'peau' };
    default:
      return null;
  }
}

/** Matériaux qui désignent le tissu secondaire d'une catégorie (teinte `second` de data/categories.js). */
export const SECONDAIRE = {
  os: /^Cartilage/,
  dent: /^Teeth-roots/,
  muscle: /^Tendon/,
};

/**
 * Teinte propre de certaines structures, d'après leur matériau principal dans
 * la source. Choix d'affichage seulement : sans elle, tous les viscères
 * auraient la même couleur. Les couleurs de la source ne sont pas dans le FBX.
 */
export const TEINTES = [
  // viscères
  [/^Lung/, '#E2A4A4'], [/^Bronchi/, '#B9D3DF'], [/^Intestine/, '#E3A999'], [/^Mucosa/, '#E39A9A'],
  [/^Gland/, '#DDB487'], [/^Ductus/, '#CDB763'], [/^Gallbladder/, '#6F9E5C'], [/^Organ/, '#9A4A3D'],
  [/^Cartilage/, '#C3DCE4'], [/^Nucleus/, '#D8B690'],
  // système nerveux central et organes des sens
  [/^White matter/, '#F1E6D6'], [/^Cerebellum/, '#DDA892'], [/^LCR/, '#8FC9E8'], [/^Cornea/, '#CFE6F2'],
  [/^Iris/, '#4E7FA8'], [/^Eye/, '#F3F1EC'], [/^(Frontal|Parietal|Temporal|Occipital|Limbic) lobe|^Insula|^Interlobar/, '#E3B7A6'],
  [/^Fascia\.001/, '#D8D2E6'],
  // cœur et petite circulation : couleur selon l'oxygénation du sang, comme dans les atlas
  [/^Pulmonary artery/, '#4F63D2'], [/^Pulmonary vein/, '#D7263D'], [/^Trapezius\.001/, '#B03A4A'],
  [/^(Ligament\.002|Cartilage\.002)/, '#E9E2D2'],
  // peau
  [/^Nail/, '#F0DDD2'],
];

/** Noms qui finissent par « l » ou « r » sans que ce soit un côté. */
export const NOMS_ENTIERS = new Set(['Vomer', 'Liver', 'Gallbladder', 'Urinary_bladder', 'Central_canal']);

/**
 * Corrections de noms : incohérences relevées entre les deux côtés dans la
 * source. Clé : nom d'objet complet ; valeur : nom de base et côté à retenir
 * (« d », « g », ou rien pour une structure dont le nom dit déjà le côté).
 */
export const NOMS_CORRIGES = {
  // même artère, écrite de deux façons selon le côté
  'Insular_branches_of_middle_cerebral_artery_(M2)r': { base: 'Insular_branches_of_middle_cerebral_artery_(M2-segment)', cote: 'd' },
  'Middle_cerebral_artery_(M3-segment)r': { base: 'Middle_cerebral_artery_(M3_segment)', cote: 'd' },
  // « Right … » suivi d'un « r » de trop
  'Right_testicular_arteryr': { base: 'Right_testicular_artery' },
  // côté droit publié sans suffixe, alors que le côté gauche en porte un
  'Descending_branch_of_lateral_circumflex_femoral_artery': { base: 'Descending_branch_of_lateral_circumflex_femoral_artery', cote: 'd' },
};

/** Identifiant stable d'une structure à partir du nom source sans suffixe de côté (même règle que la jambe). */
export function slug(base) {
  return base.toLowerCase().replace(/[()]/g, '').replace(/_+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '');
}

// ---------------------------------------------------------------- régions

/**
 * Région imposée par la place de l'objet dans la hiérarchie de la source.
 * La première règle qui correspond l'emporte. Sans règle, la région est
 * déterminée par la géométrie (os le plus proche, puis cavités du tronc).
 * `jusqua` limite la règle aux `n` premiers niveaux du chemin.
 */
export const REGION_PAR_HIERARCHIE = [
  // squelette (l'os hyoïde est rangé avec la tête dans la source : la règle du cou passe d'abord)
  ['SkeletalSystem100.fbx', /^(Laryngeal_cartilagesg|Hyoid_bone)$/, 'cou'],
  ['SkeletalSystem100.fbx', /^(Craniumg|Teethg|Auditory_ossiclesg|Nasal_cartilagesg|Extracranial_bones_of_headg)$/, 'tete'],
  ['SkeletalSystem100.fbx', /^Vertebral_columng$/, 'dos'],
  ['SkeletalSystem100.fbx', /^Thoracic_skeletong$/, 'thorax'],
  ['SkeletalSystem100.fbx', /^Bones_of_pelvic_girdleg$/, 'bassin'],
  ['SkeletalSystem100.fbx', /^Bones_of_pectoral_girdleg$/, 'epaule'],
  ['SkeletalSystem100.fbx', /^Bones_of_footg$/, 'pied'],
  // le tractus ilio-tibial est rangé sous le tenseur du fascia lata (région glutéale) : il appartient à la cuisse
  ['MuscularSystem100.fbx', /^Iliotibial_tract$/, 'cuisse'],
  // muscles et fascias du tronc, de la tête et du cou
  ['MuscularSystem100.fbx', /^(Cranial_part_of_muscular_systemg|Fasciae_of_headg)$/, 'tete'],
  ['MuscularSystem100.fbx', /^(Cervical_part_of_muscular_systemg|Cervical_fasciaeg)$/, 'cou'],
  ['MuscularSystem100.fbx', /^(Thoracic_part_of_muscular_systemg|Fasciae_of_thoraxg)$/, 'thorax'],
  ['MuscularSystem100.fbx', /^(Abdominal_part_of_muscular_systemg|Fasciae_of_abdomeng)$/, 'abdomen'],
  ['MuscularSystem100.fbx', /^(Dorsal_part_of_muscular_systemg|Thoracolumbar_fasciag)$/, 'dos'],
  ['MuscularSystem100.fbx', /^Pelvic_part_of_muscular_systemg$/, 'bassin'],
  // muscles des membres : loges de la source
  ['MuscularSystem100.fbx', /^Scapulohumeral_musclesg$/, 'epaule'],
  ['MuscularSystem100.fbx', /^(Anterior|Posterior)_compartment_of_armg$/, 'bras'],
  ['MuscularSystem100.fbx', /^(Anterior|Posterior)_compartment_of_forearmg$/, 'avant-bras'],
  ['MuscularSystem100.fbx', /^Muscles_of_handg$/, 'main'],
  ['MuscularSystem100.fbx', /^(Superficial_gluteal_musclesg|Deep_gluteal_musclesg|Iliopsoas_muscleg)$/, 'bassin'],
  ['MuscularSystem100.fbx', /^(Anterior|Medial|Posterior)_compartment_of_thighg$/, 'cuisse'],
  ['MuscularSystem100.fbx', /^(Anterior|Lateral|Posterior)_compartment_of_legg$/, 'jambe'],
  ['MuscularSystem100.fbx', /^Muscles_of_footg$/, 'pied'],
  // articulations
  ['Joints100.fbx', /^Joints_of_skullg$/, 'tete'],
  ['Joints100.fbx', /^Laryngeal_jointsg$/, 'cou'],
  ['Joints100.fbx', /^Joints_of_vertebral_columng$/, 'dos'],
  ['Joints100.fbx', /^Thoracic_jointsg$/, 'thorax'],
  ['Joints100.fbx', /^Joints_of_pelvic_girdleg$/, 'bassin'],
  // système nerveux : encéphale, organes des sens et nerfs crâniens avec la tête ; moelle et racines avec le dos
  ['NervousSystem100.fbx', /^(Braing|Sense_organsg|Cranial_nervesg)$/, 'tete'],
  ['NervousSystem100.fbx', /^(Spinal_cordg|Roots_of_nervesg)$/, 'dos'],
  // viscères de la tête
  ['VisceralSystem100.fbx', /^(Mouthg|Noseg|Paranasal_sinusesg|Hypophysisg)$/, 'tete'],
  // peau
  ['Regions of human body100.fbx', /^Regions_of_headg$/, 'tete'],
  ['Regions of human body100.fbx', /^Regions_of_neckg$/, 'cou'],
  ['Regions of human body100.fbx', /^Regions_of_thoraxg$/, 'thorax'],
  ['Regions of human body100.fbx', /^Regions_of_abdomeng$/, 'abdomen'],
  ['Regions of human body100.fbx', /^Regions_of_backg$/, 'dos'],
  ['Regions of human body100.fbx', /^(Regions_of_perineumg|Gluteal_regiong)$/, 'bassin'],
  ['Regions of human body100.fbx', /^Femoral_regiong$/, 'cuisse'],
  ['Regions of human body100.fbx', /^(Knee_regiong|Leg_regiong|Talocrural_regiong)$/, 'jambe'],
  ['Regions of human body100.fbx', /^Regions_of_footg$/, 'pied'],
  ['Regions of human body100.fbx', /^Brachial_regiong$/, 'bras'],
  ['Regions of human body100.fbx', /^(Cubital_regiong|Antebrachial_regiong)$/, 'avant-bras'],
  ['Regions of human body100.fbx', /^(Carpal_regiong|Regions_of_handg)$/, 'main'],
];

/**
 * Région de vote de chaque os : sert à situer les structures sans règle de
 * hiérarchie, d'après l'os dont elles sont le plus proches. Le vote distingue
 * « tronc » (thorax, abdomen ou bassin : départagés ensuite) des autres régions.
 * Clé : expression sur le nom de base de l'os.
 */
export const VOTE_DES_OS = [
  [/^(Humerus)$/, 'bras'],
  [/^(Radius|Ulna)$/, 'avant-bras'],
  [/(carp|_of_hand$|^Scaphoid|^Lunate|^Triquetrum|^Pisiform|^Trapezium|^Trapezoid|^Capitate|^Hamate)/i, 'main'],
  [/^(Clavicle|Scapula)$/, 'epaule'],
  [/^(Femur)$/, 'cuisse'],
  [/^(Patella|Tibia|Fibula)$/, 'jambe'],
];

/** Part basse du fémur comptée avec le genou (région « Genou et jambe »), en fraction de sa hauteur. */
export const GENOU_SUR_FEMUR = 0.13;

/** Catégories logées dans les cavités du tronc : thorax, abdomen ou bassin se décident par le diaphragme et le détroit supérieur. */
export const CATEGORIES_DE_CAVITE = new Set(['viscere', 'sereuse', 'coeur', 'artere', 'veine', 'nerf', 'lymphe', 'snc']);

// ----------------------------------------------------------------- budget

/**
 * Budget géométrique par catégorie.
 *   erreur   écart maximal toléré à la décimation, en mm : [détaillé, léger]
 *   arete    longueur d'arête (mm) au-delà de laquelle un maillage est d'abord
 *            lissé par un niveau de subdivision (modèle détaillé seulement)
 *   plafond  nombre maximal de triangles par structure : [détaillé, léger]
 *   pli      angle (degrés) au-delà duquel une arête reste vive à l'éclairage
 *   bord     garder intacts les bords libres (nappes jointives : peau, fascias)
 */
export const BUDGET = {
  os: { erreur: [0.07, 0.25], arete: 2.8, plafond: [22000, 8000], pli: 62 },
  cartilage: { erreur: [0.08, 0.28], arete: 2.8, plafond: [8000, 3000], pli: 62 },
  dent: { erreur: [0.04, 0.12], arete: 9, plafond: [2400, 900], pli: 50 },
  articulation: { erreur: [0.07, 0.22], arete: 3.4, plafond: [8000, 3000], pli: 66 },
  muscle: { erreur: [0.16, 0.5], arete: 6, plafond: [16000, 6000], pli: 64 },
  tendon: { erreur: [0.08, 0.28], arete: 9, plafond: [8000, 3000], pli: 70 },
  bourse: { erreur: [0.1, 0.32], arete: 9, plafond: [2600, 1000], pli: 66 },
  fascia: { erreur: [0.14, 0.45], arete: 9, plafond: [8000, 3000], pli: 64, bord: true },
  snc: { erreur: [0.1, 0.3], arete: 9, plafond: [18000, 6500], pli: 62 },
  nerf: { erreur: [0.06, 0.2], arete: 9, plafond: [12000, 4500], pli: 80 },
  sens: { erreur: [0.04, 0.12], arete: 9, plafond: [6000, 2200], pli: 62 },
  coeur: { erreur: [0.07, 0.22], arete: 3.2, plafond: [10000, 4000], pli: 62 },
  artere: { erreur: [0.06, 0.2], arete: 9, plafond: [12000, 4500], pli: 80 },
  veine: { erreur: [0.06, 0.2], arete: 9, plafond: [12000, 4500], pli: 80 },
  lymphe: { erreur: [0.08, 0.25], arete: 9, plafond: [2600, 1000], pli: 66 },
  viscere: { erreur: [0.12, 0.4], arete: 4, plafond: [18000, 6500], pli: 62 },
  sereuse: { erreur: [0.2, 0.6], arete: 9, plafond: [12000, 4500], pli: 62 },
  peau: { erreur: [0.1, 0.35], arete: 5, plafond: [8000, 3000], pli: 62, bord: true },
};
