// Les deux quiz.
//   Trouve-la    : un nom est donné, il faut toucher la structure sur le modèle.
//   C'est quoi ? : une structure est mise en lumière, il faut retrouver son nom.
import { el, touche, melange } from '../ui/dom.js';

const POINTS = [100, 60, 30];   // selon le nombre d'essais
const NB = 10;

const etoilesPour = (points, max) => { const r = points / max; return r >= 0.85 ? 3 : r >= 0.6 ? 2 : r >= 0.3 ? 1 : 0; };

/** Prépare la scène d'un thème et renvoie les structures sur lesquelles interroger. */
function preparer(app, theme) {
  app.montrerSeulement(theme.decor);
  const pool = theme.questions.map((id) => app.model.get(id)).filter(Boolean);
  app.callouts.hidden = true; app.interaction.hoverEnabled = false;
  app.$('dissection').hidden = true;
  if (app.store.get('explode') > 0.01) app.setExplode(0);
  app.frameAll({ dir: app.VUES.initiale.dir });
  if (window.innerWidth > 760) app.setPanel('detail', true);
  return melange(pool).slice(0, NB);
}

function tableau(partie, total) {
  return el('div', { class: 'tableau' },
    el('div', {}, el('b', {}, `${Math.min(partie.i + 1, total)}/${total}`), el('small', {}, 'Question')),
    el('div', {}, el('b', {}, partie.points), el('small', {}, 'Points')),
    el('div', {}, el('b', {}, partie.serie), el('small', {}, 'Série')));
}

// --------------------------------------------------------------- Trouve-la

export function startTrouve(app, { box, menu, bilan }, theme) {
  const { viewer, model, sons } = app;
  const questions = preparer(app, theme); const total = questions.length;
  const partie = { i: 0, points: 0, serie: 0, essais: 0, fautes: 0, fini: false, attente: null, journal: [] };
  app.$('detail-titre').textContent = 'Trouve-la';

  function poser() {
    const q = questions[partie.i]; partie.essais = 0;
    app.accent = null; viewer.setOutlined([]);
    app.bandeau([el('span', {}, 'Touchez : ', el('b', {}, q.nom)), el('small', {}, 'Tournez, zoomez ou éclatez le modèle pour l’atteindre')]);
    box.replaceChildren(
      el('h3', { class: 'titre-jeu' }, theme.nom), tableau(partie, total),
      el('div', { class: 'avance' }, el('span', { style: { width: `${(partie.i / total) * 100}%` } })),
      el('div', { class: 'question' }, el('small', {}, 'À trouver sur le modèle'), el('p', {}, q.nom), q.latin ? el('em', { lang: 'la' }, q.latin) : null),
      el('p', { class: 'retour' }, 'Trois essais par question : 100 points du premier coup, 60 au deuxième, 30 au troisième.'),
      el('div', { class: 'rangee' }, touche('Passer', { onclick: () => reveler(q, true) }), touche('Arrêter', { onclick: () => { app.finPartie(); menu(); } })),
    );
  }

  function suivant(delai) {
    clearTimeout(partie.attente);
    partie.attente = setTimeout(() => { partie.attente = null; partie.i++; if (partie.i >= total) finir(); else poser(); }, delai);
  }

  function reveler(q, passe = false) {
    partie.serie = 0; partie.fautes++; partie.journal.push({ q, pts: 0 });
    app.accent = new Set([q.id]); viewer.setOutlined([q.mesh], '#f5b82e'); model.flash(q, '#f5b82e', 0.8); app.focus(q, { contexte: true });
    app.bandeau([el('span', {}, passe ? 'La voici : ' : 'Elle était là : ', el('b', {}, q.nom))]);
    suivant(2600);
  }

  app.pickHandler = (r) => {
    if (partie.fini || partie.attente) return true;
    const q = questions[partie.i]; const s = r.structure; if (!s) return true;
    if (s.id === q.id) {
      const pts = POINTS[partie.essais] ?? 0; partie.points += pts; partie.serie = partie.essais === 0 ? partie.serie + 1 : 0;
      partie.journal.push({ q, pts });
      sons.juste(); model.flash(s, '#12a66a', 1); viewer.setOutlined([s.mesh], '#12a66a');
      app.bandeau([el('span', {}, 'Oui, c’est : ', el('b', {}, q.nom)), el('small', {}, `+ ${pts} points`)], 'juste');
      suivant(1500);
    } else {
      partie.essais++; partie.fautes++; sons.faux(); model.flash(s, '#e0384b', 0.9);
      if (partie.essais >= POINTS.length) { reveler(q); return true; }
      app.bandeau([el('span', {}, 'Non, ça c’est : ', el('b', {}, s.nom)), el('small', {}, `Encore ${POINTS.length - partie.essais} essai${POINTS.length - partie.essais > 1 ? 's' : ''} pour : ${q.nom}`)], 'faux');
    }
    viewer.invalidate(); return true;
  };

  function finir() {
    partie.fini = true; app.accent = null; viewer.setOutlined([]); app.bandeau(null);
    const max = total * POINTS[0]; const nb = etoilesPour(partie.points, max);
    if (partie.fautes === 0) app.carnet.gagne('sans-faute');
    if (nb === 3) app.carnet.gagne('oeil-de-lynx');
    bilan({
      titre: nb === 3 ? 'Œil de lynx' : nb === 2 ? 'Bien vu' : nb === 1 ? 'Ça vient' : 'À retenter',
      nb, valeur: partie.points, unite: `sur ${max}`,
      texte: `${partie.journal.filter((j) => j.pts === POINTS[0]).length} structures trouvées du premier coup sur ${total}.`,
      cle: `trouve:${theme.id}`, resultat: { etoiles: nb, points: partie.points, nom: `Trouve-la, ${theme.nom.toLowerCase()}` },
      lignes: partie.journal.map(({ q, pts }) => el('li', { data: { rate: String(pts === 0) } }, el('span', { class: 'num' }, q.numero), q.nom)),
      rejouer: () => app.jouer(startTrouve, theme),
    });
  }

  poser();
  return { stop() { clearTimeout(partie.attente); partie.fini = true; } };
}

