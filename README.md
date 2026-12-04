<h1 align="center">Fabrica</h1>

<p align="center">
  <strong>Le corps humain entier, en 3D, couche par couche.</strong><br>
  3 159 structures réelles, de la peau jusqu'à l'os, à tourner, éclater, isoler et nommer.
</p>

---

Fabrica est un explorateur anatomique en français. On y démonte un corps humain comme sur une notice de montage : dix couches à allumer et à éteindre, une vue éclatée où chaque segment s'écarte selon son axe, une nomenclature de 3 159 pièces, et un mode qui liste ce qui se trouve sous un point douloureux.

C'est une seule page, `index.html`, avec ses fichiers à côté d'elle. Aucun programme ne tourne derrière : ni serveur d'application, ni base de données, ni service extérieur. Un serveur de fichiers suffit, et rien n'est à compiler.

Le nom salue le *De humani corporis fabrica* d'André Vésale, le traité d'anatomie paru en 1543.

> [!WARNING]
> **Fabrica n'est pas un outil médical.** C'est un support pour apprendre et se repérer, sur un modèle type. Les fiches, les corrections de noms et les mises en garde ont été rédigées par une IA : aucun anatomiste ni professionnel de santé ne les a relues. Les extraits de Wikipédia n'ont été relus par personne. Le repérage des douleurs montre ce qui se trouve à un endroit, jamais ce qui fait mal : il ne pose aucun diagnostic.

| En bref | |
|---|---|
| **Modèle** | 3 159 structures, des deux côtés du corps, réparties en dix couches et treize régions |
| **Contenus** | 204 fiches rédigées (genou, jambe, pied) ; un extrait de Wikipédia pour 1 726 autres pièces, en français ou en anglais |
| **Premier affichage** | 4,9 Mo à télécharger ; le détail arrive ensuite en arrière-plan et reste gardé dans le navigateur |
| **Technique** | une page statique : modules JavaScript, three.js 0.170, aucun outil de construction, aucun CDN |
| **Vie privée** | réglages et carnet restent dans le navigateur ; la page ne contacte aucun service |

## Sommaire

