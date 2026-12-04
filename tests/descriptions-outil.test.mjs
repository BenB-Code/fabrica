// Lecture et appariement des descriptions de Z-Anatomy (tools/lib/descriptions.mjs).
// Ces textes viennent de Wikipédia, repris tels quels par un tiers : l'outil ne
// garde que ce dont la provenance est écrite dans le fichier, et rien d'ambigu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nomDuFichier, cle, lireDescription, defauts, indexer, trouver, construire, couverture } from '../tools/lib/descriptions.mjs';

/** Un fichier tel que Z-Anatomy les écrit : deux lignes vides, le titre en capitales, le texte, l'adresse. */
const fichier = (titre, corps, adresse) => `\n\n${titre}\n\n\n${corps}\n\n\n\n${adresse}`;
const FR = 'https://fr.wikipedia.org/wiki/';
const EN = 'https://en.wikipedia.org/wiki/';

// ------------------------------------------------------------ nom du fichier

test('le nom d’un fichier français est celui de la structure, sans le suffixe de langue', () => {
  assert.equal(nomDuFichier('Long thoracic nerve-FR.txt', 'fr'), 'Long thoracic nerve');
  assert.equal(nomDuFichier('(Cisterna chyli)-FR.txt', 'fr'), '(Cisterna chyli)');
});

test('les variantes de suffixe rencontrées dans la source sont reconnues', () => {
  assert.equal(nomDuFichier('Inferior temporal gyrus-fR.txt', 'fr'), 'Inferior temporal gyrus');
  assert.equal(nomDuFichier('Sacro-iliac dimpleFR.txt', 'fr'), 'Sacro-iliac dimple');
});

test('un fichier français sans suffixe de langue est écarté : son nom n’est pas celui d’une structure', () => {
  assert.equal(nomDuFichier('Strie terminale.txt', 'fr'), null);
});

test('le nom d’un fichier anglais est celui de la structure', () => {
  assert.equal(nomDuFichier('Humerus.txt', 'en'), 'Humerus');
  assert.equal(nomDuFichier('(Adductor minimus).txt', 'en'), '(Adductor minimus)');
});

test('ce qui n’est pas un fichier texte est écarté', () => {
  assert.equal(nomDuFichier('source.json', 'en'), null);
  assert.equal(nomDuFichier('Humerus', 'en'), null);
});

// ----------------------------------------------------- clé de rapprochement

test('deux graphies d’un même nom ont la même clé : casse, espaces, parenthèses, astérisque', () => {
  assert.equal(cle('Atlas(C1)'), cle('Atlas (C1)'));
  assert.equal(cle('(Iliopectineal bursa)'), cle('Iliopectineal bursa'));
  assert.equal(cle('Orbital part of  inferior frontal gyrus'), cle('Orbital part of inferior frontal gyrus'));
  assert.equal(cle('Vestibule '), cle('Vestibule'));
  assert.equal(cle('superior parathyroid gland'), cle('Superior parathyroid gland'));
  assert.equal(cle('Precentral sulcus (inferior part)*'), cle('Precentral sulcus (inferior part)'));
});

test('deux structures différentes gardent des clés différentes', () => {
  assert.notEqual(cle('Left atrium'), cle('Right atrium'));
  assert.notEqual(cle('Vertebra T1'), cle('Vertebra T10'));
  assert.notEqual(cle('Biceps brachii muscle'), cle('Biceps brachii'), 'aucun mot n’est retiré : « muscle » compte');
});

// ------------------------------------------------------- lecture d'un fichier

test('un fichier français donne l’article d’origine et ses paragraphes, sans le titre', () => {
  const d = lireDescription(fichier('NERF THORACIQUE LONG', 'Le nerf thoracique long est un nerf moteur.\n\nIl innerve le muscle dentelé antérieur.', `${FR}Nerf_thoracique_long`), 'fr');
  assert.deepEqual(d, { article: 'Nerf_thoracique_long', blocs: ['Le nerf thoracique long est un nerf moteur.', 'Il innerve le muscle dentelé antérieur.'] });
});

