// Contrôle de cohérence entre le modèle, les fiches, les noms et le site publié.
//   node tools/check-data.mjs            vérifie tout ce qui est sur le disque
//   node tools/check-data.mjs --wiki     vérifie en plus que les articles Wikipédia existent (réseau)
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readGlb } from './lib/glb-reader.mjs';
import { fichiersServis } from './lib/site.mjs';
import { SOURCES, defauts, couverture, titreArticle } from './lib/descriptions.mjs';
import { LOT, ECART_MS, adresseRequete, depouiller, delaiAvantReprise } from './lib/wikipedia.mjs';
import { FICHES } from '../data/structures.js';
import { CATEGORIES, CATEGORIE_PAR_ID, COUCHES, REGION_PAR_ID } from '../data/categories.js';
import { LIENS } from '../data/fiches/liens.js';
import { PARTIELLES } from '../data/fiches/partielles.js';
import { CORRECTIONS } from '../data/noms-corrections.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let erreurs = 0; const err = (m) => { erreurs++; console.log('  ERREUR  ' + m); };
const nf = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

// ------------------------------------------------------------------ fiches
// Les fiches sont contrôlées ici pour elles-mêmes ; leur correspondance avec les
// structures du modèle l'est plus bas.
console.log('— Fiches');
console.log(`Fiches : ${Object.keys(FICHES).length}.`);
for (const id of Object.keys(LIENS)) if (!FICHES[id]) err(`lien Wikipédia pour une fiche inconnue : ${id}`);
for (const id of Object.keys(PARTIELLES)) if (!FICHES[id]) err(`fiche partielle inconnue : ${id}`);

const noms = new Map();
for (const [id, f] of Object.entries(FICHES)) {
  if (!f.nom) err(`fiche sans nom : ${id}`);
  if (!f.latin) err(`fiche sans nom latin : ${id}`);
  if (!f.description) err(`fiche sans description : ${id}`);
  if (noms.has(f.nom)) err(`nom en double : « ${f.nom} » (${noms.get(f.nom)} et ${id})`); noms.set(f.nom, id);
  for (const [k, v] of Object.entries(f)) if (typeof v === 'string' && /\b(undefined|null|NaN)\b/.test(v)) err(`valeur suspecte dans ${id}.${k}`);
}

const champs = ['description', 'fonction', 'rapports', 'clinique', 'wiki'];
const n = Object.values(FICHES).length;
console.log('Champs renseignés : ' + champs.map((c) => `${c} ${Object.values(FICHES).filter((f) => f[c]).length}/${n}`).join(', '));
console.log(`Mots au total : ${Object.values(FICHES).reduce((s, f) => s + Object.values(f).filter((v) => typeof v === 'string').join(' ').split(/\s+/).length, 0)}`);

