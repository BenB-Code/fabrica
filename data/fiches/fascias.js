// Fiches : fascias, cloisons et rétinaculums.

export const FASCIAS = {
  'crural-fascia': {
    nom: 'Fascia crural', latin: 'Fascia cruris', alias: ['fascia de la jambe', 'aponévrose jambière', 'loge'], ordre: 1,
    description: 'Enveloppe fibreuse, peu extensible, qui gaine tous les muscles de la jambe juste sous la peau et la graisse. Elle adhère au tibia là où l’os est sous-cutané.',
    fonction: 'Contient les muscles et, avec ses cloisons, les répartit en loges : antérieure, latérale, postérieure superficielle et postérieure profonde.',
    rapports: 'La petite veine saphène et le nerf fibulaire superficiel la traversent. Elle se prolonge en haut par le fascia de la cuisse, en bas par les rétinaculums de la cheville.',
    clinique: 'Comme elle ne se laisse pas distendre, un muscle qui gonfle y est à l’étroit : c’est le syndrome des loges, urgence après une fracture, ou gêne à l’effort chez le sportif.',
    wiki: 'Fascia crural',
  },
  'anterior-intermuscular-septum-of-leg': {
    nom: 'Septum intermusculaire antérieur de la jambe', latin: 'Septum intermusculare cruris anterius', alias: ['cloison intermusculaire'], ordre: 2,
    description: 'Cloison fibreuse tendue du fascia crural au bord antérieur de la fibula.',
    fonction: 'Sépare la loge antérieure, celle des muscles qui relèvent le pied, de la loge latérale, celle des fibulaires.',
  },
  'posterior-intermuscular-septum-of-leg': {
    nom: 'Septum intermusculaire postérieur de la jambe', latin: 'Septum intermusculare cruris posterius', alias: ['cloison intermusculaire'], ordre: 3,
    description: 'Cloison fibreuse tendue du fascia crural au bord postérieur de la fibula.',
    fonction: 'Sépare la loge latérale de la loge postérieure.',
  },
  'transverse-intermuscular-septum-of-leg': {
    nom: 'Septum intermusculaire transverse de la jambe', latin: 'Septum intermusculare cruris transversum', alias: ['fascia profond de la jambe'], ordre: 4,
    description: 'Lame fibreuse tendue en travers de la loge postérieure, du tibia à la fibula.',
    fonction: 'Sépare le plan superficiel du mollet (gastrocnémien, soléaire) du plan profond (tibial postérieur et longs fléchisseurs).',
    rapports: 'Les vaisseaux tibiaux postérieurs et le nerf tibial descendent juste en avant d’elle.',
  },
  'popliteal-fascia': {
    nom: 'Fascia poplité', latin: 'Fascia poplitea', ordre: 5,
    description: 'Partie du fascia qui ferme en arrière la fosse poplitée, dans la continuité du fascia de la cuisse et du fascia crural.',
    fonction: 'Forme le toit du creux du genou.',
    rapports: 'La petite veine saphène la perfore pour rejoindre la veine poplitée.',
  },
  'medial-patellar-retinaculum': {
    nom: 'Rétinaculum patellaire médial', latin: 'Retinaculum patellae mediale', alias: ['aileron rotulien interne'], ordre: 6,
    description: 'Expansion fibreuse du vaste médial et du fascia, tendue du bord médial de la patella au fémur et au tibia.',
    fonction: 'Retient la patella du côté médial.',
    clinique: 'Il se déchire quand la patella se luxe vers l’extérieur.',
  },
  'lateral-patellar-retinaculum': {
    nom: 'Rétinaculum patellaire latéral', latin: 'Retinaculum patellae laterale', alias: ['aileron rotulien externe'], ordre: 7,
    description: 'Expansion fibreuse du vaste latéral et du tractus ilio-tibial, tendue du bord latéral de la patella au tibia.',
    fonction: 'Retient la patella du côté latéral.',
    clinique: 'Trop tendu, il tire la patella en dehors, ce que l’on met en cause dans certaines douleurs fémoro-patellaires.',
  },
  'superior-extensor-retinaculum-of-ankle': {
    nom: 'Rétinaculum supérieur des extenseurs', latin: 'Retinaculum musculorum extensorum superius', alias: ['ligament annulaire antérieur'], ordre: 8,
    description: 'Bande transversale tendue du tibia à la fibula, quelques centimètres au-dessus de la cheville.',
    fonction: 'Plaque les tendons extenseurs contre le squelette.',
  },
  'inferior-extensor-retinaculum-of-ankle': {
    nom: 'Rétinaculum inférieur des extenseurs', latin: 'Retinaculum musculorum extensorum inferius', alias: ['ligament frondiforme', 'ligament en Y'], ordre: 9,
    description: 'Bride en forme de Y couché sur le dos du pied. Son pied part du calcanéus ; ses deux branches gagnent la malléole médiale et le bord médial du pied.',
    fonction: 'Empêche les tendons extenseurs de se soulever comme la corde d’un arc quand le pied se relève.',
  },
  'superior-fibular-retinaculum': {
    nom: 'Rétinaculum supérieur des fibulaires', latin: 'Retinaculum musculorum fibularium superius', alias: ['rétinaculum des péroniers'], ordre: 10,
    description: 'Bride tendue de la malléole latérale au calcanéus.',
    fonction: 'Maintient les deux tendons fibulaires dans leur gouttière, derrière la malléole latérale.',
    clinique: 'S’il se rompt, lors d’une chute à ski par exemple, les tendons peuvent sauter en avant de la malléole.',
  },
  'inferior-fibular-retinaculum': {
    nom: 'Rétinaculum inférieur des fibulaires', latin: 'Retinaculum musculorum fibularium inferius', ordre: 11,
    description: 'Bride fixée sur la face latérale du calcanéus, dans le prolongement du rétinaculum inférieur des extenseurs.',
    fonction: 'Maintient les tendons fibulaires contre le calcanéus, chacun dans son propre tunnel.',
  },
  'flexor-retinaculum-of-ankle': {
    nom: 'Rétinaculum des fléchisseurs', latin: 'Retinaculum musculorum flexorum', alias: ['ligament annulaire interne', 'ligament lacinié', 'canal tarsien'], ordre: 12,
    description: 'Bride tendue de la malléole médiale au calcanéus. Elle ferme le canal tarsien.',
    fonction: 'Maintient en place ce qui passe de la jambe à la plante du pied.',
    rapports: 'Sous elle se succèdent, d’avant en arrière : le tendon du tibial postérieur, celui du long fléchisseur des orteils, l’artère et les veines tibiales postérieures, le nerf tibial, puis le tendon du long fléchisseur de l’hallux.',
    clinique: 'Le nerf tibial peut y être comprimé : c’est le syndrome du canal tarsien, avec fourmillements et brûlures à la plante du pied.',
    wiki: 'Syndrome du canal tarsien',
  },
  'plantar-aponeurosis': {
    nom: 'Aponévrose plantaire', latin: 'Aponeurosis plantaris', alias: ['fascia plantaire', 'fasciite plantaire'], ordre: 13,
    description: 'Lame fibreuse épaisse tendue sous la plante, de la tubérosité du calcanéus à la base des cinq orteils.',
    fonction: 'Soutient l’arche du pied comme la corde d’un arc. Quand les orteils se redressent en fin de pas, elle se tend et rigidifie le pied pour la poussée.',
    rapports: 'Elle recouvre les muscles courts de la plante, absents de ce modèle, ainsi que les nerfs et vaisseaux plantaires.',
    clinique: 'Son irritation près du talon, la fasciite ou aponévrosite plantaire, est la première cause de douleur sous le talon. Elle est typiquement plus vive aux premiers pas du matin.',
    wiki: 'Aponévrosite plantaire',
  },
};