test('les titres de section et les listes sont reconnus', () => {
  const corps = ['Introduction.', '', '== Origine ==', 'Il naît de :', '-la tubérosité du calcanéus', '-l’aponévrose plantaire', '=== Détail ===', '    en haut', '    en avant'].join('\n');
  const d = lireDescription(fichier('MUSCLE', corps, `${FR}Muscle`), 'fr');
  assert.deepEqual(d.blocs, [
    'Introduction.',
    { titre: 'Origine', niveau: 2 },
    'Il naît de :',
    { liste: ['la tubérosité du calcanéus', 'l’aponévrose plantaire'] },
    { titre: 'Détail', niveau: 3 },
    { liste: ['en haut', 'en avant'] },
  ]);
});

test('une puce peut être un tiret suivi d’une espace, un tiret collé à un chiffre ou un gros point', () => {
  const d = lireDescription(fichier('ARTÈRE', 'Elle donne :\n- la première branche\n-12 à 15 branches jéjunales\n• une branche terminale', `${FR}Art%C3%A8re`), 'fr');
  assert.deepEqual(d.blocs, ['Elle donne :', { liste: ['la première branche', '12 à 15 branches jéjunales', 'une branche terminale'] }]);
});

test('le niveau d’un titre est ramené entre 2 et 4', () => {
  const d = lireDescription(fichier('MUSCLE', 'Texte.\n=Diagnostic=\nUn.\n===== Origine =====\nDeux.', `${FR}Muscle`), 'fr');
  assert.deepEqual(d.blocs, ['Texte.', { titre: 'Diagnostic', niveau: 2 }, 'Un.', { titre: 'Origine', niveau: 4 }, 'Deux.']);
});

test('les sections de renvoi sont retirées avec tout ce qu’elles contiennent', () => {
  const corps = ['Texte.', '== Notes et références ==', 'Gray’s Anatomy', '=== Articles connexes ===', 'Muscle voisin', '== Action ==', 'Il fléchit le pouce.', '== Liens externes ==', 'Ressource'].join('\n');
  const d = lireDescription(fichier('MUSCLE', corps, `${FR}Muscle`), 'fr');
  assert.deepEqual(d.blocs, ['Texte.', { titre: 'Action', niveau: 2 }, 'Il fléchit le pouce.']);
});

test('un titre resté sans texte est retiré, sauf s’il coiffe des sous-sections qui en ont', () => {
  const corps = ['Texte.', '== Description ==', '== Anatomie ==', '=== Origine ===', 'Elle naît de l’aorte.', '== Variations anatomiques =='].join('\n');
  const d = lireDescription(fichier('ARTÈRE', corps, `${FR}Art%C3%A8re`), 'fr');
  assert.deepEqual(d.blocs, ['Texte.', { titre: 'Anatomie', niveau: 2 }, { titre: 'Origine', niveau: 3 }, 'Elle naît de l’aorte.']);
});

test('les appels de note, tabulations et espaces en trop sont nettoyés', () => {
  const d = lireDescription(fichier('MUSCLE', 'Le muscle\test  court.[1] Il est plat.[12]\n[1]', `${FR}Muscle`), 'fr');
  assert.deepEqual(d.blocs, ['Le muscle est court. Il est plat.']);
});

test('une ligne qui porte une adresse ou un renvoi de portail est retirée', () => {
  const corps = ['Texte.', 'Échographie des lésions du tendon sur www.exemple.net', 'Voir https://exemple.org/page', 'Portail de l’anatomie  Portail de la médecine'].join('\n');
  const d = lireDescription(fichier('MUSCLE', corps, `${FR}Muscle`), 'fr');
  assert.deepEqual(d.blocs, ['Texte.']);
});

