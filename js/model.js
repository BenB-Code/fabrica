// Chargement du modèle et mise en correspondance avec les fiches anatomiques.
//
// Le corps est décrit par un manifeste, qui liste ses 3 100 structures, et par
// un fichier GLB par couche (squelette, muscles…) et par finesse, chargé quand
// on en a besoin. Les structures existent donc avant leur géométrie : la
// nomenclature, la recherche et la vue éclatée n'ont pas à attendre les fichiers.
//
// Une « structure » est un objet 3D réel, relié à sa catégorie et, si elle
// existe, à sa fiche. Rien n'est inventé ici : une structure sans fiche est
// signalée comme telle, une fiche sans objet 3D aussi.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import { CATEGORIES, CATEGORIE_PAR_ID, COUCHES, REGIONS, REGION_PAR_ID } from '../data/categories.js';
import { FICHES } from '../data/structures.js';
import { dequantifier } from './grille.js';
import { ModelError } from './erreurs.js';
import { creerTelechargement } from './telechargement.js';

export { ModelError };

// Sélection accélérée : un arbre de volumes englobants par maillage.
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

const AUTRE = { id: 'autre', nom: 'Autres structures', couleur: '#9AA3B2', rugosite: 0.6, vernis: 0.1, opacite: 1, fin: false };
const RANG = { legere: 0, haute: 1 }; // finesses d'une couche, de la moins bonne à la meilleure
const VIDE = new THREE.BufferGeometry(); // géométrie d'attente d'une structure dont la couche n'est pas chargée
const ATTENTE = new THREE.MeshBasicMaterial({ visible: false }); // matériau d'attente, jamais dessiné

/**
 * Lit un fichier GLB et vérifie qu'il est entier : signature, et taille quand le
 * manifeste l'annonce. Une copie locale qui échoue à ce contrôle est jetée, et le
 * fichier redemandé au serveur.
 * @returns {Promise<{octets: ArrayBuffer, source: 'cache'|'reseau'}>}
 */
async function lireGlb(tele, url, onProgress, attendu = 0, local = true) {
  const lu = await tele.lire(url, { onProgress, attendu, local });
  const n = lu.octets.byteLength;
  const signe = n >= 20 && new TextDecoder().decode(new Uint8Array(lu.octets, 0, 4)) === 'glTF';
  if (signe && (!attendu || n === attendu)) return lu;
  if (lu.source === 'cache') { await tele.oublier(url); return lireGlb(tele, url, onProgress, attendu, false); }
  if (!signe) throw new ModelError('invalide', 'Le fichier du modèle n’est pas un GLB valide.', `${url} : ${n} octets reçus, signature « glTF » absente`);
  throw new ModelError('invalide', 'Le fichier du modèle est incomplet, ou ne correspond pas à sa description.', `${url} : ${n} octets reçus, ${attendu} attendus`);
}

/**
 * Lit et décode un fichier GLB. Un fichier venu du réseau est gardé chez le
 * visiteur une fois décodé sans erreur, jamais avant. Une copie locale qui ne se
 * décode pas est jetée, et le fichier redemandé au serveur.
 */
async function chargerGlb(tele, url, onProgress, attendu = 0) {
  let lu = await lireGlb(tele, url, onProgress, attendu);
  if (lu.source === 'cache') {
    try { return await parseGlb(lu.octets, url); } catch { await tele.oublier(url); }
    lu = await lireGlb(tele, url, onProgress, attendu, false);
  }
  const gltf = await parseGlb(lu.octets, url);
  tele.garder(url, lu.octets); // sans attendre : la copie se fait pendant que le modèle s'affiche
  return gltf;
}

async function parseGlb(buffer, url) {
  try { return await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(buffer, url.slice(0, url.lastIndexOf('/') + 1)); }
  catch (e) { throw new ModelError('invalide', 'Le modèle n’a pas pu être décodé.', `${url} : ${String(e.message || e)}`); }
}

/**
 * Remet en mètres les positions d'un maillage. Dans le fichier,
 * ce sont des entiers rangés sur une grille (js/grille.js) : le nœud racine porte
 * le pas de la grille, le nœud de la pièce son coin bas. Le reste de
 * l'application (sélection, vue éclatée, distances du mode Douleur) travaille en
 * mètres, dans le repère du modèle.
 */
