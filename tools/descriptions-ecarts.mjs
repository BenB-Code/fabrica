// Ce que la relecture a écarté des descriptions de Z-Anatomy.
//
// Z-Anatomy associe à chaque structure un article de Wikipédia. Le plus souvent
// l'article porte sur la structure, ou sur l'ensemble dont elle fait partie
// (« Cage thoracique » pour une côte). Parfois il porte sur autre chose, ou son
// adresse ne mène à aucun article, ce que constate « npm run check:wiki » : ces
// cas-là sont listés ici, avec leur motif, et tools/build-descriptions.mjs ne
// les publie pas. La structure garde alors ses liens de recherche.
//
// Cette relecture a été faite par une IA, à partir des titres d'articles et du
// début des textes : personne du métier ne l'a validée. Dans le doute,
// l'association a été écartée. Elle ne garantit pas que le reste soit juste :
// l'application présente tous ces textes comme non relus.
//
// `articles` : un article qui ne convient à aucune structure, par son titre.
// `associations` : une structure dont l'article associé porte sur autre chose,
// par son nom anglais dans le modèle.
export const ECARTS = {
  articles: {
    en: {
      Phalanx: 'l’article porte sur la phalange, formation militaire de la Grèce antique, et non sur l’os des doigts',
      'hemi-azygos vein': 'l’adresse donnée par Z-Anatomy ne mène à aucun article de Wikipédia (npm run check:wiki, 4 décembre 2026)',
    },
  },
  associations: {
    en: {
      'Posterior root of spinal nerve': 'l’article associé décrit le rameau dorsal du nerf spinal, pas sa racine postérieure',
      'Sensory root of trigeminal nerve': 'l’article associé décrit le noyau sensitif principal du trijumeau, pas la racine du nerf',
      'Motor root of trigeminal nerve': 'l’article associé décrit le noyau moteur du trijumeau, pas la racine du nerf',
      'Olfactory sulcus': 'l’article associé décrit le tractus olfactif, pas le sillon qui le loge',
      'Plantar metatarsal ligaments': 'l’article associé décrit la plaque plantaire des articulations des orteils, sans citer ces ligaments',
    },
    fr: {
      'Costotransverse ligament': 'l’article associé décrit le ligament costo-transversaire latéral, un ligament voisin',
    },
  },
};
