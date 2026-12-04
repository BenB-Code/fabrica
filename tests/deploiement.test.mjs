// L'image Docker du site : ce qu'elle embarque, et comment elle le sert.
//
// Aucun de ces tests ne construit ni ne lance l'image. Ils relisent les fichiers
// de déploiement (.dockerignore, Dockerfile, docker/fabrica.conf, compose.yaml)
// et les confrontent au site tel qu'il est sur le disque, pour attraper ce qui ne
// se verrait sinon qu'une fois en ligne : un dossier oublié, un port qui ne
// correspond plus, un type de fichier que le serveur ne connaît pas, des durées
// de cache qui ne sont plus celles qu'on a essayées chez soi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RACINES_SERVIES, fichiersServis, COMPRESSIBLES, CACHE_EMPREINTE, CACHE_REVALIDE } from '../tools/lib/site.mjs';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..');
const lire = (fichier) => readFileSync(join(racine, fichier), 'utf8');
const servis = fichiersServis(racine);
const extension = (fichier) => /\.[^./]+$/.exec(fichier)?.[0].toLowerCase() ?? '';

/**
 * Lit .dockerignore dans la seule syntaxe que ce fichier emploie : « * » (tout ce
 * qui est à la racine), un chemin exact, et « ! » pour reprendre ce qui précède.
 * Comme pour Docker, la dernière règle qui touche un fichier ou l'un de ses
 * dossiers décide.
 * @returns {(fichier: string) => boolean} vrai si le fichier entre dans le contexte de construction
 */
function contexte() {
  const regles = lire('.dockerignore').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
    .map((l) => ({ repris: l.startsWith('!'), chemin: l.replace(/^!/, '').replace(/^\/+|\/+$/g, '') }));
  for (const r of regles) assert.ok(r.chemin === '*' || !/[*?[\]\\]/.test(r.chemin), `motif que ce test ne sait pas lire : « ${r.chemin} »`);
  return (fichier) => regles.reduce((garde, r) => (r.chemin === '*' || fichier === r.chemin || fichier.startsWith(`${r.chemin}/`) ? r.repris : garde), true);
}

/** Instructions du Dockerfile, une par élément, les lignes prolongées par « \ » recollées. */
const instructions = () => lire('Dockerfile').replace(/\\\r?\n/g, ' ').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));

/** Blocs « location » de la configuration nginx, dans l'ordre du fichier : genre de motif, motif, contenu. */
const blocs = () => [...lire('docker/fabrica.conf').matchAll(/^\s*location\s+(?:(=|~\*?|\^~)\s+)?(\S+)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/gm)]
  .map(([, genre = '', motif, corps]) => ({ genre, motif, corps }));

/** Types que nginx connaît d'origine (son fichier mime.types), pour les extensions que le site sert. Ni .glb ni .md n'y figurent. */
const TYPES_NGINX = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain' };

/**
 * Type que nginx annoncera pour un fichier : celui du premier bloc « location » à
 * expression régulière qui reconnaît son adresse, sinon celui de son extension.
 * @returns {string|null} null : nginx le servirait comme « application/octet-stream »
 */
function typeServi(fichier) {
  const bloc = blocs().filter((b) => b.genre.startsWith('~')).find((b) => new RegExp(b.motif, b.genre === '~*' ? 'i' : '').test(`/${fichier}`));
  const impose = bloc && /\bdefault_type\s+(?:"([^"]*)"|([^\s;]+))/.exec(bloc.corps);
  if (impose) return impose[1] ?? impose[2];
  // un bloc qui vide la table des types sans en imposer un renvoie au type par défaut
  if (bloc && /\btypes\s*\{/.test(bloc.corps)) return null;
  return TYPES_NGINX[extension(fichier)] ?? null;
}

test('le contexte de construction garde tout ce que le site sert, et la configuration du serveur', () => {
  const garde = contexte();
  assert.deepEqual(servis.filter((f) => !garde(f)), [], 'fichiers servis que .dockerignore écarte');
  assert.ok(garde('docker/fabrica.conf'), 'la configuration de nginx doit entrer dans le contexte');
});

test('le contexte de construction laisse dehors le reste du projet', () => {
  const garde = contexte();
  const dehors = ['archives/LISEZMOI.md', 'sources/z-anatomy-fbx/Muscles.fbx', 'node_modules/three/package.json', 'tests/dom.test.mjs', 'tools/serve.mjs',
    'README.md', 'package.json', 'demarrer.bat', 'compose.yaml', 'un-dossier-ajouté-plus-tard/fichier', 'assets/models/corps/rapport.json'];
  assert.deepEqual(dehors.filter(garde), [], 'fichiers qui entreraient dans l’image sans être servis');
});

test('l’image copie exactement ce que le site sert, plus la configuration du serveur', () => {
  const garde = contexte();
  const sources = instructions().filter((l) => /^COPY\s/.test(l) && !l.includes('--from='))
    .flatMap((l) => l.split(/\s+/).slice(1).filter((mot) => !mot.startsWith('--')).slice(0, -1))
    .map((s) => s.replace(/\/+$/, ''));
  assert.deepEqual([...sources].sort(), [...RACINES_SERVIES, 'docker/fabrica.conf'].sort());
  assert.deepEqual(sources.filter((s) => !garde(s)), [], 'copié par le Dockerfile mais écarté par .dockerignore');
});

