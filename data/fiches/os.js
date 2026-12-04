// Fiches : os. Les identifiants sont ceux des objets du modèle 3D.
//
// Champs d'une fiche (tous facultatifs sauf nom) :
//   nom, latin, alias[]     nom français, nom latin, anciens noms (pour la recherche)
//   ordre                   rang dans la nomenclature, à l'intérieur de la catégorie
//   description, fonction, rapports, clinique
//   origine, terminaison, innervation, action   (muscles)
//   wiki                    titre de l'article de Wikipédia en français
//   modele                  particularité de l'objet 3D
//   incertain               point variable ou discuté, à signaler au lecteur

const ROMAIN = { first: 'I', second: 'II', third: 'III', fourth: 'IV', fifth: 'V' };
const RANG = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5 };
const ORTEIL = { first: 'de l’hallux', second: 'du 2e orteil', third: 'du 3e orteil', fourth: 'du 4e orteil', fifth: 'du 5e orteil' };

/** Les quatorze phalanges du pied suivent le même modèle : on les décrit par règle. */
function phalanges() {
  const out = {};
  const types = {
    proximal: { fr: 'proximale', la: 'proximalis', base: 60, texte: 'Sa base, concave, s’articule avec la tête du métatarsien correspondant ; sa tête répond à la phalange suivante.' },
    middle: { fr: 'moyenne', la: 'media', base: 70, texte: 'Phalange intermédiaire, courte, souvent très réduite au cinquième orteil. Le tendon du court fléchisseur des orteils se fixe sur ses bords.' },
    distal: { fr: 'distale', la: 'distalis', base: 80, texte: 'Dernière phalange : elle porte l’ongle sur sa face dorsale et reçoit, sur sa base, les tendons terminaux du fléchisseur et de l’extenseur longs.' },
  };
  for (const [type, t] of Object.entries(types)) {
    for (const n of Object.keys(RANG)) {
      if (type === 'middle' && n === 'first') continue; // l'hallux n'a que deux phalanges
      const hallux = n === 'first';
      out[`${type}-phalanx-of-${n}-finger-of-foot`] = {
        nom: `Phalange ${t.fr} ${ORTEIL[n]}`,
        latin: hallux ? `Phalanx ${t.la} hallucis` : `Phalanx ${t.la} digiti ${ROMAIN[n]} pedis`,
        ordre: t.base + RANG[n],
        description: `Petit os long du squelette des orteils. ${t.texte} ${hallux ? 'L’hallux (gros orteil) n’a que deux phalanges, plus massives que celles des autres orteils.' : 'Les orteils II à V ont chacun trois phalanges.'}`,
        fonction: type === 'distal' && hallux ? 'Dernier appui du pied au sol en fin de pas : le long fléchisseur de l’hallux, qui s’y attache, donne la poussée finale.' : 'Participe à l’appui de l’avant-pied et à l’agrippement du sol pendant la propulsion.',
        clinique: type === 'proximal' && n === 'fifth' ? 'Les fractures des phalanges du cinquième orteil sont fréquentes, par choc contre un meuble.' : hallux && type === 'proximal' ? 'Dans l’hallux valgus, cette phalange dévie vers les autres orteils tandis que le premier métatarsien s’écarte.' : undefined,
        wiki: 'Phalange (anatomie)',
      };
    }
  }
  return out;
}

