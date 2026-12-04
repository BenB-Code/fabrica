// Maillages d'essai.

/** Sphère : sommets rangés par parallèles, normales radiales. */
export function sphere(centre, rayon, paralleles = 7, meridiens = 9) {
  const pos = [], nor = [], idx = [];
  for (let i = 0; i <= paralleles; i++) {
    const phi = (i / paralleles) * Math.PI;
    for (let j = 0; j < meridiens; j++) {
      const theta = (j / meridiens) * 2 * Math.PI;
      const n = [Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta)];
      nor.push(...n); pos.push(centre[0] + rayon * n[0], centre[1] + rayon * n[1], centre[2] + rayon * n[2]);
    }
  }
  for (let i = 0; i < paralleles; i++) for (let j = 0; j < meridiens; j++) {
    const a = i * meridiens + j, b = i * meridiens + ((j + 1) % meridiens), c = a + meridiens, d = b + meridiens;
    idx.push(a, c, b, b, c, d);
  }
  return { pos: Float32Array.from(pos), nor: Float32Array.from(nor), idx: Uint16Array.from(idx) };
}

/** Nappe ondulée de `n` × `n` sommets : au-delà de 65 535 sommets, les indices passent sur 32 bits. */
export function nappe(n, maille = 0.001) {
  const pos = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3), idx = new Uint32Array((n - 1) * (n - 1) * 6);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const k = (i * n + j) * 3;
    pos[k] = j * maille - 0.2; pos[k + 1] = 0.5 + 0.01 * Math.sin(i / 9) * Math.cos(j / 7); pos[k + 2] = i * maille; nor[k + 1] = 1;
  }
  let t = 0;
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j; idx.set([a, a + n, a + 1, a + 1, a + n, a + n + 1], t); t += 6; }
  return { pos, nor, idx };
}

/** Plus grand écart entre deux tableaux de même longueur. */
export function ecartMax(a, b) {
  let pire = 0; for (let i = 0; i < a.length; i++) pire = Math.max(pire, Math.abs(a[i] - b[i]));
  return pire;
}
