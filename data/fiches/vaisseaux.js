// Fiches : artères et veines.

const GENICULEE = 'Les artères du genou naissent de l’artère poplitée et encerclent l’articulation avant de se rejoindre en avant, autour de la patella.';
const PROFONDES = 'Les veines profondes de la jambe vont par deux, de part et d’autre de l’artère dont elles portent le nom. Leurs valvules et la contraction des muscles du mollet renvoient le sang vers le cœur.';

export const VAISSEAUX = {
  // -------------------------------------------------------------------- artères
  'popliteal-artery': {
    nom: 'Artère poplitée', latin: 'Arteria poplitea', ordre: 1,
    description: 'Prolongement de l’artère fémorale à l’arrière du genou. Elle traverse le creux poplité contre le plan de l’articulation, puis se divise sous le muscle poplité en artère tibiale antérieure et artère tibiale postérieure.',
    fonction: 'Seule voie d’apport du sang à la jambe et au pied. Elle irrigue aussi le genou par ses branches.',
    rapports: 'C’est l’élément le plus profond du creux du genou : la veine poplitée est en arrière d’elle, le nerf tibial plus en arrière encore.',
    clinique: 'Son pouls est difficile à sentir, tant elle est profonde. Tenue de près par ses branches, elle peut être lésée lors d’une luxation du genou. Elle est le siège le plus fréquent des anévrismes des membres.',
    wiki: 'Artère poplitée',
  },
  'superior-medial-genicular-artery': {
    nom: 'Artère supéro-médiale du genou', latin: 'Arteria superior medialis genus', alias: ['artère géniculée'], ordre: 2,
    description: `Branche qui contourne le fémur au-dessus du condyle médial. ${GENICULEE}`,
  },
  'superior-lateral-genicular-artery': {
    nom: 'Artère supéro-latérale du genou', latin: 'Arteria superior lateralis genus', alias: ['artère géniculée'], ordre: 3,
    description: `Branche qui contourne le fémur au-dessus du condyle latéral. ${GENICULEE}`,
  },
  'middle-genicular-artery': {
    nom: 'Artère moyenne du genou', latin: 'Arteria media genus', alias: ['artère géniculée'], ordre: 4,
    description: 'Branche courte de l’artère poplitée qui perce la capsule à l’arrière du genou.',
    fonction: 'Irrigue l’intérieur de l’articulation, en particulier les ligaments croisés.',
  },
  'inferior-medial-genicular-artery': {
    nom: 'Artère inféro-médiale du genou', latin: 'Arteria inferior medialis genus', alias: ['artère géniculée'], ordre: 5,
    description: `Branche qui contourne le tibia sous le plateau médial, en passant sous le ligament collatéral tibial. ${GENICULEE}`,
  },
  'inferior-lateral-genicular-artery': {
    nom: 'Artère inféro-latérale du genou', latin: 'Arteria inferior lateralis genus', alias: ['artère géniculée'], ordre: 6,
    description: `Branche qui longe le bord du ménisque latéral, en passant sous le ligament collatéral fibulaire. ${GENICULEE}`,
  },
  'patellar-anastomosis': {
    nom: 'Réseau patellaire', latin: 'Rete patellare', alias: ['cercle artériel du genou'], ordre: 7,
    description: 'Réseau de petites artères qui entoure la patella, formé par la réunion des artères du genou.',
    fonction: 'Irrigue la patella et la face antérieure du genou. Il offre un détour au sang quand le genou plié comprime l’artère poplitée.',
  },
  'anterior-tibial-artery': {
    nom: 'Artère tibiale antérieure', latin: 'Arteria tibialis anterior', ordre: 8,
    description: 'Branche de l’artère poplitée qui passe à l’avant de la jambe en franchissant le haut de la membrane interosseuse. Elle descend sur cette membrane jusqu’à la cheville, où elle prend le nom d’artère dorsale du pied.',
    fonction: 'Irrigue la loge antérieure de la jambe.',
    rapports: 'Le nerf fibulaire profond l’accompagne. Elle chemine entre le tibial antérieur et les extenseurs.',
    clinique: 'Elle est comprimée dans le syndrome de la loge antérieure.',
    wiki: 'Artère tibiale antérieure',
  },
  'dorsalis-pedis-artery': {
    nom: 'Artère dorsale du pied', latin: 'Arteria dorsalis pedis', alias: ['artère pédieuse', 'pouls pédieux'], ordre: 9,
    description: 'Suite de l’artère tibiale antérieure sur le dos du pied, de la cheville au premier espace entre les métatarsiens.',
    fonction: 'Irrigue le dos du pied et rejoint, en profondeur, les artères de la plante.',
    rapports: 'Elle passe entre le tendon du long extenseur de l’hallux et ceux du long extenseur des orteils.',
    clinique: 'On y prend le pouls pédieux, pour apprécier l’état des artères de la jambe. Il manque chez une petite partie des personnes en bonne santé.',
    wiki: 'Artère dorsale du pied',
  },
  'lateral-tarsal-artery': {
    nom: 'Artère tarsienne latérale', latin: 'Arteria tarsalis lateralis', ordre: 10,
    description: 'Branche de l’artère dorsale du pied qui se dirige vers le bord latéral du pied, sous le court extenseur des orteils.',
    fonction: 'Irrigue les os et les articulations du tarse.',
  },
  'arcuate-artery': {
    nom: 'Artère arquée', latin: 'Arteria arcuata', ordre: 11,
    description: 'Branche de l’artère dorsale du pied qui décrit un arc en travers de la base des métatarsiens.',
    fonction: 'Donne les artères qui longent les métatarsiens vers les orteils.',
    incertain: 'Artère inconstante : elle est souvent grêle ou absente.',
  },
  'posterior-tibial-artery': {
    nom: 'Artère tibiale postérieure', latin: 'Arteria tibialis posterior', alias: ['pouls tibial postérieur'], ordre: 12,
    description: 'Branche de l’artère poplitée qui descend dans la loge postérieure profonde. Elle contourne la malléole médiale par l’arrière et se divise en artères plantaires médiale et latérale.',
    fonction: 'Irrigue l’arrière de la jambe et la plante du pied.',
    rapports: 'Le nerf tibial l’accompagne sur tout son trajet.',
    clinique: 'On y prend le pouls tibial postérieur, entre la malléole médiale et le tendon calcanéen.',
    wiki: 'Artère tibiale postérieure',
  },
  'fibular-artery': {
    nom: 'Artère fibulaire', latin: 'Arteria fibularis', alias: ['artère péronière'], ordre: 13,
    description: 'Branche de l’artère tibiale postérieure, née peu après son origine. Elle descend le long de la fibula, au contact du long fléchisseur de l’hallux.',
    fonction: 'Irrigue la fibula, les muscles voisins et, par des rameaux qui traversent la cloison, la loge latérale.',
    clinique: 'Les chirurgiens prélèvent la fibula avec cette artère pour reconstruire un os ailleurs dans le corps.',
    wiki: 'Artère fibulaire',
  },
  'calcaneal-branches-of-posterior-tibial-artery': {
    nom: 'Rameaux calcanéens de l’artère tibiale postérieure', latin: 'Rami calcanei arteriae tibialis posterioris', ordre: 14,
    description: 'Rameaux qui gagnent la face médiale du talon, derrière la malléole médiale.',
    fonction: 'Irriguent la peau et le coussinet graisseux du talon.',
  },
  'calcaneal-branches-of-fibular-artery': {
    nom: 'Rameaux calcanéens de l’artère fibulaire', latin: 'Rami calcanei arteriae fibularis', ordre: 15,
    description: 'Rameaux terminaux de l’artère fibulaire, qui gagnent la face latérale du talon.',
    fonction: 'Irriguent le talon avec les rameaux venus de l’artère tibiale postérieure.',
  },
  'medial-plantar-artery': {
    nom: 'Artère plantaire médiale', latin: 'Arteria plantaris medialis', ordre: 16,
    description: 'La plus petite des deux branches terminales de l’artère tibiale postérieure. Elle longe le bord médial de la plante.',
    fonction: 'Irrigue les muscles du gros orteil et la peau du bord médial de la plante.',
  },
  'lateral-plantar-artery': {
    nom: 'Artère plantaire latérale', latin: 'Arteria plantaris lateralis', ordre: 17,
    description: 'La plus grosse des deux branches terminales de l’artère tibiale postérieure. Elle croise la plante vers le bord latéral, puis revient en dedans en formant l’arcade plantaire.',
    fonction: 'Source principale du sang des orteils.',
  },
  // --------------------------------------------------------------------- veines
  'great-saphenous-vein': {
    nom: 'Grande veine saphène', latin: 'Vena saphena magna', alias: ['veine saphène interne', 'varices'], ordre: 1,
    description: 'La plus longue veine du corps. Née du bord médial du dos du pied, elle passe en avant de la malléole médiale, monte sur la face médiale de la jambe, puis derrière le condyle médial du genou. Elle se termine dans la veine fémorale, au pli de l’aine.',
    fonction: 'Collecte le sang de la peau et le conduit vers les veines profondes. Ses valvules l’empêchent de redescendre.',
    rapports: 'Le nerf saphène l’accompagne dans la jambe.',
    clinique: 'Quand ses valvules ne ferment plus, elle se dilate : ce sont les varices. Sa position constante en avant de la malléole médiale en fait un accès veineux d’urgence. On la prélève pour réaliser des pontages.',
    wiki: 'Veine grande saphène',
  },
  'small-saphenous-vein': {
    nom: 'Petite veine saphène', latin: 'Vena saphena parva', alias: ['veine saphène externe', 'varices'], ordre: 2,
    description: 'Veine superficielle de l’arrière de la jambe. Née du bord latéral du dos du pied, elle passe derrière la malléole latérale et monte au milieu du mollet, avant de s’enfoncer dans le creux du genou.',
    fonction: 'Draine la peau de l’arrière de la jambe vers la veine poplitée.',
    rapports: 'Le nerf sural l’accompagne.',
    clinique: 'Elle peut, elle aussi, devenir variqueuse.',
    incertain: 'Son abouchement est variable : le plus souvent dans la veine poplitée, parfois plus haut.',
    wiki: 'Veine petite saphène',
  },
  'popliteal-vein': {
    nom: 'Veine poplitée', latin: 'Vena poplitea', ordre: 3,
    description: 'Veine profonde du creux du genou, formée par la réunion des veines tibiales. Elle se prolonge à la cuisse par la veine fémorale.',
    fonction: 'Ramène vers le cœur presque tout le sang de la jambe et du pied.',
    rapports: 'Placée entre l’artère poplitée, en avant, et le nerf tibial, en arrière.',
    clinique: 'Une thrombose qui l’atteint expose davantage à l’embolie pulmonaire qu’une thrombose limitée au mollet.',
    wiki: 'Veine poplitée',
  },
  'anterior-tibial-veins': {
    nom: 'Veines tibiales antérieures', latin: 'Venae tibiales anteriores', ordre: 4,
    description: `Veines satellites de l’artère tibiale antérieure, dans la loge antérieure. ${PROFONDES}`,
  },
  'posterior-tibial-veins': {
    nom: 'Veines tibiales postérieures', latin: 'Venae tibiales posteriores', alias: ['phlébite'], ordre: 5,
    description: `Veines satellites de l’artère tibiale postérieure, dans la loge postérieure profonde. ${PROFONDES}`,
    clinique: 'Les thromboses veineuses profondes, ou phlébites, débutent le plus souvent dans les veines du mollet. Un mollet douloureux, gonflé et chaud impose un avis médical rapide.',
    wiki: 'Thrombose veineuse profonde',
  },
  'fibular-veins': {
    nom: 'Veines fibulaires', latin: 'Venae fibulares', alias: ['veines péronières'], ordre: 6,
    description: `Veines satellites de l’artère fibulaire, le long de la fibula. ${PROFONDES}`,
  },
  'genicular-veins': {
    nom: 'Veines du genou', latin: 'Venae geniculares', ordre: 7,
    description: 'Veines qui accompagnent les artères du genou et se jettent dans la veine poplitée.',
    fonction: 'Drainent l’articulation et les tissus qui l’entourent.',
  },
  'dorsal-venous-arch-of-foot': {
    nom: 'Arcade veineuse dorsale du pied', latin: 'Arcus venosus dorsalis pedis', ordre: 8,
    description: 'Veine en arc de cercle, visible sous la peau du dos du pied, qui reçoit les veines des orteils.',
    fonction: 'Son extrémité médiale donne naissance à la grande veine saphène, son extrémité latérale à la petite.',
  },
  'medial-plantar-veins': {
    nom: 'Veines plantaires médiales', latin: 'Venae plantares mediales', ordre: 9,
    description: 'Veines profondes du bord médial de la plante, satellites de l’artère plantaire médiale.',
    fonction: 'Avec les veines plantaires latérales, elles forment une réserve de sang que chaque pas chasse vers la jambe.',
  },
  'lateral-plantar-veins': {
    nom: 'Veines plantaires latérales', latin: 'Venae plantares laterales', ordre: 10,
    description: 'Veines profondes de la plante, satellites de l’artère plantaire latérale. Elles rejoignent les veines plantaires médiales derrière la malléole médiale pour former les veines tibiales postérieures.',
    fonction: 'Participent à la pompe veineuse de la plante du pied.',
  },
};