export const OS = {
  femur: {
    nom: 'Fémur (extrémité inférieure)', latin: 'Femur', ordre: 1,
    description: 'Os de la cuisse, le plus long du corps. Seule son extrémité inférieure figure ici : les deux condyles, médial et latéral, séparés en arrière par la fosse intercondylaire et réunis en avant par la surface patellaire, où glisse la patella.',
    fonction: 'Transmet le poids du corps au tibia. Pendant la flexion du genou, les condyles roulent et glissent à la fois sur les plateaux du tibia.',
    rapports: 'S’articule avec le tibia et avec la patella. Les épicondyles, de chaque côté, donnent attache aux ligaments collatéraux ; les ligaments croisés se fixent dans la fosse intercondylaire. Au-dessus des condyles naissent les deux chefs du gastrocnémien et le muscle plantaire. L’artère et la veine poplitées passent juste en arrière.',
    clinique: 'Fractures de l’extrémité inférieure du fémur, chez le sujet âgé ou après un traumatisme violent. Siège de l’arthrose du genou, entre fémur et tibia comme entre fémur et patella.',
    wiki: 'Fémur',
  },
  patella: {
    nom: 'Patella (rotule)', latin: 'Patella', alias: ['rotule'], ordre: 2,
    description: 'Le plus gros os sésamoïde du corps, pris dans le tendon du quadriceps, à l’avant du genou. Triangulaire, pointe en bas ; sa face postérieure, couverte d’un cartilage épais, glisse sur le fémur.',
    fonction: 'Éloigne le tendon du quadriceps de l’axe du genou et augmente ainsi la force d’extension. Protège l’avant de l’articulation.',
    rapports: 'Sa base reçoit le tendon quadricipital ; de sa pointe part le ligament patellaire, jusqu’à la tubérosité du tibia. Les rétinaculums patellaires l’amarrent de chaque côté. En avant, la bourse prépatellaire la sépare de la peau ; en arrière et en bas se trouve le corps adipeux infrapatellaire.',
    clinique: 'Syndrome fémoro-patellaire, cause fréquente de douleur à l’avant du genou. Luxation de la patella, presque toujours vers l’extérieur. Fractures par choc direct.',
    wiki: 'Patella',
  },
  tibia: {
    nom: 'Tibia', latin: 'Tibia', ordre: 3,
    description: 'Os médial de la jambe, le seul à porter le poids du corps du genou à la cheville. En haut, il s’élargit en deux plateaux et porte en avant la tubérosité tibiale. Son corps, triangulaire, présente un bord antérieur tranchant (la crête tibiale) et une face médiale située directement sous la peau. En bas, il forme la malléole médiale.',
    fonction: 'Porte le poids du corps. Offre de larges surfaces d’attache aux muscles de la jambe.',
    rapports: 'Fémur en haut, talus en bas, fibula en dehors, à laquelle l’unissent deux articulations et la membrane interosseuse. Le tibial antérieur s’attache sur sa face latérale ; le poplité, le soléaire, le long fléchisseur des orteils et le tibial postérieur sur sa face postérieure.',
    clinique: 'Fractures du corps du tibia, souvent ouvertes puisque l’os est sous la peau. Fractures des plateaux. Chez le coureur : syndrome de stress tibial médial (la « périostite ») et fractures de fatigue. Maladie d’Osgood-Schlatter à la tubérosité, chez l’adolescent.',
    wiki: 'Tibia',
  },
  fibula: {
    nom: 'Fibula (péroné)', latin: 'Fibula', alias: ['péroné', 'perone'], ordre: 4,
    description: 'Os latéral de la jambe, long et grêle. Sa tête, en haut, s’articule avec le tibia sous le plateau latéral ; son extrémité inférieure forme la malléole latérale, qui descend plus bas que la malléole médiale.',
    fonction: 'Ne porte qu’une faible part du poids. Sert surtout d’attache aux muscles et forme le côté latéral de la pince qui enserre le talus.',
    rapports: 'Le nerf fibulaire commun contourne son col, juste sous la peau. Le biceps fémoral et le ligament collatéral fibulaire s’attachent sur sa tête ; les muscles fibulaires sur sa face latérale ; le soléaire, le tibial postérieur et le long fléchisseur de l’hallux en arrière ; les extenseurs en avant.',
    clinique: 'Fractures de la malléole latérale, isolées ou associées à une fracture de la malléole médiale. Une fracture du col peut léser le nerf fibulaire commun et donner un pied tombant. Fracture de Maisonneuve : fibula haute et rupture de la syndesmose.',
    wiki: 'Fibula',
  },
  talus: {
    nom: 'Talus (astragale)', latin: 'Talus', alias: ['astragale'], ordre: 5,
    description: 'Os du tarse placé entre la jambe et le calcanéus. Son corps porte la trochlée, dôme qui s’emboîte dans la pince formée par le tibia et la fibula ; son col se prolonge par une tête articulée avec l’os naviculaire. Aucun muscle ne s’y attache.',
    fonction: 'Transmet le poids de la jambe au pied. Pièce centrale de trois articulations : celle de la cheville, la subtalaire et la talo-naviculaire.',
    rapports: 'Maintenu par les ligaments collatéraux de la cheville. Posé sur le calcanéus, dont le sépare en avant le sinus du tarse. Le tendon du long fléchisseur de l’hallux glisse dans un sillon de son bord postérieur.',
    clinique: 'Fractures du col du talus, graves parce que la vascularisation de l’os est fragile et expose à la nécrose. Lésions ostéochondrales du dôme après une entorse.',
    wiki: 'Talus',
  },
  calcaneus: {
    nom: 'Calcanéus', latin: 'Calcaneus', alias: ['calcanéum', 'os du talon'], ordre: 6,
    description: 'Le plus volumineux des os du tarse : il forme le talon. Sa tubérosité postérieure reçoit le tendon calcanéen. Une saillie de sa face médiale, le sustentaculum tali, soutient le talus.',
    fonction: 'Premier point d’appui du pied au sol pendant la marche. Bras de levier du triceps sural.',
    rapports: 'Talus au-dessus, cuboïde en avant. L’aponévrose plantaire naît de sa tubérosité. Du côté médial passent les tendons fléchisseurs, les vaisseaux tibiaux postérieurs et le nerf tibial ; du côté latéral, les tendons fibulaires.',
    clinique: 'Fractures par chute d’un lieu élevé. Douleurs sous le talon liées à l’aponévrose plantaire. Maladie de Sever chez l’enfant sportif. Saillie postéro-supérieure dite de Haglund.',
    wiki: 'Calcanéus',
  },
  'navicular-bone': {
    nom: 'Os naviculaire', latin: 'Os naviculare', alias: ['scaphoïde tarsien'], ordre: 10,
    description: 'Os du bord médial du pied, placé entre la tête du talus et les trois cunéiformes. Sa tubérosité médiale, palpable, reçoit l’essentiel du tendon du tibial postérieur.',
    fonction: 'Clé de voûte de l’arche longitudinale médiale du pied.',
    clinique: 'Fracture de fatigue chez le sportif, de diagnostic souvent tardif. Un os naviculaire accessoire, variante fréquente, peut devenir douloureux.',
    wiki: 'Os naviculaire',
  },
  'cuboid-bone': {
    nom: 'Os cuboïde', latin: 'Os cuboideum', ordre: 11,
    description: 'Os latéral du tarse, entre le calcanéus et les quatrième et cinquième métatarsiens. Sa face plantaire est creusée d’un sillon où glisse le tendon du long fibulaire.',
    fonction: 'Pilier de la colonne latérale du pied, celle qui repose au sol.',
    wiki: 'Os cuboïde',
  },
  'medial-cuneiform-bone': {
    nom: 'Os cunéiforme médial', latin: 'Os cuneiforme mediale', ordre: 12,
    description: 'Le plus grand des trois cunéiformes, os en forme de coin placés entre le naviculaire et les trois premiers métatarsiens. Il reçoit le tendon du tibial antérieur et une partie de celui du long fibulaire.',
    fonction: 'Avec les deux autres cunéiformes et le cuboïde, forme l’arche transversale du pied.',
    wiki: 'Os cunéiforme médial',
  },
  'intermediate-cuneiform-bone': {
    nom: 'Os cunéiforme intermédiaire', latin: 'Os cuneiforme intermedium', ordre: 13,
    description: 'Le plus petit des cunéiformes. Plus court que ses voisins, il laisse un logement où vient s’encastrer la base du deuxième métatarsien.',
    fonction: 'Cet encastrement verrouille l’articulation entre le tarse et les métatarsiens, dite de Lisfranc.',
    wiki: 'Os cunéiforme intermédiaire',
  },
  'lateral-cuneiform-bone': {
    nom: 'Os cunéiforme latéral', latin: 'Os cuneiforme laterale', ordre: 14,
    description: 'Cunéiforme placé entre l’intermédiaire et le cuboïde ; il s’articule en avant avec le troisième métatarsien.',
    fonction: 'Sommet de l’arche transversale du pied.',
    wiki: 'Os cunéiforme latéral',
  },
  'first-metatarsal-bone': {
    nom: 'Premier métatarsien', latin: 'Os metatarsi I', ordre: 20,
    description: 'Le plus court et le plus massif des cinq métatarsiens, os longs de l’avant-pied. Sa tête repose sur deux os sésamoïdes.',
    fonction: 'Supporte une grande part de l’appui pendant la propulsion.',
    clinique: 'Dans l’hallux valgus, il s’écarte en dedans et sa tête fait saillie au bord du pied : c’est l’« oignon ».',
    wiki: 'Métatarse',
  },
  'second-metatarsal-bone': {
    nom: 'Deuxième métatarsien', latin: 'Os metatarsi II', ordre: 21,
    description: 'Le plus long des métatarsiens. Sa base est encastrée entre les cunéiformes, ce qui le rend peu mobile.',
    fonction: 'Axe du pied, autour duquel s’écartent et se rapprochent les orteils.',
    clinique: 'Siège classique des fractures de fatigue de l’avant-pied, dites fractures de marche.',
    wiki: 'Métatarse',
  },
  'third-metatarsal-bone': {
    nom: 'Troisième métatarsien', latin: 'Os metatarsi III', ordre: 22,
    description: 'Métatarsien articulé en arrière avec le cunéiforme latéral.',
    fonction: 'Participe à l’appui de l’avant-pied.',
    clinique: 'Peut lui aussi être le siège d’une fracture de fatigue.',
    wiki: 'Métatarse',
  },
  'fourth-metatarsal-bone': {
    nom: 'Quatrième métatarsien', latin: 'Os metatarsi IV', ordre: 23,
    description: 'Métatarsien articulé en arrière avec le cuboïde. Avec le cinquième, il forme la colonne latérale, la plus mobile, de l’avant-pied.',
    fonction: 'Participe à l’appui de l’avant-pied.',
    wiki: 'Métatarse',
  },
  'fifth-metatarsal-bone': {
    nom: 'Cinquième métatarsien', latin: 'Os metatarsi V', ordre: 24,
    description: 'Métatarsien du bord latéral du pied. Sa base porte une tubérosité saillante, palpable, où s’attache le tendon du court fibulaire.',
    fonction: 'Appui latéral de l’avant-pied.',
    clinique: 'Lors d’une entorse de cheville, la traction du court fibulaire peut arracher la tubérosité. La fracture de Jones, un peu plus en avant, consolide plus difficilement.',
    wiki: 'Métatarse',
  },
  'sesamoid-bones-of-foot': {
    nom: 'Os sésamoïdes de l’hallux', latin: 'Ossa sesamoidea pedis', ordre: 30,
    description: 'Deux petits os inclus dans les tendons du court fléchisseur de l’hallux, sous la tête du premier métatarsien.',
    fonction: 'Jouent le rôle de poulie, répartissent l’appui et protègent le tendon du long fléchisseur de l’hallux, qui passe entre eux.',
    clinique: 'Sésamoïdite et fractures de fatigue, chez les danseurs et les coureurs.',
    wiki: 'Os sésamoïde',
  },
  ...phalanges(),
};
