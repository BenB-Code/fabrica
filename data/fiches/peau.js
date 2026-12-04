// Fiches : régions de la peau.
//
// Ces fiches servent aussi au mode « Localiser une douleur » : `rapports` décrit
// ce qui passe sous la peau de la région, de la surface vers la profondeur, et
// `clinique` rappelle les affections classiquement décrites à cet endroit. Ce
// sont des repères pédagogiques, pas des hypothèses de diagnostic.

export const PEAU = {
  // ---------------------------------------------------------------------- genou
  'anterior-region-of-knee': {
    nom: 'Région antérieure du genou', latin: 'Regio genus anterior', alias: ['devant du genou', 'rotule'], ordre: 1,
    description: 'Face avant du genou, centrée sur le relief de la patella.',
    rapports: 'Sous la peau : les bourses prépatellaires, puis la patella. Au-dessus d’elle, le tendon quadricipital ; au-dessous, le ligament patellaire jusqu’à la tubérosité du tibia. De chaque côté, les rétinaculums patellaires. Plus profondément, le corps adipeux infrapatellaire puis l’articulation. Le rameau infrapatellaire du nerf saphène croise la région.',
    clinique: 'Région des douleurs dites antérieures du genou : syndrome fémoro-patellaire, tendinopathie du ligament patellaire, bursite prépatellaire, et, chez l’adolescent, maladie d’Osgood-Schlatter.',
  },
  'posterior-region-of-knee': {
    nom: 'Région postérieure du genou', latin: 'Regio genus posterior', alias: ['creux du genou', 'creux poplité', 'jarret'], ordre: 2,
    description: 'Face arrière du genou, creusée par la fosse poplitée.',
    rapports: 'Sous le fascia poplité, dans la graisse du creux : le nerf tibial au milieu, puis la veine poplitée, puis l’artère poplitée contre l’articulation. Le nerf fibulaire commun longe le biceps fémoral en dehors. La petite veine saphène plonge dans le creux. Des ganglions lymphatiques s’y trouvent aussi ; ils ne figurent pas dans le modèle.',
    clinique: 'Une boule dans le creux du genou évoque le kyste poplité. Les tendons des muscles ischio-jambiers, du gastrocnémien et du poplité peuvent y être douloureux.',
  },
  'popliteal-fossa': {
    nom: 'Fosse poplitée', latin: 'Fossa poplitea', alias: ['creux poplité'], ordre: 3,
    description: 'Creux en forme de losange à l’arrière du genou. Il est bordé en haut par le biceps fémoral, en dehors, et par le semi-tendineux et le semi-membraneux, en dedans ; en bas, par les deux chefs du gastrocnémien.',
    rapports: 'C’est le lieu de passage, de la cuisse à la jambe, des vaisseaux poplités et des deux branches du nerf sciatique.',
    wiki: 'Creux poplité',
  },
  // ---------------------------------------------------------------------- jambe
  'anterior-region-of-leg': {
    nom: 'Région antérieure de la jambe', latin: 'Regio cruris anterior', alias: ['devant de la jambe', 'tibia'], ordre: 4,
    description: 'Face avant de la jambe, du genou à la cheville.',
    rapports: 'En dedans, la crête et la face médiale du tibia sont directement sous la peau, longées par la grande veine saphène et le nerf saphène. En dehors de la crête, sous le fascia crural : la loge antérieure (tibial antérieur, extenseurs, avec en profondeur l’artère tibiale antérieure et le nerf fibulaire profond), puis la loge latérale (muscles fibulaires, nerf fibulaire superficiel).',
    clinique: 'Chez le coureur, douleur du bord médial du tibia dans le syndrome de stress tibial médial, ou plus localisée dans la fracture de fatigue. Douleur de la loge antérieure à l’effort dans le syndrome de loge chronique.',
  },
  'posterior-region-of-leg': {
    nom: 'Région postérieure de la jambe', latin: 'Regio cruris posterior', alias: ['mollet', 'région surale'], ordre: 5,
    description: 'Face arrière de la jambe : le mollet.',
    rapports: 'Sous la peau, la petite veine saphène et le nerf sural. Puis le gastrocnémien, le tendon du muscle plantaire et le soléaire, qui se réunissent en bas dans le tendon calcanéen. En profondeur : le tibial postérieur et les deux longs fléchisseurs, avec les vaisseaux tibiaux postérieurs, le nerf tibial et l’artère fibulaire.',
    clinique: 'Déchirure musculaire, crampe. Un mollet douloureux, gonflé et chaud sans cause évidente doit faire rechercher sans attendre une thrombose veineuse.',
  },
  // -------------------------------------------------------------------- cheville
  'anterior-region-of-ankle': {
    nom: 'Région antérieure de la cheville', latin: 'Regio talocruralis anterior', alias: ['cou-de-pied'], ordre: 6,
    description: 'Face avant de la cheville, entre les deux malléoles.',
    rapports: 'Sous les rétinaculums des extenseurs passent, de dedans en dehors : le tendon du tibial antérieur, celui du long extenseur de l’hallux, l’artère tibiale antérieure avec le nerf fibulaire profond, puis les tendons du long extenseur des orteils et du troisième fibulaire. En surface cheminent les branches du nerf fibulaire superficiel.',
    clinique: 'Tendinopathie du tibial antérieur ; pincement douloureux à l’avant de la cheville après des entorses répétées.',
  },
  'medial-malleolus': {
    nom: 'Région de la malléole médiale', latin: 'Regio malleolaris medialis', alias: ['malléole interne', 'cheville interne'], ordre: 7,
    description: 'Peau qui recouvre la malléole médiale, saillie du tibia sur le côté interne de la cheville.',
    rapports: 'L’os est directement sous la peau, dont le sépare une bourse. De sa pointe part en éventail le ligament collatéral médial. La grande veine saphène et le nerf saphène passent juste en avant.',
    clinique: 'Fractures de la malléole médiale ; entorses du plan médial, plus rares que celles du plan latéral.',
  },
  'lateral-malleolus': {
    nom: 'Région de la malléole latérale', latin: 'Regio malleolaris lateralis', alias: ['malléole externe', 'cheville externe', 'entorse'], ordre: 8,
    description: 'Peau qui recouvre la malléole latérale, saillie de la fibula sur le côté externe de la cheville. Elle est plus basse et plus en arrière que la malléole médiale.',
    rapports: 'L’os est directement sous la peau. Trois ligaments en partent : le talo-fibulaire antérieur vers l’avant, le calcanéo-fibulaire vers le bas, le talo-fibulaire postérieur vers l’arrière.',
    clinique: 'C’est là que siègent la douleur et le gonflement de l’entorse latérale de cheville, la plus fréquente des entorses. Une douleur sur l’os lui-même, après un traumatisme, fait rechercher une fracture.',
  },
  'lateral-retromalleolar-region': {
    nom: 'Région rétromalléolaire latérale', latin: 'Regio retromalleolaris lateralis', alias: ['derrière la malléole externe'], ordre: 9,
    description: 'Gouttière située entre la malléole latérale et le tendon calcanéen.',
    rapports: 'Les tendons du long et du court fibulaire y glissent dans leur gaine commune, maintenus par le rétinaculum supérieur des fibulaires. Sous la peau passent le nerf sural et la petite veine saphène.',
    clinique: 'Tendinopathie des fibulaires, ou tendons qui sautent en avant de la malléole.',
  },
  'medial-retromalleolar-region': {
    nom: 'Région rétromalléolaire médiale', latin: 'Regio retromalleolaris medialis', alias: ['derrière la malléole interne', 'canal tarsien'], ordre: 10,
    description: 'Gouttière située entre la malléole médiale et le tendon calcanéen. Elle correspond au canal tarsien.',
    rapports: 'Sous le rétinaculum des fléchisseurs passent, d’avant en arrière : le tendon du tibial postérieur, celui du long fléchisseur des orteils, l’artère et les veines tibiales postérieures, le nerf tibial, puis le tendon du long fléchisseur de l’hallux.',
    clinique: 'Tendinopathie du tibial postérieur ; compression du nerf tibial dans le canal tarsien. C’est aussi là que l’on prend le pouls tibial postérieur.',
  },
  // ------------------------------------------------------------------------ pied
  'heel-region': {
    nom: 'Région calcanéenne', latin: 'Regio calcanea', alias: ['talon'], ordre: 11,
    description: 'Le talon.',
    rapports: 'Sous une peau épaisse, un coussinet de graisse cloisonnée amortit l’appui sur la tubérosité du calcanéus. En arrière s’attache le tendon calcanéen, entre deux bourses. Sous l’os naît l’aponévrose plantaire.',
    clinique: 'Douleur sous le talon liée à l’aponévrose plantaire ; douleur à l’arrière liée à l’attache du tendon calcanéen ou à ses bourses. Chez l’enfant sportif, maladie de Sever.',
  },
  'dorsum-of-foot': {
    nom: 'Dos du pied', latin: 'Dorsum pedis', alias: ['dessus du pied'], ordre: 12,
    description: 'Face supérieure du pied.',
    rapports: 'La peau y est fine : on y voit l’arcade veineuse dorsale et les tendons extenseurs. Les nerfs cutanés dorsaux cheminent sous la peau. Plus profondément passe l’artère dorsale du pied. Le court extenseur des orteils, qui forme un relief en avant de la malléole latérale, ne figure pas dans le modèle.',
    clinique: 'Tendinopathie des extenseurs par laçage trop serré ; fracture de fatigue des métatarsiens.',
  },
  'metatarsal-region': {
    nom: 'Région métatarsienne', latin: 'Regio metatarsalis', alias: ['avant-pied'], ordre: 13,
    description: 'Partie du pied qui correspond aux cinq métatarsiens, entre le tarse et les orteils.',
    rapports: 'Les cinq métatarsiens, séparés par les muscles interosseux, absents du modèle ; les tendons extenseurs au-dessus, les tendons fléchisseurs au-dessous.',
    clinique: 'Douleurs d’appui sous les têtes des métatarsiens, dites métatarsalgies.',
  },
  'hallucial-eminence': {
    nom: 'Éminence de l’hallux', latin: 'Eminentia hallucis', alias: ['coussinet du gros orteil', 'oignon'], ordre: 14,
    description: 'Renflement de la plante situé sous la base du gros orteil.',
    rapports: 'Sous la peau : la tête du premier métatarsien et ses deux os sésamoïdes, entre lesquels glisse le tendon du long fléchisseur de l’hallux.',
    clinique: 'Douleur des sésamoïdes chez le danseur et le coureur. C’est l’articulation voisine qui se déforme dans l’hallux valgus.',
  },
  sole: {
    nom: 'Plante du pied', latin: 'Planta pedis', alias: ['dessous du pied'], ordre: 15,
    description: 'Face inférieure du pied, celle qui repose au sol.',
    rapports: 'Sous une peau épaisse et un coussin de graisse : l’aponévrose plantaire, puis les muscles courts du pied, absents du modèle, les nerfs et vaisseaux plantaires, les tendons des longs fléchisseurs et celui du long fibulaire.',
    clinique: 'Fasciite plantaire, surtout près du talon.',
  },
  'medial-part-of-longitudinal-arch-of-foot': {
    nom: 'Arche longitudinale médiale', latin: 'Arcus pedis longitudinalis, pars medialis', alias: ['voûte plantaire', 'arche interne'], ordre: 16,
    description: 'La plus haute des arches du pied, du talon au gros orteil. Elle est formée par le calcanéus, le talus, l’os naviculaire, les trois cunéiformes et les trois premiers métatarsiens.',
    rapports: 'Soutenue par le ligament calcanéo-naviculaire plantaire, l’aponévrose plantaire et le tendon du tibial postérieur.',
    clinique: 'Trop basse, elle donne le pied plat ; trop haute, le pied creux.',
    wiki: 'Voûte plantaire',
  },
  'lateral-part-of-longitudinal-arch-of-foot': {
    nom: 'Arche longitudinale latérale', latin: 'Arcus pedis longitudinalis, pars lateralis', alias: ['voûte plantaire', 'arche externe'], ordre: 17,
    description: 'Arche basse du bord externe du pied, formée par le calcanéus, le cuboïde et les deux derniers métatarsiens. Elle touche le sol en station debout.',
    rapports: 'Soutenue par le ligament plantaire long et par les tendons fibulaires.',
    wiki: 'Voûte plantaire',
  },
  'proximal-transverse-arch-of-foot': {
    nom: 'Arche transversale proximale du pied', latin: 'Arcus pedis transversus proximalis', alias: ['voûte plantaire'], ordre: 18,
    description: 'Arche tendue en travers du pied au niveau des cunéiformes et du cuboïde.',
    rapports: 'Le tendon du long fibulaire, qui traverse la plante en diagonale, la soutient.',
  },
  'distal-transverse-arch-of-foot': {
    nom: 'Arche transversale distale du pied', latin: 'Arcus pedis transversus distalis', alias: ['voûte plantaire', 'avant-pied'], ordre: 19,
    description: 'Arche tendue en travers de l’avant-pied, au niveau des têtes des métatarsiens.',
    clinique: 'Son affaissement accompagne certaines douleurs de l’avant-pied.',
    incertain: 'Son existence en appui est discutée : debout, les cinq têtes métatarsiennes reposent toutes au sol.',
  },
  'medial-border-of-foot': {
    nom: 'Bord médial du pied', latin: 'Margo medialis pedis', alias: ['bord interne du pied'], ordre: 20,
    description: 'Bord interne du pied, du talon au gros orteil.',
    rapports: 'On y palpe, d’arrière en avant, le sustentaculum tali, la tubérosité de l’os naviculaire, puis le premier métatarsien. La grande veine saphène y prend naissance.',
  },
  'lateral-border-of-foot': {
    nom: 'Bord latéral du pied', latin: 'Margo lateralis pedis', alias: ['bord externe du pied'], ordre: 21,
    description: 'Bord externe du pied, du talon au petit orteil.',
    rapports: 'On y palpe la tubérosité du cinquième métatarsien, où s’attache le court fibulaire. Le nerf sural et la petite veine saphène le longent.',
    clinique: 'Après une entorse, une douleur à la base du cinquième métatarsien fait rechercher une fracture.',
  },
  'dorsal-surfaces-of-digits-of-foot': {
    nom: 'Faces dorsales des orteils', latin: 'Facies dorsales digitorum pedis', alias: ['dessus des orteils'], ordre: 22,
    description: 'Peau du dessus des orteils.',
    rapports: 'Juste sous la peau, les tendons extenseurs ; les articulations des phalanges y sont très superficielles.',
    clinique: 'Cors par frottement sur les orteils déformés, dits en griffe ou en marteau.',
  },
  'plantar-surfaces-of-digits-of-foot': {
    nom: 'Faces plantaires des orteils', latin: 'Facies plantares digitorum pedis', alias: ['dessous des orteils', 'pulpe'], ordre: 23,
    description: 'Peau du dessous des orteils, avec leur pulpe.',
    rapports: 'Sous la peau et la graisse de la pulpe, les tendons fléchisseurs dans leur gaine, flanqués des nerfs et des artères des orteils.',
  },
  'nail-plate-foot': {
    nom: 'Ongles des orteils', latin: 'Ungues pedis', ordre: 24,
    description: 'Lames de kératine qui recouvrent le dos de la dernière phalange de chaque orteil.',
    fonction: 'Protègent l’extrémité des orteils et donnent un contre-appui à la pulpe.',
    clinique: 'Ongle incarné, le plus souvent au gros orteil.',
  },
};