test('un second titre en capitales, en tête du texte, est retiré : l’article est déjà nommé par son adresse', () => {
  const en = lireDescription(fichier('TEMPORAL PLANE', 'SUPERIOR TEMPORAL GYRUS\nThe superior temporal gyrus is one of three gyri.', `${EN}Superior_temporal_gyrus`), 'en');
  assert.deepEqual(en.blocs, ['The superior temporal gyrus is one of three gyri.']);
  const fr = lireDescription(fichier('ARC AORTIQUE', '/CROSSE DE L\'AORTE\nLa crosse de l’aorte fait suite à l’aorte ascendante.', `${FR}Crosse_de_l%27aorte`), 'fr');
  assert.deepEqual(fr.blocs, ['La crosse de l’aorte fait suite à l’aorte ascendante.']);
});

test('une ligne en capitales au milieu du texte vaut titre de section', () => {
  const corps = 'Le fornix relie l’hippocampe aux corps mamillaires.\n    STRUCTURE\nIl a deux piliers.';
  const fr = lireDescription(fichier('FORNIX', corps, `${FR}Fornix`), 'fr');
  assert.deepEqual(fr.blocs, ['Le fornix relie l’hippocampe aux corps mamillaires.', { titre: 'Structure', niveau: 2 }, 'Il a deux piliers.']);
  const en = lireDescription(fichier('FORNIX', 'The fornix is a bundle of nerve fibers.\n    STRUCTURE\nIt has two columns.', `${EN}Fornix_(neuroanatomy)`), 'en');
  assert.deepEqual(en.blocs, ['The fornix is a bundle of nerve fibers.'], 'l’introduction anglaise s’arrête à ce titre');
});

test('les parenthèses vidées de leur prononciation sont retirées, et la ponctuation recollée', () => {
  const lis = (t) => lireDescription(fichier('TITRE', t, `${EN}Titre`), 'en').blocs[0];
  assert.equal(lis('The basilar artery () is one of the arteries.'), 'The basilar artery is one of the arteries.');
  assert.equal(lis('The amygdala (; plural: amygdalae) is a cluster.'), 'The amygdala (plural: amygdalae) is a cluster.');
  assert.equal(lis('Stabilised by the radial muscles ( ), it flexes.'), 'Stabilised by the radial muscles, it flexes.');
  assert.equal(lis('The cricoid cartilage , or simply cricoid, is a ring .'), 'The cricoid cartilage, or simply cricoid, is a ring.');
});

test('un renvoi « See » ou « Voir » n’est pas un texte', () => {
  assert.deepEqual(lireDescription(fichier('VERTEBRA T2', 'See: thoracic vertebrae.', `${EN}Thoracic_vertebrae`), 'en'), { article: 'Thoracic_vertebrae', blocs: [] });
  const en = lireDescription(fichier('TRANSVERSE SINUS', 'The transverse sinuses are two areas beneath the brain.\nSee diagram (at right): labeled under the brain.\nSeen from above, they are wide.', `${EN}Transverse_sinuses`), 'en');
  assert.deepEqual(en.blocs, ['The transverse sinuses are two areas beneath the brain.', 'Seen from above, they are wide.']);
  const fr = lireDescription(fichier('MUSCLE', 'Le muscle est plat.\nVoir aussi l’article détaillé.', `${FR}Muscle`), 'fr');
  assert.deepEqual(fr.blocs, ['Le muscle est plat.']);
});

test('une ligne en retrait isolée reste un paragraphe ; une puce isolée reste une liste', () => {
  const d = lireDescription(fichier('MUSCLE', 'Il se termine ainsi :\n    seule ligne en retrait\nInsertion distale:\n-face externe de la phalange.', `${FR}Muscle`), 'fr');
  assert.deepEqual(d.blocs, ['Il se termine ainsi :', 'seule ligne en retrait', 'Insertion distale:', { liste: ['face externe de la phalange.'] }]);
});

