// Correspondance entre les objets des fichiers sources Z-Anatomy et les
// structures du modèle Fabrica (jambe droite, du genou au pied).
//
// Chaque règle retient les objets d'un fichier source dont le nom (privé de son
// suffixe de côté « r ») correspond exactement à l'expression, et leur attribue
// une catégorie. Les objets non retenus sont listés dans le rapport de
// construction, pour vérifier qu'aucun oubli n'est involontaire.

/** Hauteur du plan de coupe au-dessus du genou, en cm depuis le sol (repère source). */
export const CLIP_Y = 50.6237;

/**
 * Emprise du membre inférieur droit dans le repère source (cm) : sert de
 * garde-fou pour les règles larges (bourses, gaines), qui existent aussi au bras.
 */
export const REGION = { xMin: -22, xMax: 1 };

/**
 * Lissage par subdivision, par catégorie : un maillage est subdivisé tant que la
 * longueur moyenne de ses arêtes dépasse `areteMm`, dans la limite de `max` niveaux
 * (chaque niveau multiplie le nombre de triangles par 4).
 */
export const LISSAGE = {
  os: { areteMm: 2.2, max: 2 },
  articulation: { areteMm: 2.0, max: 2 },
  muscle: { areteMm: 3.2, max: 1 },
  'muscle-cuisse': { areteMm: 3.2, max: 1 },
  tendon: { areteMm: 2.5, max: 1 },
  bourse: { areteMm: 2.0, max: 1 },
  fascia: { areteMm: 3.5, max: 1 },
  nerf: { areteMm: 2.4, max: 1 },
  artere: { areteMm: 2.4, max: 1 },
  veine: { areteMm: 2.4, max: 1 },
  peau: { areteMm: 4.5, max: 1 },
};

/**
 * Teinte des parties tendineuses. Le modèle source ne sépare pas le tendon du
 * corps charnu : on l'estime par l'épaisseur locale (tendon sous `minMm`, charnu
 * au-dessus de `maxMm`, fondu entre les deux). C'est une APPROXIMATION visuelle.
 * `force` impose une valeur fixe à une structure entièrement fibreuse.
 */
export const TENDONS = { categories: ['muscle', 'muscle-cuisse'], minMm: 4, maxMm: 9, force: { 'iliotibial-tract': 1 } };

const exact = (alts) => new RegExp(`^(?:${alts})$`);

