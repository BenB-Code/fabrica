// Petits sons d'interface, synthétisés à la volée (aucun fichier audio).
// Le contexte audio n'est créé qu'au premier geste de l'utilisateur, comme
// l'exigent les navigateurs.

let ctx = null;
let master = null;
let enabled = true;

function ensure() {
  if (!enabled) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.22; master.connect(ctx.destination); } catch { ctx = null; return null; }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

/** Une note : fréquence de départ et d'arrivée, durée, forme d'onde, volume, retard. */
function note({ f0, f1 = f0, dur = 0.09, type = 'sine', vol = 0.5, delay = 0 }) {
  const c = ensure(); if (!c) return;
  const t = c.currentTime + delay;
  const osc = c.createOscillator(); const g = c.createGain();
  osc.type = type; osc.frequency.setValueAtTime(f0, t); osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(master); osc.start(t); osc.stop(t + dur + 0.02);
}

/** Bref souffle filtré : donne le côté « mécanique » d'un cran ou d'un enclenchement. */
function noise({ dur = 0.03, freq = 2400, vol = 0.3, delay = 0 }) {
  const c = ensure(); if (!c) return;
  const t = c.currentTime + delay; const n = Math.ceil(c.sampleRate * dur);
  const buf = c.createBuffer(1, n, c.sampleRate); const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = c.createBufferSource(); src.buffer = buf;
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 1.2;
  const g = c.createGain(); g.gain.value = vol;
  src.connect(bp).connect(g).connect(master); src.start(t);
}

export const sons = {
  get actif() { return enabled; },
  activer(on) { enabled = !!on; if (!enabled && ctx) ctx.suspend().catch(() => {}); },

  /** Cran de la manette d'éclatement. */
  cran() { noise({ dur: 0.018, freq: 3200, vol: 0.16 }); },
  /** Sélection d'une structure. */
  pop() { note({ f0: 520, f1: 760, dur: 0.07, type: 'sine', vol: 0.32 }); },
  /** Bouton, bascule. */
  clic() { noise({ dur: 0.022, freq: 1800, vol: 0.22 }); },
  /** Pièce qui s'enclenche à sa place. */
  clac() { noise({ dur: 0.04, freq: 900, vol: 0.5 }); note({ f0: 180, f1: 90, dur: 0.12, type: 'triangle', vol: 0.5 }); note({ f0: 880, f1: 1320, dur: 0.09, vol: 0.2, delay: 0.03 }); },
  /** Pièce saisie. */
  prise() { note({ f0: 300, f1: 420, dur: 0.05, type: 'triangle', vol: 0.25 }); },
  /** Bonne réponse. */
  juste() { [523, 659, 784].forEach((f, i) => note({ f0: f, dur: 0.11, type: 'triangle', vol: 0.34, delay: i * 0.07 })); },
  /** Mauvaise réponse. */
  faux() { note({ f0: 196, f1: 147, dur: 0.18, type: 'sawtooth', vol: 0.16 }); },
  /** Badge ou partie réussie. */
  fanfare() { [523, 659, 784, 1047, 1319].forEach((f, i) => note({ f0: f, dur: 0.16, type: 'triangle', vol: 0.32, delay: i * 0.085 })); },
  /** Éclatement ou remontage complet. */
  souffle(up = true) { note({ f0: up ? 180 : 520, f1: up ? 520 : 180, dur: 0.28, type: 'sine', vol: 0.14 }); },
};