test('le serveur de l’image ne tourne pas en administrateur', () => {
  const lignes = instructions();
  const depart = lignes.filter((l) => /^FROM\s/.test(l)).map((l) => l.split(/\s+/)[1]);
  assert.equal(new Set(depart).size, 1, `les étapes partent de la même image, trouvé : ${depart.join(', ')}`);
  assert.match(depart[0], /nginx-unprivileged/, 'image nginx prévue pour tourner sans droits d’administrateur');
  const finale = lignes.slice(lignes.findLastIndex((l) => /^FROM\s/.test(l)));
  assert.deepEqual(finale.filter((l) => /^USER\s+(root|0)\b/.test(l)), [], 'l’étape finale ne repasse pas en administrateur');
});

test('nginx, l’image, son contrôle de santé et compose parlent du même port', () => {
  const ecoutes = [...new Set([...lire('docker/fabrica.conf').matchAll(/^\s*listen\s+(?:\[::\]:)?(\d+)\b/gm)].map((m) => m[1]))];
  assert.equal(ecoutes.length, 1, `un seul port écouté attendu, trouvé : ${ecoutes.join(', ') || 'aucun'}`);
  const [port] = ecoutes;
  const lignes = instructions();
  assert.deepEqual(lignes.filter((l) => /^EXPOSE\s/.test(l)), [`EXPOSE ${port}`]);
  const sante = lignes.find((l) => /^HEALTHCHECK\s/.test(l)) || '';
  // « localhost » peut désigner l'adresse IPv6 dans un conteneur, que nginx n'écoute pas ici
  assert.ok(sante.includes(`http://127.0.0.1:${port}/`), `le contrôle de santé interroge le port écouté, en IPv4 : ${sante}`);
  // compose publie « adresse:port du serveur:port du conteneur »
  const compose = lire('compose.yaml');
  const publies = [...compose.matchAll(/^\s*-\s*"[^"\n]*:(\d+)"\s*(?:#.*)?$/gm)].map((m) => m[1]);
  assert.ok(compose.includes(port), 'compose.yaml ne cite pas le port du conteneur');
  assert.deepEqual(publies.filter((p) => p !== port), [], 'compose publie un port que nginx n’écoute pas');
});

test('chaque fichier servi part avec un type que le navigateur reconnaît', () => {
  assert.deepEqual(servis.filter((f) => !typeServi(f)), [], 'fichiers que nginx servirait comme « application/octet-stream »');
});

test('un fichier de modèle part avec le type des GLB', () => {
  const modeles = servis.filter((f) => f.endsWith('.glb'));
  assert.ok(modeles.length > 0, 'aucun fichier de modèle parmi les fichiers servis');
  assert.deepEqual([...new Set(modeles.map(typeServi))], ['model/gltf-binary']);
});

test('le cache suit la règle du serveur local : un an pour une adresse à empreinte, revalidation pour le reste', () => {
  const conf = lire('docker/fabrica.conf');
  const table = /^\s*map\s+\$arg_v\s+(\$\w+)\s*\{([^}]*)\}/m.exec(conf);
  assert.ok(table, 'aucune table sur le paramètre « v » de l’adresse');
  const cas = Object.fromEntries([...table[2].matchAll(/^\s*(""|default)\s+"([^"]*)"\s*;/gm)].map((m) => [m[1], m[2]]));
  assert.deepEqual(cas, { '""': CACHE_REVALIDE, default: CACHE_EMPREINTE });
  assert.match(conf, new RegExp(`^\\s*add_header\\s+Cache-Control\\s+\\${table[1]}\\s*;`, 'm'), 'la table n’est pas employée pour l’en-tête Cache-Control');
});

test('aucun bloc « location » ne déclare d’en-tête, ce qui ferait perdre ceux du serveur', () => {
  // nginx ne transmet les add_header du serveur qu'aux blocs qui n'en déclarent aucun
  assert.deepEqual(blocs().filter((b) => /\badd_header\b/.test(b.corps)).map((b) => b.motif), []);
});

test('chaque sorte de fichier que le serveur local compresse est compressée d’avance dans l’image', () => {
  const docker = lire('Dockerfile');
  const servies = new Set(servis.map(extension));
  assert.deepEqual(COMPRESSIBLES.filter((e) => servies.has(e) && !docker.includes(`'*${e}'`)), [], 'extensions servies sans copie .gz préparée');
  assert.match(lire('docker/fabrica.conf'), /^\s*gzip_static\s+on\s*;/m, 'nginx doit servir les copies .gz préparées');
});

test('les copies compressées partent aussi vers un serveur frontal, qui relaie souvent en HTTP/1.0', () => {
  // d'origine, nginx ne compresse ni pour HTTP/1.0 ni pour un intermédiaire : les modèles voyageraient entiers
  const conf = lire('docker/fabrica.conf');
  assert.match(conf, /^\s*gzip_http_version\s+1\.0\s*;/m);
  assert.match(conf, /^\s*gzip_proxied\s+any\s*;/m);
});