// ------------------------------------------------------------ C'est quoi ?

export function startCestQuoi(app, { box, menu, bilan }, theme) {
  const { viewer, model, sons } = app;
  const questions = preparer(app, theme); const total = questions.length;
  const partie = { i: 0, points: 0, serie: 0, fautes: 0, fini: false, attente: null, journal: [] };
  app.$('detail-titre').textContent = 'C’est quoi ?';
  app.pickHandler = () => true; // on répond dans le panneau, pas sur le modèle
  app.setPanel('detail', true);

  function poser() {
    const q = questions[partie.i];
    // trois leurres de la même catégorie quand c'est possible, sinon du même thème
    const memes = model.inCategory(q.cat.id).filter((s) => s.id !== q.id);
    const autres = theme.questions.map((id) => model.get(id)).filter((s) => s && s.id !== q.id && !memes.includes(s));
    const choix = melange([q, ...melange(memes).slice(0, 3), ...melange(autres)].slice(0, 4));
    app.accent = new Set([q.id]); app.accentOpacite = 0.42; viewer.setOutlined([q.mesh], '#1f4dff'); q.glowColor.set('#1f4dff'); q.glowTarget = 0.18; app.focus(q, { contexte: true });
    app.bandeau([el('span', {}, 'Quelle est cette structure ?'), el('small', {}, 'Répondez dans le panneau')]);
    const boutons = choix.map((s) => touche(s.nom, { onclick: () => repondre(s, q, boutons, choix) }));
    box.replaceChildren(
      el('h3', { class: 'titre-jeu' }, theme.nom), tableau(partie, total),
      el('div', { class: 'avance' }, el('span', { style: { width: `${(partie.i / total) * 100}%` } })),
      el('div', { class: 'question' }, el('small', {}, 'Structure entourée de bleu'), el('p', {}, 'Comment s’appelle-t-elle ?')),
      el('div', { class: 'qcm' }, boutons),
      el('div', { class: 'rangee', id: 'suite' }),
      el('div', { class: 'rangee' }, touche('Arrêter', { onclick: () => { app.finPartie(); menu(); } })),
    );
    box.scrollTop = 0;
  }

  function repondre(s, q, boutons, choix) {
    if (partie.attente) return;
    const juste = s.id === q.id; q.glowTarget = 0;
    boutons.forEach((b, k) => { b.disabled = true; if (choix[k].id === q.id) b.classList.add('juste'); else if (choix[k] === s) b.classList.add('faux'); });
    if (juste) { partie.points += POINTS[0]; partie.serie++; sons.juste(); model.flash(q, '#12a66a', 1); viewer.setOutlined([q.mesh], '#12a66a'); app.bandeau([el('span', {}, 'Exact : ', el('b', {}, q.nom))], 'juste'); }
    else { partie.serie = 0; partie.fautes++; sons.faux(); app.bandeau([el('span', {}, 'C’était : ', el('b', {}, q.nom))], 'faux'); }
    partie.journal.push({ q, pts: juste ? POINTS[0] : 0 });
    const resume = q.fiche?.description ? String(q.fiche.description).split(/(?<=\.)\s/)[0] : '';
    box.querySelector('#suite').before(el('p', { class: `retour ${juste ? 'juste' : 'faux'}` }, el('b', {}, q.nom), resume));
    partie.attente = 1;
    box.querySelector('#suite').append(touche(partie.i + 1 >= total ? 'Voir le résultat' : 'Question suivante', { cls: 'principal', onclick: () => { partie.attente = null; partie.i++; if (partie.i >= total) finir(); else poser(); } }));
    viewer.invalidate();
  }

  function finir() {
    partie.fini = true; app.accent = null; viewer.setOutlined([]); app.bandeau(null); app.frameAll({ dir: app.VUES.initiale.dir });
    const max = total * POINTS[0]; const nb = etoilesPour(partie.points, max);
    if (partie.fautes === 0) app.carnet.gagne('sans-faute');
    bilan({
      titre: nb === 3 ? 'Nomenclature maîtrisée' : nb === 2 ? 'Bien nommé' : nb === 1 ? 'Ça vient' : 'À retenter',
      nb, valeur: `${partie.points / POINTS[0]}`, unite: `sur ${total}`,
      texte: partie.fautes === 0 ? 'Aucune erreur.' : `${partie.fautes} erreur${partie.fautes > 1 ? 's' : ''}. Les structures manquées sont barrées ci-dessous.`,
      cle: `quoi:${theme.id}`, resultat: { etoiles: nb, points: partie.points, nom: `C’est quoi ?, ${theme.nom.toLowerCase()}` },
      lignes: partie.journal.map(({ q, pts }) => el('li', { data: { rate: String(pts === 0) } }, el('span', { class: 'num' }, q.numero), q.nom)),
      rejouer: () => app.jouer(startCestQuoi, theme),
    });
  }

  poser();
  return { stop() { partie.fini = true; for (const q of questions) q.glowTarget = 0; } };
}
