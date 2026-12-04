// Chargement d'un FBX binaire sous Node avec le FBXLoader de three.js.
// Le chargeur est prévu pour le navigateur : on fournit le strict minimum de
// l'environnement DOM dont il a besoin (aucune texture n'est réellement chargée).
import { readFileSync } from 'node:fs';
import * as THREE from 'three';

if (!globalThis.window) globalThis.window = globalThis;
if (!globalThis.self) globalThis.self = globalThis;
if (!globalThis.document) {
  const fakeEl = () => ({ style: {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, getContext() { return null; } });
  globalThis.document = { createElementNS: fakeEl, createElement: fakeEl };
}

const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js');

/** Charge un FBX et renvoie le graphe de scène three.js (matrices monde à jour). */
export function loadFbx(file, { quiet = true } = {}) {
  const buf = readFileSync(file);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const warn = console.warn; const log = console.log;
  const captured = [];
  if (quiet) { console.warn = (...a) => captured.push(a.join(' ')); console.log = (...a) => captured.push(a.join(' ')); }
  let root;
  try { root = new FBXLoader().parse(ab, ''); } finally { console.warn = warn; console.log = log; }
  root.updateMatrixWorld(true);
  return { root, warnings: captured };
}

/** Chemin hiérarchique d'un objet (noms des ancêtres, racine exclue). */
export function pathOf(obj, root) {
  const parts = [];
  for (let o = obj.parent; o && o !== root; o = o.parent) parts.unshift(o.name || '?');
  return parts;
}

/** Boîte englobante monde exacte d'un maillage (sommets transformés un par un). */
export function worldBox(mesh) {
  const pos = mesh.geometry.getAttribute('position');
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) box.expandByPoint(v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld));
  return box;
}

export { THREE };
