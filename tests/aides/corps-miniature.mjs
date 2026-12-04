// Un corps miniature : trois pièces, deux couches, deux finesses, écrites avec
// les outils du projet et servies par un faux « fetch ». Les essais chargent
// ainsi de vrais fichiers par le vrai chemin de l'application, sans réseau.
// Avec l'option « peau », une troisième couche porte deux plages de peau.
import { createHash } from 'node:crypto';
import { writeGlb } from '../../tools/lib/glb-writer.mjs';
import { PAS } from '../../js/grille.js';
import { sphere } from './formes.mjs';

const DOSSIER = 'https://exemple.test/corps/';
const FINESSES = { haute: [10, 14], legere: [5, 7] }; // parallèles et méridiens des sphères
const BASE = [
  { id: 'os-a', base: 'os-a', cat: 'os', couche: 'squelette', centre: [0, 1.6, 0], rayon: 0.08, mixte: true },
  { id: 'os-b', base: 'os-b', cat: 'os', couche: 'squelette', centre: [0.2, 1.2, 0.05], rayon: 0.05 },
  { id: 'muscle-a.d', base: 'muscle-a', cote: 'd', cat: 'muscle', couche: 'muscles', centre: [-0.2, 1.0, 0], rayon: 0.06 },
];
// plages de peau : l'une devant « os-a », l'autre devant « os-b »
const PEAU = [
  { id: 'peau-a.d', base: 'peau-a', cote: 'd', cat: 'peau', couche: 'peau', centre: [0, 1.6, 0.1], rayon: 0.03 },
  { id: 'peau-b.g', base: 'peau-b', cote: 'g', cat: 'peau', couche: 'peau', centre: [0.2, 1.2, 0.12], rayon: 0.02 },
];

/** @param {{peau?:boolean}} [o]  peau : ajoute la couche de peau */
export function corpsMiniature({ peau = false } = {}) {
  const PIECES = peau ? [...BASE, ...PEAU] : BASE;
  const fichiers = new Map(); // nom -> octets
  const sources = {};         // couche -> finesse -> pièces telles qu'elles ont été écrites
  const couches = [];
  for (const couche of ['squelette', 'muscles', ...(peau ? ['peau'] : [])]) {
    const membres = PIECES.filter((p) => p.couche === couche); const entree = { id: couche, structures: membres.length }; sources[couche] = {};
    for (const [finesse, [paralleles, meridiens]] of Object.entries(FINESSES)) {
      const parts = membres.map((p) => {
        const g = sphere(p.centre, p.rayon, paralleles, meridiens);
        return { name: p.id, extras: { id: p.id }, ...g, attrs: p.mixte ? { _SECOND: Float32Array.from({ length: g.pos.length / 3 }, (_, i) => i % 2) } : undefined, material: 0 };
      });
      const glb = writeGlb({ parts, materials: [{ name: 'essai' }], asset: { generator: 'essai' }, compression: { pas: PAS } });
      const nom = `${couche}${finesse === 'legere' ? '-legere' : ''}.glb`;
      fichiers.set(nom, glb); sources[couche][finesse] = parts;
      entree[finesse] = {
        fichier: nom, octets: glb.length, empreinte: createHash('sha256').update(glb).digest('hex').slice(0, 12),
        triangles: parts.reduce((n, p) => n + p.idx.length / 3, 0), sommets: parts.reduce((n, p) => n + p.pos.length / 3, 0),
      };
    }
    couches.push(entree);
  }
  const triangles = (p, finesse) => sources[p.couche][finesse].find((x) => x.name === p.id).idx.length / 3;
  const manifeste = {
    titre: 'Corps miniature', genere: '2026-01-01T00:00:00.000Z', licence: 'CC BY-SA 4.0', attribution: 'essai',
    segments: { tete: { type: 'point', origine: [0, 1.5, 0], axe: [0, 1, 0] } },
    couches,
    structures: PIECES.map((p) => ({
      id: p.id, base: p.base, cote: p.cote, cat: p.cat, region: 'tete', segment: 'tete', anglais: p.id, source: p.id, fichier: 0,
      triangles: [triangles(p, 'haute'), triangles(p, 'legere')],
      centre: p.centre, min: p.centre.map((c) => c - p.rayon), max: p.centre.map((c) => c + p.rayon), portee: p.rayon, tissus: p.mixte || undefined,
    })),
  };
  fichiers.set('manifeste.json', Buffer.from(JSON.stringify(manifeste)));

  const requetes = [];      // noms des fichiers demandés, dans l'ordre
  const adresses = [];      // les mêmes demandes, adresses complètes
  const pannes = new Set(); // noms des fichiers dont le téléchargement échoue
  const fetchFactice = async (url) => {
    const nom = String(url).slice(DOSSIER.length).split('?')[0]; requetes.push(nom); adresses.push(String(url));
    if (pannes.has(nom)) throw new TypeError('fetch failed');
    const octets = fichiers.get(nom);
    if (!octets) return new Response('introuvable', { status: 404 });
    return new Response(octets, { status: 200, headers: { 'Content-Length': String(octets.length) } });
  };
  let ancien;
  return {
    dossier: DOSSIER, manifeste, fichiers, sources, requetes, adresses, pannes, fetch: fetchFactice,
    /** Triangles d'une pièce à une finesse donnée. */
    triangles: (id, finesse) => triangles(PIECES.find((p) => p.id === id), finesse),
    /** Remplace le « fetch » global le temps d'un essai. */
    installer() { ancien = globalThis.fetch; globalThis.fetch = fetchFactice; },
    retirer() { globalThis.fetch = ancien; },
  };
}
