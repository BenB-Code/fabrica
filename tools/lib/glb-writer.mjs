// Écriture d'un fichier GLB (glTF 2.0 binaire).
// Entrée : une liste de pièces ; chacune devient un nœud portant un maillage à une primitive.
//
// Deux formes de fichier :
//   - simple : chaque pièce a ses propres tableaux, lisibles tels quels ;
//   - compressée (option `compression`) : positions rangées sur une grille de
//     16 bits (js/grille.js), normales sur 8 bits, et les tableaux de toutes les
//     pièces réunis en quelques flux compressés par meshoptimizer. Le fichier
//     reste un glTF standard : extensions KHR_mesh_quantization et
//     EXT_meshopt_compression, que three.js, Babylon.js ou Blender savent lire.
import { MeshoptEncoder } from 'meshoptimizer';
import { quantifier } from '../../js/grille.js';

await MeshoptEncoder.ready;

const pad4 = (n) => (n + 3) & ~3;
const octetsDe = (t) => new Uint8Array(t.buffer, t.byteOffset, t.byteLength);

/** Couleur sRGB hexadécimale -> [r, g, b] linéaire (convention glTF). */
export function hexToLinear(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => { const s = c / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
}

/** Forme simple : un jeu de tableaux par pièce, sans compression. */
function ranger(parts) {
  const bufferViews = [], accessors = [], morceaux = [], geometrie = []; let offset = 0;
  const addView = (typed, target) => {
    const bytes = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
    bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length, target });
    morceaux.push(bytes); const padded = pad4(bytes.length); if (padded > bytes.length) morceaux.push(Buffer.alloc(padded - bytes.length));
    offset += padded; return bufferViews.length - 1;
  };
  for (const p of parts) {
    const nv = p.pos.length / 3;
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < nv; i++) for (let c = 0; c < 3; c++) { const v = p.pos[i * 3 + c]; if (v < min[c]) min[c] = v; if (v > max[c]) max[c] = v; }
    const aPos = accessors.push({ bufferView: addView(p.pos, 34962), componentType: 5126, count: nv, type: 'VEC3', min, max }) - 1;
    const aNor = accessors.push({ bufferView: addView(p.nor, 34962), componentType: 5126, count: nv, type: 'VEC3' }) - 1;
    const aIdx = accessors.push({ bufferView: addView(p.idx, 34963), componentType: p.idx instanceof Uint16Array ? 5123 : 5125, count: p.idx.length, type: 'SCALAR' }) - 1;
    const attributes = { POSITION: aPos, NORMAL: aNor };
    // attributs scalaires propres à l'application (nom préfixé par « _ », comme le veut glTF)
    for (const [key, arr] of Object.entries(p.attrs || {})) attributes[key] = accessors.push({ bufferView: addView(arr, 34962), componentType: 5126, count: nv, type: 'SCALAR' }) - 1;
    geometrie.push({ attributes, indices: aIdx });
  }
  return { accessors, bufferViews, buffers: [{ byteLength: offset }], bin: Buffer.concat(morceaux), geometrie, racine: {}, extensions: [] };
}

/**
 * Forme compressée. Les tableaux de toutes les pièces sont mis bout à bout dans
 * un flux par nature (positions, normales, indices…) : l'en-tête ne décrit que
 * quelques vues au lieu de trois par pièce, et la compression porte sur de longues
 * séries. Chaque accesseur dit où commence sa pièce dans le flux.
 */
