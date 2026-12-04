// Trois outils que seuls les jeux utilisaient. Ils étaient dans js/ui/dom.js :
// pour remettre les jeux en service, les y recopier (ils s'appuient sur `el` et
// `ico`, définis dans ce fichier).

/** Rangée d'étoiles (0 à 3 gagnées). */
export function etoiles(n) {
  return el('span', { class: 'etoiles', 'aria-label': `${n} étoile${n > 1 ? 's' : ''} sur 3` }, [0, 1, 2].map((i) => ico('i-etoile', `ico${i < n ? ' gagnee' : ''}`)));
}

/** Mélange une copie du tableau. */
export function melange(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** Durée en « 1 min 05 s » ou « 42 s ». */
export function duree(sec) {
  const s = Math.round(sec); return s >= 60 ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s` : `${s} s`;
}
