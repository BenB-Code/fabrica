# Licence des modèles 3D

Tous les fichiers GLB de ce dossier sont des œuvres dérivées : `corps/*.glb`, le corps entier, un fichier par couche et par finesse (vingt fichiers), avec `corps/manifeste.json` qui décrit chaque structure.

## Attribution

- **Z-Anatomy**, atlas libre d'anatomie 3D. D'après ses propres notices : modèles de Gauthier Kervyn, application de Lluís Vinent Juanico.
  Licence : [Creative Commons Attribution - Partage dans les mêmes conditions 4.0 International](https://creativecommons.org/licenses/by-sa/4.0/deed.fr) (CC BY-SA 4.0).
  Fichiers utilisés : exports FBX publiés dans le dépôt [LluisV/Z-Anatomy](https://github.com/LluisV/Z-Anatomy/tree/PC-Version/Resources/Models/FBX).
  Le texte de licence fourni avec ces fichiers est conservé dans `sources/z-anatomy-fbx/LICENSE-Z-Anatomy.txt`.
- **BodyParts3D**, © The Database Center for Life Science, dont dérive Z-Anatomy.
  Licence citée par Z-Anatomy : CC BY-SA 2.1 Japon. La base est aujourd'hui diffusée sous CC BY 4.0.
  [Page de téléchargement](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html).

Chaque fichier GLB porte cette attribution et la mention de licence dans ses propres métadonnées (`asset.copyright` et `extras` de la scène).

## Modifications apportées

Le modèle est produit par `tools/build-corps.mjs` :

1. tri de 3 159 structures parmi les 5 300 objets des huit fichiers sources : sont écartés les traits d'étiquette, les zones d'attache des muscles sur les os, les objets vides, les poils et cheveux ;
2. répartition en dix couches (peau, fascias, muscles, squelette, articulations, viscères, système nerveux, artères, veines, lymphatique) et treize régions ;
3. lissage par subdivision de Loop des maillages trop anguleux (variante détaillée seulement), puis décimation de tous les maillages, dans la limite d'un écart de quelques centièmes à quelques dixièmes de millimètre selon le tissu ;
4. report dans un attribut `_SECOND` de la délimitation que le modèle source fait lui-même entre deux tissus d'un même objet : tendon et corps charnu d'un muscle, cartilage et os, racine et couronne d'une dent ;
5. recalcul des normales, conversion en mètres ;
6. écriture au format GLB compressé : positions ramenées sur une grille de 0,05 mm, normales codées sur deux octets, puis compression sans perte supplémentaire (extensions glTF `KHR_mesh_quantization` et `EXT_meshopt_compression`).

Aucune structure n'a été inventée, déplacée ou redessinée. Les teintes sont un choix d'affichage : les fichiers FBX ne contiennent pas les couleurs de l'atlas d'origine.

## Noms des structures

Les noms français et latins du fichier `data/noms-corps.js` viennent de la table de traduction de Z-Anatomy (`Translations0.txt`, même dépôt, même licence CC BY-SA 4.0). Les corrections apportées sont listées dans `data/noms-corrections.js`.

## Conditions de réutilisation

Ces fichiers sont diffusés sous **CC BY-SA 4.0**, comme l'exige la licence de leur source. Vous pouvez les copier, les modifier et les redistribuer, y compris à des fins commerciales, à condition de citer les sources ci-dessus et de diffuser vos propres versions modifiées sous la même licence.

Cette obligation porte sur les modèles et sur la table de noms dérivée de Z-Anatomy. Le code de l'application et les textes des fiches sont des œuvres distinctes.