// ------------------------------------------------------------------ modèle
console.log('\n— Modèle');
const dossier = join(root, 'assets', 'models', 'corps');
if (!existsSync(join(dossier, 'manifeste.json'))) err('modèle absent : assets/models/corps/manifeste.json. Pour le construire : npm run build:corps');
else {
  const m = JSON.parse(readFileSync(join(dossier, 'manifeste.json'), 'utf8'));
  const ids = new Set(); const bases = new Map(); const parCouche = {};
  // l'emprise du manifeste est mesurée sur la source ; le lissage et la grille de 0,05 mm peuvent la déborder de peu
  const TOLERANCE_EMPRISE = 0.0005; let ecartEmprise = 0;
  for (const s of m.structures) {
    if (ids.has(s.id)) err(`identifiant en double : ${s.id}`); ids.add(s.id);
    const cat = CATEGORIE_PAR_ID[s.cat];
    if (!cat) { err(`catégorie inconnue pour ${s.id} : ${s.cat}`); continue; }
    if (!REGION_PAR_ID[s.region]) err(`région inconnue pour ${s.id} : ${s.region}`);
    if (!m.segments[s.segment]) err(`segment de vue éclatée inconnu pour ${s.id} : ${s.segment}`);
    if (s.id !== s.base + (s.cote ? `.${s.cote}` : '')) err(`identifiant incohérent avec sa base et son côté : ${s.id}`);
    if (![s.centre, s.min, s.max].every((v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite))) err(`emprise invalide : ${s.id}`);
    if (!(s.triangles[0] > 0 && s.triangles[1] > 0)) err(`structure sans triangle : ${s.id}`);
    parCouche[cat.couche] = (parCouche[cat.couche] || 0) + 1;
    if (!bases.has(s.base)) bases.set(s.base, []); bases.get(s.base).push(s);
  }
  for (const [base, liste] of bases) if (liste.length > 2 || (liste.length === 2 && !(liste.some((s) => s.cote === 'd') && liste.some((s) => s.cote === 'g')))) err(`côtés incohérents pour ${base} : ${liste.map((s) => s.id).join(', ')}`);
  // chaque couche : fichiers présents, à la bonne taille, avec le bon nombre de structures
  for (const c of m.couches) {
    if (!COUCHES.some((x) => x.id === c.id)) err(`couche inconnue dans le manifeste : ${c.id}`);
    if (c.structures !== parCouche[c.id]) err(`couche ${c.id} : ${c.structures} structures annoncées, ${parCouche[c.id] || 0} décrites`);
    for (const [q, v] of ['haute', 'legere'].entries()) {
      const f = join(dossier, c[v].fichier);
      if (!existsSync(f)) { err(`fichier absent : ${c[v].fichier}`); continue; }
      const buf = readFileSync(f);
      if (statSync(f).size !== c[v].octets) err(`${c[v].fichier} : taille différente de celle du manifeste`);
      // l'empreinte sert de numéro de version à l'adresse du fichier : fausse, le visiteur garderait une copie périmée
      if (createHash('sha256').update(buf).digest('hex').slice(0, 12) !== c[v].empreinte) err(`${c[v].fichier} : empreinte différente de celle du manifeste`);
      // le fichier est relu en entier, avec le décodeur que l'application emploie
      let lu; try { lu = await readGlb(buf); } catch (e) { err(`${c[v].fichier} : illisible (${e.message})`); continue; }
      const { json } = lu;
      for (const e of ['KHR_mesh_quantization', 'EXT_meshopt_compression']) if (!json.extensionsRequired?.includes(e)) err(`${c[v].fichier} : extension ${e} non déclarée`);
      const dans = new Map(lu.parts.map((p) => [p.extras?.id, p]));
      let triangles = 0, sommets = 0;
      for (const s of m.structures) {
        if (CATEGORIE_PAR_ID[s.cat]?.couche !== c.id) continue;
        const p = dans.get(s.id);
        if (!p) { err(`${c[v].fichier} : structure absente du fichier : ${s.id}`); continue; }
        triangles += p.idx.length / 3; sommets += p.pos.length / 3;
        if (p.idx.length / 3 !== s.triangles[q]) err(`${c[v].fichier} : ${s.id} a ${p.idx.length / 3} triangles, ${s.triangles[q]} annoncés`);
        if (!!p.attrs._SECOND !== !!s.tissus) err(`${c[v].fichier} : ${s.id} ${p.attrs._SECOND ? 'porte' : 'ne porte pas'} de second tissu, contrairement au manifeste`);
        // chaque sommet est un indice valable, et la pièce reste dans l'emprise annoncée
        let horsIndice = false; for (const k of p.idx) if (k >= p.pos.length / 3) { horsIndice = true; break; }
        if (horsIndice) err(`${c[v].fichier} : ${s.id} renvoie à un sommet inexistant`);
        let depasse = 0; for (let k = 0; k < p.pos.length; k++) { const x = p.pos[k], a = k % 3; depasse = Math.max(depasse, s.min[a] - x, x - s.max[a]); }
        ecartEmprise = Math.max(ecartEmprise, depasse);
        if (depasse > TOLERANCE_EMPRISE) err(`${c[v].fichier} : ${s.id} sort de son emprise de ${(depasse * 1000).toFixed(1)} mm`);
      }
      if (dans.size !== c.structures) err(`${c[v].fichier} : ${dans.size} structures dans le fichier, ${c.structures} attendues`);
      if (triangles !== c[v].triangles || sommets !== c[v].sommets) err(`${c[v].fichier} : ${triangles} triangles et ${sommets} sommets, contre ${c[v].triangles} et ${c[v].sommets} annoncés`);
      if (!/CC BY-SA/.test(json.asset?.copyright || '') || !/Z-Anatomy/.test(json.scenes?.[0]?.extras?.attribution || '')) err(`${c[v].fichier} : attribution ou licence absente du fichier`);
    }
  }
  console.log(`Fichiers relus avec le décodeur de l’application. Plus grand dépassement d’une emprise annoncée : ${(ecartEmprise * 1000).toFixed(2)} mm.`);
  for (const c of COUCHES) if (!m.couches.some((x) => x.id === c.id)) err(`couche sans fichier : ${c.id}`);
  for (const c of CATEGORIES) if (!COUCHES.some((x) => x.id === c.couche)) err(`catégorie ${c.id} : couche inconnue ${c.couche}`);

  // chaque fiche décrit une structure du modèle ; celles d'aujourd'hui portent sur le genou, la jambe et le pied, présents des deux côtés
  let documentees = 0;
  for (const id of Object.keys(FICHES)) {
    const liste = bases.get(id);
    if (!liste) { err(`fiche sans structure dans le modèle : ${id}`); continue; }
    if (liste.length !== 2) err(`fiche ${id} : ${liste.length} structure(s) dans le modèle, 2 attendues (droite et gauche)`);
    documentees += liste.length;
  }
  console.log(`Modèle : ${nf(m.structures.length)} structures, ${nf(bases.size)} noms de base, ${m.couches.length} couches, ${Object.keys(m.segments).length} segments.`);
  console.log(`Triangles : ${nf(m.couches.reduce((t, c) => t + c.haute.triangles, 0))} (détaillé), ${nf(m.couches.reduce((t, c) => t + c.legere.triangles, 0))} (léger). Fichiers : ${(m.couches.reduce((t, c) => t + c.haute.octets + c.legere.octets, 0) / 1e6).toFixed(0)} Mo.`);
  console.log(`Documentées par une fiche : ${documentees} (${Object.keys(FICHES).length} fiches, deux côtés). Non documentées : ${nf(m.structures.length - documentees)}.`);

  // noms : table générée et corrections relues
  if (!existsSync(join(root, 'data', 'noms-corps.js'))) console.log('Table des noms absente (data/noms-corps.js) : les structures non documentées portent leur nom anglais. Pour la produire : npm run build:noms');
  else {
    const { NOMS } = await import('../data/noms-corps.js');
    let table = 0, relus = 0, bruts = 0; const vus = new Map();
    for (const base of bases.keys()) {
      if (FICHES[base]) continue;
      const cor = CORRECTIONS[base]; const t = NOMS[base];
      if (cor?.nom) relus++; else if (t) table++; else bruts++;
      const nom = cor?.nom || t?.[0]; if (!nom) continue;
      if (typeof nom !== 'string' || !nom.trim() || /[_{}<>]|\s{2,}|^\s|\s$/.test(nom)) err(`nom mal formé pour ${base} : ${JSON.stringify(nom)}`);
      if (vus.has(nom)) err(`même nom pour deux structures : « ${nom} » (${vus.get(nom)} et ${base})`); vus.set(nom, base);
    }
    for (const base of Object.keys(NOMS)) if (!bases.has(base)) err(`nom sans structure : ${base}`);
    for (const [base, c] of Object.entries(CORRECTIONS)) { if (!bases.has(base)) err(`correction pour une structure inconnue : ${base}`); if (!c.motif) err(`correction sans motif : ${base}`); if (!c.nom && !c.latin) err(`correction vide : ${base}`); }
    console.log(`Noms des structures non documentées : ${nf(table)} repris tels quels de la table Z-Anatomy, ${relus} corrigés (data/noms-corrections.js), ${bruts} restés en anglais. Aucun n’est validé par un professionnel.`);
  }

  // descriptions : extraits de Wikipédia repris de Z-Anatomy, montrés pour les structures sans fiche.
  // La fiche les affiche tels quels et bâtit un lien sur le titre de l'article : le fichier publié est recontrôlé ici.
  const tables = {}; const absentes = [];
  for (const langue of Object.keys(SOURCES)) {
    const f = `data/descriptions/${langue}.json`;
    if (!existsSync(join(root, f))) { absentes.push(f); continue; }
    let lu; try { lu = JSON.parse(readFileSync(join(root, f), 'utf8')); } catch (e) { err(`${f} : illisible (${e.message})`); continue; }
    if (lu.langue !== langue) err(`${f} : langue annoncée ${JSON.stringify(lu.langue)}, ${langue} attendue`);
    if (!/Z-Anatomy/.test(lu.source || '') || !/CC BY-SA/.test(lu.licence || '') || !lu.modifications) err(`${f} : source, licence ou mention des modifications absente du fichier`);
    if (!lu.descriptions || typeof lu.descriptions !== 'object' || Array.isArray(lu.descriptions)) { err(`${f} : table des descriptions absente`); continue; }
    const mauvais = [];
    for (const [base, d] of Object.entries(lu.descriptions)) {
      if (!bases.has(base)) mauvais.push(`description pour une structure inconnue : ${base}`);
      else if (FICHES[base]) mauvais.push(`description pour une structure qui a sa fiche : ${base}`);
      for (const m of defauts(d, langue)) mauvais.push(`${base} : ${m}`);
    }
    for (const m of mauvais.slice(0, 10)) err(`${f} : ${m}`);
    if (mauvais.length > 10) { erreurs += mauvais.length - 10; console.log(`  ERREUR  ${f} : ${mauvais.length - 10} autre(s) défaut(s)`); }
    tables[langue] = lu.descriptions;
  }
  if (absentes.length) console.log(`Descriptions absentes (${absentes.join(', ')}) : les structures sans fiche ne reçoivent que des liens de recherche. Pour les produire : npm run fetch:descriptions, puis npm run build:descriptions`);
  else {
    const c = couverture({ bases: [...bases].map(([base, liste]) => ({ base, pieces: liste.length })), fiches: FICHES, descriptions: tables });
    const somme = (liste) => liste.reduce((t, b) => t + b.pieces, 0);
    console.log(`Descriptions des ${nf(c.sansFiche.length)} noms sans fiche (${nf(somme(c.sansFiche))} structures) : texte en français pour ${nf(c.francais.length)} (${nf(somme(c.francais))} structures), en anglais seulement pour ${nf(c.anglais.length)} (${nf(somme(c.anglais))}), article connu sans texte pour ${c.lienSeul.length} (${somme(c.lienSeul)}), rien pour ${nf(c.rien.length)} (${nf(somme(c.rien))}). Ce sont des extraits de Wikipédia repris de Z-Anatomy : aucun n’est relu.`);
  }
}

