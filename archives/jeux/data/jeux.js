// Contenu des jeux : thèmes de quiz et kits de remontage.
// Les identifiants sont ceux des structures du modèle (voir data/fiches/).

const OS_JAMBE = ['femur', 'patella', 'tibia', 'fibula', 'talus', 'calcaneus'];
const TARSE = ['talus', 'calcaneus', 'navicular-bone', 'cuboid-bone', 'medial-cuneiform-bone', 'intermediate-cuneiform-bone', 'lateral-cuneiform-bone'];
const METATARSE = ['first', 'second', 'third', 'fourth', 'fifth'].map((n) => `${n}-metatarsal-bone`);
const ORTEILS = ['first', 'second', 'third', 'fourth', 'fifth'];
const PHALANGES = [
  ...ORTEILS.map((n) => `proximal-phalanx-of-${n}-finger-of-foot`),
  ...ORTEILS.slice(1).map((n) => `middle-phalanx-of-${n}-finger-of-foot`),
  ...ORTEILS.map((n) => `distal-phalanx-of-${n}-finger-of-foot`),
];
const MUSCLES = ['tibialis-anterior-muscle', 'extensor-digitorum-longus', 'extensor-hallucis-longus', 'fibularis-tertius-muscle', 'fibularis-longus-muscle', 'fibularis-brevis-muscle', 'medial-head-of-gastrocnemius', 'lateral-head-of-gastrocnemius', 'soleus-muscle', 'plantaris-muscle', 'popliteus-muscle', 'tibialis-posterior-muscle', 'flexor-digitorum-longus', 'flexor-hallucis-longus'];
const LIG_GENOU = ['anterior-cruciate-ligament', 'posterior-cruciate-ligament', 'medial-meniscus', 'lateral-meniscus', 'superficial-part-of-tibial-collateral-ligament', 'fibular-collateral-ligament', 'transverse-ligament-of-knee', 'popliteofibular-ligament', 'infrapatellar-fat-pad'];
const LIG_CHEVILLE = ['anterior-talofibular-ligament', 'calcaneofibular-ligament', 'posterior-talofibular-ligament', 'posterior-tibiotalar-ligament', 'tibiocalcaneal-ligament', 'tibionavicular-ligament', 'anterior-tibiofibular-ligament', 'posterior-tibiofibular-ligament'];

/**
 * Thèmes de quiz.
 *   questions : structures sur lesquelles on interroge
 *   decor     : catégories (ou identifiants) affichées en plus, pour le contexte
 */
export const THEMES = [
  { id: 'os', nom: 'Les os', questions: [...OS_JAMBE, ...TARSE.slice(2), ...METATARSE], decor: ['os'] },
  { id: 'muscles', nom: 'Les muscles', questions: [...MUSCLES, 'calcaneal-tendon'], decor: ['os', 'muscle', 'tendon'] },
  { id: 'genou', nom: 'Le genou', questions: [...LIG_GENOU, 'patella'], decor: ['os', ...LIG_GENOU] },
  { id: 'cheville', nom: 'La cheville', questions: [...LIG_CHEVILLE, 'talus', 'calcaneus', 'interosseous-membrane-of-leg'], decor: ['os', ...LIG_CHEVILLE, 'interosseous-membrane-of-leg'] },
  { id: 'nerfs-vaisseaux', nom: 'Nerfs et vaisseaux', questions: ['tibial-nerve', 'common-fibular-nerve', 'deep-fibular-nerve', 'superficial-fibular-nerve', 'sural-nerve', 'saphenous-nerve', 'popliteal-artery', 'anterior-tibial-artery', 'posterior-tibial-artery', 'fibular-artery', 'dorsalis-pedis-artery', 'great-saphenous-vein', 'small-saphenous-vein', 'popliteal-vein'], decor: ['os', 'nerf', 'artere', 'veine'] },
];

/**
 * Kits de remontage.
 *   pieces  : pièces à replacer
 *   decor   : ce qui reste en place pour se repérer (catégories ou identifiants)
 *   gabarit : affiche la silhouette de la peau, très estompée, comme un moule
 */
export const KITS = [
  { id: 'jambe', nom: 'Du genou à la cheville', niveau: 'Facile', pieces: OS_JAMBE, decor: [], gabarit: true },
  { id: 'mollet', nom: 'Le mollet', niveau: 'Facile', pieces: ['medial-head-of-gastrocnemius', 'lateral-head-of-gastrocnemius', 'soleus-muscle', 'plantaris-muscle', 'popliteus-muscle', 'calcaneal-tendon'], decor: ['os'], gabarit: false },
  { id: 'tarse', nom: 'Le tarse', niveau: 'Moyen', pieces: TARSE, decor: ['tibia', 'fibula', ...METATARSE, ...PHALANGES, 'sesamoid-bones-of-foot'], gabarit: false },
  { id: 'loges', nom: 'Loges antérieure et latérale', niveau: 'Moyen', pieces: MUSCLES.slice(0, 6), decor: ['os'], gabarit: false },
  { id: 'cheville', nom: 'Les ligaments de la cheville', niveau: 'Difficile', pieces: LIG_CHEVILLE, decor: ['os'], gabarit: false },
  { id: 'pied', nom: 'Le pied, os par os', niveau: 'Difficile', pieces: [...TARSE, ...METATARSE, ...PHALANGES], decor: ['tibia', 'fibula'], gabarit: true },
];
