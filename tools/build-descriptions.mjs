// Apparie les descriptions de Z-Anatomy aux structures du modèle qui n'ont pas
// de fiche, et écrit ce que l'application en montre :
//   data/descriptions/fr.json   définitions en français, gardées en entier
//   data/descriptions/en.json   introductions d'articles en anglais
//
//   node tools/build-descriptions.mjs            écrit les deux fichiers
//   node tools/build-descriptions.mjs --bilan    n'écrit rien : détail de ce qui est écarté ou manque
//
// Ces textes viennent de Wikipédia, par l'intermédiaire de Z-Anatomy : ils sont
// sous licence CC BY-SA 4.0 et personne ne les a relus ici. Un fichier n'est
// repris que si l'adresse de son article est écrite en dernière ligne, et s'il
// porte le nom exact d'une structure du modèle (tools/lib/descriptions.mjs). Ce
// que la relecture a écarté est listé, avec son motif, dans
// tools/descriptions-ecarts.mjs.
//
// Les sources se téléchargent avec « npm run fetch:descriptions ».
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SOURCES, construire, couverture, defauts, titreArticle } from './lib/descriptions.mjs';
import { ECARTS } from './descriptions-ecarts.mjs';
import { FICHES } from '../data/structures.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, 'sources', 'z-anatomy-descriptions');
const manifeste = join(root, 'assets', 'models', 'corps', 'manifeste.json');
for (const [f, aide] of [[join(source, 'source.json'), 'npm run fetch:descriptions'], [manifeste, 'npm run build:corps']]) if (!existsSync(f)) { console.error(`Fichier absent : ${f}\n  -> lancez « ${aide} »`); process.exit(1); }

const NOMS = { fr: 'français', en: 'anglais' };
const nf = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const origine = JSON.parse(readFileSync(join(source, 'source.json'), 'utf8'));
const structures = JSON.parse(readFileSync(manifeste, 'utf8')).structures;
// un nom de base par structure, côté mis à part ; « pieces » : une ou deux structures, selon les côtés
const bases = []; const parBase = new Map();
for (const s of structures) { let b = parBase.get(s.base); if (!b) { b = { base: s.base, anglais: s.anglais, pieces: 0 }; parBase.set(s.base, b); bases.push(b); } b.pieces++; }

// les textes sont lus comme des données : rien de ce dossier n'est exécuté ni importé
const fichiers = {};
for (const [langue, { dossier }] of Object.entries(SOURCES)) fichiers[langue] = readdirSync(join(source, dossier)).sort().map((fichier) => ({ fichier, texte: readFileSync(join(source, dossier, fichier), 'utf8') }));

const { descriptions, bilan } = construire({ bases, fiches: FICHES, ecarts: ECARTS, fichiers });

// ------------------------------------------------------------------- bilan
const c = couverture({ bases, fiches: FICHES, descriptions });
const somme = (liste) => liste.reduce((n, b) => n + b.pieces, 0);
console.log(`Descriptions de Z-Anatomy (commit ${origine.commit.slice(0, 10)}). Modèle : ${nf(bases.length)} noms de base, dont ${nf(c.sansFiche.length)} sans fiche (${nf(somme(c.sansFiche))} structures).`);
for (const [langue, b] of Object.entries(bilan)) {
  const ecartes = Object.entries(b.ecartes).map(([motif, n]) => `${n} ${{ adresse: 'sans adresse Wikipédia', titre: 'au titre inattendu', nom: 'au nom de fichier inattendu', homonymie: 'page d’homonymie', syntaxe: 'avec des restes de syntaxe', verifier: 'marqués « à vérifier » par Z-Anatomy' }[motif] || motif}`).join(', ');
  console.log(`  ${NOMS[langue]} : ${nf(b.fichiers)} fichiers lus, ${nf(b.retenus)} retenus (écartés : ${ecartes || 'aucun'}).`);
  console.log(`      ${nf(b.apparies)} repris pour une structure sans fiche, dont ${b.sansTexte} sans texte (lien seul) ; ${b.avecFiche} laissés de côté, la structure ayant sa fiche ; ${b.relecture.length} écartés à la relecture ; ${nf(b.sansStructure)} sans structure du même nom dans le modèle.`);
  for (const r of b.reglesInutiles) console.log(`      ATTENTION  règle de relecture sans objet (tools/descriptions-ecarts.mjs) : ${r}`);
}
console.log(`Structures sans fiche : texte en français pour ${nf(c.francais.length)} noms (${nf(somme(c.francais))} structures) ; en anglais seulement pour ${nf(c.anglais.length)} (${nf(somme(c.anglais))}) ; article connu sans texte pour ${c.lienSeul.length} (${somme(c.lienSeul)}) ; rien pour ${nf(c.rien.length)} (${nf(somme(c.rien))}).`);