test('un texte que Z-Anatomy a marqué « à vérifier » est écarté', () => {
  const d = lireDescription(fichier('MENINGEAL BRANCH OF MAXILLARY NERVE', 'MENINGEAL BRANCH OF THE MANDIBULAR NERVE (to be verified)\nThe meningeal branch supplies the dura mater.', `${EN}Meningeal_branch`), 'en');
  assert.deepEqual(d, { ecart: 'verifier' });
});

test('en anglais, seule l’introduction de l’article est gardée', () => {
  const corps = ['The humerus is a long bone in the arm.', 'It connects the scapula and the forearm.', '== Structure ==', 'The upper extremity consists of a head.', '-neck'].join('\n');
  const d = lireDescription(fichier('HUMERUS', corps, `${EN}Humerus`), 'en');
  assert.deepEqual(d, { article: 'Humerus', blocs: ['The humerus is a long bone in the arm.', 'It connects the scapula and the forearm.'] });
});

test('un texte anglais qui commence par un titre de section ne laisse que l’article', () => {
  const d = lireDescription(fichier('FIFTH RIB', '== Structure of the rib cage ==\nRibs are described based on their location.', `${EN}Rib_cage`), 'en');
  assert.deepEqual(d, { article: 'Rib_cage', blocs: [] });
});

test('les restes de syntaxe situés après l’introduction anglaise ne font pas écarter le fichier', () => {
  const d = lireDescription(fichier('LEFT VENTRICLE', 'The left ventricle is one of four chambers.\n== Function ==\nThis can happen.((cn}}', `${EN}Ventricle_(heart)`), 'en');
  assert.deepEqual(d.blocs, ['The left ventricle is one of four chambers.']);
});

test('l’adresse peut porter une ancre, des parenthèses ou un codage en pourcentage', () => {
  for (const article of ['Fornix_(neuroanatomy)#Commissure', 'Muscle_abducteur_de_l%27hallux', 'Sinus_coronaire_(c%C5%93ur)', "Rotter's_lymph_nodes"]) {
    const langue = article.includes('%') ? 'fr' : 'en';
    const d = lireDescription(fichier('TITRE', 'Texte.', `${langue === 'fr' ? FR : EN}${article}`), langue);
    assert.equal(d.article, article);
  }
});

test('un fichier sans adresse Wikipédia en dernière ligne est écarté : sa provenance n’est pas écrite', () => {
  assert.deepEqual(lireDescription(fichier('NECK OF MALLEUS', 'Middle part of the malleus.', ''), 'en'), { ecart: 'adresse' });
  assert.deepEqual(lireDescription(fichier('APICAL NODES', 'Nodes.', 'https://ta2viewer.openanatomy.org/?id=5202'), 'en'), { ecart: 'adresse' });
  assert.deepEqual(lireDescription(fichier('SHEATH', 'Bony curvature.', 'Feneis 34.9'), 'en'), { ecart: 'adresse' });
});

test('l’adresse doit être celle de Wikipédia dans la langue du dossier', () => {
  assert.deepEqual(lireDescription(fichier('HUMÉRUS', 'Texte.', `${EN}Humerus`), 'fr'), { ecart: 'adresse' });
  assert.deepEqual(lireDescription(fichier('HUMERUS', 'Text.', `${FR}Hum%C3%A9rus`), 'en'), { ecart: 'adresse' });
});

test('une adresse au contenu inattendu est écartée', () => {
  for (const mauvaise of [`${EN}Humerus"onmouseover="x`, `${EN}Humerus<script>`, `${EN}Humerus?action=edit`, `${EN}Hum%E9%`, `${EN}`, 'http://en.wikipedia.org/wiki/Humerus', 'https://en.wikipedia.org.exemple.net/wiki/Humerus']) {
    assert.deepEqual(lireDescription(fichier('HUMERUS', 'Text.', mauvaise), 'en'), { ecart: 'adresse' }, mauvaise);
  }
});