function enMetres(mesh) {
  const geo = mesh.geometry; const p = geo.getAttribute('position');
  const entrelace = !!p.isInterleavedBufferAttribute; const source = entrelace ? p.data.array.subarray(p.offset) : p.array;
  if (source instanceof Float32Array) return; // fichier non compressé : déjà en mètres
  geo.setAttribute('position', new THREE.BufferAttribute(dequantifier(source, p.count, entrelace ? p.data.stride : p.itemSize, mesh.position.toArray(), mesh.parent.scale.x), 3));
}

const lisible = (id) => id.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());

/**
 * Colore un maillage sommet par sommet quand il porte deux tissus. L'attribut
 * `_second` reprend la limite que le modèle source trace lui-même : tendon d'un
 * muscle, cartilage d'un os, racine d'une dent.
 */
function teinter(geo, base, second) {
  const t = geo.getAttribute('_second'); if (!t) return false;
  const col = new Float32Array(t.count * 3); const tmp = new THREE.Color();
  for (let i = 0; i < t.count; i++) { tmp.copy(base).lerp(second, t.getX(i)); col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return true;
}

function materiau(cat, { quality, couleur, teinte, ouvert }) {
  const side = ouvert || cat.opacite < 1 ? THREE.DoubleSide : THREE.FrontSide;
  const common = { color: teinte ? 0xffffff : couleur, vertexColors: !!teinte, roughness: cat.rugosite, metalness: 0, side, emissive: 0x000000 };
  return quality === 'haute'
    ? new THREE.MeshPhysicalMaterial({ ...common, clearcoat: cat.vernis, clearcoatRoughness: 0.42 })
    : new THREE.MeshStandardMaterial(common);
}

/** Règle l'opacité d'un matériau, avec ce qui en dépend : mélange et écriture de la profondeur. */
function opacifier(m, opacity) {
  const full = opacity >= 0.995;
  if (m.transparent === full) { m.transparent = !full; m.depthWrite = full; m.needsUpdate = true; }
  m.opacity = opacity;
}

/** Champs communs à toutes les structures. */
function structure(champs) {
  return {
    numero: 0, fiche: null, latin: '', triangles: 0, source: '',
    base: champs.id, cote: '', region: null, segment: '', couche: null, anglais: '', origineNom: 'fiche',
    charge: false,             // sa géométrie est en mémoire
    visible: true,             // choix de l'utilisateur
    opacity: 0,                // opacité affichée, animée vers sa cible
    glow: 0, glowTarget: 0, glowColor: new THREE.Color(0x1f4dff),
    offset: new THREE.Vector3(),
    ...champs,
  };
}

/**
 * Prépare le modèle : lit le manifeste et crée toutes les structures, sans géométrie.
 * Les couches se chargent ensuite avec `model.ouvrir(ids)` ou `model.loadLayer(id)`.
 * @param {string} dossier  dossier du manifeste et des GLB, avec la barre finale
 * @param {{quality?:string, noms?:object, corrections?:object, telechargement?:object}} [opt]
 *        telechargement : de quoi lire les fichiers et en garder une copie (js/telechargement.js)
 * @returns {Promise<Model>}
 */
export async function loadBody(dossier, { quality = 'haute', noms = {}, corrections = {}, telechargement = creerTelechargement() } = {}) {
  const url = `${dossier}manifeste.json`; let manifeste;
  // le manifeste est toujours demandé au serveur : c'est lui qui dit quels fichiers sont à jour
  try { manifeste = JSON.parse(new TextDecoder().decode((await telechargement.lire(url, { quoi: 'de description du modèle', local: false })).octets)); }
  catch (e) { if (e instanceof ModelError) throw e; throw new ModelError('invalide', 'La description du modèle est illisible.', `${url} : ${String(e.message || e)}`); }
  if (!Array.isArray(manifeste.structures) || !manifeste.structures.length) throw new ModelError('vide', 'La description du modèle ne contient aucune structure.', url);
  const model = new Model({ quality, telechargement });
  model.fromManifest(manifeste, dossier, noms, corrections);
  // ménage : les copies locales des fichiers qui ne sont plus publiés ne serviront plus
  await telechargement.purger(model.couches.flatMap((c) => Object.values(c.fichiers).map((f) => f.url)));
  return model;
}

export class Model {
  constructor({ quality = 'haute', telechargement = creerTelechargement() } = {}) {
    this.quality = quality;
    this.telechargement = telechargement;
    this.root = new THREE.Group();
    this.meta = {};
    this.structures = [];
    this.byId = new Map();
    this.issues = { sansFiche: [], fichesSansObjet: [], categoriesInconnues: [] };
    this.triangles = 0;         // triangles en mémoire
    this.bounds = new THREE.Box3();
    this.couches = [];          // couches chargeables, de la surface vers la profondeur
    this.segments = null;       // repères de la vue éclatée
    this.cats = { liste: CATEGORIES, parId: CATEGORIE_PAR_ID };
    this._bvh = []; this._bvhActif = false;
  }

  // ------------------------------------------------------------- description

  fromManifest(manifeste, dossier, noms, corrections) {
    this.meta = { titre: manifeste.titre, licence: manifeste.licence, attribution: manifeste.attribution, genere: manifeste.genere };
    this.segments = manifeste.segments || {};
    const q = this.quality === 'haute' ? 0 : 1; const cle = this.quality === 'haute' ? 'haute' : 'legere';
    const allumee = Object.fromEntries(COUCHES.map((c) => [c.id, c.defaut]));
    // dans l'ordre de COUCHES, de la surface vers la profondeur, quel que soit celui du manifeste
    for (const def of COUCHES) {
      const c = manifeste.couches.find((x) => x.id === def.id); if (!c?.[cle]) continue;
      // un fichier par finesse ; l'empreinte du contenu, dans l'adresse, tient lieu de numéro de version
      const fichiers = {};
      for (const v of Object.keys(RANG)) if (c[v]) fichiers[v] = { url: `${dossier}${c[v].fichier}${c[v].empreinte ? `?v=${c[v].empreinte}` : ''}`, octets: c[v].octets, triangles: c[v].triangles };
      // cible : la finesse du réglage de qualité ; octets et triangles sont ceux de la cible
      this.couches.push({ ...def, fichiers, cible: cle, octets: fichiers[cle].octets, triangles: fichiers[cle].triangles, structures: [], etat: 'vide', variante: null, affinage: null, enCours: {} });
    }
    const coucheParId = Object.fromEntries(this.couches.map((c) => [c.id, c]));
    const fichesVues = new Set();
    for (const e of manifeste.structures) {
      let cat = this.cats.parId[e.cat];
      if (!cat) { cat = AUTRE; this.issues.categoriesInconnues.push(e.id); }
      const couche = coucheParId[cat.couche]; if (!couche) continue; // couche absente du manifeste : structure inatteignable
      const fiche = FICHES[e.base] || null; const cor = corrections[e.base]; const table = noms[e.base];
      if (fiche) fichesVues.add(e.base); else this.issues.sansFiche.push(e.id);
      // nom : celui de la fiche, sinon une correction, sinon la table de Z-Anatomy, sinon le nom d'origine
      const nom = fiche ? (fiche.partielle?.nom || fiche.nom) : cor?.nom || table?.[0] || e.anglais || lisible(e.base);
      const latin = fiche ? (fiche.partielle?.latin || fiche.latin || '') : cor?.latin || table?.[1] || '';
      const origineNom = fiche ? 'fiche' : cor?.nom ? 'relu' : table ? 'table' : 'source';
      const couleur = new THREE.Color(e.couleur || cat.couleur);
      const mesh = new THREE.Mesh(VIDE, ATTENTE);
      mesh.name = e.id; mesh.visible = false; mesh.castShadow = false; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
      const boite = new THREE.Box3(new THREE.Vector3(...e.min), new THREE.Vector3(...e.max));
      const visible = allumee[cat.couche] && !cat.discret;
      const s = structure({
        id: e.id, base: e.base, cat, fiche, nom, latin, origineNom, anglais: e.anglais || '',
        cote: e.cote || '', region: REGION_PAR_ID[e.region] || null, segment: e.segment, couche: cat.couche,
        mesh, triangles: e.triangles[q], source: e.source || '', couleur,
        home: { centre: new THREE.Vector3(...e.centre), box: boite, rayon: e.portee },
        visible, opacity: 0,
        mat: { couleur, teinte: !!e.tissus && !!cat.second, ouvert: !!e.ouvert },
        // seules les pièces d'une certaine taille portent une ombre : la silhouette au sol reste la même, pour beaucoup moins de dessin
        ombre: boite.getSize(new THREE.Vector3()).length() > 0.12,
      });
      mesh.userData.structure = s;
      this.root.add(mesh);
      this.structures.push(s); this.byId.set(s.id, s); couche.structures.push(s); this.bounds.union(s.home.box);
    }
    if (!this.structures.length) throw new ModelError('vide', 'Le modèle ne contient aucune structure affichable.');
    this._numeroter();
    for (const id of Object.keys(FICHES)) if (!fichesVues.has(id)) this.issues.fichesSansObjet.push(id);
  }

  /**
   * Charge la géométrie d'une couche, à la finesse demandée (à défaut, celle du
   * réglage de qualité). Rien n'est téléchargé deux fois : une finesse en mémoire
   * ou en route n'est pas redemandée, et la détaillée dispense de la légère.
   * Quand la détaillée arrive après la légère, elle la remplace pièce par pièce,
   * sans toucher à ce qui est affiché ou masqué.
   *
   * État de la couche, lu par l'interface :
   *   etat      'vide', 'chargement', 'charge', ou 'erreur' si rien n'a pu être chargé
   *   progres   avancement du premier chargement, de 0 à 1
   *   variante  finesse en mémoire : 'legere', 'haute' ou null
   *   affinage  remplacement par une finesse meilleure : { progres } tant qu'il est
   *             en cours, { erreur } s'il a échoué (la couche reste utilisable), sinon null
   *
   * @param {string} id
   * @param {{variante?:'legere'|'haute', onChange?:(couche:object)=>void}} [opt]
   */
  loadLayer(id, { variante, onChange } = {}) {
    const couche = this.couches.find((c) => c.id === id);
    if (!couche) return Promise.reject(new ModelError('absent', `Couche inconnue : ${id}`));
    if (!couche.fichiers[variante]) variante = couche.cible;
    const suffit = () => !!couche.variante && RANG[couche.variante] >= RANG[variante];
    if (suffit()) return Promise.resolve(couche);
    const enRoute = couche.enCours[variante] || (variante === 'legere' && couche.enCours.haute);
    if (enRoute) return enRoute;

    const fichier = couche.fichiers[variante];
    const suivre = (p) => {
      if (couche.variante) couche.affinage = { progres: p }; else { couche.etat = 'chargement'; couche.progres = p; }
      onChange?.(couche);
    };
    suivre(0);
    const promesse = (async () => {
      const gltf = await chargerGlb(this.telechargement, fichier.url, suivre, fichier.octets);
      if (suffit()) return; // une finesse meilleure est arrivée entre-temps
      let n = 0;
      gltf.scene.traverse((mesh) => {
        if (!mesh.isMesh || !mesh.geometry?.getAttribute('position')) return;
        const s = this.byId.get(mesh.userData.id || mesh.name); if (!s) return;
        enMetres(mesh);
        const geo = mesh.geometry; geo.boundingBox = s.home.box.clone(); geo.computeBoundingSphere();
        // le manifeste annonçait un ou deux tissus : on s'aligne sur ce que le fichier contient vraiment
        s.mat.teinte = !!s.cat.second && teinter(geo, s.couleur, new THREE.Color(s.cat.second));
        // la finesse précédente s'efface : sa géométrie est rendue au processeur graphique
        if (s.charge) { this.triangles -= s.triangles; s.mesh.geometry.disposeBoundsTree?.(); s.mesh.geometry.dispose(); }
        s.mesh.geometry = geo; s.charge = true; s._net = false;
        s.triangles = (geo.index ? geo.index.count : geo.getAttribute('position').count) / 3;
        this.triangles += s.triangles; this._bvh.push(s); n++;
      });
      if (!n) throw new ModelError('vide', 'Le fichier de cette couche ne contient aucune structure du modèle.', fichier.url);
      couche.variante = variante; couche.etat = 'charge'; couche.progres = 1; couche.affinage = null;
    })().then(
      () => { delete couche.enCours[variante]; onChange?.(couche); if (this._bvhActif) this.buildAcceleration(); return couche; },
      (e) => {
        delete couche.enCours[variante];
        if (couche.variante) couche.affinage = { erreur: e }; // ce qui est en mémoire reste affiché
        else { couche.etat = 'erreur'; couche.erreur = e; }
        onChange?.(couche); throw e;
      },
    );
    couche.enCours[variante] = promesse;
    return promesse;
  }

  /**
   * Finesse que l'on peut montrer tout de suite pour ces couches : la détaillée
   * si elle est déjà chez le visiteur pour chacune (ou si le réglage est « léger »,
   * la légère), sinon la légère, qui arrive deux fois plus vite.
   * @param {string[]} ids
   * @returns {Promise<'legere'|'haute'>}
   */
  async finesseImmediate(ids) {
    const couches = this.couches.filter((c) => ids.includes(c.id));
    if (couches.every((c) => c.cible === 'legere')) return 'legere';
    const presentes = await Promise.all(couches.map((c) => c.cible === 'legere' || this.telechargement.contient(c.fichiers.haute.url)));
    return presentes.every(Boolean) ? 'haute' : 'legere';
  }

  /**
   * Ouvre le modèle : charge ces couches, ensemble, dans la finesse que l'on peut
   * montrer tout de suite. S'il s'agit de la légère, `completer` fera le reste.
   * @param {string[]} ids
   * @param {{onProgress?:(p:number, octets:number)=>void}} [opt]  onProgress : avancement de 0 à 1, et poids total à recevoir
   * @returns {Promise<{finesse:'legere'|'haute', octets:number}>}
   */
  async ouvrir(ids, { onProgress } = {}) {
    const couches = this.couches.filter((c) => ids.includes(c.id));
    const finesse = await this.finesseImmediate(ids);
    const poids = (c) => (c.fichiers[finesse] || c.fichiers[c.cible]).octets;
    const octets = couches.reduce((n, c) => n + poids(c), 0);
    const annoncer = () => onProgress?.(octets ? couches.reduce((n, c) => n + (c.progres || 0) * poids(c), 0) / octets : 1, octets);
    annoncer();
    await Promise.all(couches.map((c) => this.loadLayer(c.id, { variante: finesse, onChange: annoncer })));
    return { finesse, octets };
  }

  /** Couches dont rien n'est encore en mémoire, ni en version légère ni en version détaillée. */
  absentes() { return this.couches.filter((c) => !c.variante); }

  /** Couches en mémoire à une finesse moindre que celle du réglage de qualité. */
  incomplet() { return this.couches.filter((c) => c.variante && RANG[c.variante] < RANG[c.cible]); }

  /**
   * Complète le modèle : remplace, l'une après l'autre, les couches légères en
   * mémoire par la finesse du réglage de qualité. Une couche qui échoue reste
   * légère et n'arrête pas les suivantes.
   * @param {{onProgress?:(p:number)=>void, onChange?:(couche:object)=>void}} [opt]  onProgress : de 0 à 1, au poids des fichiers
   * @returns {Promise<{faites:string[], echecs:string[]}>}
   */
  async completer({ onProgress, onChange } = {}) {
    const aFaire = this.incomplet(); const poids = (c) => c.fichiers[c.cible].octets;
    const total = aFaire.reduce((n, c) => n + poids(c), 0); let recus = 0, annonce = 0; const faites = [], echecs = [];
    // l'avancement annoncé ne recule jamais, même quand une couche vient de finir ou d'échouer
    const annoncer = (p) => { if (p > annonce) annonce = p; onProgress?.(annonce); };
    for (const c of aFaire) {
      try {
        await this.loadLayer(c.id, { onChange: () => { annoncer((recus + (c.affinage?.progres || 0) * poids(c)) / total); onChange?.(c); } });
        faites.push(c.id);
      } catch { echecs.push(c.id); }
      recus += poids(c); annoncer(recus / total);
    }
    return { faites, echecs };
  }

  /** Couche d'une structure, ou null. */
  layerOf(s) { return this.couches.find((c) => c.id === s.couche) || null; }

  // ------------------------------------------------------- nomenclature, sélection

  /** Ordre de la nomenclature : catégorie, puis ordre déclaré par la fiche, région, nom, côté. */
  _numeroter() {
    const rang = new Map(this.cats.liste.map((c, i) => [c.id, i])); const rangRegion = new Map(REGIONS.map((r, i) => [r.id, i]));
    this.structures.sort((a, b) => ((rang.get(a.cat.id) ?? 99) - (rang.get(b.cat.id) ?? 99))
      || ((rangRegion.get(a.region?.id) ?? 0) - (rangRegion.get(b.region?.id) ?? 0))
      || ((a.fiche?.ordre ?? 999) - (b.fiche?.ordre ?? 999))
      || a.nom.localeCompare(b.nom, 'fr') || a.cote.localeCompare(b.cote));
    this.structures.forEach((s, i) => { s.numero = i + 1; });
    this.categories = [...new Set(this.structures.map((s) => s.cat))];
  }

  get(id) { return this.byId.get(id) || null; }
  inCategory(catId) { return this.structures.filter((s) => s.cat.id === catId); }

  /**
   * Construit les arbres de sélection par petites tranches, sans figer l'interface.
   * Tant qu'un arbre manque, three.js retombe sur un lancer de rayon classique.
   * Les structures affichées passent d'abord, les plus lourdes en tête.
   */
  buildAcceleration(onDone) {
    this._bvhActif = true;
    this._bvh.sort((a, b) => (b.visible - a.visible) || (b.triangles - a.triangles));
    if (this._bvhEnCours) return;
    this._bvhEnCours = true;
    const idle = globalThis.requestIdleCallback || ((fn) => setTimeout(() => fn({ timeRemaining: () => 8 }), 16));
    const work = (deadline) => {
      while (this._bvh.length && deadline.timeRemaining() > 2) {
        const s = this._bvh.shift(); const geo = s.mesh.geometry;
        if (geo.boundsTree) continue; // pièce inscrite deux fois : sa finesse a changé avant que son tour vienne
        try { geo.computeBoundsTree(); } catch { /* maillage dégénéré : sélection classique */ }
      }
      if (this._bvh.length) idle(work); else { this._bvhEnCours = false; onDone?.(); }
    };
    idle(work);
  }

  /**
   * Matériau commun à toutes les structures au repos de même aspect (même tissu,
   * même teinte, même opacité, sans lueur). three.js n'envoie les réglages d'un
   * matériau au processeur graphique que lorsqu'il change d'une pièce à la
   * suivante : avec des milliers de pièces, un matériau par pièce coûterait plus
   * cher que les triangles eux-mêmes.
   */
  _partage(s, opacity) {
    this._materiaux ??= new Map();
    const cle = `${s.cat.id}|${s.mat.couleur.getHexString()}|${s.mat.teinte}|${s.mat.ouvert}|${opacity.toFixed(3)}`;
    let m = this._materiaux.get(cle);
    if (!m) { m = materiau(s.cat, { quality: this.quality, ...s.mat }); opacifier(m, opacity); this._materiaux.set(cle, m); }
    return m;
  }

  /**
   * Fait évoluer l'opacité et la lueur de chaque structure vers leurs cibles.
   * Seule une structure illuminée a son matériau propre. Toutes les autres
   * partagent celui de leur état, y compris pendant un fondu : l'opacité y est
   * arrondie au quarantième, si bien qu'un fondu de mille pièces n'emploie
   * qu'une poignée de matériaux.
   * @param {(s:object)=>number} targetOpacity
   * @returns {boolean} vrai tant qu'une transition est en cours
   */
  animateAppearance(dt, targetOpacity) {
    const k = 1 - Math.exp(-dt * 11); let moving = false;
    for (const s of this.structures) {
      const target = s.charge ? targetOpacity(s) : 0;
      // au repos (cibles atteintes, matériau à jour) : rien à faire pour cette structure
      if (s._net && s.opacity === target && s.glow === s.glowTarget && (s.glow === 0 || s.mesh.material.emissive?.equals(s.glowColor))) continue;
      if (Math.abs(s.opacity - target) > 0.004) { s.opacity += (target - s.opacity) * k; moving = true; } else s.opacity = target;
      if (Math.abs(s.glow - s.glowTarget) > 0.004) { s.glow += (s.glowTarget - s.glow) * k; moving = true; } else s.glow = s.glowTarget;
      const repos = s.opacity === target && s.glow === s.glowTarget;
      s.mesh.visible = s.opacity > 0.012;
      if (s.mesh.visible) {
        if (s.glow === 0 && s.glowTarget === 0) s.mesh.material = this._partage(s, repos ? s.opacity : Math.max(0.025, Math.round(s.opacity * 40) / 40));
        else {
          const m = (s.propre ??= materiau(s.cat, { quality: this.quality, ...s.mat }));
          if (m.vertexColors !== s.mat.teinte) { m.vertexColors = s.mat.teinte; m.color.set(s.mat.teinte ? 0xffffff : s.mat.couleur); m.needsUpdate = true; }
          opacifier(m, s.opacity); m.emissive.copy(s.glowColor); m.emissiveIntensity = s.glow;
          s.mesh.material = m;
        }
      }
      s.mesh.castShadow = s.ombre && s.opacity > 0.6;
      s.mesh.renderOrder = s.opacity >= 0.995 ? 0 : 2;
      s._net = repos;
    }
    return moving;
  }

  /** Lueur brève (bonne ou mauvaise réponse, pièce enclenchée). */
  flash(s, color, strength = 0.9) { s.glowColor.set(color); s.glow = strength; s._net = false; }

  dispose() {
    for (const s of this.structures) { if (s.mesh.geometry !== VIDE) { s.mesh.geometry.disposeBoundsTree?.(); s.mesh.geometry.dispose(); } s.propre?.dispose(); }
    for (const m of this._materiaux?.values() || []) m.dispose();
  }
}
