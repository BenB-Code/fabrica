// Panneau de gauche : la nomenclature, c'est-à-dire la liste des pièces du
// modèle, avec leur numéro de repère et leur visibilité.
//
// La liste est groupée : par catégorie pour la jambe ; par région puis par
// système (ou l'inverse) pour le corps entier, qui compte 3 100 pièces. Elle est
// « virtualisée » : seules les lignes présentes à l'écran existent dans la
// page. Les autres ne sont que des hauteurs calculées, ce qui garde la liste
// fluide quelle que soit sa longueur.
import { el, ico, norm } from './dom.js';
import { REGIONS } from '../../data/categories.js';

const H = { g: 44, s: 36, l: 38 };   // hauteur d'une ligne, par type : groupe, sous-groupe, structure
const MARGE = 260;                   // pixels rendus au-delà de la zone visible, en haut et en bas

export function initNomenclature(app) {
  const { $, store, model, profil } = app;
  const root = $('liste'); const corps = profil.id === 'corps';
  const fenetre = el('div', { class: 'liste-fenetre' }); root.replaceChildren(fenetre);
  const ouverts = new Set(corps ? [] : ['g:os', 'g:muscle']);
  let tri = corps ? (app.saved.tri === 'systeme' ? 'systeme' : 'region') : 'systeme';
  let filtre = null;                 // recherche en cours : mots normalisés, tous exigés (ou null)
  let rangs = []; let hauts = new Float64Array(0); let total = 0;
  const noeuds = new Map();          // clé de ligne -> { node, maj }

  const texte = new Map(model.structures.map((s) => [s, norm(`${s.nom} ${s.latin} ${(s.fiche?.alias || []).join(' ')} ${s.anglais} ${s.cote === 'd' ? 'droit droite' : s.cote === 'g' ? 'gauche' : ''} ${s.numero}`)]));

  // ------------------------------------------------------------ groupement

  /** Arbre des groupes selon le tri : [{ cle, nom, couleur, cat, membres, sous: [{ cle, nom, membres }] }] */
  function arbre() {
    const parCat = (liste) => model.categories.map((cat) => ({ cat, membres: liste.filter((s) => s.cat === cat) })).filter((g) => g.membres.length);
    const parRegion = (liste) => REGIONS.map((region) => ({ region, membres: liste.filter((s) => s.region?.id === region.id) })).filter((g) => g.membres.length);
    if (!corps) return parCat(model.structures).map((g) => ({ cle: `g:${g.cat.id}`, nom: g.cat.nom, couleur: g.cat.couleur, cat: g.cat, membres: g.membres, sous: null }));
    if (tri === 'systeme') return parCat(model.structures).map((g) => ({ cle: `g:${g.cat.id}`, nom: g.cat.nom, couleur: g.cat.couleur, cat: g.cat, membres: g.membres, sous: parRegion(g.membres).map((r) => ({ cle: `s:${g.cat.id}/${r.region.id}`, nom: r.region.nom, membres: r.membres })) }));
    return parRegion(model.structures).map((g) => ({ cle: `g:${g.region.id}`, nom: g.region.nom, membres: g.membres, sous: parCat(g.membres).map((c) => ({ cle: `s:${g.region.id}/${c.cat.id}`, nom: c.cat.nom, couleur: c.cat.couleur, membres: c.membres })) }));
  }
  let groupes = arbre();

  /** Aplatit l'arbre en lignes, selon les groupes ouverts et la recherche. */
  function aplatir() {
    const out = []; const garde = (s) => { const t = texte.get(s); return filtre.every((mot) => t.includes(mot)); }; let trouves = 0;
    for (const g of groupes) {
      const membres = filtre ? g.membres.filter(garde) : g.membres; if (!membres.length) continue;
      trouves += membres.length;
      out.push({ t: 'g', cle: g.cle, g, membres });
      if (!filtre && !ouverts.has(g.cle)) continue;
      if (!g.sous) { for (const s of membres) out.push({ t: 'l', cle: `l:${s.id}`, s, niveau: 1 }); continue; }
      for (const sg of g.sous) {
        const m = filtre ? sg.membres.filter(garde) : sg.membres; if (!m.length) continue;
        out.push({ t: 's', cle: sg.cle, g: sg, membres: m });
        if (!filtre && !ouverts.has(sg.cle)) continue;
        for (const s of m) out.push({ t: 'l', cle: `l:${s.id}`, s, niveau: 2 });
      }
    }
    rangs = out; hauts = new Float64Array(out.length + 1);
    for (let i = 0; i < out.length; i++) hauts[i + 1] = hauts[i] + H[out[i].t];
    total = hauts[out.length]; fenetre.style.height = `${total}px`;
    $('liste-vide').hidden = trouves > 0 || !filtre;
  }

  // ---------------------------------------------------------------- lignes

  const oeil = (bouton, n, sur) => {
    bouton.setAttribute('aria-checked', n === 0 ? 'false' : n === sur ? 'true' : 'mixed');
    bouton.firstChild.firstChild.setAttribute('href', n === 0 ? '#i-oeil-barre' : '#i-oeil');
  };

  function creerGroupe(r) {
    const sous = r.t === 's'; const g = r.g;
    const compte = el('span', { class: 'cat-compte' });
    const voir = el('button', { type: 'button', class: 'mini', role: 'checkbox', title: `Afficher ou masquer : ${g.nom}`, onclick: () => { app.basculerGroupe(r.membres); app.sons.clic(); } }, ico('i-oeil'));
    const bouton = el('button', { type: 'button', class: 'cat-bouton', 'aria-expanded': 'false', onclick: () => { ouverts.has(r.cle) ? ouverts.delete(r.cle) : ouverts.add(r.cle); aplatir(); rendre(); } },
      ico('i-chevron'), g.couleur && el('span', { class: 'cat-pastille', style: { background: g.couleur } }), el('span', { class: 'cat-nom' }, g.nom), compte);
    // le bouton « translucide » agit sur une catégorie entière : il n'a de sens que sur un groupe de catégorie
    const fantome = !sous && g.cat ? el('button', { type: 'button', class: 'mini fantome', 'aria-pressed': 'false', title: `Rendre translucide : ${g.nom}`, onclick: () => { app.fantomes.has(g.cat.id) ? app.fantomes.delete(g.cat.id) : app.fantomes.add(g.cat.id); store.emit('visibilite'); app.refresh(); app.sons.clic(); } }, ico('i-fantome')) : null;
    const node = el('div', { class: `rang rang-${sous ? 'sous' : 'groupe'}`, role: 'treeitem', data: { cle: r.cle } }, bouton, fantome, voir);
    return {
      node,
      maj(rang) {
        r = rang; // la recherche peut changer la liste des membres d'un même groupe
        const n = r.membres.filter((s) => s.visible).length; const ouvert = !!filtre || ouverts.has(r.cle);
        compte.textContent = n === r.membres.length ? String(n) : `${n} / ${r.membres.length}`;
        oeil(voir, n, r.membres.length);
        node.dataset.ouvert = String(ouvert); bouton.setAttribute('aria-expanded', String(ouvert));
        fantome?.setAttribute('aria-pressed', String(app.fantomes.has(g.cat.id)));
      },
    };
  }

  function creerLigne(r) {
    const s = r.s;
    const voir = el('button', { type: 'button', class: 'mini', title: `Afficher ou masquer : ${s.nom}`, onclick: () => { if (s.visible) app.masquer([s], { annonce: false }); else app.setVisible([s], true); app.sons.clic(); } }, ico('i-oeil'));
    const cote = s.cote && el('span', { class: 'cote', title: s.cote === 'd' ? 'Côté droit' : 'Côté gauche' }, s.cote === 'd' ? 'D' : 'G');
    const node = el('div', { class: 'rang rang-ligne', role: 'treeitem', 'aria-selected': 'false', data: { id: s.id, niveau: r.niveau, fiche: String(!!s.fiche) } },
      el('button', { type: 'button', class: 'ligne-bouton', title: [s.latin || s.nom, s.cote === 'd' ? 'côté droit' : s.cote === 'g' ? 'côté gauche' : '', s.fiche ? '' : 'non documentée'].filter(Boolean).join(', '), onclick: () => app.select(s.id === store.get('selectedId') ? null : s.id), ondblclick: () => { app.select(s.id, { silent: true }); app.focus(s); } },
        el('span', { class: 'num' }, s.numero), el('span', { class: 'ligne-nom' }, s.nom), cote),
      voir);
    return {
      node,
      maj() {
        node.dataset.cache = String(!s.visible);
        node.setAttribute('aria-selected', String(s.id === store.get('selectedId')));
        voir.setAttribute('aria-pressed', String(s.visible));
        voir.firstChild.firstChild.setAttribute('href', s.visible ? '#i-oeil' : '#i-oeil-barre');
      },
    };
  }

  // ------------------------------------------------------------------ rendu

  let demande = 0;
  /** Met la fenêtre à jour : crée les lignes qui entrent dans la zone visible, retire celles qui en sortent. */
  function rendre() {
    demande = 0;
    const haut = root.scrollTop - MARGE, bas = root.scrollTop + root.clientHeight + MARGE;
    let a = 0, b = rangs.length; // première ligne dont le bas dépasse `haut` (recherche dichotomique)
    while (a < b) { const m = (a + b) >> 1; if (hauts[m + 1] <= haut) a = m + 1; else b = m; }
    const vus = new Set(); let precedent = null;
    for (let i = a; i < rangs.length && hauts[i] < bas; i++) {
      const r = rangs[i]; let n = noeuds.get(r.cle);
      if (!n) { n = r.t === 'l' ? creerLigne(r) : creerGroupe(r); noeuds.set(r.cle, n); }
      n.node.style.transform = `translateY(${hauts[i]}px)`; n.maj(r);
      // insertion à sa place sans déplacer les lignes déjà là : le focus du clavier est conservé
      if (!n.node.isConnected) { if (precedent) precedent.after(n.node); else fenetre.prepend(n.node); }
      precedent = n.node; vus.add(r.cle);
    }
    for (const [cle, n] of noeuds) if (!vus.has(cle)) { n.node.remove(); noeuds.delete(cle); }
  }
  const planifier = () => { demande ||= requestAnimationFrame(rendre); };
  root.addEventListener('scroll', planifier, { passive: true });
  new ResizeObserver(planifier).observe(root);

  function reconstruire() { for (const n of noeuds.values()) n.node.remove(); noeuds.clear(); groupes = arbre(); aplatir(); rendre(); }

  store.on('visibilite', planifier);

  /** Amène la ligne d'une structure dans la zone visible, en ouvrant ses groupes. */
  function montrer(s) {
    if (!filtre) {
      for (const g of groupes) {
        if (!g.membres.includes(s)) continue;
        ouverts.add(g.cle); const sg = g.sous?.find((x) => x.membres.includes(s)); if (sg) ouverts.add(sg.cle);
      }
      aplatir();
    }
    const i = rangs.findIndex((r) => r.t === 'l' && r.s === s); if (i < 0) { rendre(); return; }
    // défilement de la liste seulement : scrollIntoView ferait aussi défiler la page quand le panneau est replié
    const y = hauts[i]; const vue = root.clientHeight;
    if (y < root.scrollTop + H.g) root.scrollTop = Math.max(0, y - H.g - H.s); else if (y + H.l > root.scrollTop + vue - 8) root.scrollTop = y + H.l - vue + 60;
    rendre();
  }
  store.on('selectedId', (id) => { const s = id && model.get(id); if (s) montrer(s); else planifier(); });

  // recherche : sur le nom français, le nom latin, le nom d'origine, les anciens noms, le côté et le
  // numéro ; chaque mot saisi doit être présent (« nerf tibial droit »)
  const champ = $('recherche'); champ.placeholder = profil.recherche;
  champ.addEventListener('input', (e) => { const mots = norm(e.target.value).split(/\s+/).filter(Boolean); filtre = mots.length ? mots : null; root.scrollTop = 0; aplatir(); rendre(); });

  // corps entier : choix du groupement
  if (corps) {
    const boutons = [['region', 'Par région'], ['systeme', 'Par système']].map(([v, nom]) => el('button', { type: 'button', class: 'touche', 'aria-pressed': String(tri === v), onclick: () => { if (tri === v) return; tri = v; boutons.forEach((b, k) => b.setAttribute('aria-pressed', String((k === 0) === (v === 'region')))); ouverts.clear(); root.scrollTop = 0; reconstruire(); app.savePrefs({ tri }); app.sons.clic(); } }, nom));
    // la pastille du numéro dit d'un coup d'œil si la structure a sa fiche
    const legende = el('p', { class: 'liste-legende' },
      el('span', {}, el('span', { class: 'num', 'aria-hidden': 'true' }, '1'), 'fiche rédigée'),
      el('span', {}, el('span', { class: 'num vide', 'aria-hidden': 'true' }, '1'), 'non documentée'));
    $('liste-tri').replaceChildren(el('div', { class: 'segment', role: 'group', 'aria-label': 'Groupement de la nomenclature' }, boutons), legende);
    $('liste-tri').hidden = false;
  }

  // corps entier : « tout afficher » chargerait les dix couches ; le geste utile est de rendre ce qui a été masqué à la main
  const tout = $('btn-tout-afficher');
  if (corps) {
    tout.textContent = 'Réafficher les masquées';
    const sync = () => { const n = app.masquees().length; tout.disabled = n === 0; tout.textContent = n ? `Réafficher les masquées (${n})` : 'Réafficher les masquées'; };
    store.on('visibilite', sync); sync();
    tout.onclick = () => { app.reafficherMasquees(); app.sons.clic(); };
  } else tout.onclick = () => { app.toutAfficher(); app.sons.clic(); };
  $('btn-affichage-initial').onclick = () => { app.affichageInitial(); app.sons.clic(); };

  aplatir(); rendre();
  app.nomenclature = { rendre: planifier, montrer };
}
