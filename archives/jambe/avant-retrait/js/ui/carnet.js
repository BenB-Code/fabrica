// Carnet : structures découvertes et badges, conservés d'une visite à l'autre
// dans le navigateur.
import { save, clearSaved, loadSaved } from '../store.js';
import { el } from './dom.js';

/** Badges, gagnés d'après la progression. */
export const BADGES = [
  { id: 'premier', nom: 'Premier contact', desc: 'Ouvrir une première fiche.', test: (c) => c.total >= 1 },
  { id: 'curieux', nom: 'Curieux', desc: 'Découvrir 25 structures.', test: (c) => c.total >= 25 },
  { id: 'explorateur', nom: 'Explorateur', desc: 'Découvrir 100 structures.', test: (c) => c.total >= 100 },
  { id: 'anatomiste', nom: 'Anatomiste', desc: 'Découvrir toutes les structures.', test: (c) => c.total >= c.max },
  { id: 'osteologue', nom: 'Ostéologue', desc: 'Découvrir tous les os.', test: (c) => c.complet('os') },
  { id: 'myologue', nom: 'Myologue', desc: 'Découvrir tous les muscles de la jambe.', descCorps: 'Découvrir tous les muscles.', test: (c) => c.complet('muscle') },
  { id: 'arthrologue', nom: 'Arthrologue', desc: 'Découvrir tous les ligaments.', test: (c) => c.complet('articulation') },
  { id: 'neurologue', nom: 'Neurologue', desc: 'Découvrir tous les nerfs.', test: (c) => c.complet('nerf') },
  { id: 'angiologue', nom: 'Angiologue', desc: 'Découvrir toutes les artères et les veines.', test: (c) => c.complet('artere') && c.complet('veine') },
];

export function initCarnet(app) {
  const { $, model, store, profil } = app;
  // le carnet est tenu par modèle : celui du corps entier est rangé à part de celui de la jambe
  const memoire = profil.espace ? loadSaved(profil.espace) : app.saved;
  const vues = new Set((memoire.decouvertes || []).filter((id) => model.byId.has(id)));
  const gagnes = new Set((memoire.badges || []).filter((id) => BADGES.some((b) => b.id === id)));
  const max = model.structures.length;

  const etat = () => ({
    total: vues.size, max,
    complet: (cat) => { const m = model.inCategory(cat); return m.length > 0 && m.every((s) => vues.has(s.id)); },
    part: (cat) => { const m = model.inCategory(cat); return [m.filter((s) => vues.has(s.id)).length, m.length]; },
  });
  const persiste = () => save({ decouvertes: [...vues], badges: [...gagnes] }, profil.espace);

  function montre() {
    $('progres-nombre').textContent = vues.size; $('progres-total').textContent = `sur ${max}`;
    $('anneau-progres').setAttribute('stroke-dasharray', `${(vues.size / max) * 100} 100`);
    store.set({ decouvertes: vues.size });
  }

  function gagne(b) {
    gagnes.add(b.id); persiste();
    setTimeout(() => { app.toast(`Badge obtenu : ${b.nom}`, { type: 'badge-gagne', icon: 'i-etoile', duration: 3600 }); app.fete(); }, 350);
  }
  const verifie = () => { const c = etat(); for (const b of BADGES) if (!gagnes.has(b.id) && b.test(c)) gagne(b); };

  app.carnet = {
    a: (id) => vues.has(id),
    /** Note une structure comme découverte (sa fiche a été ouverte). */
    decouvre(s) {
      if (vues.has(s.id)) return false;
      vues.add(s.id); persiste(); montre();
      const j = $('btn-carnet'); j.classList.remove('gagne'); void j.offsetWidth; j.classList.add('gagne');
      verifie(); return true;
    },
    ouvrir,
  };

  function ouvrir() {
    const c = etat();
    const anneau = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); anneau.setAttribute('class', 'anneau'); anneau.setAttribute('viewBox', '0 0 36 36');
    for (const [cls, dash] of [['anneau-fond', null], ['anneau-plein', `${(c.total / c.max) * 100} 100`]]) {
      const k = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); k.setAttribute('cx', 18); k.setAttribute('cy', 18); k.setAttribute('r', 15); k.setAttribute('class', cls); k.setAttribute('pathLength', 100);
      if (dash) k.setAttribute('stroke-dasharray', dash); anneau.append(k);
    }
    const corps = el('div', {},
      el('div', { class: 'carnet-tete' }, anneau, el('div', {}, el('b', {}, `${c.total} / ${c.max}`), el('small', {}, c.total === 0 ? 'Ouvrez une fiche pour commencer votre carnet.' : c.total >= c.max ? 'Toutes les structures sont découvertes.' : 'structures découvertes. Une structure est notée quand vous ouvrez sa fiche.'))),
      el('h3', {}, 'Par catégorie'),
      el('ul', { class: 'progres' }, model.categories.map((cat) => { const [n, t] = c.part(cat.id); return el('li', {}, el('span', { class: 'cat-pastille', style: { background: cat.couleur } }), el('div', {}, cat.nom, el('div', { class: 'avance' }, el('span', { style: { width: `${(n / t) * 100}%` } }))), el('small', {}, `${n} / ${t}`)); })),
      el('h3', {}, `Badges (${gagnes.size} sur ${BADGES.length})`),
      el('div', { class: 'badges' }, BADGES.map((b) => el('div', { class: 'badge', data: { gagne: String(gagnes.has(b.id)) } }, el('b', {}, b.nom), el('small', {}, (app.corps && b.descCorps) || b.desc)))),
      el('div', { class: 'rangee' }, el('button', { type: 'button', class: 'lien', onclick: () => { if (!confirm(`Effacer le carnet et les badges de ce modèle (${profil.nom.toLowerCase()}) enregistrés sur cet appareil ?`)) return; if (profil.espace) clearSaved(profil.espace); else { clearSaved(); app.savePrefs(); } vues.clear(); gagnes.clear(); montre(); $('dlg').close(); app.toast('Carnet effacé.'); } }, 'Effacer le carnet')),
    );
    app.dialog('Carnet de découvertes', corps);
  }

  $('btn-carnet').onclick = ouvrir;
  montre();
}
