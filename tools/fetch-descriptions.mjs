// Télécharge les descriptions de Z-Anatomy dans sources/z-anatomy-descriptions/ :
//   French definitions/      un millier de définitions en français
//   OriginalDescriptions/    près de 3 800 descriptions en anglais
// Ce sont des textes tirés de Wikipédia (CC BY-SA), que tools/build-descriptions.mjs
// apparie aux structures du modèle. L'application n'en a pas besoin pour fonctionner.
//
//   node tools/fetch-descriptions.mjs
//
// Ces deux dossiers comptent près de 5 000 petits fichiers, dans un dépôt
// volumineux. Plutôt qu'une demande par fichier, git ne rapatrie qu'eux (clone
// sans contenu, puis extraction limitée à ces dossiers) : il faut donc git sur la
// machine. Le clone est fait dans un dossier temporaire, retiré à la fin.
//
// Source : dépôt GitHub public LluisV/Z-Anatomy, dossier Resources/Descriptions.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const DEPOT = 'https://github.com/LluisV/Z-Anatomy.git';
const BRANCHE = 'PC-Version';
const DOSSIERS = ['French definitions', 'OriginalDescriptions'];
const cible = join(dirname(fileURLToPath(import.meta.url)), '..', 'sources', 'z-anatomy-descriptions');

/** Lance git ; s'arrête avec un message lisible s'il manque ou s'il échoue. Les fichiers sont pris tels quels, sans conversion des fins de ligne. */
function git(args, { lire = false } = {}) {
  const r = spawnSync('git', ['-c', 'core.autocrlf=false', '-c', 'core.longpaths=true', ...args], { encoding: 'utf8', stdio: lire ? ['ignore', 'pipe', 'inherit'] : 'inherit' });
  if (r.error?.code === 'ENOENT') { console.error('git est introuvable : installez-le (https://git-scm.com), puis relancez.'); process.exit(1); }
  if (r.status !== 0) { console.error(`git ${args[0]} a échoué (code ${r.status}).`); process.exit(1); }
  return lire ? r.stdout.trim() : '';
}

const clone = mkdtempSync(join(tmpdir(), 'z-anatomy-'));
try {
  console.log(`Clone sans contenu de ${DEPOT} (branche ${BRANCHE})…`);
  git(['clone', '--quiet', '--depth', '1', '--filter=blob:none', '--no-checkout', '--branch', BRANCHE, DEPOT, clone]);
  // extraction limitée aux deux dossiers : git ne demande au serveur que leurs fichiers
  git(['-C', clone, 'sparse-checkout', 'set', '--no-cone', ...DOSSIERS.map((d) => `/Resources/Descriptions/${d}/`)]);
  console.log('Téléchargement des deux dossiers…');
  git(['-C', clone, 'checkout', '--quiet', BRANCHE]);
  const commit = git(['-C', clone, 'log', '-1', '--format=%H'], { lire: true });
  const dateCommit = git(['-C', clone, 'log', '-1', '--format=%cI'], { lire: true });

  mkdirSync(cible, { recursive: true });
  const bilan = {};
  for (const d of DOSSIERS) {
    const origine = join(clone, 'Resources', 'Descriptions', d);
    cpSync(origine, join(cible, d), { recursive: true });
    const fichiers = readdirSync(join(cible, d));
    bilan[d] = { fichiers: fichiers.length, octets: fichiers.reduce((n, f) => n + statSync(join(cible, d, f)).size, 0) };
    console.log(`  ${d} : ${bilan[d].fichiers} fichiers, ${(bilan[d].octets / 1e6).toFixed(2)} Mo`);
  }
  // d'où viennent ces fichiers, pour qui les retrouvera plus tard
  writeFileSync(join(cible, 'source.json'), JSON.stringify({ depot: DEPOT, branche: BRANCHE, chemin: 'Resources/Descriptions', commit, dateCommit, telecharge: new Date().toISOString(), licence: 'CC BY-SA 4.0 (textes tirés de Wikipédia, repris par Z-Anatomy)', dossiers: bilan }, null, 2) + '\n');
  console.log(`\nReçu dans sources/z-anatomy-descriptions/ (commit ${commit.slice(0, 10)}).`);
  console.log('Pour apparier ces textes aux structures : npm run build:descriptions');
} finally {
  rmSync(clone, { recursive: true, force: true });
}
