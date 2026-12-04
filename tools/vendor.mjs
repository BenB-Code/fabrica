// Copie dans vendor/ les bibliothèques et polices dont l'application a besoin,
// pour qu'elle fonctionne sans CDN ni « npm install ».
//   node tools/vendor.mjs
// Les dépendances relatives de chaque module three.js sont suivies automatiquement.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const nm = join(root, 'node_modules');
if (!existsSync(join(nm, 'three'))) { console.error('Dépendances absentes : lancez « npm install ».'); process.exit(1); }
const version = (pkg) => JSON.parse(readFileSync(join(nm, pkg, 'package.json'), 'utf8')).version;
const copy = (src, dst) => { mkdirSync(dirname(dst), { recursive: true }); copyFileSync(src, dst); };
const notes = [];

// --- three.js : modules d'entrée, dépendances suivies
{
  const from = join(nm, 'three'), to = join(root, 'vendor', 'three');
  const entries = [
    'build/three.module.min.js',
    'examples/jsm/controls/OrbitControls.js',
    'examples/jsm/loaders/GLTFLoader.js',
    'examples/jsm/libs/meshopt_decoder.module.js', // décompression des fichiers du modèle (EXT_meshopt_compression)
    'examples/jsm/environments/RoomEnvironment.js',
    'examples/jsm/postprocessing/EffectComposer.js',
    'examples/jsm/postprocessing/RenderPass.js',
    'examples/jsm/postprocessing/OutlinePass.js',
    'examples/jsm/postprocessing/OutputPass.js',
  ];
  const done = new Set();
  const take = (rel) => {
    rel = rel.replace(/\\/g, '/'); if (done.has(rel)) return; done.add(rel);
    const src = join(from, rel); copy(src, join(to, rel));
    if (!rel.endsWith('.js') || rel.startsWith('build/')) return;
    for (const m of readFileSync(src, 'utf8').matchAll(/from\s+['"](\.{1,2}\/[^'"]+)['"]/g)) take(relative(from, resolve(dirname(src), m[1])));
  };
  entries.forEach(take);
  copy(join(from, 'LICENSE'), join(to, 'LICENSE'));
  notes.push(`three ${version('three')} (MIT) : ${done.size} fichiers`);
}

// --- three-mesh-bvh : sélection rapide au rayon
{
  const from = join(nm, 'three-mesh-bvh'), to = join(root, 'vendor', 'three-mesh-bvh');
  // sans le renvoi vers la carte des sources, que l'on ne copie pas : il provoquerait une requête en erreur
  mkdirSync(to, { recursive: true });
  writeFileSync(join(to, 'index.module.js'), readFileSync(join(from, 'build', 'index.module.js'), 'utf8').replace(/\n\/\/# sourceMappingURL=.*\s*$/, '\n'));
  copy(join(from, 'LICENSE'), join(to, 'LICENSE'));
  notes.push(`three-mesh-bvh ${version('three-mesh-bvh')} (MIT)`);
}

// --- polices Sofia Sans (sous-ensemble latin, qui couvre le français)
{
  const to = join(root, 'vendor', 'fonts');
  const fonts = [
    ['@fontsource-variable/sofia-sans', 'sofia-sans-latin-wght-normal.woff2'],
    ['@fontsource-variable/sofia-sans', 'sofia-sans-latin-wght-italic.woff2'],
    ['@fontsource-variable/sofia-sans-extra-condensed', 'sofia-sans-extra-condensed-latin-wght-normal.woff2'],
  ];
  for (const [pkg, file] of fonts) copy(join(nm, pkg, 'files', file), join(to, file));
  copy(join(nm, '@fontsource-variable/sofia-sans', 'LICENSE'), join(to, 'LICENSE-OFL.txt'));
  notes.push(`Sofia Sans et Sofia Sans Extra Condensed ${version('@fontsource-variable/sofia-sans')} (SIL OFL 1.1) : ${fonts.length} fichiers`);
}

writeFileSync(join(root, 'vendor', 'VERSIONS.txt'), `Copies locales produites par tools/vendor.mjs\n\n${notes.map((n) => '- ' + n).join('\n')}\n`);
notes.forEach((n) => console.log(n));
