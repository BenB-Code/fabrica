// Fiches : nerfs.

export const NERFS = {
  'tibial-nerve': {
    nom: 'Nerf tibial', latin: 'Nervus tibialis', alias: ['sciatique poplité interne', 'SPI'], ordre: 1,
    description: 'La plus grosse des deux branches du nerf sciatique. Il traverse verticalement le creux du genou, passe sous l’arcade du soléaire, descend dans la loge postérieure profonde, puis contourne la malléole médiale par l’arrière. Il se divise alors en nerfs plantaires médial et latéral.',
    fonction: 'Commande tous les muscles de l’arrière de la jambe et de la plante : pousser sur la pointe du pied, fléchir les orteils. Assure la sensibilité de la plante et du talon.',
    rapports: 'Dans le creux du genou, c’est l’élément le plus superficiel : la veine poplitée est en avant de lui, l’artère plus en avant encore. Dans la jambe, il accompagne l’artère tibiale postérieure.',
    clinique: 'Peut être comprimé derrière la malléole médiale, dans le canal tarsien. Sa lésion empêche de se dresser sur la pointe du pied. Le réflexe achilléen explore ses fibres.',
    wiki: 'Nerf tibial',
  },
  'common-fibular-nerve': {
    nom: 'Nerf fibulaire commun', latin: 'Nervus fibularis communis', alias: ['sciatique poplité externe', 'SPE', 'nerf péronier commun'], ordre: 2,
    description: 'Branche latérale du nerf sciatique. Il longe le tendon du biceps fémoral, puis contourne le col de la fibula, directement sous la peau, avant de se diviser en nerf fibulaire superficiel et nerf fibulaire profond.',
    fonction: 'Par ses deux branches, commande les muscles qui relèvent le pied et les orteils et ceux qui tournent le pied en dehors. Assure la sensibilité de la face latérale de la jambe et du dos du pied.',
    rapports: 'Au col de la fibula, seule la peau le sépare de l’os.',
    clinique: 'C’est le nerf le plus souvent lésé du membre inférieur, tant il est exposé : plâtre trop serré, jambes longtemps croisées, fracture du col de la fibula. Le pied tombe, la marche se fait en levant haut le genou.',
    wiki: 'Nerf fibulaire commun',
  },
  'deep-fibular-nerve': {
    nom: 'Nerf fibulaire profond', latin: 'Nervus fibularis profundus', alias: ['nerf tibial antérieur', 'nerf péronier profond'], ordre: 3,
    description: 'Branche du nerf fibulaire commun qui gagne la loge antérieure. Il descend sur la membrane interosseuse avec l’artère tibiale antérieure, passe en avant de la cheville et se termine sur le dos du pied.',
    fonction: 'Commande les muscles de la loge antérieure : tibial antérieur et extenseurs. Assure la sensibilité d’une petite zone de peau entre le premier et le deuxième orteil.',
    clinique: 'Il souffre dans le syndrome de la loge antérieure. L’engourdissement entre les deux premiers orteils en est un signe.',
    wiki: 'Nerf fibulaire profond',
  },
  'muscular-branches-of-deep-fibular-nerve': {
    nom: 'Rameaux musculaires du nerf fibulaire profond', latin: 'Rami musculares nervi fibularis profundi', ordre: 4,
    description: 'Fins rameaux par lesquels le nerf fibulaire profond atteint les muscles qu’il commande.',
    modele: 'L’objet représenté ici se situe sur le dos du pied : il correspond aux rameaux destinés au court extenseur des orteils, muscle absent du modèle.',
  },
  'superficial-fibular-nerve': {
    nom: 'Nerf fibulaire superficiel', latin: 'Nervus fibularis superficialis', alias: ['nerf musculo-cutané de la jambe', 'nerf péronier superficiel'], ordre: 5,
    description: 'Branche du nerf fibulaire commun qui descend dans la loge latérale, entre les muscles fibulaires. Au tiers inférieur de la jambe, il traverse le fascia et devient sous-cutané.',
    fonction: 'Commande le long et le court fibulaires. Assure la sensibilité du bas de la face antéro-latérale de la jambe et de presque tout le dos du pied.',
    clinique: 'Il peut être étiré lors d’une entorse de cheville, ou comprimé à l’endroit où il traverse le fascia.',
    wiki: 'Nerf fibulaire superficiel',
  },
  'medial-dorsal-cutaneous-nerve-of-foot': {
    nom: 'Nerf cutané dorsal médial du pied', latin: 'Nervus cutaneus dorsalis medialis', ordre: 6,
    description: 'Branche terminale du nerf fibulaire superficiel, qui chemine sous la peau du dos du pied, du côté médial.',
    fonction: 'Sensibilité du bord médial du dos du pied et des orteils voisins.',
  },
  'intermediate-dorsal-cutaneous-nerve-of-foot': {
    nom: 'Nerf cutané dorsal intermédiaire du pied', latin: 'Nervus cutaneus dorsalis intermedius', ordre: 7,
    description: 'Branche terminale du nerf fibulaire superficiel, qui chemine sous la peau du dos du pied, du côté latéral.',
    fonction: 'Sensibilité de la partie latérale du dos du pied et des orteils voisins.',
    clinique: 'Chez les personnes minces, on le voit parfois saillir sous la peau quand le pied est tourné en dedans.',
  },
  'medial-sural-cutaneous-nerve': {
    nom: 'Nerf cutané sural médial', latin: 'Nervus cutaneus surae medialis', ordre: 8,
    description: 'Branche sensitive née du nerf tibial dans le creux du genou. Elle descend dans le sillon qui sépare les deux chefs du gastrocnémien.',
    fonction: 'Forme le nerf sural en s’unissant à un rameau venu du nerf fibulaire commun.',
  },
  'sural-communicating-branch-of-common-fibular-nerve': {
    nom: 'Rameau communicant fibulaire', latin: 'Ramus communicans fibularis', alias: ['rameau communicant sural'], ordre: 9,
    description: 'Rameau venu du nerf fibulaire commun, qui rejoint le nerf cutané sural médial à la face postérieure du mollet.',
    fonction: 'Forme, avec lui, le nerf sural.',
    incertain: 'Le niveau de cette jonction varie beaucoup d’une personne à l’autre ; le rameau peut manquer.',
  },
  'sural-nerve': {
    nom: 'Nerf sural', latin: 'Nervus suralis', alias: ['nerf saphène externe'], ordre: 10,
    description: 'Nerf purement sensitif de la face postérieure du mollet. Il accompagne la petite veine saphène, passe derrière la malléole latérale et longe le bord latéral du pied.',
    fonction: 'Sensibilité de l’arrière et du côté latéral du bas de la jambe, du talon latéral et du bord latéral du pied.',
    rapports: 'Il longe le bord latéral du tendon calcanéen.',
    clinique: 'Nerf de choix pour les biopsies et les greffes nerveuses. Il peut être blessé lors d’une opération du tendon calcanéen.',
    wiki: 'Nerf sural',
  },
  'saphenous-nerve': {
    nom: 'Nerf saphène', latin: 'Nervus saphenus', alias: ['nerf saphène interne'], ordre: 11,
    description: 'La plus longue branche du nerf fémoral, purement sensitive. Devenu sous-cutané à la face médiale du genou, il descend le long du tibia avec la grande veine saphène, jusqu’à la malléole médiale et au bord du pied.',
    fonction: 'Sensibilité de la face médiale de la jambe et du bord médial du pied.',
    clinique: 'Il peut être lésé lors du prélèvement de la grande veine saphène ou d’une opération du genou.',
    wiki: 'Nerf saphène',
  },
  'infrapatellar-branch-of-saphenous-nerve': {
    nom: 'Rameau infrapatellaire du nerf saphène', latin: 'Ramus infrapatellaris nervi sapheni', ordre: 12,
    description: 'Rameau sensitif qui se détache du nerf saphène au genou et croise l’avant de la jambe, sous la patella.',
    fonction: 'Sensibilité de la peau située sous la patella.',
    clinique: 'Les incisions à l’avant du genou le sectionnent souvent : il en reste une zone de peau engourdie en dehors de la cicatrice.',
  },
  'medial-plantar-nerve': {
    nom: 'Nerf plantaire médial', latin: 'Nervus plantaris medialis', ordre: 13,
    description: 'La plus grosse des deux branches terminales du nerf tibial. Elle naît derrière la malléole médiale et chemine à la plante du pied, du côté du gros orteil.',
    fonction: 'Sensibilité de la plante du côté médial et des trois premiers orteils, ainsi que de la moitié du quatrième. Commande quelques muscles courts du pied.',
  },
  'lateral-plantar-nerve': {
    nom: 'Nerf plantaire latéral', latin: 'Nervus plantaris lateralis', ordre: 14,
    description: 'Branche terminale du nerf tibial qui croise la plante en diagonale vers le bord latéral du pied.',
    fonction: 'Commande la plupart des muscles courts du pied. Sensibilité de la plante du côté latéral, du cinquième orteil et de la moitié du quatrième.',
    clinique: 'Le névrome de Morton touche un nerf digital, en aval, le plus souvent entre le troisième et le quatrième orteil, là où se rejoignent des filets venus des deux nerfs plantaires.',
  },
};