test('un fichier dont la première ligne n’est pas un titre en capitales est écarté', () => {
  const note = '\n\n! Confusion between the latest definitions of brain and cerebrum !\n\nBRAIN\n\nThe brain is an organ.\n\nhttps://en.wikipedia.org/wiki/Brain';
  assert.deepEqual(lireDescription(note, 'en'), { ecart: 'titre' });
  assert.deepEqual(lireDescription(fichier('ENDO-ABDOMINAL FASCIA (to be verified)', 'Text.', `${EN}Fascia`), 'en'), { ecart: 'titre' });
});

test('une page d’homonymie est écartée', () => {
  assert.deepEqual(lireDescription(fichier('PALM', 'Palm most commonly refers to:\n-Palm of the hand\n-Palm trees', `${EN}Palm`), 'en'), { ecart: 'homonymie' });
  assert.deepEqual(lireDescription(fichier('ATLAS', 'Atlas may refer to:', `${EN}Atlas`), 'en'), { ecart: 'homonymie' });
  assert.deepEqual(lireDescription(fichier('ATLAS', 'Cette page d’homonymie répertorie les différents sujets.', `${FR}Atlas`), 'fr'), { ecart: 'homonymie' });
  assert.deepEqual(lireDescription(fichier('ATLAS', 'Atlas peut désigner :', `${FR}Atlas`), 'fr'), { ecart: 'homonymie' });
});

test('un texte gardé qui porte des restes de syntaxe est écarté', () => {
  for (const reste of ['Texte {{citation}} mal converti.', 'Formule {\\displaystyle x} restée.', 'Lien [[Muscle]] resté.', 'Balise <ref>restée</ref>.']) {
    assert.deepEqual(lireDescription(fichier('MUSCLE', reste, `${FR}Muscle`), 'fr'), { ecart: 'syntaxe' }, reste);
  }
});

test('un fichier sans texte entre le titre et l’adresse ne laisse que l’article', () => {
  assert.deepEqual(lireDescription(fichier('TEMPORAL LINE', '', `${EN}Temporal_line`), 'en'), { article: 'Temporal_line', blocs: [] });
});

test('un fichier vide est écarté', () => {
  assert.deepEqual(lireDescription('', 'en'), { ecart: 'adresse' });
  assert.deepEqual(lireDescription('\n\n\n', 'fr'), { ecart: 'adresse' });
});

test('les fins de ligne de Windows ne changent rien', () => {
  const d = lireDescription(fichier('HUMÉRUS', 'Un.\nDeux.', `${FR}Hum%C3%A9rus`).replace(/\n/g, '\r\n'), 'fr');
  assert.deepEqual(d, { article: 'Hum%C3%A9rus', blocs: ['Un.', 'Deux.'] });
});

test('l’apostrophe typographique d’une adresse devient l’apostrophe droite des titres de Wikipédia', () => {
  // Wikipédia écrit ses titres avec l'apostrophe droite : l'adresse à apostrophe typographique ne mène à aucun article
  const codee = lireDescription(fichier('LIGAMENT', 'Le ligament est épais.', `${FR}Ligament_de_l%E2%80%99articulation_du_coude`), 'fr');
  assert.equal(codee.article, 'Ligament_de_l%27articulation_du_coude');
  const litterale = lireDescription(fichier('LIGAMENT', 'Le ligament est épais.', `${FR}Ligament_de_l’articulation_du_coude`), 'fr');
  assert.equal(litterale.article, 'Ligament_de_l%27articulation_du_coude');
  const droite = lireDescription(fichier('MUSCLE', 'Le muscle est long.', `${FR}Muscle_abducteur_de_l%27hallux`), 'fr');
  assert.equal(droite.article, 'Muscle_abducteur_de_l%27hallux', 'une adresse déjà juste n’est pas touchée');
});

// --------------------------------------------------- contrôle d'une description
// Ce que l'application reçoit est recontrôlé par « npm run check » : la fiche
// affiche ces données telles quelles, et bâtit un lien sur le titre de l'article.