// ------------------------------------------------------------- site publié
// Ce que reçoit le visiteur : la page, les styles, le code et les données.
console.log('\n— Site publié');
{
  const fichiersDe = (chemin) => { const abs = join(root, chemin); if (!existsSync(abs)) return []; return statSync(abs).isDirectory() ? readdirSync(abs).flatMap((x) => fichiersDe(`${chemin}/${x}`)) : [chemin]; };
  const publies = ['index.html', 'css', 'js', 'data'].flatMap(fichiersDe).filter((f) => /\.(html|css|js|json)$/.test(f));
  const page = readFileSync(join(root, 'index.html'), 'utf8');
  // l'ancien nom du projet ne doit plus apparaître
  for (const f of publies) { const t = readFileSync(join(root, f), 'utf8'); const i = t.search(/leglab/i); if (i >= 0) err(`ancien nom « LegLab » dans ${f}, ligne ${t.slice(0, i).split('\n').length}`); }
  // chaque module importé existe : sans étape de construction, un import cassé ne se verrait qu'à l'ouverture de la page
  const table = JSON.parse(/<script type="importmap">([\s\S]*?)<\/script>/.exec(page)?.[1] || '{"imports":{}}').imports;
  for (const [nom, cible] of Object.entries(table)) if (!existsSync(join(root, cible))) err(`table d’importation : « ${nom} » pointe vers ${cible}, absent`);
  let imports = 0;
  for (const f of publies.filter((x) => x.endsWith('.js'))) {
    const t = readFileSync(join(root, f), 'utf8');
    for (const m of t.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)['"]([^'"\n]+)['"]/g)) {
      const spec = m[1]; imports++;
      if (spec.startsWith('.')) { if (!existsSync(join(root, dirname(f), spec))) err(`${f} importe un module absent : ${spec}`); continue; }
      const cle = Object.keys(table).find((k) => spec === k || (k.endsWith('/') && spec.startsWith(k)));
      if (!cle) err(`${f} importe « ${spec} », absent de la table d’importation de index.html`);
      else if (!existsSync(join(root, table[cle] + spec.slice(cle.length)))) err(`${f} importe « ${spec} » : ${table[cle] + spec.slice(cle.length)} est absent`);
    }
  }
  // le jeu est retiré de l'application : ses fichiers sont rangés dans archives/, hors de ce qui est publié
  for (const f of ['js/jeux', 'data/jeux.js']) if (existsSync(join(root, f))) err(`le jeu est retiré de l’application : ${f} ne doit plus être publié`);
  if (/data-mode="jouer"/.test(page)) err('index.html propose encore le mode « Jouer »');
  // le modèle de la jambe seule est retiré lui aussi : il n'y a plus qu'un modèle, le corps entier
  for (const f of ['assets/models/jambe.glb', 'assets/models/jambe-legere.glb', 'assets/models/jambe.rapport.json', 'assets/models/jambe-legere.rapport.json', 'js/profils.js', 'tools/build-model.mjs', 'tools/model-map.mjs']) if (existsSync(join(root, f))) err(`le modèle de la jambe seule est retiré de l’application : ${f} doit être rangé dans archives/`);
  if (/id="dissection"|id="cartouche-modeles"/.test(page)) err('index.html porte encore le sélecteur de modèle ou le curseur de dissection de la jambe');
  for (const f of publies.filter((x) => /\.(js|css)$/.test(x))) { const m = /\b(loadModel|fromGltf|SCHEMA_JAMBE|PROFILS|choisirProfil|adresseProfil|proposerJambe|setCouche)\b|modele=jambe|cartouche-modele|\.dissection\b|data-absent/.exec(readFileSync(join(root, f), 'utf8')); if (m) err(`reste du modèle de la jambe seule dans ${f} : « ${m[0]} »`); }
  console.log(`${publies.length} fichiers, ${imports} imports contrôlés.`);
  // ce que le visiteur peut avoir à télécharger : tout ce qui est servi, hors rapports de construction
  const servis = fichiersServis(root);
  const poids = (liste) => liste.reduce((n, f) => n + statSync(join(root, f)).size, 0) / 1e6;
  console.log(`Poids servi : ${poids(servis).toFixed(1)} Mo en ${servis.length} fichiers, dont ${poids(servis.filter((f) => f.startsWith('assets/models/'))).toFixed(1)} Mo de modèles (les deux finesses) et ${poids(servis.filter((f) => f.startsWith('vendor/'))).toFixed(1)} Mo de bibliothèques et de caractères.`);
}

