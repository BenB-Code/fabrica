# Archives

Ce dossier garde ce qui a été retiré de l'application sans être supprimé. Rien
d'ici n'est publié : le site ne sert que `index.html`, `css/`, `js/`, `data/`,
`assets/` et `vendor/`.

## jambe/

Le modèle de la jambe droite seule (204 structures, du genou aux orteils),
retiré en décembre 2026 : l'application ne montre plus que le corps entier.
Ses 204 fiches, elles, sont restées dans `data/` : elles documentent les deux
jambes du corps entier.

| Ici | Venait de |
|---|---|
| `jambe/assets/models/` | `assets/models/jambe.glb`, `jambe-legere.glb` et leurs rapports de construction (22 Mo) |
| `jambe/tools/build-model.mjs`, `model-map.mjs`, `lib/thickness.mjs` | `tools/` : construction des deux fichiers de la jambe |
| `jambe/tools/inspect-glb.mjs` | `tools/` : audit d'un fichier GLB non compressé. Il ne sait pas lire les fichiers du corps, qui sont compressés |
| `jambe/js/profils.js` | `js/profils.js` : les deux profils « jambe » et « corps », et le choix `?modele=` |
| `jambe/js/model-jambe.js` | code sorti de `js/model.js` : `loadModel`, `fromGltf`, catégories propres à la jambe |
| `jambe/js/explode-jambe.js` | code sorti de `js/explode.js` : le schéma d'éclatement de la jambe |
| `jambe/avant-retrait/` | copie, telle qu'elle était juste avant le retrait, de chaque fichier modifié : `index.html`, `css/app.css`, `data/categories.js`, `package.json`, `js/main.js`, `js/douleur.js`, `js/callouts.js` et `js/ui/` (`commandes`, `fiche`, `nomenclature`, `carnet`) |

Les deux fichiers `.glb` (22 Mo) ne sont pas dans le dépôt git : `.gitignore`
les écarte, et ils n'existent que dans le dossier de travail d'où le dépôt a été
créé. Leurs rapports de construction, eux, y sont. Pour les versionner, retirer
la ligne `archives/jambe/assets/models/*.glb` de `.gitignore`.

Ont disparu de l'application avec lui : le sélecteur de modèle du cartouche, le
curseur de dissection (remplacé par les interrupteurs de couches), la ligne
« Modèle » des réglages et les scripts `build:model` et `audit:glb`.

Pour le remettre en service, il ne suffit pas de replacer les fichiers :
`tools/check-data.mjs` refuse leur présence dans le dossier publié, et le mode
« Localiser une douleur » a été réécrit pour le corps entier. Le plus court est
de repartir des copies de `jambe/avant-retrait/`.

## jeux/

Le mode « Jouer » (quiz « Trouve-la » et « C'est quoi ? », remontage par
glisser-déposer), retiré en décembre 2026. Il ne fonctionnait que sur le modèle
de la jambe droite et s'appuyait sur ses 204 fiches.

Les fichiers ont gardé leur chemin d'origine sous `jeux/` :

| Ici | Venait de |
|---|---|
| `jeux/js/jeux/` | `js/jeux/` (menu, quiz, remontage) |
| `jeux/data/jeux.js` | `data/jeux.js` (thèmes de quiz, kits de remontage) |
| `jeux/css/jeux.css` | règles sorties de `css/app.css` |
| `jeux/js/ui/dom-jeux.js` | trois fonctions sorties de `js/ui/dom.js` (`etoiles`, `melange`, `duree`) |

Pour le remettre en service, il faudrait aussi rétablir dans l'application :
le bouton de mode « Jouer » et les pictogrammes `i-puzzle`, `i-question` et
`i-ampoule` dans `index.html` ; l'appel `initJeux(app)` dans `js/main.js` ; les
badges de jeu, `score()` et `record()` dans `js/ui/carnet.js`. Les points
d'accroche qu'utilisaient les jeux sont restés en place dans `js/main.js`
(`app.accent`, `app.dragAllowed`, `app.onDragStart`, `app.onDrag`,
`app.onDragEnd`) ainsi que `model.flash()`.

## Ce que le README en disait

Passages du README retirés en décembre 2026, quand il a été réécrit pour le
corps entier. Ils sont repris ici tels quels : ils décrivent l'application
d'avant, pas celle d'aujourd'hui.

### Pourquoi le fichier d'origine avait été écarté

Le fichier fourni au départ, `leglab_jambe_anatomie.glb` (92 Ko), est un GLB
valide mais ne contient pas d'anatomie. L'audit (`jambe/tools/inspect-glb.mjs`)
montre :

- 46 maillages produits par script, que leurs propres métadonnées déclarent
  « sphere » ou « cylinder » : 20 sphères étirées de 162 sommets et 26 cylindres
  droits ;
- 40 structures seulement, tibia, fibula et fémur comptant chacun trois objets ;
- des noms inversés (`Tibia_prox` placé côté cheville) et des erreurs de position
  (nerf sural et petite veine saphène du côté médial) ;
- aucun matériau, aucune normale.

### La construction du modèle de la jambe

`jambe/tools/build-model.mjs` extrayait la jambe droite des fichiers de
Z-Anatomy :

1. sélection de 204 objets, listés dans `model-map.mjs` ;
2. coupe horizontale au-dessus du genou, à 50,6 cm du sol, avec fermeture des
   sections ;
3. lissage par subdivision des maillages trop anguleux, à volume conservé ;
4. estimation des parties tendineuses des muscles, d'après leur épaisseur ;
5. écriture d'un GLB à un nœud par structure, en mètres.

Le rapport `jambe.rapport.json` détaille chaque structure produite et liste les
45 objets du membre inférieur volontairement laissés de côté. Deux finesses :
détaillé (847 000 triangles) ou léger (269 000).

Dans ce modèle, les tendons n'étaient pas séparés des muscles, sauf le tendon
calcanéen et ceux du long extenseur des orteils, et leur teinte claire était une
estimation. Le corps entier, lui, suit la délimitation de la source.

### Ce que proposait le modèle de la jambe

- Un curseur de dissection retirait les couches une à une, de la peau jusqu'à
  l'os.
- « Localiser une douleur » ne portait que sur la jambe, dans un rayon de 1 à
  5 cm compté depuis la peau.
- *Remontage* : six kits, du plus simple (six os) au plus difficile (le pied,
  26 os). Les pièces sont sorties ; on les fait glisser à leur place, où elles
  s'enclenchent. Une pièce s'enclenchait quand elle recouvrait son emplacement à
  l'écran : la profondeur n'était pas jugée.
- *Trouve-la* : un nom s'affiche, il faut toucher la bonne structure. Cinq
  thèmes.
- *C'est quoi ?* : une structure s'illumine, quatre noms sont proposés.
- Le carnet gardait aussi treize badges et les meilleurs résultats des jeux.

### Pourquoi les jeux et le repérage des douleurs étaient restés sur la jambe

Les deux modes s'appuient sur les fiches : un quiz enseigne des noms, le
repérage décrit ce qui passe sous un point de la peau. Hors de la jambe, les
noms viennent d'une table qui contient des erreurs et aucune fiche n'existe.
Étendre ces modes aurait fait passer des contenus non vérifiés pour acquis, dans
des régions (thorax, abdomen, tête) où une erreur compte davantage.

Le repérage des douleurs a depuis été étendu au corps entier : il signale les
structures sans fiche comme telles, et porte une mise en garde sur le tronc. Les
jeux, eux, sont restés ici.