test('une description bien formée n’a aucun défaut', () => {
  const d = { article: 'Hum%C3%A9rus', blocs: ['Texte.', { titre: 'Origine', niveau: 2 }, { liste: ['un', 'deux'] }] };
  assert.deepEqual(defauts(d, 'fr'), []);
  assert.deepEqual(defauts({ article: 'Rib_cage#Ribs', blocs: [] }, 'en'), [], 'un article connu sans texte est admis');
});

test('un titre d’article inattendu est un défaut : le lien de la fiche est bâti dessus', () => {
  for (const article of ['', 'Humerus?x=1', 'Humerus"', '//exemple.net/x', 'Hum%E9%', '#Ancre', 'A#b#c', 'Hum erus', undefined, 12]) {
    assert.equal(defauts({ article, blocs: [] }, 'en').length, 1, String(article));
  }
});

test('un bloc mal formé est un défaut', () => {
  const mauvais = ['', ' texte', 'texte ', 'deux  espaces', 'reste {{modèle}}', 12, null, {}, { titre: '', niveau: 2 }, { titre: 'Origine', niveau: 5 }, { titre: 'Origine' }, { liste: [] }, { liste: ['un', ''] }, { liste: 'un' }, { titre: 'Origine', niveau: 2, liste: ['un'] }];
  for (const b of mauvais) assert.equal(defauts({ article: 'Muscle', blocs: [b] }, 'fr').length, 1, JSON.stringify(b));
  assert.equal(defauts({ article: 'Muscle', blocs: 'texte' }, 'fr').length, 1);
});

test('en anglais, un titre de section est un défaut : seule l’introduction est gardée', () => {
  assert.equal(defauts({ article: 'Humerus', blocs: ['Text.', { titre: 'Structure', niveau: 2 }, 'More.'] }, 'en').length, 1);
});

test('ce que rend la lecture d’un fichier n’a aucun défaut', () => {
  const corps = ['Intro () du muscle.[1]', '== Origine ==', '-la tubérosité', '    en haut', '    en avant', '===== Détail =====', 'Fin.'].join('\n');
  assert.deepEqual(defauts(lireDescription(fichier('MUSCLE', corps, `${FR}Muscle_(anatomie)`), 'fr'), 'fr'), []);
});

// ---------------------------------------------------------------- appariement

const desc = (nom, article = nom.replace(/ /g, '_')) => ({ nom, article, blocs: [`Texte de ${nom}.`] });

test('une structure retrouve la description qui porte exactement son nom', () => {
  const index = indexer([desc('Humerus'), desc('Femur')]);
  assert.equal(trouver(index, 'Humerus').nom, 'Humerus');
  assert.equal(trouver(index, 'Tibia'), null);
});

test('à défaut du nom exact, la graphie voisine sert, si elle est seule', () => {
  const index = indexer([desc('Atlas(C1)'), desc('(Iliopectineal bursa)')]);
  assert.equal(trouver(index, 'Atlas (C1)').nom, 'Atlas(C1)');
  assert.equal(trouver(index, 'Iliopectineal bursa').nom, '(Iliopectineal bursa)');
});

test('le nom exact l’emporte sur une graphie voisine', () => {
  const index = indexer([desc('(Vermian fossa)', 'A'), desc('Vermian fossa', 'B')]);
  assert.equal(trouver(index, 'Vermian fossa').article, 'B');
  assert.equal(trouver(index, '(Vermian fossa)').article, 'A');
});

test('deux graphies voisines sans nom exact : aucune n’est choisie', () => {
  const index = indexer([desc('(Vermian fossa)', 'A'), desc('Vermian  fossa', 'B')]);
  assert.equal(trouver(index, 'Vermian fossa'), null);
  assert.deepEqual(index.ambigus, [['(Vermian fossa)', 'Vermian  fossa']]);
});

// ----------------------------------------------------------------- assemblage