**L'essentiel** : [Démarrer](#démarrer) · [Comment ça fonctionne](#comment-ça-fonctionne) · [Ce que fait l'application](#ce-que-fait-lapplication) · [Poids et chargement](#poids-et-chargement) · [Organisation du projet](#organisation-du-projet) · [Tests et contrôles](#tests-et-contrôles) · [Mettre en ligne](#mettre-en-ligne)

**Pour aller plus loin** : [Le modèle 3D](#le-modèle-3d) · [Les noms](#les-noms) · [Les descriptions](#les-descriptions) · [Performances mesurées](#performances-mesurées) · [Limites](#limites) · [Pistes](#pistes) · [Ce qui a été retiré](#ce-qui-a-été-retiré) · [Licences](#licences) · [En cas de problème](#en-cas-de-problème)

## Démarrer

Ouvrir `index.html` par double-clic ne fonctionne pas : un navigateur refuse de charger des modules JavaScript et un modèle 3D depuis `file://`, et la page l'explique. Il faut un serveur de fichiers, le temps de la consultation. Il ne fait rien d'autre que tendre les fichiers au navigateur.

| Sur quoi | Comment |
|---|---|
| Windows | double-cliquer sur `demarrer.bat` : le navigateur s'ouvre sur `http://localhost:5173` |
| Toute plateforme | `node tools/serve.mjs`, puis ouvrir `http://localhost:5173` |
| Sans Node.js | n'importe quel serveur de fichiers, par exemple `python -m http.server 5173` |

Les deux premières lignes demandent [Node.js](https://nodejs.org) 18 ou plus récent, et rien d'autre : le serveur local n'a aucune dépendance, `npm install` est inutile pour consulter.

L'adresse accepte deux paramètres : `?mode=douleur` ouvre directement le repérage des douleurs, `?qualite=legere` ou `?qualite=haute` impose une finesse de modèle.

## Comment ça fonctionne

Quatre idées tiennent l'ensemble.

### 1. Une page statique, sans étape de construction

Le dépôt contient ce que le navigateur exécute, tel quel. `index.html` déclare une table d'importation qui fait correspondre le nom des bibliothèques à des copies rangées dans `vendor/` :

```html
<script type="importmap">
{ "imports": {
    "three": "./vendor/three/build/three.module.min.js",
    "three/addons/": "./vendor/three/examples/jsm/",
    "three-mesh-bvh": "./vendor/three-mesh-bvh/index.module.js"
} }
</script>
```

Le code de `js/` est fait de modules JavaScript que le navigateur charge un à un. Il n'y a ni empaqueteur, ni transpilation, ni CDN : on modifie un fichier, on recharge la page. Les polices sont dans le dépôt elles aussi, et le site fonctionne sans connexion à Internet.

`npm install` ne sert qu'aux outils : construire le modèle, lancer les tests, mettre à jour `vendor/`.

### 2. Un modèle préparé à l'avance

Les fichiers bruts de Z-Anatomy pèsent 232 Mo et comptent 8,3 millions de triangles. Rien de cela n'est servi. Trois outils, lancés à la main quand une source change, en tirent ce que le site publie.

```mermaid
flowchart LR
  subgraph src["Sources de Z-Anatomy, hors du dépôt"]
    fbx["8 fichiers FBX<br/>5 300 maillages, 232 Mo"]
    tab["Table de noms"]
    wiki["4 764 fichiers de description"]
  end
  subgraph outils["tools/ : lancés à la main, avec Node.js"]
    bc["build-corps.mjs<br/>tri, contrôle des côtés,<br/>décimation, compression"]
    bn["build-noms.mjs"]
    bd["build-descriptions.mjs<br/>appariement, tri"]
  end
  subgraph site["Ce que le site publie"]
    glb["assets/models/corps/<br/>10 couches × 2 finesses<br/>+ manifeste.json"]
    noms["data/noms-corps.js"]
    ext["data/descriptions/<br/>fr.json, en.json"]
  end
  fbx --> bc --> glb
  tab --> bn --> noms
  wiki --> bd --> ext
```

- **Une couche, un fichier.** Chaque système (muscles, squelette, nerfs…) est un fichier GLB à part, en deux finesses : détaillée et légère. On ne télécharge que ce qu'on regarde.
- **Un manifeste.** `manifeste.json` décrit les 3 159 structures (catégorie, région, côté, emprise), les fichiers de chaque couche avec leur poids et leur empreinte, et le repère de chacun des vingt segments de la vue éclatée. Les structures existent donc avant leur géométrie : la nomenclature, la recherche et la vue éclatée n'attendent pas les fichiers.
- **Une compression en deux étages.** Les positions sont rangées sur une grille de 0,05 mm, puis les fichiers sont compressés par meshopt : le modèle détaillé passe de 77 Mo à 23 Mo, sans différence visible. Le détail est dans [Le modèle 3D](#le-modèle-3d).
- **Des contenus à part.** Les fiches (`data/fiches/`) et les corrections de noms (`data/noms-corrections.js`) sont tenues à la main, dans des fichiers séparés du code.

### 3. Un chargement en trois temps

Montrer vite, compléter ensuite, ne rien télécharger deux fois.

```mermaid
sequenceDiagram
  participant N as Navigateur
  participant S as Serveur de fichiers
  participant C as Copie gardée par le navigateur
  N->>S: page, styles, modules, bibliothèques
  N->>S: manifeste.json
  Note over N: nomenclature et recherche prêtes
  N->>S: muscles, squelette, articulations en version légère
  Note over N: premier affichage, 4,9 Mo téléchargés
  N->>S: les mêmes couches en version détaillée, en arrière-plan
  N->>C: chaque fichier reconnu bon est gardé
  Note over N: témoin « Modèle complet »
  N->>S: une autre couche, à son premier allumage
  Note over N,C: visite suivante
  C-->>N: le modèle détaillé, sans téléchargement
```

- **Le léger d'abord.** Seules les trois couches allumées à l'ouverture sont demandées, en version légère. La version détaillée arrive ensuite en arrière-plan et la remplace, couche par couche (`js/completion.js`) ; un témoin dans la scène en donne l'avancement.
- **Le reste à la demande.** Les sept autres couches ne sont téléchargées qu'à leur premier allumage.
- **Une adresse par contenu.** Chaque fichier du modèle porte dans son adresse l'empreinte de son contenu (`muscles.glb?v=3f9a…`) : une adresse désigne toujours le même contenu. Le serveur peut l'annoncer valable un an, et l'application en garde elle-même une copie (`js/telechargement.js`). À la visite suivante, le modèle détaillé s'affiche sans téléchargement.
- **Jamais une condition.** En navigation privée ou sans https, le navigateur ne garde rien : on retombe sur le réseau, sans erreur.
- **Selon l'appareil.** Avec quatre cœurs ou moins, 4 Go de mémoire ou moins, ou sur un téléphone ou une tablette, l'application s'en tient à la version légère. Le choix se change dans les réglages.

### 4. Un état partagé, des modules qui s'y abonnent

`js/main.js` crée la scène, charge le modèle et relie les modules. Tous reçoivent le même objet `app` : la scène, le modèle, quelques actions communes (`select`, `masquer`, `setExplode`…) et un petit magasin d'état observable (`js/store.js` : `get`, `set`, `on`, `emit`). Cliquer une pièce dans la scène, choisir une ligne de la nomenclature ou suivre un lien dans une fiche aboutissent à la même action ; la scène, la fiche et la liste se mettent à jour chacune de son côté, parce qu'elles sont abonnées à la même clé.

Les mécanismes qui comptent :

| Mécanisme | Où | Principe |
|---|---|---|
| Rendu à la demande | `js/viewer.js` | Une image n'est calculée que si quelque chose a changé. Au repos, l'application ne consomme rien. |
| Sélection | `js/interaction.js` | Un rayon part de la caméra. Un premier tri écarte les pièces dont la boîte n'est pas sur son trajet ; three-mesh-bvh accélère le reste. Une tolérance aide à viser un nerf de 2 mm, et recliquer au même endroit atteint la pièce de derrière. |
| Vue éclatée | `js/explode.js` | Chaque pièce garde sa forme et son orientation ; seule sa position change. Elle suit le repère de son segment, calculé sur ses os à la construction. Quatre mouvements se combinent (radial, axial, d'ensemble pour les nerfs et les vaisseaux, de segment), portés par des ressorts. |
| Nomenclature | `js/ui/nomenclature.js` | 3 159 lignes, mais seules celles qui sont à l'écran existent dans la page. |
| Repérage des douleurs | `js/douleur.js`, `js/reperage.js` | Le point touché sur la peau est ramené à la première structure située dessous, puis tout ce qui se trouve dans un rayon de 1 à 10 cm est listé par distance. Toutes les couches sont mises en mémoire à l'entrée dans le mode : une liste sans les nerfs ou les viscères tromperait. |
| Noms | `js/model.js`, `data/` | Une structure porte le nom de sa fiche ; à défaut une correction, puis le nom de la table de Z-Anatomy, puis le nom anglais d'origine. Une structure sans fiche est signalée comme telle. |
| Réglages et carnet | `js/store.js` | Gardés dans le navigateur (`localStorage`). Rien n'est envoyé nulle part. |

## Ce que fait l'application

Vérifié dans un navigateur de type Chromium, par de vraies interactions.

**Les couches**
- Dix couches, une par système : peau, fascias, muscles, squelette, articulations, viscères, système nerveux, artères, veines, lymphatique. Un panneau les allume et les éteint ; un second bouton rend une couche translucide.
- À l'ouverture, seuls les muscles, le squelette et les articulations sont chargés. Les autres couches se chargent au premier allumage.
- Une couche peut être allumée en partie : choisir « nerf tibial » dans la nomenclature charge le système nerveux et n'affiche que ce nerf.

**Voir, sélectionner, masquer**
- Rotation, zoom et déplacement de la vue, à la souris ou au doigt ; vues de face, de dos, profil droit, profil gauche.
- Un clic sélectionne une pièce : halo, numéro, nom. Le reste s'estompe. Un second clic au même endroit atteint la pièce de derrière.
- Chaque pièce, chaque groupe de la nomenclature et chaque couche se masque et se réaffiche. Une pièce s'isole d'un clic.
- Tant qu'une pièce est masquée, un bouton de la scène dit combien le sont et ouvre leur liste, pour les rendre une à une ou toutes ensemble. La nomenclature propose aussi « Réafficher les masquées », et Ctrl+Z annule le dernier masquage.

**Éclater**
- La manette écarte les pièces de 0 à 100 %. Chaque segment du corps a son propre axe : la tête monte et s'ouvre comme un crâne éclaté, les membres s'écartent du tronc, le bras se sépare de l'avant-bras et de la main, la cuisse de la jambe et du pied. Dans chaque segment, les os restent près de l'axe, les muscles forment une couronne, la peau est dehors.
- Des repères numérotés relient chaque pièce à sa ligne dans la nomenclature, comme sur une notice de montage.
- L'outil Déplacer sort une pièce à la main ; un pointillé la relie à son emplacement, et un bouton replace tout.

**Nommer**
- La nomenclature liste les 3 159 pièces, groupées par région puis par système, ou l'inverse. Seules les lignes visibles à l'écran existent dans la page : la liste reste fluide.
- La recherche porte sur le nom français, le nom latin, le nom anglais d'origine, les anciens noms et le côté. Tous les mots saisis doivent être présents : « nerf tibial droit ».

**Comprendre**
- 204 fiches en français, pour le genou, la jambe et le pied : nom, nom latin, description, fonction, rapports, repères cliniques, et pour les muscles origine, terminaison, innervation, action. Elles documentent 408 pièces, à droite et à gauche. 167 renvoient vers un article de Wikipédia dont le titre a été vérifié auprès de l'encyclopédie.
- Les 2 751 autres pièces affichent leur nom, leur catégorie, leur côté et leur région, et sont signalées comme non documentées, dans la liste (numéro au trait plutôt que plein) comme dans le panneau de droite. Fabrica n'a rien rédigé pour elles.
- Pour 1 726 d'entre elles, la fiche montre un extrait de l'article de Wikipédia que Z-Anatomy associe à la structure : en français pour 685, en anglais faute de texte français pour 1 041. L'extrait est présenté comme tel : il nomme son article, y renvoie et dit que personne ne l'a relu. Un texte long se replie sous « Lire la suite ». Le détail est dans [Les descriptions](#les-descriptions).
- La langue de ces extraits se choisit, dans la fiche ou dans les réglages : 622 structures ont un texte dans les deux langues. Le choix est gardé d'une visite à l'autre. Le reste de l'application reste en français.
- Sous l'extrait, ou à sa place, la fiche propose des liens : l'article lui-même quand Z-Anatomy le donne, sinon une recherche sur Wikipédia, en français et en anglais. C'est alors une recherche, pas un article deviné, et le mot « anatomie » y écarte les homonymes.
- Un carnet garde les structures découvertes et les badges, d'une visite à l'autre.

**Localiser une douleur**
- On touche un point sur la peau du modèle, n'importe où sur le corps. L'application nomme la région et liste les structures situées dans un rayon de 1 à 10 cm, groupées par système et classées par distance, avec leur côté.
- Le modèle ne représente ni la graisse ni le tissu sous-cutané : sa peau flotte au-dessus de la première structure (5 mm en médiane, jusqu'à 3 cm à la fesse et au genou). Le rayon se compte donc depuis cette première structure, pas depuis la peau.
- À l'entrée dans le mode, toutes les couches sont chargées : une liste à laquelle manqueraient les nerfs ou les viscères tromperait. La première fois, cela demande 6 Mo de plus en version légère (4,3 Mo téléchargés).
- Au genou, à la jambe et au pied, la région a sa description. Sur le tronc, une mise en garde rappelle qu'une douleur peut être ressentie loin de son origine.
- C'est un repérage géométrique sur un modèle type. Il ne pose aucun diagnostic, et le dit. Il rappelle quand appeler le 15 ou le 112.

**Charger le modèle**
- Le corps s'affiche d'abord en version légère, vite reçue. La version détaillée se charge ensuite en arrière-plan et la remplace, couche par couche ; un témoin de la scène en donne l'avancement, puis confirme « Modèle complet ».
- Les fichiers reçus sont gardés dans le navigateur : à la visite suivante, le modèle détaillé s'affiche tout de suite, sans téléchargement. Les réglages disent ce qui est gardé et permettent de le rendre.
- Sur un appareil modeste (tablette, téléphone, peu de mémoire), l'application s'en tient à la version légère. Le choix se change dans les réglages.

## Poids et chargement

Mesures faites sur les fichiers tels que l'image Docker les sert (gzip, niveau 9).

| Étape | Sur le disque | Téléchargé |
|---|---:|---:|
| Page, code, bibliothèques et caractères | 1,9 Mo | 0,6 Mo |
| Description du modèle (`manifeste.json`) | 1,1 Mo | 0,2 Mo |
| Ouverture en version légère : muscles, squelette, articulations | 5,7 Mo | 4,1 Mo |
| **Premier affichage** | **8,7 Mo** | **4,9 Mo** |
| Puis, en arrière-plan : les trois mêmes couches en version détaillée | 12,7 Mo | 9,9 Mo |
| En arrière-plan aussi : les extraits de Wikipédia des structures sans fiche | 1,0 Mo | 0,3 Mo |
| Les sept autres couches, à la demande : version légère | 6,1 Mo | 4,3 Mo |
| Les sept autres couches : version détaillée | 10,6 Mo | 7,8 Mo |

À 20 Mbit/s, le premier affichage demande environ deux secondes de téléchargement. Avant la compression des fichiers, il demandait 43 Mo.

## Organisation du projet

```
index.html              la page
css/app.css             toute la mise en forme
js/
  main.js               point d'entrée : charge le modèle, relie les modules
  viewer.js, vues.js    scène, lumières, caméra, halo de sélection ; vues de face, de dos, de profil
  model.js              description du modèle, chargement couche par couche, lien avec les fiches
  telechargement.js     réception des fichiers du modèle et copie gardée dans le navigateur
  completion.js         remplacement de la version légère par la détaillée, en arrière-plan
  grille.js             grille de 0,05 mm sur laquelle les positions sont rangées
  explode.js            vue éclatée par segment et déplacement des pièces
  interaction.js        survol, clic, glisser-déposer
  callouts.js           repères numérotés
  masquage.js           registre des pièces masquées à la main
  douleur.js            mode « Localiser une douleur »
  reperage.js           géométrie de ce mode : première structure sous la peau, voisinage, distances
  descriptions.js       extraits de Wikipédia des structures sans fiche : réception, choix de la langue, pli
  liens.js              liens Wikipédia de ces structures : l'article connu, sinon une recherche
  ui/                   nomenclature, couches, fiche, commandes, carnet, pièces masquées, témoin du modèle
  erreurs.js, store.js, sons.js, confettis.js
data/
  categories.js         catégories, couleurs, couches et régions
  structures.js         assemble les fiches
  fiches/               une fiche par structure, un fichier par catégorie
  noms-corps.js         noms français et latins des structures sans fiche (fichier généré)
  noms-corrections.js   corrections de ces noms, avec leur motif (tenu à la main)
  noms-doutes.md        points de nomenclature laissés en suspens
  descriptions/         extraits de Wikipédia repris de Z-Anatomy, un fichier par langue (fichiers générés)
assets/models/
  corps/                un GLB par couche et par finesse, manifeste.json, rapport.json
  LICENCE.md
vendor/                 three.js, three-mesh-bvh, polices (copies locales)
tools/                  serveur local, construction et contrôle du modèle, des noms et des descriptions
tests/                  tests automatisés
Dockerfile, .dockerignore, compose.yaml, docker/      image du site
.github/workflows/      publication de l'image dans le registre de GitHub, à chaque envoi
demarrer.bat            lance le serveur local sous Windows
.gitignore              ce que le dépôt ne garde pas, et pourquoi
.gitattributes          fins de ligne et fichiers binaires
archives/               ce qui a été retiré sans être supprimé : la jambe seule, les jeux
sources/                fichiers bruts de Z-Anatomy, à télécharger ; l'application ne les lit jamais
```

Les données anatomiques sont séparées du code : pour corriger une fiche, on modifie `data/fiches/` ; pour corriger un nom, `data/noms-corrections.js` ; pour écarter un extrait de Wikipédia mal associé, `tools/descriptions-ecarts.mjs`.

**Ce que le dépôt ne contient pas.** Le site fonctionne tel qu'il est cloné. Ce qui manque ne sert qu'à le reconstruire, et se retrouve par une commande :

| Absent du dépôt | Poids | Pour l'obtenir |
|---|---:|---|
| `node_modules/` | 30 Mo | `npm install` |
| `sources/z-anatomy-fbx/*.fbx` et `sources/z-anatomy-textes/` | 233 Mo | `npm run fetch:sources` |
| `sources/z-anatomy-descriptions/` | 13,6 Mo | `npm run fetch:descriptions` (il faut git) |
| `sources/index/` | 2 Mo | `npm run index:sources` : un inventaire des fichiers FBX, pour explorer la source |
| `archives/jambe/assets/models/*.glb` | 22 Mo | modèle retiré de l'application ; voir [Ce qui a été retiré](#ce-qui-a-été-retiré) |

## Tests et contrôles

```sh
npm install        # une fois : les tests et les outils lisent three.js dans node_modules/
npm test           # 242 tests, sans navigateur
npm run check      # cohérence du projet
npm run check:wiki # existence des articles de Wikipédia cités (réseau, trois à quatre minutes)
```

- `npm test` demande Node.js 22 ou plus récent (essayé avec les versions 22 et 24). Les tests portent sur la lecture des fichiers du modèle, le chargement par couche, le téléchargement et la copie locale, le passage de la version légère à la détaillée, le registre des pièces masquées, la vue éclatée, la géométrie du repérage des douleurs, la lecture et l'appariement des descriptions de Z-Anatomy, le choix de l'extrait montré selon la langue demandée, les liens Wikipédia, la lecture des réponses de Wikipédia et les fichiers de déploiement.
- `npm run check` contrôle la cohérence du projet : chaque fiche a sa structure des deux côtés, les fichiers de chaque couche sont relus en entier avec le décodeur de l'application et contiennent les structures annoncées, leur empreinte est celle du manifeste, les noms sont bien formés, chaque extrait publié se rattache à une structure sans fiche et ne contient que du texte, chaque module importé existe.
- `npm run check:wiki` vérifie en plus, sur le réseau, que les articles de Wikipédia existent : ceux que citent les fiches, et ceux vers lesquels mènent les extraits et les liens des structures sans fiche. Il n'envoie que des titres d'articles et ne s'identifie pas ; Wikimedia limite un tel client à dix requêtes par minute, et le contrôle s'y tient.

## Mettre en ligne

N'importe quel hébergement de fichiers convient. Toutes les adresses sont relatives : le site fonctionne à la racine d'un domaine comme dans un sous-dossier.

- **Ce qui est publié** : `index.html`, `css/`, `js/`, `data/`, `assets/` et `vendor/`. 92 fichiers, 39,1 Mo, dont 36,2 Mo pour le modèle (les deux finesses et leur manifeste). Le plus gros fichier pèse 8,3 Mo.
- **Ce qui ne l'est pas** : `tools/`, `tests/`, `archives/`, `sources/`, `node_modules/` et le rapport de construction du modèle.

Pour que le site se comporte comme il a été essayé, le serveur doit :

| Réglage | Valeur | Pourquoi |
|---|---|---|
| Compression | gzip (ou mieux) pour le texte **et pour les `.glb`** | Le format des modèles est prévu pour être compressé une seconde fois : 26 % de moins à télécharger. |
| `Cache-Control` | `public, max-age=31536000, immutable` quand l'adresse porte `?v=…`, `no-cache` pour le reste | Chaque fichier du modèle porte dans son adresse l'empreinte de son contenu : une adresse désigne toujours le même contenu. Le reste est revalidé à chaque visite. |
| Type des `.glb` | `model/gltf-binary` | Beaucoup de serveurs ne connaissent pas cette extension. |
| https | obligatoire pour la copie locale | Sans connexion sécurisée, le navigateur refuse de garder le modèle : il est téléchargé de nouveau à chaque visite. Le site fonctionne quand même. |

> [!TIP]
> `node tools/serve.mjs --comme-en-ligne` répète ces conditions sur son ordinateur, et distingue en plus majuscules et minuscules dans les noms de fichiers, ce que Windows ne fait pas. `--comme-en-ligne=/un/sous-dossier` sert le site sous un sous-dossier. `--debit=20` bride le débit à 20 Mbit/s, pour voir les écrans de chargement.

GitHub Pages devrait convenir aussi (le fichier `.nojekyll` est là pour lui) : le site n'y a pas été essayé, on n'y choisit pas les durées de cache, et il servirait tout le dépôt, outils compris.

### Avec Docker

Quatre fichiers construisent et lancent une image qui applique les réglages ci-dessus : `Dockerfile`, `.dockerignore`, `docker/fabrica.conf` (la configuration de nginx) et `compose.yaml`.

```sh
docker compose up -d --build     # construit l'image et démarre le conteneur
docker compose ps                # état : « healthy » quand nginx répond
docker compose logs -f           # journal des visites
```

Sans Compose, la même chose s'écrit :

```sh
docker build -t fabrica .
docker run -d --name fabrica --restart unless-stopped \
  -p 127.0.0.1:8080:8080 \
  --read-only --tmpfs /tmp \
  --cap-drop ALL --security-opt no-new-privileges:true \
  --log-opt max-size=10m --log-opt max-file=3 \
  fabrica
```

- **L'image** part de `nginx/nginx-unprivileged` : nginx sans droits d'administrateur. Elle ne contient que ce qui est publié, plus une copie compressée de chaque fichier qui y gagne, préparée à la construction : nginx ne compresse rien à la volée. Elle pèse environ 65 Mo de site, en plus de nginx. Elle peut aussi être construite ailleurs et publiée dans un registre : le serveur n'a alors besoin que de `docker pull` et de la commande `docker run`.
- **La publication automatique.** `.github/workflows/publier-image.yml` construit l'image sur les machines de GitHub à chaque envoi sur `master`, et la publie dans son registre : `ghcr.io/<compte>/<dépôt>:latest`, plus une étiquette `sha-xxxxxxx` par commit, pour revenir à une version précise. Elle est construite pour les processeurs x86 et ARM. Il n'y a aucun secret à créer. Le paquet naît privé : le serveur doit s'être connecté au registre (`docker login ghcr.io`, avec un jeton qui a le droit `read:packages`), ou le paquet doit être rendu public dans ses réglages, ce qui ne se défait pas. Le bouton « Run workflow » de l'onglet « Actions » relance la construction sans nouvel envoi : c'est aussi le moyen de prendre les correctifs de nginx.
- **Le port.** Dans le conteneur, nginx écoute sur le port **8080**, pas sur le 80 : c'est le réglage de l'image `nginx-unprivileged`, faite pour tourner sans droits d'administrateur. Dans `-p 127.0.0.1:8080:8080`, le second nombre est donc toujours 8080 ; le premier est le port choisi sur le serveur. S'il est déjà pris : `FABRICA_PORT=8090 docker compose up -d`, ou une ligne `FABRICA_PORT=8090` dans un fichier `.env` posé à côté de `compose.yaml` (le dépôt ne le garde pas).
- **Le contrôle de santé** est dans l'image : il interroge l'adresse `/sante`. Inutile d'en déclarer un autre au lancement.
- **Le conteneur** tourne avec un système de fichiers en lecture seule, sans aucun privilège, et son journal est plafonné à 30 Mo.
- **Il ne reçoit pas les visiteurs lui-même.** Le port n'est ouvert que sur le serveur (`127.0.0.1`). C'est le serveur frontal de la machine (nginx, Caddy, Traefik, Apache…) qui porte le nom de domaine et le certificat https, et qui transmet les demandes à `http://127.0.0.1:8080`. Il doit laisser passer les réponses telles quelles (elles sont déjà compressées) et, de préférence, servir en HTTP/2 : la page charge une soixantaine de petits fichiers.
- **Si le serveur frontal tourne lui-même dans Docker**, `127.0.0.1` ne le mène pas au conteneur : il faut alors retirer `ports` de `compose.yaml`, placer les deux conteneurs sur un même réseau Docker et viser `http://fabrica:8080`.
- **Mettre à jour** : `docker compose build --pull`, puis `docker compose up -d`. L'étiquette `stable` de l'image de départ suit la branche stable de nginx et ses correctifs.
- Le journal du conteneur montre l'adresse du serveur frontal, pas celle du visiteur.

> [!NOTE]
> **Ces fichiers n'ont pas encore été construits ni lancés** : Docker ne tournait pas sur la machine où ils ont été écrits. Ce qui a été fait à la place :
>
> - `tests/deploiement.test.mjs` confronte les quatre fichiers au site : tout ce qui est servi entre dans l'image et rien d'autre, les ports se correspondent, chaque fichier part avec un type connu, les durées de cache sont celles du serveur local. Dix-sept erreurs introduites exprès ont toutes été repérées.
> - La commande de compression du `Dockerfile` a été lancée telle quelle sur une copie du site : 84 copies produites, toutes identiques à leur original une fois décompressées.
> - Les particularités de l'image de départ (port, utilisateur, dossiers où nginx écrit, modules présents, outils du système) ont été vérifiées dans ses sources.
> - Une relecture indépendante des quatre fichiers n'a relevé aucun défaut.
>
> Le workflow de publication n'a pas tourné non plus : son premier passage sera aussi la première construction de l'image.
>
> Si le conteneur redémarrait en boucle en se plaignant d'un système de fichiers en lecture seule, retirer `read_only` et `tmpfs` de `compose.yaml` (ou `--read-only` et `--tmpfs` de la commande) le ferait démarrer : ce sont les deux réglages les moins sûrs tant que l'image n'a pas tourné.

## Le modèle 3D

### La source

Le modèle est construit à partir de [Z-Anatomy](https://www.z-anatomy.com/), atlas libre du corps entier, lui-même dérivé de BodyParts3D. Chaque structure y est un objet distinct et nommé, réparti dans huit fichiers FBX.

### La construction

`tools/build-corps.mjs` traite les huit fichiers. Les règles sont dans `tools/corps-map.mjs`.

**Tri.** Les sources comptent 5 300 maillages. 3 159 sont des structures ; les autres sont écartés avec leur motif : 1 362 traits d'étiquette, 705 zones d'attache des muscles sur les os, 72 objets vides, 6 objets de poils et cheveux, 3 objets sans nom. La catégorie vient du fichier, de la place de l'objet dans sa hiérarchie et du nom de ses matériaux, jamais du suffixe de son nom : `Vomer` ou `Liver` finissent par « r » sans être des côtés droits.

**Côtés.** Le côté annoncé par le nom est confronté à la géométrie. Le contrôle a relevé dans la source deux ligaments temporo-mandibulaires étiquetés à l'envers et cinq structures publiées sans suffixe d'un côté : la géométrie tranche, et le rapport le consigne. Les deux côtés sont enregistrés dans les fichiers : aucun n'est obtenu par symétrie à l'affichage.

**Budget.** Les maillages sources sont très inégaux (25 000 triangles pour une scapula, 3 800 pour un fémur). Chaque structure reçoit donc un budget selon son tissu : un maillage trop anguleux est d'abord lissé par subdivision (modèle détaillé seulement, 480 structures), puis tout maillage est décimé tant que l'écart avec la surface d'origine reste sous un seuil, de 0,04 mm pour une dent à 0,2 mm pour une plèvre. Les 8,3 millions de triangles des sources deviennent 4,0 millions en détaillé et 1,4 million en léger.

**Format.** Chaque couche est un fichier GLB compressé. Les positions sont rangées sur une grille de 0,05 mm, commune à toutes les pièces : l'écart avec la position d'origine ne dépasse pas 0,025 mm, et deux pièces voisines restent jointives. Les normales tiennent sur deux octets. Le tout est compressé par meshopt (extensions `KHR_mesh_quantization` et `EXT_meshopt_compression`). Le modèle détaillé passe ainsi de 77 Mo à 23 Mo, le léger de 34 Mo à 12 Mo, sans différence visible.

| Couche | Structures | Détaillé | Léger |
|---|---:|---:|---:|
| Peau | 250 | 208 000 triangles, 1,1 Mo (0,8 téléchargé) | 66 000, 0,5 Mo (0,3) |
| Fascias | 89 | 96 000, 0,5 Mo (0,4) | 40 000, 0,3 Mo (0,2) |
| Muscles | 594 | 1 249 000, 8,3 Mo (6,6) | 411 000, 3,4 Mo (2,6) |
| Squelette | 277 | 599 000, 3,0 Mo (2,3) | 182 000, 1,4 Mo (1,0) |
| Articulations | 413 | 228 000, 1,5 Mo (1,0) | 91 000, 0,9 Mo (0,5) |
| Viscères | 135 | 246 000, 1,2 Mo (1,0) | 83 000, 0,6 Mo (0,4) |
| Système nerveux | 581 | 600 000, 3,7 Mo (2,8) | 237 000, 2,4 Mo (1,7) |
| Artères | 425 | 427 000, 2,2 Mo (1,6) | 136 000, 1,2 Mo (0,9) |
| Veines | 231 | 290 000, 1,4 Mo (1,0) | 103 000, 0,8 Mo (0,6) |
| Lymphatique | 164 | 100 000, 0,5 Mo (0,2) | 29 000, 0,3 Mo (0,2) |
| **Total** | **3 159** | **4 044 000, 23,3 Mo (17,7)** | **1 378 000, 11,8 Mo (8,4)** |

**Empreinte.** Le manifeste donne pour chaque fichier l'empreinte de son contenu. L'application la place dans l'adresse (`muscles.glb?v=…`) : c'est ce qui permet au navigateur de garder un fichier un an sans jamais redemander s'il a changé.

**Tissus.** Le modèle source délimite lui-même deux tissus dans beaucoup d'objets : tendon et corps charnu d'un muscle, cartilage et os, racine et couronne d'une dent. Cette délimitation est reprise telle quelle.

**Régions.** Treize régions : tête, cou, thorax, abdomen, bassin, dos, puis épaule, bras, avant-bras, main, cuisse, genou et jambe, pied, de chaque côté. La région vient de la hiérarchie de la source quand elle la donne (os, muscles par loge, peau). Sinon, pour 1 624 structures, elle est déduite de la géométrie : l'os le plus proche désigne la tête, le cou, un membre ou le tronc ; dans le tronc, une structure est abdominale si elle est sous le diaphragme, pelvienne si elle est sous le détroit supérieur du bassin.

**Vue éclatée.** Chaque région, et chaque côté pour les membres, est un segment avec son repère : une origine et un axe, calculés sur les os du segment. Le manifeste les fournit à l'application.

Le rapport `assets/models/corps/rapport.json` détaille chaque structure : objet source, hiérarchie, triangles avant et après, région et façon dont elle a été trouvée. Il est dans le dépôt, mais n'est pas publié avec le site.

### Reconstruire le modèle

```sh
npm install
npm run fetch:sources     # télécharge les huit fichiers FBX et la table de noms (233 Mo)
npm run build:corps       # produit les vingt fichiers du modèle et leur manifeste
npm run build:noms        # régénère data/noms-corps.js à partir de la table de Z-Anatomy
npm run check             # contrôle fiches, noms, modèle et site publié
```

Les fichiers FBX ne sont pas dans le dépôt : `npm run fetch:sources` les place dans `sources/z-anatomy-fbx/` et vérifie leur taille. L'application ne lit jamais ce dossier.

## Les noms

Une structure documentée porte le nom de sa fiche. Pour les autres, le nom est choisi dans cet ordre :

1. une correction, dans `data/noms-corrections.js` ;
2. sinon le nom de la table de traduction de Z-Anatomy (`data/noms-corps.js`, généré) ;
3. sinon le nom d'origine, en anglais.

La table couvre 1 759 des 1 807 noms du modèle. 44 noms restent en anglais, surtout des sillons du cerveau que la table ne connaît pas.

Elle contient des fautes. Sur les 200 structures que la table et les fiches ont en commun, elle se trompe de structure cinq fois (le ligament talo-fibulaire postérieur y devient « tibiofibullaire ») et comporte une dizaine de fautes de frappe.

Les 1 559 noms repris de la table ont donc été lus un à un par une IA, chaque nom français et latin étant comparé au nom anglais d'origine. Cette lecture a donné **233 corrections**, chacune avec son motif dans `data/noms-corrections.js` : 115 touchent le nom français, 139 le nom latin. On y trouve :

- des fautes de frappe : « métacrapien », « Tigone carotidien », « nef facial », « Cristalin » ;
- des abréviations héritées d'un affichage étroit : « poumon gau. », « art. interphalangiennes prox. » ;
- des qualificatifs perdus : une artère collatérale ulnaire sans « supérieure », un ligament sans « dorsal », des bronches sans « du poumon droit » ;
- des confusions : la « queue » de l'anthélix pour ses branches, des nœuds « infraglandulaires » pour intraglandulaires, un nerf cutané du bras au latin de la cuisse, des capsules du pied au latin de l'épaule, « pedites » (les fantassins) pour *pedis* (du pied).

25 points où une forme étonne sans être clairement fausse sont laissés tels quels et listés dans `data/noms-doutes.md`. Les ligatures (« lymphonœud », « cœliaque ») sont rétablies à la génération.

**Aucun nom n'a été validé par un anatomiste.** Une correction peut être fausse, et des fautes subsistent sûrement. Chaque fiche le rappelle.

Le panneau de droite dit pour chaque structure d'où vient son nom. `node tools/build-noms.mjs --bilan` affiche la couverture de la table et ses écarts avec les fiches.

## Les descriptions

Une structure documentée montre sa fiche. Pour les autres, Fabrica reprend les textes que Z-Anatomy joint à ses objets : des extraits d'articles de Wikipédia. Il ne rédige rien et ne devine rien.

### La source

Le dépôt de Z-Anatomy (branche `PC-Version`, dossier `Resources/Descriptions`, commit `6c7f9016bd` du 25 décembre 2024) contient un fichier texte par objet : un titre en capitales, un texte, puis en dernière ligne l'adresse de l'article d'où il vient. Deux dossiers sont repris :

| Dossier | Fichiers | Poids | Contenu |
|---|---:|---:|---|
| `French definitions/` | 1 000 | 1,1 Mo | textes en français, courts pour la plupart |
| `OriginalDescriptions/` | 3 764 | 12,5 Mo | articles en anglais, souvent entiers |

Un troisième dossier du dépôt, `TranslatedDescriptions/`, n'a pas été repris.

### Ce qui est gardé

- Un fichier n'est repris que si sa dernière ligne est l'adresse d'un article de Wikipédia, dans la langue du dossier. 917 fichiers anglais n'en ont pas : ce sont de courtes définitions dont la provenance n'est pas écrite, et elles ne sont pas utilisées.
- Le fichier doit porter le nom anglais exact d'une structure du modèle, à la casse, aux espaces et aux parenthèses près. Aucun mot n'est retiré pour forcer un rapprochement, et une structure n'hérite pas de la description du groupe auquel elle appartient.
- Sont écartés d'office les pages d'homonymie (9), les fichiers au titre inattendu (6) ou au nom inattendu (4), et les textes que Z-Anatomy marque lui-même « à vérifier » (2).
- Une relecture, faite par une IA, a écarté 20 associations manifestement fausses, chacune avec son motif dans `tools/descriptions-ecarts.mjs`. Les quatorze phalanges de la main renvoyaient à l'article « Phalanx », qui décrit la formation militaire de la Grèce antique. Six autres confondaient une structure avec sa voisine : une racine nerveuse avec un noyau, un sillon avec le tractus qu'il loge.
- `npm run check:wiki` a ensuite demandé à Wikipédia si chaque article existe. Deux adresses ne menaient nulle part. L'une portait une apostrophe typographique, que les titres de Wikipédia n'emploient pas : la lecture la ramène désormais à l'apostrophe droite. L'autre, celle de la veine hémi-azygos, est écartée : la veine garde ses liens de recherche.
- En français, le texte est gardé en entier, sans ses sections de renvoi (notes, références, bibliographie, liens externes). En anglais, seule l'introduction de l'article est gardée : le lien mène au reste. Les appels de note sont retirés. Aucun mot n'est changé.

### Ce que cela couvre

Sur les 1 603 noms sans fiche, soit 2 751 structures en comptant les deux côtés :

| Ce que montre la fiche | Noms | Structures |
|---|---:|---:|
| Un texte en français | 376 | 685 |
| Un texte en anglais, faute de texte français | 591 | 1 041 |
| Le lien vers un article, sans texte | 11 | 22 |
| Rien de Z-Anatomy : une recherche sur Wikipédia | 625 | 1 003 |

Ce tableau vaut pour le réglage d'origine, le français d'abord : l'application montre le texte français quand il existe, sinon le texte anglais, signalé comme tel.

### Le choix de la langue

342 noms, soit 622 structures, ont un texte dans les deux langues. Sur leur fiche, la tête de l'extrait porte un sélecteur « Français / Anglais ». Le même choix figure dans les réglages, à la ligne « Langue des extraits de Wikipédia ».

- C'est un réglage, pas un geste sur une seule fiche : il vaut pour toutes les structures, et le navigateur le garde avec les autres réglages.
- Avec l'anglais d'abord, la fiche montre un texte anglais pour 933 noms (1 663 structures) et un texte français, faute de texte anglais, pour 34 noms (63 structures). Le total ne change pas.
- Quand le texte manque dans la langue choisie, celui de l'autre langue est montré, et la fiche le dit.
- Le texte anglais est plus court, puisque seule l'introduction de l'article est gardée. Là où les deux existent, le texte français est en médiane deux fois plus long : 741 caractères contre 373.
- Le choix ne porte que sur ces extraits. Les fiches rédigées, les noms et l'interface restent en français, et les liens « Pour en savoir plus » gardent leur ordre.

### Ce qu'il faut en savoir

- **Personne n'a relu ces textes.** Ce sont ceux de Wikipédia, tels que Z-Anatomy les a repris. Chaque extrait le dit, nomme son article et y renvoie.
- L'article peut porter sur un ensemble plus large que la pièce : le chef long du biceps reçoit l'article « Muscle biceps brachial », les ligaments interphalangiens palmaires un passage de l'article sur les articulations interphalangiennes de la main. La fiche le signale.
- Les textes gardent les défauts de leur extraction : quelques légendes d'image en tête d'un passage, des listes à la ponctuation inégale.
- Certains articles français comportent des sections de pathologie. Elles sont gardées, repliées sous « Lire la suite ».
- La relecture n'a écarté que les erreurs manifestes. D'autres associations discutables subsistent sûrement.
- Les fichiers publiés, `data/descriptions/fr.json` et `en.json`, portent en tête leur source et leur licence. L'application n'y lit que du texte et un titre d'article : elle bâtit elle-même l'adresse, sur `fr.wikipedia.org` ou `en.wikipedia.org`.

### Reconstruire les descriptions

```sh
npm run fetch:descriptions     # télécharge les deux dossiers de Z-Anatomy (13,6 Mo, 4 764 fichiers ; il faut git)
npm run build:descriptions     # apparie les textes aux structures et écrit data/descriptions/
npm run check                  # recontrôle les fichiers publiés
```

`node tools/build-descriptions.mjs --bilan` n'écrit rien : il détaille ce qui est écarté, les articles dont le titre n'est pas le nom de la structure, et les structures qui restent sans rien. À sources égales, les fichiers produits sont identiques, octet pour octet.

## Performances mesurées

Mesures du temps de calcul d'une image, modèle détaillé, ombres portées actives, fenêtre de 764 × 840 points, sur un ordinateur portable à carte graphique intégrée (AMD Radeon 890M). 16,7 ms correspondent à 60 images par seconde. Elles datent d'avant la compression des fichiers, qui n'a changé ni le nombre de pièces ni celui des triangles ; elles n'ont pas été refaites depuis.

| Situation | Pièces affichées | Temps par image |
|---|---:|---:|
| Ouverture : muscles, squelette, articulations | 1 284 | 9 ms |
| Toutes les couches internes (sans peau ni fascias) | 2 816 | 15 ms |
| Une pièce sélectionnée, le reste estompé, toutes couches internes | 2 816 | 16 ms |
| Toutes les couches, vue éclatée à 100 % | 3 155 | 19 ms |
| Modèle léger, sans ombres : ouverture | 1 284 | 6 ms |
| Modèle léger, sans ombres : toutes les couches internes | 2 816 | 12 ms |

Le rendu est « à la demande » : rien n'est recalculé tant que rien ne bouge. Trois choix tiennent ces chiffres : des matériaux partagés entre les pièces de même aspect, y compris pendant un fondu ; un halo de sélection calculé sur la seule pièce choisie ; des ombres portées par les seules pièces de plus de 12 cm. Ce qui limite l'affichage est le nombre de pièces plus que le nombre de triangles : avec trois fois moins de triangles, le modèle léger ne gagne qu'un tiers du temps. Il soulage surtout la mémoire et le chargement. Les ombres se coupent dans les réglages si l'affichage saccade.

## Limites

**Du modèle**
- C'est un modèle type d'homme adulte. L'anatomie réelle varie. La source ne contient pas l'appareil génital féminin.
- Il ne représente ni la graisse ni le tissu sous-cutané : la peau flotte au-dessus des muscles, de quelques millimètres à trois centimètres selon l'endroit.
- Les maillages sources sont peu détaillés par endroits. Le lissage arrondit les formes mais n'ajoute aucune information : les reliefs fins des os sont adoucis. La décimation en retire là où la source en avait trop.
- Le ligament patellaire et le tendon quadricipital font partie de l'objet « droit fémoral ».
- Absents de la source : le faisceau tibio-talaire antérieur du ligament deltoïde, les ligaments du milieu et de l'avant du pied, le cartilage articulaire en tant qu'objet (il n'existe que comme zone teintée des os).
- Les zones d'attache des muscles sur les os existent dans la source (705 objets) et ne sont pas intégrées. Les poils et cheveux non plus.
- Les régions déduites de la géométrie peuvent surprendre aux frontières : l'appendice de ce modèle descend dans le bassin, le nerf sciatique est rangé avec le bassin où il naît. Le nerf vague est rangé avec la tête, comme tous les nerfs crâniens.
- Les couleurs des viscères, du cerveau et du cœur sont un choix d'affichage : les fichiers sources ne contiennent pas celles de l'atlas.
- À forte densité d'écran, de fines coutures se voient entre les régions de la peau.

**Des contenus**
- Les fiches ont été rédigées par une IA à partir de l'anatomie classique. Elles demandent une relecture par un professionnel avant tout usage d'enseignement. Les points variables ou discutés y sont signalés par une mention « À vérifier ».
- Seuls le genou, la jambe et le pied sont documentés. 2 751 structures n'ont aucune fiche, et leurs noms n'ont pas été validés par un professionnel.
- Les extraits de Wikipédia montrés pour 1 726 de ces structures n'ont été relus par personne. Ils viennent d'un article qui peut décrire un ensemble plus large que la pièce, n'existent qu'en anglais pour 1 041 structures, et leur association à la structure est celle de Z-Anatomy : seules les erreurs manifestes ont été écartées. 1 003 structures n'ont ni fiche ni extrait.
- Douze fiches de la cuisse (fémur, quadriceps, ischio-jambiers, tractus ilio-tibial) ont été écrites quand l'application ne montrait que la jambe, où ces structures étaient coupées au-dessus du genou : elles en décrivent la partie basse. Elles s'affichent avec la mention « Fiche partielle ».
- Les mises en garde du repérage des douleurs (quand appeler les secours, douleur ressentie à distance) ont été écrites par une IA. Aucun professionnel de santé ne les a relues.
- Les recherches Wikipédia proposées quand Z-Anatomy ne donne pas d'article n'aboutissent pas toutes : certains noms très précis, ou abrégés dans la table, ne donnent aucun résultat.
- Les 1 183 articles vers lesquels mènent les extraits et leurs liens existaient tous le 4 décembre 2026 (`npm run check:wiki`), 48 d'entre eux étant atteints par une redirection. Ce contrôle est à refaire de temps en temps : un article supprimé depuis ne serait plus atteint. Il ne vérifie pas les ancres : un lien qui vise une partie d'article renommée depuis ouvre le haut de l'article.

**De l'application**
- Testée dans un seul navigateur, de type Chromium, en 1440 × 900 et en 375 × 812 émulé. Safari, Firefox et les appareils réels restent à essayer. Les sons n'ont pas pu être écoutés.
- L'image Docker n'a encore été ni construite ni lancée (voir [Avec Docker](#avec-docker)).
- Sur un petit écran, le panneau du bas recouvre le point touché dans le repérage des douleurs.
- Les performances ont été mesurées sur une seule machine. L'application est prévue pour un ordinateur : sur un téléphone, elle se charge en version légère mais reste lourde.
- Le site compte 92 fichiers : un fichier `.html` unique qui contiendrait tout n'existe pas.
- Quand une pièce est sélectionnée et que « Estomper le reste » est actif, toutes les autres deviennent translucides : c'est la situation la plus coûteuse à afficher.
- La rotation tourne autour de la verticale et bascule de haut en bas, sans roulis.
- La scène 3D n'est pas lisible par un lecteur d'écran ; la nomenclature et les fiches le sont. Une ligne de la nomenclature hors de l'écran n'existe pas dans la page : la recherche est le moyen de l'atteindre au clavier.
- Aucune politique de sécurité du contenu (CSP) n'est posée par le serveur. Elle demanderait de déclarer la table d'importation de la page et d'autoriser le décodeur des modèles (WebAssembly).

## Pistes

- Écrire les fiches du reste du corps, région par région.
- Se servir des extraits de Wikipédia pour amorcer de vraies fiches, relues.
- Proposer toute l'application en anglais : aujourd'hui, seuls les extraits de Wikipédia se lisent dans les deux langues.
- Étendre la couverture des extraits. Trois réserves existent, chacune avec son risque : les 917 définitions anglaises sans adresse d'article, dont la provenance n'est pas écrite ; la description du groupe auquel une structure appartient, qui ne la décrit pas toujours ; le dossier `TranslatedDescriptions/` du dépôt, non examiné.
- Faire relire les noms, les fiches, les extraits et les mises en garde par un professionnel.
- Intégrer les zones d'attache des muscles, comme couche supplémentaire.
- Ajouter une coupe transversale réglable, des notes personnelles, l'export d'une image.

## Ce qui a été retiré

Fabrica s'appelait LegLab et ne montrait d'abord que la jambe droite, avec trois jeux. Le modèle de la jambe seule et les jeux ont été retirés de l'application, sans être supprimés : ils sont dans `archives/`, avec dans `archives/LISEZMOI.md` ce qu'ils étaient, d'où vient chaque fichier et comment les remettre en service.

Le dépôt garde le code, les rapports de construction et la notice de ces archives. Il ne garde pas les deux fichiers du modèle de la jambe (22 Mo) : `.gitignore` les écarte.

## Licences

- **Modèle 3D et table de noms** : CC BY-SA 4.0, d'après Z-Anatomy et BodyParts3D. Détail dans `assets/models/LICENCE.md`. Toute version modifiée doit être diffusée sous la même licence.
- **Extraits de Wikipédia** (`data/descriptions/`) : CC BY-SA 4.0. Ce sont des textes d'articles de Wikipédia en français et en anglais, écrits par ses contributeurs et repris par Z-Anatomy. Chaque extrait affiché nomme son article et y renvoie, et chaque fichier porte en tête sa source et les modifications apportées : introduction seule pour l'anglais, sections de renvoi et appels de note retirés. Toute version modifiée doit être diffusée sous la même licence.
- **three.js** (avec le décodeur meshopt qu'il fournit) et **three-mesh-bvh** : licence MIT, dont le texte accompagne chaque copie dans `vendor/`. **meshoptimizer**, qui ne sert qu'à construire le modèle : licence MIT.
- **Sofia Sans** : SIL Open Font License 1.1 (`vendor/fonts/LICENSE-OFL.txt`).
- **Code de l'application et texte des fiches** : ce sont des œuvres distinctes du modèle. Aucune licence n'a encore été choisie pour eux : à ce jour, ce dépôt n'accorde pas le droit de les réutiliser.

## En cas de problème

| Message ou symptôme | Cause et remède |
|---|---|
| « Ouvrez Fabrica avec le serveur local » | La page a été ouverte par double-clic. Utilisez `demarrer.bat` ou `node tools/serve.mjs`. |
| « Le fichier … est introuvable » | Un fichier de `assets/models/corps/` manque. Lancez `npm run build:corps`. |
| « Le fichier du modèle n'est pas un GLB valide » | Fichier tronqué ou corrompu. Reconstruisez-le. |
| « La couche … n'a pas pu être chargée » | Le fichier de cette couche manque, la connexion est coupée ou le serveur s'est arrêté. Recliquez sur la couche pour réessayer. |
| « Détail incomplet » dans la scène | La version détaillée d'une couche n'est pas arrivée. Le modèle reste utilisable en version légère ; le témoin propose de réessayer. |
| Le repérage des douleurs « attend » | Une couche n'a pas pu être chargée, et la liste serait incomplète sans elle. Le panneau propose de réessayer. |
| Une structure sans fiche ne montre que des recherches, jamais d'extrait | Z-Anatomy n'a pas de texte pour elle, ou les fichiers de `data/descriptions/` n'ont pas été reçus (hors ligne, fichiers absents). Lancez `npm run check` : il dit s'ils manquent et comment les produire. |
| Le modèle est téléchargé à chaque visite | Le navigateur ne garde rien : navigation privée, ou site servi sans https. Les réglages le disent, à la ligne « Copie du modèle dans ce navigateur ». |
| « Affichage 3D indisponible » | Le navigateur n'offre pas WebGL 2. Essayez un navigateur récent ou activez l'accélération matérielle. |
| « Le port 5173 est déjà utilisé » | Lancez `node tools/serve.mjs 5174`. |
| Affichage saccadé | Réglages : coupez les ombres portées, ou passez à la finesse Léger. Éteignez les couches dont vous n'avez pas besoin. |
| `npm test` ou `npm run check` ne trouve pas `three` | Les dépendances des outils ne sont pas installées : `npm install`. |
