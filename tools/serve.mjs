// Petit serveur de fichiers statiques, sans dépendance.
//   node tools/serve.mjs                    -> http://localhost:5173
//   node tools/serve.mjs 8080               -> autre port (ou variable PORT)
//   node tools/serve.mjs --comme-en-ligne   -> répète les conditions d'un hébergement en ligne
//   node tools/serve.mjs --debit=20         -> bride le débit à 20 Mbit/s, pour voir les écrans de chargement
//
// Fabrica n'a besoin d'aucun serveur à lui : ce sont des fichiers, que n'importe
// quel serveur statique sait servir (nginx, Caddy, GitHub Pages…). Ce script ne
// sert qu'à l'ouvrir sur son propre ordinateur, parce qu'un navigateur refuse de
// charger des modules JavaScript et un modèle 3D depuis file://.
//
// Avec --comme-en-ligne (ou --comme-en-ligne=/un/sous-dossier), le site est servi
// comme il le sera en ligne, pour vérifier avant de publier :
//   - en distinguant majuscules et minuscules dans les noms de fichiers, ce que
//     Windows ne fait pas : « Muscles.glb » demandé pour « muscles.glb » donne 404 ;
//   - compressé (gzip), avec une taille annoncée qui est celle du fichier compressé ;
//   - avec les durées de cache de la production : un an pour une adresse qui porte
//     l'empreinte du fichier (« ?v=… »), revalidation à chaque visite pour le reste ;
//   - sous un sous-dossier, si on en donne un.
// (--comme-github est l'ancien nom de cette option ; il sert le site sous /mon-depot/fabrica.)
import { createServer } from 'node:http';
import { createReadStream, statSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve, extname, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { TYPES, COMPRESSIBLES, CACHE_EMPREINTE, CACHE_REVALIDE } from './lib/site.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const option = (nom) => args.find((a) => a === nom || a.startsWith(nom + '='));
const github = option('--comme-github');
const enLigne = option('--comme-en-ligne') || github;
const prefixe = enLigne ? (enLigne.split('=')[1] || (github ? '/mon-depot/fabrica' : '')).replace(/\/+$/, '') : '';
const debit = Math.max(0, Number(option('--debit')?.split('=')[1]) || 0) * 125000; // Mbit/s -> octets par seconde
const port = Number(process.env.PORT || args.find((a) => /^\d+$/.test(a)) || 5173);
// Types, extensions compressées et durées de cache viennent de tools/lib/site.mjs :
// l'image Docker (docker/fabrica.conf) doit servir le site de la même façon.

/** Le chemin existe-t-il à la casse exacte ? On descend dossier par dossier en lisant les vrais noms. */
function casseExacte(rel) {
  let d = root;
  for (const part of rel.split('/').filter(Boolean)) { let noms; try { noms = readdirSync(d); } catch { return false; } if (!noms.includes(part)) return false; d = join(d, part); }
  return true;
}

// Débit bridé : toutes les réponses en cours se partagent le débit, comme sur une vraie ligne.
const envois = new Set(); let horloge = null;
function brider(res, corps) {
  const envoi = { res, corps, fait: 0 }; envois.add(envoi);
  res.on('close', () => envois.delete(envoi));
  horloge ||= setInterval(() => {
    if (!envois.size) { clearInterval(horloge); horloge = null; return; }
    const part = Math.max(1, Math.floor(debit / 20 / envois.size));
    for (const e of [...envois]) {
      const fin = Math.min(e.corps.length, e.fait + part);
      e.res.write(e.corps.subarray(e.fait, fin)); e.fait = fin;
      if (fin >= e.corps.length) { envois.delete(e); e.res.end(); }
    }
  }, 50);
}

const server = createServer((req, res) => {
  let url;
  try { url = new URL(req.url, 'http://localhost'); } catch { res.writeHead(400).end('Requête invalide'); return; }
  let path;
  try { path = decodeURIComponent(url.pathname); } catch { res.writeHead(400).end('Requête invalide'); return; }
  const introuvable = () => res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Fichier introuvable : ' + path);
  if (prefixe) {
    if (path === '/') { res.writeHead(302, { Location: prefixe + '/' }).end(); return; }
    if (path !== prefixe && !path.startsWith(prefixe + '/')) { introuvable(); return; } // hors du sous-dossier : rien, comme en ligne
    path = path.slice(prefixe.length) || '/';
  }
  if (path.endsWith('/')) path += 'index.html';
  const file = resolve(join(root, path));
  if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403).end('Accès refusé'); return; }
  let st;
  try { st = statSync(file); } catch { introuvable(); return; }
  if (enLigne && !casseExacte(path)) { introuvable(); return; }
  if (st.isDirectory()) { res.writeHead(302, { Location: prefixe + path + '/' }).end(); return; }
  const ext = extname(file).toLowerCase();
  // une adresse qui porte l'empreinte de son contenu ne changera jamais : le navigateur peut la garder
  const cache = enLigne && url.searchParams.has('v') ? CACHE_EMPREINTE : CACHE_REVALIDE;
  const tete = { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': cache };
  const compresse = enLigne && COMPRESSIBLES.includes(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  if (compresse || debit) {
    const corps = compresse ? gzipSync(readFileSync(file), { level: 5 }) : readFileSync(file);
    res.writeHead(200, { ...tete, ...(compresse ? { 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' } : {}), 'Content-Length': corps.length });
    if (req.method === 'HEAD') res.end(); else if (debit) brider(res, corps); else res.end(corps);
    return;
  }
  res.writeHead(200, { ...tete, 'Content-Length': st.size });
  if (req.method === 'HEAD') { res.end(); return; }
  createReadStream(file).pipe(res);
});
server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `Le port ${port} est déjà utilisé. Essayez : node tools/serve.mjs ${port + 1}` : e.message); process.exit(1); });
server.listen(port, () => console.log(`Fabrica est servi ${enLigne ? 'comme en ligne ' : ''}sur http://localhost:${port}${prefixe}/${debit ? `, débit bridé à ${debit / 125000} Mbit/s` : ''}  (Ctrl+C pour arrêter)`));
