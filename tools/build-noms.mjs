// Amorce les noms français et latins des structures du corps entier à partir de
// la table de traduction de Z-Anatomy (sources/z-anatomy-textes/Translations0.txt).
//
//   node tools/build-noms.mjs            écrit data/noms-corps.js
//   node tools/build-noms.mjs --bilan    n'écrit rien : couverture et écarts avec les fiches
//
// Cette table contient des erreurs. Le fichier produit n'est donc qu'un point de
// départ : toute correction se fait dans data/noms-corrections.js, qui a le
// dernier mot et n'est jamais écrasé. Les 204 structures de la jambe gardent le
// nom de leur fiche.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FICHES } from '../data/structures.js';
import { CORRECTIONS } from '../data/noms-corrections.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const table = join(root, 'sources', 'z-anatomy-textes', 'Translations0.txt');
const manifeste = join(root, 'assets', 'models', 'corps', 'manifeste.json');
for (const [f, aide] of [[table, 'npm run fetch:sources'], [manifeste, 'npm run build:corps']]) if (!existsSync(f)) { console.error(`Fichier absent : ${f}\n  -> lancez « ${aide} »`); process.exit(1); }

/** Clé de rapprochement : minuscules, espaces simples, sans parenthèses ni astérisques. */
const cle = (s) => s.toLowerCase().replace(/[_\s]+/g, ' ').replace(/[()*']/g, '').trim();

/**
 * Retouches typographiques appliquées à tous les noms : elles ne changent aucun
 * mot. Les fautes de la table (orthographe, terme erroné) se corrigent une à
 * une dans data/noms-corrections.js, avec leur motif.
 */
function typo(s) {
  return s.trim().replace(/\s+/g, ' ').replace(/'/g, '’')
    // ligature « œ » : nœud, cœur, œuf, œil, œsophage, cœliaque. « moelle » n'en prend pas : elle n'est pas touchée.
    .replace(/oeu/g, 'œu').replace(/Oeu/g, 'Œu').replace(/\boe(il|sophag|d[èe]m)/gi, (m, r) => (m[0] === 'O' ? 'Œ' : 'œ') + r).replace(/coelia/g, 'cœlia').replace(/Coelia/g, 'Cœlia');
}

const lignes = readFileSync(table, 'utf8').split(/\r?\n/).map((l) => l.split(';'));
const parNom = new Map();
for (const r of lignes.slice(1)) { if (r.length < 3 || !r[0]) continue; const k = cle(r[0]); if (!parNom.has(k)) parNom.set(k, r); }

const structures = JSON.parse(readFileSync(manifeste, 'utf8')).structures;
const bases = new Map(); // base -> nom anglais de la source, sans suffixe de côté
for (const s of structures) if (!bases.has(s.base)) bases.set(s.base, s.anglais);

const noms = {}; const absents = [];
for (const [base, source] of [...bases.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
  const r = parNom.get(cle(source));
  if (!r || !r[2]?.trim()) { absents.push(`${base}  (${source})`); continue; }
  noms[base] = [typo(r[2]), (r[1] || '').trim().replace(/\s+/g, ' ')]; // le latin garde sa graphie : seuls les espaces sont nettoyés
}

// --- bilan
const nb = Object.keys(noms).length;
console.log(`${bases.size} noms de base dans le modèle ; ${nb} trouvés dans la table (${Math.round((nb / bases.size) * 100)} %), ${absents.length} absents.`);
const corriges = Object.keys(CORRECTIONS).filter((b) => bases.has(b));
console.log(`Corrections (data/noms-corrections.js) : ${corriges.length}${Object.keys(CORRECTIONS).length > corriges.length ? `, dont ${Object.keys(CORRECTIONS).length - corriges.length} pour des structures absentes du modèle` : ''}.`);

// Écarts entre la table et les fiches de la jambe : mesure de la fiabilité de la table.
const norm = (s) => s.toLowerCase().replace(/^muscle\s+/, '').replace(/[’'\-]/g, ' ').replace(/\s+/g, ' ').trim();
const ecarts = [];
for (const [id, f] of Object.entries(FICHES)) { const t = noms[id]; if (t && norm(t[0]) !== norm(f.nom)) ecarts.push(`  ${id}\n      fiche : ${f.nom}\n      table : ${t[0]}`); }
const communes = Object.keys(FICHES).filter((id) => noms[id]).length;
console.log(`Fiches de la jambe présentes dans la table : ${communes} ; noms différents : ${ecarts.length}.`);

if (process.argv.includes('--bilan')) {
  console.log('\nNoms absents de la table :\n  ' + absents.join('\n  '));
  console.log('\nÉcarts fiche / table :\n' + ecarts.join('\n'));
  process.exit(0);
}

const sortie = `// Noms français et latins des structures du corps entier.
//
// FICHIER GÉNÉRÉ par tools/build-noms.mjs à partir de la table de traduction de
// Z-Anatomy (Translations0.txt, CC BY-SA 4.0). Ne pas le modifier à la main :
// une correction se fait dans data/noms-corrections.js.
//
// Ces noms sont ceux de la table, fautes comprises : seules la typographie et
// les ligatures sont retouchées ici. Les fautes relevées à la relecture sont
// corrigées dans data/noms-corrections.js, qui a le dernier mot. Aucun nom n'a
// été validé par un anatomiste, et l'application le dit. Les structures de la
// jambe utilisent le nom de leur fiche, pas celui de cette table.
//
// Clé : identifiant de base de la structure (sans côté). Valeur : [français, latin].
// ${nb} noms ; ${absents.length} structures du modèle n'ont pas d'entrée dans la table
// et gardent leur nom d'origine, en anglais.
export const NOMS = {
${Object.entries(noms).map(([k, [fr, la]]) => `  ${JSON.stringify(k)}: [${JSON.stringify(fr)}, ${JSON.stringify(la)}],`).join('\n')}
};
`;
writeFileSync(join(root, 'data', 'noms-corps.js'), sortie);
console.log(`\ndata/noms-corps.js écrit (${(sortie.length / 1024).toFixed(0)} Ko).`);