// --------------------------------------------------------------- Wikipédia
// Seuls des titres d'articles partent sur le réseau (tools/lib/wikipedia.mjs).
if (process.argv.includes('--wiki')) {
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));
  let derniere = 0; // heure de la dernière requête : la limite de Wikimedia vaut pour tous ses sites à la fois
  /** Une requête, à la cadence permise ; après un refus pour excès, attend le délai demandé et réessaie, trois fois au plus. */
  const demander = async (hote, lot) => {
    for (let essai = 0; ; essai++) {
      const attente = derniere + ECART_MS - Date.now(); if (attente > 0) await pause(attente);
      derniere = Date.now();
      const r = await fetch(adresseRequete(hote, lot), { headers: { 'User-Agent': 'generic-client' } });
      if (![429, 503].includes(r.status) || essai === 3) return r;
      const s = delaiAvantReprise(r.headers.get('retry-after'), essai);
      console.log(`  ${hote} demande de patienter ${s} s…`);
      await pause(s * 1000);
    }
  };
  /** Demande à Wikipédia quels titres ont un article ; rend null si le site ne répond pas. */
  const verifier = async (hote, titres) => {
    const absents = [], rediriges = [];
    const lots = Math.ceil(titres.length / LOT);
    if (lots > 3) console.log(`  ${lots} requêtes, à dix par minute au plus : environ ${Math.ceil(lots * ECART_MS / 60000)} min.`);
    for (let i = 0; i < titres.length; i += LOT) {
      const lot = titres.slice(i, i + LOT);
      let r; try { r = await demander(hote, lot); } catch (e) { err(`${hote} est injoignable (${e.message})`); return null; }
      if (!r.ok) { err(`${hote} a répondu ${r.status}`); return null; }
      const d = depouiller(lot, await r.json());
      absents.push(...d.absents); rediriges.push(...d.rediriges);
    }
    return { absents, rediriges };
  };

  // articles cités par les fiches
  const titres = [...new Set(Object.values(FICHES).map((f) => f.wiki).filter(Boolean))];
  console.log(`\nVérification de ${titres.length} titres cités par les fiches sur fr.wikipedia.org…`);
  const fiches = await verifier('fr.wikipedia.org', titres);
  if (fiches) {
    for (const [t, cible] of fiches.rediriges) console.log(`  redirigé : ${t} -> ${cible}`);
    for (const t of fiches.absents) { const ids = Object.entries(FICHES).filter(([, f]) => f.wiki === t).map(([id]) => id); err(`article Wikipédia absent : « ${t} » (${ids.join(', ')})`); }
    if (!fiches.absents.length) console.log('Tous les articles existent.');
  }

  // articles vers lesquels mènent les extraits et les liens des structures sans fiche
  for (const [langue, { hote }] of Object.entries(SOURCES)) {
    const f = join(root, 'data', 'descriptions', `${langue}.json`);
    if (!existsSync(f)) continue;
    let table; try { table = JSON.parse(readFileSync(f, 'utf8')).descriptions || {}; } catch { continue; } // déjà signalé plus haut
    const parTitre = new Map(); // titre de l'article -> structures qui y renvoient
    for (const [base, d] of Object.entries(table)) { let t; try { t = titreArticle(d.article); } catch { continue; } parTitre.set(t, [...(parTitre.get(t) || []), base]); }
    console.log(`\nVérification de ${nf(parTitre.size)} articles des descriptions sur ${hote}…`);
    const r = await verifier(hote, [...parTitre.keys()]);
    if (!r) continue;
    for (const t of r.absents) err(`article Wikipédia absent : « ${t} » (${parTitre.get(t).join(', ')}). À écarter dans tools/descriptions-ecarts.mjs`);
    console.log(`${nf(parTitre.size - r.absents.length)} articles existent, dont ${r.rediriges.length} atteints par une redirection.`);
  }
}
console.log(erreurs ? `\n${erreurs} erreur(s).` : '\nAucune erreur.');
process.exit(erreurs ? 1 : 0);
