// Fiches : bourses séreuses et gaines synoviales des tendons.

const BOURSE = 'Une bourse séreuse est une petite poche close, à peine remplie de liquide, qui permet à deux plans de glisser l’un sur l’autre.';
const GAINE = 'Une gaine synoviale est un manchon à double paroi qui entoure le tendon là où il change de direction sous une bride fibreuse : elle le fait glisser sans frottement.';

export const BOURSES = {
  // ------------------------------------------------------------- avant du genou
  'subcutaneous-prepatellar-bursa': {
    nom: 'Bourse prépatellaire sous-cutanée', latin: 'Bursa subcutanea prepatellaris', ordre: 1,
    description: `Bourse située entre la peau et la face antérieure de la patella. ${BOURSE}`,
    fonction: 'Laisse la peau glisser sur la patella quand le genou plie.',
    clinique: 'Son inflammation, la bursite prépatellaire ou hygroma du genou, touche ceux qui travaillent à genoux, comme les carreleurs.',
    wiki: 'Hygroma',
  },
  'subfacial-prepatellar-bursa': {
    nom: 'Bourse prépatellaire sous-fasciale', latin: 'Bursa subfascialis prepatellaris', ordre: 2,
    description: 'Bourse placée devant la patella, plus profonde que la précédente : entre le fascia et les fibres du tendon.',
    incertain: 'Bourse inconstante.',
  },
  'subtendinous-prepatellar-bursa': {
    nom: 'Bourse prépatellaire sous-tendineuse', latin: 'Bursa subtendinea prepatellaris', ordre: 3,
    description: 'La plus profonde des bourses prépatellaires : entre les fibres tendineuses du quadriceps et l’os.',
    incertain: 'Bourse inconstante.',
  },
  'suprapatellar-bursa': {
    nom: 'Bourse suprapatellaire', latin: 'Bursa suprapatellaris', alias: ['cul-de-sac sous-quadricipital'], ordre: 4,
    description: 'Grand repli de la membrane synoviale du genou, qui remonte entre le fémur et le quadriceps. Elle communique presque toujours avec l’articulation.',
    fonction: 'Réserve de glissement qui se déplie quand le genou fléchit.',
    clinique: 'C’est là que s’accumule le liquide d’un épanchement du genou, ce qui efface les reliefs au-dessus de la patella.',
  },
  'subcutaneous-infrapatellar-bursa': {
    nom: 'Bourse infrapatellaire sous-cutanée', latin: 'Bursa subcutanea infrapatellaris', ordre: 5,
    description: 'Bourse située entre la peau et le ligament patellaire, sous la patella.',
    clinique: 'S’enflamme chez ceux qui s’agenouillent le buste droit.',
  },
  'deep-infrapatellar-bursa': {
    nom: 'Bourse infrapatellaire profonde', latin: 'Bursa infrapatellaris profunda', ordre: 6,
    description: 'Bourse située entre le ligament patellaire et le tibia, juste au-dessus de la tubérosité tibiale.',
    fonction: 'Facilite le glissement du ligament sur l’os.',
  },
  'subcutaneous-bursa-of-tuberosity-of-tibia': {
    nom: 'Bourse sous-cutanée de la tubérosité tibiale', latin: 'Bursa subcutanea tuberositatis tibiae', ordre: 7,
    description: 'Bourse située entre la peau et la tubérosité du tibia, sur laquelle on s’appuie à genoux.',
  },
  // -------------------------------------------------------- pourtour du genou
  'anserine-bursa': {
    nom: 'Bourse ansérine', latin: 'Bursa anserina', alias: ['bourse de la patte d\'oie'], ordre: 8,
    description: 'Bourse située à la face médiale du tibia, entre les trois tendons de la patte d’oie (sartorius, gracile, semi-tendineux) et le ligament collatéral tibial.',
    clinique: 'Son inflammation donne une douleur à la face médiale du genou, quelques centimètres sous l’interligne. Elle est plus fréquente chez le coureur et en cas d’arthrose.',
  },
  'subtendinous-bursa-of-sartorius-muscle': {
    nom: 'Bourse subtendineuse du sartorius', latin: 'Bursa subtendinea musculi sartorii', ordre: 9,
    description: 'Bourse placée entre le tendon du sartorius et ceux du gracile et du semi-tendineux.',
    incertain: 'Elle communique souvent avec la bourse ansérine.',
  },
  'semimembranosus-bursa': {
    nom: 'Bourse du semi-membraneux', latin: 'Bursa musculi semimembranosi', ordre: 10,
    description: 'Bourse située à l’arrière et en dedans du genou, entre le tendon du semi-membraneux et le chef médial du gastrocnémien.',
    clinique: 'Quand elle se remplit de liquide venu de l’articulation, elle forme le kyste poplité, dit de Baker : une boule dans le creux du genou.',
    wiki: 'Kyste poplité',
  },
  'medial-subtendinous-bursa-of-gastrocnemius-muscle': {
    nom: 'Bourse subtendineuse médiale du gastrocnémien', latin: 'Bursa subtendinea musculi gastrocnemii medialis', ordre: 11,
    description: 'Bourse située sous le tendon d’origine du chef médial du gastrocnémien, contre la capsule du genou.',
    clinique: 'Elle communique souvent avec l’articulation et avec la bourse du semi-membraneux : elle participe au kyste poplité.',
  },
  'lateral-subtendinous-bursa-of-gastrocnemius-muscle': {
    nom: 'Bourse subtendineuse latérale du gastrocnémien', latin: 'Bursa subtendinea musculi gastrocnemii lateralis', ordre: 12,
    description: 'Bourse située sous le tendon d’origine du chef latéral du gastrocnémien.',
  },
  'inferior-subtendinous-bursa-of-biceps-femoris-muscle': {
    nom: 'Bourse subtendineuse inférieure du biceps fémoral', latin: 'Bursa subtendinea musculi bicipitis femoris inferior', ordre: 13,
    description: 'Bourse située près de la tête de la fibula, entre le tendon du biceps fémoral et le ligament collatéral fibulaire.',
  },
  // ------------------------------------------------------------ cheville et talon
  'subcutaneous-bursa-of-medial-malleolus': {
    nom: 'Bourse sous-cutanée de la malléole médiale', latin: 'Bursa subcutanea malleoli medialis', ordre: 20,
    description: 'Bourse située entre la peau et la malléole médiale.',
    clinique: 'Peut s’enflammer par frottement dans une chaussure rigide.',
  },
  'subcutaneous-bursa-of-lateral-malleolus': {
    nom: 'Bourse sous-cutanée de la malléole latérale', latin: 'Bursa subcutanea malleoli lateralis', ordre: 21,
    description: 'Bourse située entre la peau et la malléole latérale.',
    clinique: 'Peut s’enflammer par frottement dans une chaussure rigide, comme une chaussure de ski ou un patin.',
  },
  'subtendinous-calcaneal-bursa': {
    nom: 'Bourse rétrocalcanéenne', latin: 'Bursa tendinis calcanei', alias: ['bourse subtendineuse calcanéenne'], ordre: 22,
    description: 'Bourse située entre le tendon calcanéen et la partie haute de la tubérosité du calcanéus.',
    fonction: 'Laisse le tendon glisser sur l’os quand la cheville bouge.',
    clinique: 'Sa bursite donne une douleur profonde à l’arrière du talon, souvent associée à une saillie osseuse du calcanéus.',
  },
  'subcutaneous-calcaneal-bursa': {
    nom: 'Bourse sous-cutanée calcanéenne', latin: 'Bursa subcutanea calcanea', ordre: 23,
    description: 'Bourse située entre la peau et l’attache du tendon calcanéen.',
    clinique: 'S’enflamme par frottement contre le contrefort de la chaussure.',
  },
  'subtendinous-bursa-of-tibialis-anterior': {
    nom: 'Bourse subtendineuse du tibial antérieur', latin: 'Bursa subtendinea musculi tibialis anterioris', ordre: 24,
    description: 'Bourse située entre le tendon du tibial antérieur et l’os cunéiforme médial, juste avant son attache.',
  },
  // ------------------------------------------------------------------- gaines
  'tendon-sheath-of-tibialis-anterior': {
    nom: 'Gaine du tendon du tibial antérieur', latin: 'Vagina tendinis musculi tibialis anterioris', ordre: 30,
    description: `Gaine du tendon le plus médial à l’avant de la cheville, sous les rétinaculums des extenseurs. ${GAINE}`,
  },
  'tendon-sheath-of-extensor-hallucis-longus': {
    nom: 'Gaine du tendon du long extenseur de l’hallux', latin: 'Vagina tendinis musculi extensoris hallucis longi', ordre: 31,
    description: 'Gaine synoviale du tendon qui relève le gros orteil, à l’avant de la cheville et sur le dos du pied.',
  },
  'tendon-sheath-of-extensor-digitorum-longus': {
    nom: 'Gaine des tendons du long extenseur des orteils', latin: 'Vagina tendinum musculi extensoris digitorum longi', ordre: 32,
    description: 'Gaine synoviale commune aux tendons du long extenseur des orteils et du troisième fibulaire, à l’avant de la cheville.',
  },
  'common-tendon-sheath-of-fibularis-muscles': {
    nom: 'Gaine commune des tendons fibulaires', latin: 'Vagina communis tendinum musculorum fibularium', alias: ['gaine des péroniers'], ordre: 33,
    description: `Gaine qui entoure ensemble les tendons du long et du court fibulaire derrière la malléole latérale, puis se dédouble plus bas. ${GAINE}`,
    clinique: 'Son inflammation donne une douleur et un gonflement derrière la malléole latérale.',
  },
  'plantar-tendon-sheath-of-fibularis-longus-muscle': {
    nom: 'Gaine plantaire du tendon du long fibulaire', latin: 'Vagina plantaris tendinis musculi fibularis longi', ordre: 34,
    description: 'Seconde gaine du tendon du long fibulaire, pendant sa traversée de la plante dans le sillon du cuboïde.',
  },
  'tendon-sheath-of-tibialis-posterior-muscle': {
    nom: 'Gaine du tendon du tibial postérieur', latin: 'Vagina tendinis musculi tibialis posterioris', ordre: 35,
    description: 'Gaine synoviale du tendon le plus antérieur derrière la malléole médiale.',
    clinique: 'Son inflammation est souvent le premier stade de l’usure du tendon du tibial postérieur.',
  },
  'tendon-sheath-of-flexor-digitorum-longus': {
    nom: 'Gaine des tendons du long fléchisseur des orteils', latin: 'Vagina tendinum musculi flexoris digitorum longi', ordre: 36,
    description: 'Gaine synoviale du tendon qui passe derrière la malléole médiale, juste en arrière du tibial postérieur.',
  },
  'tendon-sheath-of-flexor-hallucis-longus': {
    nom: 'Gaine du tendon du long fléchisseur de l’hallux', latin: 'Vagina tendinis musculi flexoris hallucis longi', ordre: 37,
    description: 'Gaine synoviale du tendon le plus postérieur du canal tarsien, qui glisse derrière le talus puis sous le calcanéus.',
    clinique: 'Son inflammation est classique chez les danseurs, qui montent sur les pointes.',
  },
};