if (process.argv.includes('--bilan')) {
  for (const [langue, b] of Object.entries(bilan)) {
    console.log(`\n— ${NOMS[langue]}`);
    console.log('Écartés à la relecture :\n' + (b.relecture.map((r) => `  ${r.nom} → ${titreArticle(r.article)} : ${r.motif}`).join('\n') || '  aucun'));
    console.log('Noms de fichiers qui ne diffèrent que par la graphie :\n' + (b.ambigus.map((a) => '  ' + a.join(' / ')).join('\n') || '  aucun'));
    // aide à la relecture : les articles dont le titre n'est pas le nom de la structure
    const sujet = (s) => s.toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[’'_-]/g, ' ').replace(/\bmuscles?\b/g, ' ').replace(/\s+/g, ' ').trim();
    const parArticle = new Map();
    if (langue === 'en') for (const { base, anglais } of bases) { const d = descriptions.en[base]; if (!d) continue; const t = titreArticle(d.article); if (sujet(t) !== sujet(anglais)) parArticle.set(d.article, [...(parArticle.get(d.article) || []), anglais]); }
    if (parArticle.size) console.log(`Articles dont le titre n’est pas le nom de la structure (${parArticle.size}) :\n` + [...parArticle].sort((x, y) => (x[0] < y[0] ? -1 : 1)).map(([a, noms]) => `  ${decodeURIComponent(a).replace(/_/g, ' ')} ← ${noms.join(' ; ')}`).join('\n'));
  }
  console.log(`\nStructures sans fiche, sans description ni article (${c.rien.length}) :\n  ` + c.rien.map((b) => b.anglais).join('\n  '));
  process.exit(0);
}

// ----------------------------------------------------------------- écriture
// Ce qui va être publié est d'abord contrôlé comme « npm run check » le fera.
const mauvais = Object.entries(descriptions).flatMap(([langue, table]) => Object.entries(table).flatMap(([base, d]) => defauts(d, langue).map((m) => `${langue} · ${base} : ${m}`)));
if (mauvais.length) { console.error(`Rien n’est écrit : ${mauvais.length} défaut(s) dans les descriptions.\n  ` + mauvais.slice(0, 20).join('\n  ')); process.exit(1); }

// Une description par ligne : le fichier se relit, et une nouvelle construction
// ne change que les lignes concernées. Pas de date : à sources égales, le
// fichier produit est le même, octet pour octet.
const sortie = join(root, 'data', 'descriptions');
mkdirSync(sortie, { recursive: true });
for (const [langue, { dossier, hote, etendue }] of Object.entries(SOURCES)) {
  const entete = {
    langue,
    source: `Articles de ${hote}, tels que Z-Anatomy les a repris (dépôt ${origine.depot.replace(/^https:\/\/github\.com\/|\.git$/g, '')}, dossier ${origine.chemin}/${dossier}, commit ${origine.commit.slice(0, 10)})`,
    licence: 'CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/deed.fr',
    modifications: `Appariement aux structures du modèle par tools/build-descriptions.mjs. ${etendue === 'introduction' ? 'Seule l’introduction de chaque article est gardée.' : 'Sections de renvoi retirées (notes, bibliographie, liens).'} Appels de note retirés. Textes non relus.`,
    lecture: 'Clé : identifiant de base de la structure. « article » : ce qui suit /wiki/ dans l’adresse de l’article. « blocs » : paragraphe (chaîne), titre de section {titre, niveau} ou liste {liste}.',
  };
  const lignes = Object.entries(descriptions[langue]).map(([base, d]) => `    ${JSON.stringify(base)}: ${JSON.stringify(d)}`);
  const texte = `{\n${Object.entries(entete).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`).join('\n')}\n  "descriptions": {\n${lignes.join(',\n')}\n  }\n}\n`;
  JSON.parse(texte); // le fichier écrit à la main ligne à ligne doit rester du JSON valable
  writeFileSync(join(sortie, `${langue}.json`), texte);
  console.log(`data/descriptions/${langue}.json écrit : ${nf(lignes.length)} descriptions, ${(Buffer.byteLength(texte) / 1024).toFixed(0)} Ko (${(gzipSync(texte, { level: 9 }).length / 1024).toFixed(0)} Ko une fois compressé).`);
}