function compresser(parts, { pas }) {
  let nv = 0; for (const p of parts) nv += p.pos.length / 3;
  const positions = new Uint16Array(nv * 4), normales = new Float32Array(nv * 4);
  const indices = { 16: { morceaux: [], n: 0 }, 32: { morceaux: [], n: 0 } };
  const scalaires = new Map(); // nom de l'attribut -> { morceaux, n }
  const accessors = [], geometrie = []; let v0 = 0;
  for (const p of parts) {
    const n = p.pos.length / 3; let grille;
    try { grille = quantifier(p.pos, pas); } catch (e) { throw new RangeError(`${p.name} : ${e.message}`); }
    positions.set(grille.q, v0 * 4);
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) normales[(v0 + i) * 4 + c] = p.nor[i * 3 + c];
    const attributes = {
      POSITION: accessors.push({ bufferView: 'positions', byteOffset: v0 * 8, componentType: 5123, count: n, type: 'VEC3', min: [0, 0, 0], max: grille.etendue }) - 1,
      NORMAL: accessors.push({ bufferView: 'normales', byteOffset: v0 * 4, componentType: 5120, normalized: true, count: n, type: 'VEC3' }) - 1,
    };
    for (const [nom, valeurs] of Object.entries(p.attrs || {})) {
      if (!scalaires.has(nom)) scalaires.set(nom, { morceaux: [], n: 0 });
      const s = scalaires.get(nom);
      attributes[nom] = accessors.push({ bufferView: nom, byteOffset: s.n * 4, componentType: 5126, count: n, type: 'SCALAR' }) - 1;
      s.morceaux.push(valeurs); s.n += n;
    }
    const large = p.idx instanceof Uint32Array ? 32 : 16; const serie = indices[large];
    const aIdx = accessors.push({ bufferView: `indices${large}`, byteOffset: serie.n * (large / 8), componentType: large === 32 ? 5125 : 5123, count: p.idx.length, type: 'SCALAR' }) - 1;
    serie.morceaux.push(p.idx); serie.n += p.idx.length;
    // la pièce se replace par une translation entière, en pas de grille : c'est la racine qui porte le pas
    geometrie.push({ attributes, indices: aIdx, noeud: { translation: grille.base } });
    v0 += n;
  }

  const reunir = (T, serie) => { const tout = new T(serie.n); let o = 0; for (const m of serie.morceaux) { tout.set(m, o); o += m.length; } return tout; };
  const flux = [
    { nom: 'positions', pasOctets: 8, n: nv, mode: 'ATTRIBUTES', code: MeshoptEncoder.encodeGltfBuffer(octetsDe(positions), nv, 8, 'ATTRIBUTES') },
    // filtre octaédrique : la direction tient sur deux octets au lieu de trois, et se compresse mieux
    { nom: 'normales', pasOctets: 4, n: nv, mode: 'ATTRIBUTES', filtre: 'OCTAHEDRAL', code: MeshoptEncoder.encodeGltfBuffer(MeshoptEncoder.encodeFilterOct(normales, nv, 4, 8), nv, 4, 'ATTRIBUTES') },
  ];
  for (const [nom, serie] of scalaires) flux.push({ nom, pasOctets: 4, n: serie.n, mode: 'ATTRIBUTES', code: MeshoptEncoder.encodeGltfBuffer(octetsDe(reunir(Float32Array, serie)), serie.n, 4, 'ATTRIBUTES') });
  for (const large of [16, 32]) {
    const serie = indices[large]; if (!serie.n) continue;
    flux.push({ nom: `indices${large}`, pasOctets: large / 8, n: serie.n, mode: 'TRIANGLES', code: MeshoptEncoder.encodeGltfBuffer(octetsDe(reunir(large === 32 ? Uint32Array : Uint16Array, serie)), serie.n, large / 8, 'TRIANGLES') });
  }

  // tampon 0 : les flux compressés, seuls présents dans le fichier ; tampon 1 : la
  // place qu'ils occuperaient décompressés, déclarée sans données comme le prévoit l'extension
  const bufferViews = [], morceaux = [], rang = {}; let offset = 0, deplie = 0;
  for (const f of flux) {
    const sommets = f.mode === 'ATTRIBUTES';
    rang[f.nom] = bufferViews.push({
      buffer: 1, byteOffset: deplie, byteLength: f.n * f.pasOctets, ...(sommets ? { byteStride: f.pasOctets } : {}), target: sommets ? 34962 : 34963,
      extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: offset, byteLength: f.code.length, byteStride: f.pasOctets, count: f.n, mode: f.mode, ...(f.filtre ? { filter: f.filtre } : {}) } },
    }) - 1;
    morceaux.push(Buffer.from(f.code.buffer, f.code.byteOffset, f.code.byteLength)); const reste = pad4(f.code.length) - f.code.length; if (reste) morceaux.push(Buffer.alloc(reste));
    offset += pad4(f.code.length); deplie += pad4(f.n * f.pasOctets);
  }
  for (const a of accessors) a.bufferView = rang[a.bufferView];
  return {
    accessors, bufferViews, bin: Buffer.concat(morceaux), geometrie,
    buffers: [{ byteLength: offset }, { byteLength: deplie, extensions: { EXT_meshopt_compression: { fallback: true } } }],
    racine: { scale: [pas, pas, pas] },
    extensions: ['KHR_mesh_quantization', 'EXT_meshopt_compression'],
  };
}

/**
 * @param {object} o
 * @param {Array<{name:string, extras?:object, pos:Float32Array, nor:Float32Array, idx:Uint16Array|Uint32Array, attrs?:Object<string,Float32Array>, material:number}>} o.parts
 *        `pos` et `nor` : trois nombres par sommet ; positions en mètres, normales de longueur 1.
 *        Avec compression, `pos` peut aussi être un Float64Array.
 * @param {Array<object>} o.materials  matériaux glTF déjà formés
 * @param {object} o.asset             bloc asset (generator, copyright…)
 * @param {object} [o.sceneExtras]
 * @param {string} [o.rootName]
 * @param {{pas:number}} [o.compression]  pas de la grille des positions, en mètres ; absent : fichier simple
 * @returns {Buffer}
 */
export function writeGlb({ parts, materials, asset, sceneExtras = {}, rootName = 'modele', compression = null }) {
  const c = compression ? compresser(parts, compression) : ranger(parts);
  const meshes = [], nodes = [];
  parts.forEach((p, i) => {
    const g = c.geometrie[i];
    meshes.push({ name: p.name, primitives: [{ attributes: g.attributes, indices: g.indices, material: p.material, mode: 4 }] });
    const node = { name: p.name, mesh: i, ...g.noeud }; if (p.extras) node.extras = p.extras;
    nodes.push(node);
  });
  nodes.push({ name: rootName, children: parts.map((_, i) => i), ...c.racine });
  const gltf = {
    asset: { version: '2.0', ...asset },
    scene: 0,
    scenes: [{ name: rootName, nodes: [nodes.length - 1], extras: sceneExtras }],
    nodes, meshes, materials, accessors: c.accessors, bufferViews: c.bufferViews, buffers: c.buffers,
  };
  if (c.extensions.length) { gltf.extensionsUsed = c.extensions; gltf.extensionsRequired = c.extensions; }
  let json = Buffer.from(JSON.stringify(gltf), 'utf8');
  if (json.length % 4) json = Buffer.concat([json, Buffer.alloc(4 - (json.length % 4), 0x20)]);
  const header = Buffer.alloc(12); header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + json.length + 8 + c.bin.length, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(json.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(c.bin.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([header, jh, json, bh, c.bin]);
}
