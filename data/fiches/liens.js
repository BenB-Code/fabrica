// Liens vers Wikipédia en français : compléments et corrections.
//
// Chaque titre a été vérifié avec « node tools/check-data.mjs --wiki », qui
// interroge l'encyclopédie. Un titre de cette table remplace celui que la fiche
// pourrait porter. Les structures sans article dédié n'ont pas de lien.

const BOURSE = 'Bourse synoviale';
const GAINE = 'Gaine tendineuse';

export const LIENS = {
  // ligaments et articulations
  'medial-meniscus': 'Ménisque (anatomie)',
  'lateral-meniscus': 'Ménisque (anatomie)',
  'transverse-ligament-of-knee': 'Ligament transverse du genou',
  'oblique-popliteal-ligament': 'Ligament poplité oblique',
  'arcuate-popliteal-ligament': 'Ligament poplité arqué',
  'popliteofibular-ligament': 'Ligament poplitéo-fibulaire',
  'infrapatellar-fat-pad': 'Corps adipeux infrapatellaire',
  'articular-capsule-of-superior-tibiofibular-joint': 'Articulation tibio-fibulaire proximale',
  'anterior-ligament-of-fibular-head': 'Articulation tibio-fibulaire proximale',
  'posterior-ligament-of-fibular-head': 'Articulation tibio-fibulaire proximale',
  'anterior-tibiofibular-ligament': 'Ligament tibio-fibulaire antérieur',
  'posterior-tibiofibular-ligament': 'Ligament tibio-fibulaire postérieur',
  'tibionavicular-ligament': 'Ligament collatéral médial de l\'articulation talo-crurale',
  'tibiocalcaneal-ligament': 'Ligament collatéral médial de l\'articulation talo-crurale',
  'posterior-tibiotalar-ligament': 'Ligament collatéral médial de l\'articulation talo-crurale',
  'talocalcaneal-interosseous-ligament': 'Ligament talo-calcanéen interosseux',
  'lateral-talocalcaneal-ligament': 'Articulation subtalaire',
  'medial-talocalcaneal-ligament': 'Articulation subtalaire',
  'posterior-talocalcaneal-ligament': 'Articulation subtalaire',
  'anterior-talocalcaneal-ligament': 'Sinus du tarse',
  'plantar-calcaneonavicular-ligament': 'Ligament calcanéo-naviculaire plantaire',
  'calcaneonavicular-ligament': 'Ligament bifurqué',
  'calcaneocuboid-ligament': 'Ligament bifurqué',
  'long-plantar-ligament': 'Ligament plantaire long',

  // bourses et gaines
  'subfacial-prepatellar-bursa': BOURSE, 'subtendinous-prepatellar-bursa': BOURSE, 'subcutaneous-infrapatellar-bursa': BOURSE,
  'deep-infrapatellar-bursa': BOURSE, 'subcutaneous-bursa-of-tuberosity-of-tibia': BOURSE, 'anserine-bursa': BOURSE,
  'subtendinous-bursa-of-sartorius-muscle': BOURSE, 'medial-subtendinous-bursa-of-gastrocnemius-muscle': BOURSE,
  'lateral-subtendinous-bursa-of-gastrocnemius-muscle': BOURSE, 'inferior-subtendinous-bursa-of-biceps-femoris-muscle': BOURSE,
  'subcutaneous-bursa-of-medial-malleolus': BOURSE, 'subcutaneous-bursa-of-lateral-malleolus': BOURSE,
  'subtendinous-calcaneal-bursa': BOURSE, 'subcutaneous-calcaneal-bursa': BOURSE, 'subtendinous-bursa-of-tibialis-anterior': BOURSE,
  'suprapatellar-bursa': 'Bourse suprapatellaire',
  'tendon-sheath-of-tibialis-anterior': GAINE, 'tendon-sheath-of-extensor-hallucis-longus': GAINE, 'tendon-sheath-of-extensor-digitorum-longus': GAINE,
  'common-tendon-sheath-of-fibularis-muscles': GAINE, 'plantar-tendon-sheath-of-fibularis-longus-muscle': GAINE,
  'tendon-sheath-of-tibialis-posterior-muscle': GAINE, 'tendon-sheath-of-flexor-digitorum-longus': GAINE, 'tendon-sheath-of-flexor-hallucis-longus': GAINE,

  // fascias et rétinaculums
  'anterior-intermuscular-septum-of-leg': 'Septum intermusculaire antérieur de la jambe',
  'popliteal-fascia': 'Fascia poplité',
  'superior-extensor-retinaculum-of-ankle': 'Rétinaculum supérieur des muscles extenseurs du pied',
  'inferior-extensor-retinaculum-of-ankle': 'Rétinaculum inférieur des muscles extenseurs du pied',
  'superior-fibular-retinaculum': 'Rétinaculum supérieur des muscles fibulaires',
  'flexor-retinaculum-of-ankle': 'Rétinaculum des muscles fléchisseurs du pied',

  // nerfs
  'medial-plantar-nerve': 'Nerf plantaire médial',
  'lateral-plantar-nerve': 'Nerf plantaire latéral',
  'medial-sural-cutaneous-nerve': 'Nerf cutané sural médial',

  // vaisseaux
  'superior-medial-genicular-artery': 'Artère supéro-médiale du genou',
  'superior-lateral-genicular-artery': 'Artère supéro-latérale du genou',
  'middle-genicular-artery': 'Artère moyenne du genou',
  'inferior-medial-genicular-artery': 'Artère inféro-médiale du genou',
  'inferior-lateral-genicular-artery': 'Artère inféro-latérale du genou',
  'patellar-anastomosis': 'Réseau articulaire du genou',
  'lateral-tarsal-artery': 'Artère tarsienne latérale',
  'arcuate-artery': 'Artère arquée du pied',
  'medial-plantar-artery': 'Artère plantaire médiale',
  'lateral-plantar-artery': 'Artère plantaire latérale',
  'anterior-tibial-veins': 'Veine tibiale antérieure',
  'posterior-tibial-veins': 'Veine tibiale postérieure',
  'fibular-veins': 'Veine fibulaire',
  'dorsal-venous-arch-of-foot': 'Arcade veineuse dorsale du pied',

  // régions de la peau
  'popliteal-fossa': 'Fosse poplitée',
  'posterior-region-of-leg': 'Mollet',
  'medial-malleolus': 'Malléole médiale',
  'lateral-malleolus': 'Malléole latérale',
  'heel-region': 'Talon',
  sole: 'Plante (pied)',
  'hallucial-eminence': 'Hallux',
  'nail-plate-foot': 'Ongle',
};
