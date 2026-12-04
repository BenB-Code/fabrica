// Lecture d'un fichier GLB écrit par glb-writer.mjs. Sert aux contrôles et aux
// tests : on relit ce que l'application recevra, avec le décodeur qu'elle emploie
// (celui de three.js, copié dans vendor/).
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { dequantifier } from '../../js/grille.js';

const TABLEAUX = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const LECTURE = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' };
const COMPOSANTES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

/**
 * @param {Uint8Array|ArrayBuffer} fichier
 * @returns {Promise<{json: object, parts: Array<{name:string, extras:object, material:number, pos:Float32Array, nor:Float32Array, idx:Uint16Array|Uint32Array, attrs:Object<string,Float32Array>}>}>}
 *          positions en mètres, normales en nombres à virgule, trois valeurs par sommet
 */
export async function readGlb(fichier) {
  const octets = fichier instanceof Uint8Array ? fichier : new Uint8Array(fichier);
  const entete = new DataView(octets.buffer, octets.byteOffset, octets.byteLength);
  if (octets.byteLength < 20 || entete.getUint32(0, true) !== 0x46546c67) throw new Error('Ce fichier n’est pas un GLB : la signature « glTF » est absente.');
  const nJson = entete.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(octets.subarray(20, 20 + nJson)));
  const debut = 20 + nJson + 8;
  const bin = octets.subarray(debut, debut + entete.getUint32(20 + nJson, true));
  await MeshoptDecoder.ready;

  /** Contenu d'une vue, décompressé s'il le faut. */
  const vues = new Map();
  const contenuDe = (i) => {
    if (vues.has(i)) return vues.get(i);
    const v = json.bufferViews[i]; const c = v.extensions?.EXT_meshopt_compression; let contenu;
    if (c) {
      contenu = new Uint8Array(c.count * c.byteStride);
      MeshoptDecoder.decodeGltfBuffer(contenu, c.count, c.byteStride, bin.subarray(c.byteOffset || 0, (c.byteOffset || 0) + c.byteLength), c.mode, c.filter);
    } else contenu = bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength);
    vues.set(i, contenu); return contenu;
  };

  /** Valeurs d'un accesseur, recopiées dans un tableau serré. */
  const lire = (i) => {
    const a = json.accessors[i]; const T = TABLEAUX[a.componentType]; const k = COMPOSANTES[a.type]; const taille = T.BYTES_PER_ELEMENT;
    const contenu = contenuDe(a.bufferView); const pas = json.bufferViews[a.bufferView].byteStride || k * taille; const depart = a.byteOffset || 0;
    const out = new T(a.count * k);
    if ((contenu.byteOffset + depart) % taille === 0 && pas % taille === 0) {
      // données alignées : lecture directe
      const src = new T(contenu.buffer, contenu.byteOffset + depart, Math.floor((contenu.byteLength - depart) / taille)); const saut = pas / taille;
      for (let e = 0; e < a.count; e++) for (let c = 0; c < k; c++) out[e * k + c] = src[e * saut + c];
    } else {
      const dv = new DataView(contenu.buffer, contenu.byteOffset, contenu.byteLength); const lit = LECTURE[a.componentType];
      for (let e = 0; e < a.count; e++) for (let c = 0; c < k; c++) out[e * k + c] = dv[lit](depart + e * pas + c * taille, true);
    }
    return out;
  };

  const parent = new Map(); json.nodes.forEach((n, i) => { for (const enfant of n.children || []) parent.set(enfant, n); });
  const parts = [];
  for (const [i, noeud] of json.nodes.entries()) {
    if (noeud.mesh === undefined) continue;
    const prim = json.meshes[noeud.mesh].primitives[0];
    const aPos = json.accessors[prim.attributes.POSITION]; let pos = lire(prim.attributes.POSITION);
    // entiers sur la grille : la racine porte le pas (son échelle), le nœud le coin bas de la pièce (sa translation, en pas)
    if (aPos.componentType !== 5126) pos = dequantifier(pos, aPos.count, 3, noeud.translation, parent.get(i).scale[0]);
    const aNor = json.accessors[prim.attributes.NORMAL]; let nor = lire(prim.attributes.NORMAL);
    if (aNor.componentType !== 5126) nor = Float32Array.from(nor, (v) => Math.max(v / 127, -1));
    const attrs = {};
    for (const [nom, acc] of Object.entries(prim.attributes)) if (nom.startsWith('_')) attrs[nom] = lire(acc);
    parts.push({ name: noeud.name, extras: noeud.extras, material: prim.material, pos, nor, idx: lire(prim.indices), attrs });
  }
  return { json, parts };
}
