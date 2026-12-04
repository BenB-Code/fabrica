// Extrait de js/model.js, tel qu'il était avant le retrait du modèle de la jambe
// seule (décembre 2026) : le chargement d'un fichier GLB unique, dont chaque
// nœud maillé devenait une structure. Ce fichier n'est pas un module prêt à
// l'emploi : il garde le code retiré, à replacer dans js/model.js s'il le fallait.
//
// Il s'appuyait sur ce qui est resté dans js/model.js : `lireGlb`, `parseGlb`,
// `structure`, `ATTENTE`, `AUTRE` (avec `visible: true`), `lisible`, la classe
// `Model`, et sur `TEINTE_TENDON` et le champ `visible` des catégories
// (data/categories.js, voir avant-retrait/data/categories.js).

/** Catégories d'un modèle : celles de data/categories.js, avec les libellés propres au modèle. */
function categoriesPour(libelles = {}) {
  const liste = CATEGORIES.map((c) => ({ ...c, nom: libelles[c.id] || c.nom }));
  return { liste, parId: Object.fromEntries(liste.map((c) => [c.id, c])) };
}

/**
 * Colore un maillage sommet par sommet quand il porte deux tissus : dégradé du
 * charnu au tendon (jambe, estimation `_tendon`) ou limite nette reprise de la
 * source (corps entier, attribut `_second` : tendon, cartilage, racine).
 */
function teinter(geo, base, second) {
  const t = geo.getAttribute('_tendon') || geo.getAttribute('_second'); if (!t) return false;
  const col = new Float32Array(t.count * 3); const tmp = new THREE.Color();
  for (let i = 0; i < t.count; i++) { tmp.copy(base).lerp(second, t.getX(i)); col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return true;
}

/** Champs communs à toutes les structures (valeurs par défaut du temps de la jambe). */
function structure(champs) {
  return {
    numero: 0, fiche: null, latin: '', triangles: 0, coupe: false, source: '',
    base: champs.id, cote: '', region: null, segment: 'jambe', couche: null, anglais: '', origineNom: 'fiche',
    charge: true,              // sa géométrie est en mémoire
    visible: true,             // choix de l'utilisateur
    opacity: 0,                // opacité affichée, animée vers sa cible
    glow: 0, glowTarget: 0, glowColor: new THREE.Color(0x1f4dff),
    offset: new THREE.Vector3(),
    ...champs,
  };
}

/**
 * Charge la jambe : un fichier GLB complet.
 * @returns {Promise<Model>}
 */
export async function loadModel(url, { onProgress, quality = 'haute', libelles } = {}) {
  const gltf = await parseGlb((await lireGlb(creerTelechargement({ caches: undefined }), url, onProgress)).octets, url);
  const model = new Model({ quality, libelles });
  model.fromGltf(gltf);
  return model;
}

// Dans le constructeur de Model :
//   this.issues = { sansNom: [], sansFiche: [], fichesSansObjet: [], categoriesInconnues: [] };
//   this.cats = categoriesPour(libelles);

// Méthode de la classe Model :
function fromGltf(gltf) {
  this.root = gltf.scene; this.meta = gltf.scene.userData || {};
  const tendon = new THREE.Color(TEINTE_TENDON); const v = new THREE.Vector3(); let anonymous = 0;
  this.root.updateMatrixWorld(true);
  this.root.traverse((mesh) => {
    if (!mesh.isMesh || !mesh.geometry?.getAttribute('position')) return;
    let id = (mesh.name || '').trim();
    if (!id) { anonymous++; id = `sans-nom-${anonymous}`; this.issues.sansNom.push(id); }
    if (this.byId.has(id)) id = `${id}-${this.structures.length}`; // deux nœuds de même nom restent sélectionnables
    const fiche = FICHES[id] || null;
    let cat = this.cats.parId[mesh.userData.categorie] || this.cats.parId[fiche?.cat];
    if (!cat) { cat = AUTRE; this.issues.categoriesInconnues.push(id); }
    if (!fiche) this.issues.sansFiche.push(id);

    const geo = mesh.geometry; const pos = geo.getAttribute('position');
    geo.computeBoundingBox();
    // centre de surface et rayon moyen autour de l'axe vertical (x = 0, z = 0 : l'axe du tibia)
    const centre = new THREE.Vector3(); let rayon = 0; const step = Math.max(1, Math.floor(pos.count / 1500)); let n = 0;
    for (let i = 0; i < pos.count; i += step) { v.fromBufferAttribute(pos, i); centre.add(v); rayon += Math.hypot(v.x, v.z); n++; }
    centre.divideScalar(n); rayon /= n;

    const base = new THREE.Color(cat.couleur);
    const teinte = teinter(geo, base, tendon);
    mesh.material = ATTENTE; mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    mesh.castShadow = true; mesh.receiveShadow = true;

    const s = structure({
      id, cat, fiche,
      nom: fiche?.nom || (this.issues.sansNom.includes(id) ? `Structure sans nom n° ${anonymous}` : lisible(id)),
      latin: fiche?.latin || '', origineNom: fiche ? 'fiche' : 'source',
      mesh,
      triangles: (geo.index ? geo.index.count : pos.count) / 3,
      coupe: !!mesh.userData.coupe,
      source: mesh.userData.source || '',
      home: { centre, box: geo.boundingBox.clone(), rayon },
      visible: cat.visible, opacity: cat.visible ? cat.opacite : 0,
      mat: { couleur: base, teinte, ouvert: !!mesh.userData.ouvert }, ombre: true,
    });
    mesh.userData.structure = s;
    mesh.visible = s.opacity > 0.01;
    this.structures.push(s); this.byId.set(id, s);
    this.triangles += s.triangles; this.bounds.union(s.home.box);
  });
  if (!this.structures.length) throw new ModelError('vide', 'Le modèle ne contient aucun objet affichable.');
  this._bvh.push(...this.structures);
  this._numeroter();
  for (const id of Object.keys(FICHES)) if (!this.byId.has(id)) this.issues.fichesSansObjet.push(id);
}