export const SOURCES = [
  {
    file: 'SkeletalSystem100.fbx',
    rules: [
      { cat: 'os', primaryOnly: true, match: exact('Femur|Patella|Tibia|Fibula|Talus|Calcaneus|Navicular_bone|Cuboid_bone|(?:Medial|Intermediate|Lateral)_cuneiform_bone|(?:First|Second|Third|Fourth|Fifth)_metatarsal_bone|(?:Proximal|Middle|Distal)_phalanx_of_(?:first|second|third|fourth|fifth)_finger_of_foot|Sesamoid_bones_of_foot') },
    ],
  },
  {
    file: 'MuscularSystem100.fbx',
    rules: [
      { cat: 'muscle', match: exact('Tibialis_anterior_muscle|Extensor_digitorum_longus|Extensor_hallucis_longus|Fibularis_(?:tertius|brevis|longus)_muscle|(?:Lateral|Medial)_head_of_gastrocnemius|Soleus_muscle|Plantaris_muscle|Popliteus_muscle|Tibialis_posterior_muscle|Flexor_digitorum_longus|Flexor_hallucis_longus') },
      { cat: 'tendon', match: exact('Calcaneal_tendon|Tendon_of_extensor_digitorum_longus') },
      { cat: 'muscle-cuisse', match: exact('Rectus_femoris_muscle|Vastus_(?:lateralis|medialis|intermedius)_muscle|Sartorius_muscle|Gracilis_muscle|Semitendinosus_muscle|Semimembranosus_muscle|(?:Long|Short)_head_of_biceps_femoris|Iliotibial_tract') },
      { cat: 'bourse', match: /bursa(?:_|$)|[Tt]endon_sheath/ },
      { cat: 'fascia', match: exact('Crural_fascia|(?:Superior|Inferior)_extensor_retinaculum_of_ankle|(?:Superior|Inferior)_fibular_retinaculum|Flexor_retinaculum_of_ankle|(?:Medial|Lateral)_patellar_retinaculum|(?:Anterior|Posterior|Transverse)_intermuscular_septum_of_leg|Popliteal_fascia|Plantar_aponeurosis') },
    ],
  },
  {
    file: 'Joints100.fbx',
    rules: [
      { cat: 'articulation', match: exact([
        // genou
        'Transverse_ligament_of_knee|Popliteofibular_ligament|(?:Deep|Superficial)_part_of_tibial_collateral_ligament',
        '(?:Anterior|Posterior)_meniscotibial_ligament_\\((?:Medial|Lateral)_meniscus\\)|Arcuate_popliteal_ligament',
        '(?:Anterior|Posterior)_cruciate_ligament|Fibular_collateral_ligament|Articular_capsule_of_knee_joint',
        '(?:Medial|Lateral)_meniscus|Meniscopatellar_ligament|Oblique_popliteal_ligament|Infrapatellar_fat_pad',
        // articulations tibio-fibulaires
        '(?:Anterior|Posterior)_ligament_of_fibular_head|Articular_capsule_of_superior_tibiofibular_joint',
        '(?:Transverse|Posterior|Anterior)_tibiofibular_ligament|Interosseous_membrane_of_leg',
        // cheville
        'Calcaneofibular_ligament|(?:Anterior|Posterior)_talofibular_ligament|Posterior_tibiotalar_ligament|Tibiocalcaneal_ligament|Tibionavicular_ligament',
        // arrière-pied
        '(?:Anterior|Posterior|Lateral|Medial)_talocalcaneal_ligament|Talocalcaneal_interosseous_ligament|Plantar_calcaneonavicular_ligament',
        'Calcaneonavicular_ligament|Calcaneocuboid_ligament|Talonavicular_ligament|Long_plantar_ligament|Plantar_calcaneocuboid_ligament',
      ].join('|')) },
    ],
  },
  {
    file: 'NervousSystem100.fbx',
    rules: [
      { cat: 'nerf', match: exact('Tibial_nerve|Common_fibular_nerve|Superficial_fibular_nerve|Deep_fibular_nerve|Muscular_branches_of_deep_fibular_nerve|Sural_nerve|Medial_sural_cutaneous_nerve|Sural_communicating_branch_of_common_fibular_nerve|Saphenous_nerve|Infrapatellar_branch_of_saphenous_nerve|(?:Medial|Lateral)_plantar_nerve|(?:Medial|Intermediate)_dorsal_cutaneous_nerve_of_foot') },
    ],
  },
  {
    file: 'CardioVascular41.fbx',
    rules: [
      { cat: 'artere', match: exact('Popliteal_artery|(?:Superior|Inferior)_(?:lateral|medial)_genicular_artery|Middle_genicular_artery|Patellar_anastomosis|Anterior_tibial_artery|Posterior_tibial_artery|Fibular_artery|Dorsalis_pedis_artery|Calcaneal_branches_of_(?:fibular|posterior_tibial)_artery|(?:Medial|Lateral)_plantar_artery|Lateral_tarsal_artery|Arcuate_artery') },
      { cat: 'veine', match: exact('Popliteal_vein|Small_saphenous_vein|Great_saphenous_vein|(?:Anterior|Posterior)_tibial_veins|Fibular_veins|Genicular_veins|Dorsal_venous_arch_of_foot|(?:Medial|Lateral)_plantar_veins') },
    ],
  },
  {
    file: 'Regions of human body100.fbx',
    rules: [
      { cat: 'peau', match: exact('(?:Anterior|Posterior)_region_of_knee|Popliteal_fossa|(?:Medial|Lateral)_malleolus|(?:Lateral|Medial)_retromalleolar_region|Anterior_region_of_ankle|(?:Anterior|Posterior)_region_of_leg|Metatarsal_region|Hallucial_eminence|Dorsum_of_foot|Sole|(?:Lateral|Medial)_part_of_longitudinal_arch_of_foot|(?:Distal|Proximal)_transverse_arch_of_foot|(?:Medial|Lateral)_border_of_foot|(?:Dorsal|Plantar)_surfaces_of_digits_of_foot|Nail_plate_\\(foot\\)|Heel_region') },
    ],
  },
];

/** Identifiant stable d'une structure à partir du nom source (sans suffixe de côté). */
export function slug(base) {
  return base.toLowerCase().replace(/[()]/g, '').replace(/_+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '');
}