const source = (nom, corps, article, langue) => ({ fichier: langue === 'fr' ? `${nom}-FR.txt` : `${nom}.txt`, texte: fichier(nom.toUpperCase(), corps, `${langue === 'fr' ? FR : EN}${article}`) });
const BASES = [
  { base: 'humerus', anglais: 'Humerus' },
  { base: 'tibia', anglais: 'Tibia' },
  { base: 'distal-phalanx', anglais: 'Distal phalanx' },
  { base: 'maxillary-branch', anglais: 'Meningeal branch of maxillary nerve' },
  { base: 'vomer', anglais: 'Vomer' },
];

test('l’assemblage range les descriptions par structure et par langue', () => {
  const r = construire({
    bases: BASES, fiches: {}, ecarts: { articles: {}, associations: {} },
    fichiers: {
      fr: [source('Humerus', 'L’humérus est un os du bras.\n== Description ==\nIl est long.', 'Hum%C3%A9rus', 'fr')],
      en: [source('Humerus', 'The humerus is a long bone.\n== Structure ==\nIt has a head.', 'Humerus', 'en'), source('Vomer', 'The vomer is an unpaired bone.', 'Vomer', 'en')],
    },
  });
  assert.deepEqual(r.descriptions.fr, { humerus: { article: 'Hum%C3%A9rus', blocs: ['L’humérus est un os du bras.', { titre: 'Description', niveau: 2 }, 'Il est long.'] } });
  assert.deepEqual(r.descriptions.en, { humerus: { article: 'Humerus', blocs: ['The humerus is a long bone.'] }, vomer: { article: 'Vomer', blocs: ['The vomer is an unpaired bone.'] } });
});

test('une structure qui a sa fiche ne reçoit pas de description', () => {
  const r = construire({ bases: BASES, fiches: { tibia: { nom: 'Tibia' } }, ecarts: { articles: {}, associations: {} }, fichiers: { fr: [], en: [source('Tibia', 'The tibia is a bone.', 'Tibia', 'en')] } });
  assert.deepEqual(r.descriptions.en, {});
  assert.equal(r.bilan.en.avecFiche, 1);
});

test('un article écarté à la relecture ne sert à aucune structure, et le motif est rapporté', () => {
  const ecarts = { articles: { en: { Phalanx: 'formation militaire, pas l’os' } }, associations: {} };
  const r = construire({ bases: BASES, fiches: {}, ecarts, fichiers: { fr: [], en: [source('Distal phalanx', 'The phalanx was a military formation.', 'Phalanx', 'en')] } });
  assert.deepEqual(r.descriptions.en, {});
  assert.deepEqual(r.bilan.en.relecture, [{ nom: 'Distal phalanx', article: 'Phalanx', motif: 'formation militaire, pas l’os' }]);
});

test('une association écartée à la relecture ne touche que la structure nommée', () => {
  const ecarts = { articles: {}, associations: { en: { 'Meningeal branch of maxillary nerve': 'l’article porte sur un autre nerf' } } };
  const r = construire({
    bases: BASES, fiches: {}, ecarts,
    fichiers: { fr: [], en: [source('Meningeal branch of maxillary nerve', 'It is a branch of the mandibular nerve.', 'Meningeal_branch_of_the_mandibular_nerve', 'en'), source('Vomer', 'The vomer is a bone.', 'Vomer', 'en')] },
  });
  assert.deepEqual(Object.keys(r.descriptions.en), ['vomer']);
  assert.equal(r.bilan.en.relecture.length, 1);
});

test('le bilan compte ce qui est lu, écarté, apparié et resté sans structure', () => {
  const r = construire({
    bases: BASES, fiches: {}, ecarts: { articles: {}, associations: {} },
    fichiers: { fr: [], en: [
      source('Humerus', 'The humerus is a bone.', 'Humerus', 'en'),
      source('Acetabulum', 'The acetabulum is a socket.', 'Acetabulum', 'en'),
      { fichier: 'Neck of malleus.txt', texte: fichier('NECK OF MALLEUS', 'Middle part of the malleus.', '') },
      { fichier: 'Translations.txt', texte: 'English;Latin;Français\nVertical;Verticalis;Vertical' },
      { fichier: 'source.json', texte: '{}' },
    ] },
  });
  const b = r.bilan.en;
  assert.equal(b.fichiers, 4, 'source.json n’est pas un fichier de description');
  assert.deepEqual(b.ecartes, { adresse: 2 });
  assert.equal(b.retenus, 2);
  assert.equal(b.apparies, 1);
  assert.equal(b.sansStructure, 1);
});

