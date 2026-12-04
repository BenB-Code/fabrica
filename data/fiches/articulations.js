// Fiches : ligaments, ménisques, capsules et membranes.

const DELTOIDE = 'Le ligament collatéral médial de la cheville, dit deltoïde, s’étale en éventail sous la malléole médiale. Il s’oppose au renversement du pied en dehors.';
const DELTOIDE_CLINIQUE = 'Bien plus résistant que les ligaments latéraux, il est rarement lésé seul : sa rupture accompagne plutôt une fracture de la malléole latérale ou une atteinte de la syndesmose.';
const RACINE = 'Dénomination propre au modèle source ; les ouvrages parlent plus souvent de racine ou de frein du ménisque.';

export const ARTICULATIONS = {
  // ---------------------------------------------------------------------- genou
  'anterior-cruciate-ligament': {
    nom: 'Ligament croisé antérieur', latin: 'Ligamentum cruciatum anterius', alias: ['LCA'], ordre: 1,
    description: 'Ligament situé au centre du genou. Il part de l’avant du plateau tibial, entre les deux ménisques, et monte obliquement vers l’arrière pour s’attacher sur le condyle latéral du fémur, du côté de la fosse intercondylaire.',
    fonction: 'Empêche le tibia de glisser vers l’avant sous le fémur. Limite la rotation de la jambe en dedans et l’hyperextension.',
    rapports: 'Croise le ligament croisé postérieur, d’où son nom. Logé dans la fosse intercondylaire du fémur.',
    clinique: 'Rupture fréquente dans les sports de pivot (ski, football, handball) : craquement, genou qui gonfle en quelques heures, puis sensation de dérobement. Le ligament ne cicatrise pas spontanément.',
    wiki: 'Ligament croisé antérieur',
  },
  'posterior-cruciate-ligament': {
    nom: 'Ligament croisé postérieur', latin: 'Ligamentum cruciatum posterius', alias: ['LCP'], ordre: 2,
    description: 'Ligament central du genou, plus épais et plus résistant que le croisé antérieur. Il part de l’arrière du plateau tibial et monte vers l’avant pour s’attacher sur le condyle médial du fémur, du côté de la fosse intercondylaire.',
    fonction: 'Empêche le tibia de reculer sous le fémur, surtout quand le genou est fléchi.',
    clinique: 'Rupture par choc direct sur le haut du tibia, genou fléchi : accident dit du tableau de bord, ou chute sur le genou.',
    wiki: 'Ligament croisé postérieur',
  },
  'medial-meniscus': {
    nom: 'Ménisque médial', latin: 'Meniscus medialis', alias: ['ménisque interne'], ordre: 3,
    description: 'Croissant de fibrocartilage en forme de C, posé sur le plateau médial du tibia. Plus large en arrière qu’en avant, il est solidement fixé à la capsule et au ligament collatéral tibial.',
    fonction: 'Adapte la surface plane du tibia au condyle arrondi du fémur, répartit les pressions, amortit et stabilise.',
    clinique: 'Lésé plus souvent que le ménisque latéral, parce qu’il est moins mobile. Fissure par torsion chez le sujet jeune, usure progressive ensuite : douleur de l’interligne médial, épanchement, parfois blocage.',
    wiki: 'Ménisque (anatomie)',
  },
  'lateral-meniscus': {
    nom: 'Ménisque latéral', latin: 'Meniscus lateralis', alias: ['ménisque externe'], ordre: 4,
    description: 'Anneau de fibrocartilage presque fermé, posé sur le plateau latéral du tibia. Plus mobile que le ménisque médial : le tendon du muscle poplité le sépare du ligament collatéral fibulaire.',
    fonction: 'Répartit les pressions du compartiment latéral, qui en dépend beaucoup.',
    clinique: 'Souvent lésé en même temps que le ligament croisé antérieur. Une forme en disque complet, dite ménisque discoïde, existe chez certaines personnes.',
    wiki: 'Ménisque (anatomie)',
  },
  'superficial-part-of-tibial-collateral-ligament': {
    nom: 'Ligament collatéral tibial, partie superficielle', latin: 'Ligamentum collaterale tibiale, pars superficialis', alias: ['ligament latéral interne', 'LLI', 'LCM', 'ligament collatéral médial'], ordre: 5,
    description: 'Large bande plate tendue de l’épicondyle médial du fémur à la face médiale du tibia, où elle descend plusieurs centimètres sous l’interligne.',
    fonction: 'Empêche le genou de s’ouvrir en dedans (valgus) et limite la rotation de la jambe en dehors.',
    rapports: 'Son attache basse est recouverte par les tendons de la patte d’oie, dont la sépare une bourse.',
    clinique: 'Son entorse est la plus fréquente des entorses du genou, par choc sur la face latérale ou torsion. Elle cicatrise généralement bien sans opération.',
    wiki: 'Ligament collatéral tibial',
  },
  'deep-part-of-tibial-collateral-ligament': {
    nom: 'Ligament collatéral tibial, partie profonde', latin: 'Ligamentum collaterale tibiale, pars profunda', ordre: 6,
    description: 'Épaississement court de la capsule, sous la partie superficielle. Il relie le fémur et le tibia au bord du ménisque médial, auquel il adhère.',
    fonction: 'Amarre le ménisque médial.',
    clinique: 'Cette adhérence explique qu’une entorse grave du côté médial puisse s’accompagner d’une lésion du ménisque.',
    wiki: 'Ligament collatéral tibial',
  },
  'fibular-collateral-ligament': {
    nom: 'Ligament collatéral fibulaire', latin: 'Ligamentum collaterale fibulare', alias: ['ligament latéral externe', 'LLE', 'LCL', 'ligament collatéral latéral'], ordre: 7,
    description: 'Cordon arrondi tendu de l’épicondyle latéral du fémur à la tête de la fibula. Contrairement au ligament médial, il est indépendant de la capsule et du ménisque.',
    fonction: 'Empêche le genou de s’ouvrir en dehors (varus).',
    rapports: 'Le tendon du biceps fémoral l’entoure à son attache basse. Le tendon du poplité passe sous lui.',
    clinique: 'Rarement lésé seul : sa rupture s’inscrit plutôt dans un traumatisme sévère de l’angle postéro-latéral du genou.',
    wiki: 'Ligament collatéral fibulaire',
  },
  'transverse-ligament-of-knee': {
    nom: 'Ligament transverse du genou', latin: 'Ligamentum transversum genus', ordre: 8,
    description: 'Fine bandelette qui relie en avant les cornes antérieures des deux ménisques.',
    fonction: 'Solidarise les deux ménisques pendant les mouvements du genou.',
    incertain: 'Ligament inconstant.',
  },
  'popliteofibular-ligament': {
    nom: 'Ligament poplitéo-fibulaire', latin: 'Ligamentum popliteofibulare', ordre: 9,
    description: 'Court ligament qui relie le tendon du muscle poplité à la tête de la fibula.',
    fonction: 'Élément de l’angle postéro-latéral du genou : s’oppose à la rotation de la jambe en dehors.',
  },
  'arcuate-popliteal-ligament': {
    nom: 'Ligament poplité arqué', latin: 'Ligamentum popliteum arcuatum', ordre: 10,
    description: 'Épaississement de la capsule à l’arrière et en dehors du genou. Parti de la tête de la fibula, il enjambe le tendon du poplité avant de se perdre dans la capsule postérieure.',
    fonction: 'Renforce l’angle postéro-latéral du genou.',
  },
  'oblique-popliteal-ligament': {
    nom: 'Ligament poplité oblique', latin: 'Ligamentum popliteum obliquum', ordre: 11,
    description: 'Expansion du tendon du semi-membraneux, qui remonte en diagonale à l’arrière du genou vers le condyle latéral du fémur.',
    fonction: 'Renforce la capsule postérieure et freine l’hyperextension.',
  },
  'anterior-meniscotibial-ligament-medial-meniscus': {
    nom: 'Ligament ménisco-tibial antérieur du ménisque médial', latin: 'Ligamentum meniscotibiale anterius', ordre: 12,
    description: 'Attache de la corne antérieure du ménisque médial sur le plateau tibial, en avant du ligament croisé antérieur.',
    fonction: 'Ancre le ménisque. Sans ses attaches, le ménisque s’écarte sous la charge et ne répartit plus les pressions.',
    incertain: RACINE,
  },
  'posterior-meniscotibial-ligament-medial-meniscus': {
    nom: 'Ligament ménisco-tibial postérieur du ménisque médial', latin: 'Ligamentum meniscotibiale posterius', ordre: 13,
    description: 'Attache de la corne postérieure du ménisque médial sur le plateau tibial, en avant du ligament croisé postérieur.',
    fonction: 'Ancre le ménisque à l’arrière.',
    clinique: 'Sa désinsertion, observée surtout après cinquante ans, prive le ménisque de son rôle d’amortisseur et accélère l’usure du cartilage.',
    incertain: RACINE,
  },
  'anterior-meniscotibial-ligament-lateral-meniscus': {
    nom: 'Ligament ménisco-tibial antérieur du ménisque latéral', latin: 'Ligamentum meniscotibiale anterius', ordre: 14,
    description: 'Attache de la corne antérieure du ménisque latéral sur le plateau tibial, tout près du ligament croisé antérieur.',
    fonction: 'Ancre le ménisque à l’avant.',
    incertain: RACINE,
  },
  'posterior-meniscotibial-ligament-lateral-meniscus': {
    nom: 'Ligament ménisco-tibial postérieur du ménisque latéral', latin: 'Ligamentum meniscotibiale posterius', ordre: 15,
    description: 'Attache de la corne postérieure du ménisque latéral sur le plateau tibial.',
    fonction: 'Ancre le ménisque à l’arrière.',
    clinique: 'Sa désinsertion accompagne souvent une rupture du ligament croisé antérieur.',
    incertain: RACINE,
  },
  'meniscopatellar-ligament': {
    nom: 'Ligament ménisco-patellaire', latin: 'Ligamentum meniscopatellare', ordre: 16,
    description: 'Épaississements de la capsule tendus des bords de la patella au bord antérieur des ménisques.',
    fonction: 'Tirent les ménisques vers l’avant quand le genou s’étend.',
    incertain: 'Structure décrite de façon variable d’un ouvrage à l’autre.',
  },
  'articular-capsule-of-knee-joint': {
    nom: 'Capsule articulaire du genou', latin: 'Capsula articularis genus', ordre: 17,
    description: 'Manchon fibreux qui ferme l’articulation, du fémur au tibia. Interrompue en avant par la patella, elle est tapissée à l’intérieur par la membrane synoviale, qui sécrète le liquide de l’articulation.',
    fonction: 'Maintient les os en contact et retient le liquide synovial.',
    rapports: 'Renforcée par les ligaments collatéraux et, en arrière, par les ligaments poplités. Au-dessus de la patella, la synoviale forme la bourse suprapatellaire.',
    clinique: 'Un genou qui gonfle traduit une accumulation de liquide dans cette cavité : épanchement de synovie ou de sang.',
    wiki: 'Genou',
  },
  'infrapatellar-fat-pad': {
    nom: 'Corps adipeux infrapatellaire', latin: 'Corpus adiposum infrapatellare', alias: ['graisse de Hoffa', 'corps adipeux de Hoffa'], ordre: 18,
    description: 'Coussin de graisse logé derrière le ligament patellaire, dans la capsule mais hors de la membrane synoviale.',
    fonction: 'Comble l’espace à l’avant du genou et se déforme pour suivre les mouvements.',
    clinique: 'Très innervé, il peut être pincé et s’enflammer : c’est une cause de douleur sous la patella.',
  },
  // ------------------------------------------------------- tibia et fibula
  'articular-capsule-of-superior-tibiofibular-joint': {
    nom: 'Capsule de l’articulation tibio-fibulaire supérieure', latin: 'Capsula articularis (articulatio tibiofibularis)', ordre: 20,
    description: 'Enveloppe de la petite articulation plane qui unit la tête de la fibula au tibia, sous le plateau latéral.',
    fonction: 'Autorise de légers glissements de la fibula, qui accompagnent les mouvements de la cheville.',
    incertain: 'Cette articulation communique avec celle du genou chez une minorité de personnes.',
  },
  'anterior-ligament-of-fibular-head': {
    nom: 'Ligament antérieur de la tête de la fibula', latin: 'Ligamentum capitis fibulae anterius', ordre: 21,
    description: 'Bandelettes qui renforcent en avant l’articulation tibio-fibulaire supérieure.',
    fonction: 'Maintient la tête de la fibula contre le tibia.',
  },
  'posterior-ligament-of-fibular-head': {
    nom: 'Ligament postérieur de la tête de la fibula', latin: 'Ligamentum capitis fibulae posterius', ordre: 22,
    description: 'Bandelette qui renforce en arrière l’articulation tibio-fibulaire supérieure. Le tendon du poplité la recouvre.',
    fonction: 'Maintient la tête de la fibula contre le tibia.',
  },
  'interosseous-membrane-of-leg': {
    nom: 'Membrane interosseuse de la jambe', latin: 'Membrana interossea cruris', ordre: 23,
    description: 'Lame fibreuse tendue entre le tibia et la fibula sur toute leur hauteur.',
    fonction: 'Unit les deux os, sépare la loge antérieure de la loge postérieure et sert d’attache aux muscles profonds.',
    rapports: 'L’artère tibiale antérieure la franchit par un orifice situé à sa partie haute. Le tibial antérieur et les extenseurs s’y attachent en avant, le tibial postérieur en arrière.',
    clinique: 'Elle se déchire dans les traumatismes graves de la syndesmose.',
    wiki: 'Membrane interosseuse de la jambe',
  },
  'anterior-tibiofibular-ligament': {
    nom: 'Ligament tibio-fibulaire antérieur', latin: 'Ligamentum tibiofibulare anterius', alias: ['syndesmose'], ordre: 24,
    description: 'Bande oblique tendue du tibia à la malléole latérale, à l’avant de la cheville. C’est le principal ligament de la syndesmose, l’union fibreuse du bas du tibia et de la fibula.',
    fonction: 'Garde la pince des deux malléoles serrée autour du talus.',
    clinique: 'Lésé dans l’entorse dite haute de la cheville, quand le pied tourne en dehors. Elle est plus longue à guérir que l’entorse latérale habituelle.',
    wiki: 'Syndesmose tibio-fibulaire',
  },
  'posterior-tibiofibular-ligament': {
    nom: 'Ligament tibio-fibulaire postérieur', latin: 'Ligamentum tibiofibulare posterius', ordre: 25,
    description: 'Pendant postérieur du précédent, plus épais, tendu de l’arrière du tibia à la malléole latérale.',
    fonction: 'Garde la pince malléolaire serrée en arrière.',
    wiki: 'Syndesmose tibio-fibulaire',
  },
  'transverse-tibiofibular-ligament': {
    nom: 'Ligament tibio-fibulaire transverse', latin: 'Ligamentum tibiofibulare transversum', ordre: 26,
    description: 'Faisceau profond et bas du ligament tibio-fibulaire postérieur. Il dépasse sous le bord du tibia.',
    fonction: 'Approfondit en arrière le logement du talus, à la manière d’un bourrelet.',
  },
  // -------------------------------------------------------------------- cheville
  'anterior-talofibular-ligament': {
    nom: 'Ligament talo-fibulaire antérieur', latin: 'Ligamentum talofibulare anterius', alias: ['LTFA', 'faisceau antérieur du ligament latéral externe', 'entorse'], ordre: 30,
    description: 'Faisceau antérieur du ligament collatéral latéral de la cheville. Plat et mince, il va du bord antérieur de la malléole latérale au col du talus.',
    fonction: 'Retient le talus quand le pied part en dedans, pointe vers le bas.',
    rapports: 'Il fait corps avec la capsule de la cheville.',
    clinique: 'C’est le ligament le plus souvent blessé du corps : il cède le premier quand le pied « tourne » en dedans. La douleur et le gonflement siègent en avant et sous la malléole latérale.',
    wiki: 'Ligament talo-fibulaire antérieur',
  },
  'calcaneofibular-ligament': {
    nom: 'Ligament calcanéo-fibulaire', latin: 'Ligamentum calcaneofibulare', alias: ['LCF', 'faisceau moyen du ligament latéral externe'], ordre: 31,
    description: 'Faisceau moyen du ligament collatéral latéral : cordon tendu de la pointe de la malléole latérale à la face latérale du calcanéus, oblique vers le bas et l’arrière.',
    fonction: 'Stabilise à la fois la cheville et l’articulation située sous le talus.',
    rapports: 'Les tendons fibulaires le croisent en surface.',
    clinique: 'Atteint dans les entorses moyennes et graves, après le talo-fibulaire antérieur.',
    wiki: 'Ligament calcanéo-fibulaire',
  },
  'posterior-talofibular-ligament': {
    nom: 'Ligament talo-fibulaire postérieur', latin: 'Ligamentum talofibulare posterius', ordre: 32,
    description: 'Faisceau postérieur du ligament collatéral latéral, le plus solide des trois. Presque horizontal, il va de la malléole latérale à l’arrière du talus.',
    fonction: 'Empêche le talus de reculer et de tourner.',
    clinique: 'Rarement rompu, sauf luxation de la cheville.',
    wiki: 'Ligament talo-fibulaire postérieur',
  },
  'tibionavicular-ligament': {
    nom: 'Ligament tibio-naviculaire', latin: 'Pars tibionavicularis ligamenti collateralis medialis', alias: ['ligament deltoïde', 'ligament latéral interne'], ordre: 33,
    description: `Faisceau superficiel et antérieur du ligament collatéral médial : de la malléole médiale à l’os naviculaire. ${DELTOIDE}`,
    clinique: DELTOIDE_CLINIQUE,
    modele: 'Le faisceau tibio-talaire antérieur du même ligament n’est pas représenté.',
  },
  'tibiocalcaneal-ligament': {
    nom: 'Ligament tibio-calcanéen', latin: 'Pars tibiocalcanea ligamenti collateralis medialis', alias: ['ligament deltoïde'], ordre: 34,
    description: `Faisceau superficiel moyen du ligament collatéral médial : de la pointe de la malléole médiale au sustentaculum tali du calcanéus. ${DELTOIDE}`,
    clinique: DELTOIDE_CLINIQUE,
  },
  'posterior-tibiotalar-ligament': {
    nom: 'Ligament tibio-talaire postérieur', latin: 'Pars tibiotalaris posterior ligamenti collateralis medialis', alias: ['ligament deltoïde'], ordre: 35,
    description: `Faisceau profond et postérieur du ligament collatéral médial, le plus épais : de la malléole médiale à l’arrière du talus. ${DELTOIDE}`,
    clinique: DELTOIDE_CLINIQUE,
  },
  // ------------------------------------------------------------------ arrière-pied
  'talocalcaneal-interosseous-ligament': {
    nom: 'Ligament talo-calcanéen interosseux', latin: 'Ligamentum talocalcaneum interosseum', alias: ['ligament en haie', 'sinus du tarse'], ordre: 40,
    description: 'Ligament épais qui occupe le sinus du tarse, tunnel creusé entre le talus et le calcanéus.',
    fonction: 'Principal lien entre le talus et le calcanéus : il guide les mouvements de l’articulation subtalaire.',
    clinique: 'Après une entorse, une douleur persistante en avant de la malléole latérale peut venir de cette région.',
  },
  'lateral-talocalcaneal-ligament': {
    nom: 'Ligament talo-calcanéen latéral', latin: 'Ligamentum talocalcaneum laterale', ordre: 41,
    description: 'Petite bandelette tendue du talus au calcanéus sur le côté latéral, sous le ligament calcanéo-fibulaire.',
    fonction: 'Renforce l’articulation subtalaire en dehors.',
  },
  'medial-talocalcaneal-ligament': {
    nom: 'Ligament talo-calcanéen médial', latin: 'Ligamentum talocalcaneum mediale', ordre: 42,
    description: 'Bandelette tendue de l’arrière du talus au sustentaculum tali du calcanéus.',
    fonction: 'Renforce l’articulation subtalaire en dedans.',
  },
  'posterior-talocalcaneal-ligament': {
    nom: 'Ligament talo-calcanéen postérieur', latin: 'Ligamentum talocalcaneum posterius', ordre: 43,
    description: 'Bandelette courte tendue de l’arrière du talus à la face supérieure du calcanéus.',
    fonction: 'Renforce l’articulation subtalaire en arrière.',
  },
  'anterior-talocalcaneal-ligament': {
    nom: 'Ligament talo-calcanéen antérieur', latin: 'Ligamentum talocalcaneum anterius', ordre: 44,
    description: 'Bandelette tendue du col du talus au calcanéus, à l’entrée du sinus du tarse.',
    fonction: 'Renforce l’articulation subtalaire en avant.',
    incertain: 'Présent dans le modèle source ; tous les ouvrages ne le distinguent pas du ligament interosseux.',
  },
  'plantar-calcaneonavicular-ligament': {
    nom: 'Ligament calcanéo-naviculaire plantaire', latin: 'Ligamentum calcaneonaviculare plantare', alias: ['ligament glénoïdien', 'spring ligament'], ordre: 45,
    description: 'Ligament épais tendu du sustentaculum tali du calcanéus à l’os naviculaire. Il passe sous la tête du talus, qu’il porte comme un hamac.',
    fonction: 'Soutien passif essentiel de l’arche longitudinale médiale.',
    rapports: 'Le tendon du tibial postérieur passe juste en dessous et le renforce.',
    clinique: 'Sa distension accompagne l’affaissement de l’arche dans le pied plat acquis de l’adulte.',
  },
  'calcaneonavicular-ligament': {
    nom: 'Ligament calcanéo-naviculaire', latin: 'Ligamentum calcaneonaviculare', alias: ['ligament bifurqué', 'ligament en Y de Chopart'], ordre: 46,
    description: 'Branche médiale du ligament bifurqué, qui naît de l’avant du calcanéus et se divise en Y. Elle rejoint l’os naviculaire.',
    fonction: 'Tient ensemble les deux moitiés de l’articulation transverse du tarse.',
    clinique: 'Son entorse, ou l’arrachement de son attache sur le calcanéus, peut être confondue avec une entorse de la cheville.',
  },
  'calcaneocuboid-ligament': {
    nom: 'Ligament calcanéo-cuboïdien', latin: 'Ligamentum calcaneocuboideum', alias: ['ligament bifurqué'], ordre: 47,
    description: 'Branche latérale du ligament bifurqué : de l’avant du calcanéus à l’os cuboïde.',
    fonction: 'Unit le calcanéus au cuboïde sur le dos du pied.',
  },
  'talonavicular-ligament': {
    nom: 'Ligament talo-naviculaire', latin: 'Ligamentum talonaviculare', ordre: 48,
    description: 'Bande large et mince tendue du col du talus à l’os naviculaire, sur le dos du pied.',
    fonction: 'Ferme en haut l’articulation entre le talus et le naviculaire.',
  },
  'long-plantar-ligament': {
    nom: 'Ligament plantaire long', latin: 'Ligamentum plantare longum', alias: ['grand ligament plantaire'], ordre: 49,
    description: 'Le plus long ligament du pied : de la face inférieure du calcanéus au cuboïde et aux bases des métatarsiens moyens.',
    fonction: 'Soutient l’arche longitudinale latérale. Il ferme en tunnel le sillon du cuboïde où glisse le tendon du long fibulaire.',
  },
  'plantar-calcaneocuboid-ligament': {
    nom: 'Ligament calcanéo-cuboïdien plantaire', latin: 'Ligamentum calcaneocuboideum plantare', alias: ['ligament plantaire court'], ordre: 50,
    description: 'Ligament court et large, situé sous le ligament plantaire long : de l’avant du calcanéus au cuboïde.',
    fonction: 'Soutient l’arche latérale du pied.',
  },
};