test('une règle de relecture qui ne sert plus est signalée', () => {
  const ecarts = { articles: { en: { Phalanx: 'formation militaire' } }, associations: { fr: { 'Costotransverse ligament': 'autre ligament' } } };
  const r = construire({ bases: BASES, fiches: {}, ecarts, fichiers: { fr: [], en: [source('Vomer', 'The vomer is a bone.', 'Vomer', 'en')] } });
  assert.deepEqual(r.bilan.en.reglesInutiles, ['article « Phalanx »']);
  assert.deepEqual(r.bilan.fr.reglesInutiles, ['association « Costotransverse ligament »']);
});

test('les descriptions sortent dans l’ordre alphabétique des structures, pour un fichier stable', () => {
  const r = construire({ bases: BASES, fiches: {}, ecarts: { articles: {}, associations: {} }, fichiers: { fr: [], en: [source('Vomer', 'The vomer is a bone.', 'Vomer', 'en'), source('Humerus', 'The humerus is a bone.', 'Humerus', 'en')] } });
  assert.deepEqual(Object.keys(r.descriptions.en), ['humerus', 'vomer']);
});

// ------------------------------------------------------------------ couverture
// Chaque nom sans fiche tombe dans une seule classe : celle que la fiche montrera.

const COUVERTES = {
  fr: { humerus: { article: 'Hum%C3%A9rus', blocs: ['Os du bras.'] }, 'fifth-rib': { article: 'C%C3%B4te_(anatomie)', blocs: [] } },
  en: { humerus: { article: 'Humerus', blocs: ['A long bone.'] }, vomer: { article: 'Vomer', blocs: ['An unpaired bone.'] } },
};
const noms = (liste) => liste.map((b) => b.base);

test('la couverture range chaque nom sans fiche dans une seule classe', () => {
  const bases = [{ base: 'humerus' }, { base: 'vomer' }, { base: 'fifth-rib' }, { base: 'fascia' }, { base: 'tibia' }];
  const c = couverture({ bases, fiches: { tibia: {} }, descriptions: COUVERTES });
  assert.deepEqual(noms(c.sansFiche), ['humerus', 'vomer', 'fifth-rib', 'fascia'], 'une structure qui a sa fiche ne compte pas');
  assert.deepEqual(noms(c.francais), ['humerus'], 'un texte français, qu’un texte anglais existe ou non');
  assert.deepEqual(noms(c.anglais), ['vomer'], 'un texte anglais, faute de texte français');
  assert.deepEqual(noms(c.lienSeul), ['fifth-rib'], 'un article connu, aucun texte');
  assert.deepEqual(noms(c.rien), ['fascia']);
});

test('un article français sans texte laisse compter le texte anglais, comme dans la fiche', () => {
  const descriptions = { fr: { rib: { article: 'C%C3%B4te_(anatomie)', blocs: [] } }, en: { rib: { article: 'Rib', blocs: ['A curved bone.'] } } };
  const c = couverture({ bases: [{ base: 'rib' }], descriptions });
  assert.deepEqual(noms(c.anglais), ['rib']);
  assert.deepEqual(c.lienSeul, []);
});

test('la couverture rend les entrées reçues, pour que l’appelant compte leurs structures', () => {
  const humerus = { base: 'humerus', pieces: 2 };
  assert.equal(couverture({ bases: [humerus], descriptions: COUVERTES }).francais[0], humerus);
});

test('sans aucune table, tout reste sans description', () => {
  const c = couverture({ bases: [{ base: 'humerus' }], descriptions: {} });
  assert.deepEqual(noms(c.rien), ['humerus']);
});
