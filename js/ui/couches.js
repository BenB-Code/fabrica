// Panneau des couches du corps entier : un interrupteur par système (peau,
// muscles, squelette, nerfs…). Allumer une couche pour la première fois charge
// son fichier ; l'éteindre masque ses structures sans rien décharger.
import { el, ico } from './dom.js';

export function initCouches(app) {
  const { $, store, model } = app; const root = $('couches');
  if (!model.couches.length) { root.hidden = true; return; }
  root.hidden = false;
  const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
  const lignes = [];

  const titre = el('button', { type: 'button', class: 'couches-titre', 'aria-expanded': 'true', title: 'Replier ou déplier la liste des couches', onclick: () => { const replie = root.dataset.replie !== 'true'; root.dataset.replie = String(replie); titre.setAttribute('aria-expanded', String(!replie)); app.savePrefs({ couchesRepliees: replie }); } }, ico('i-couches'), el('span', {}, 'Couches'));
  root.replaceChildren(titre);
  if (app.saved.couchesRepliees || window.innerWidth <= 900) { root.dataset.replie = 'true'; titre.setAttribute('aria-expanded', 'false'); }

  for (const c of model.couches) {
    const cats = model.cats.liste.filter((cat) => cat.couche === c.id).map((cat) => cat.id);
    const pastille = el('span', { class: 'couche-pastille' }); pastille.style.setProperty('--c', c.couleur);
    const etat = el('small', { class: 'couche-etat' });
    const bouton = el('button', { type: 'button', class: 'couche-bouton', role: 'switch', 'aria-checked': 'false', onclick: () => { app.basculerCouche(c.id); app.sons.clic(); } }, pastille, el('span', { class: 'couche-nom' }, c.nom), etat);
    const fantome = el('button', { type: 'button', class: 'mini fantome', 'aria-pressed': 'false', title: `Rendre translucide : ${c.nom}`, onclick: () => { const on = !cats.every((id) => app.fantomes.has(id)); for (const id of cats) on ? app.fantomes.add(id) : app.fantomes.delete(id); store.emit('visibilite'); app.refresh(); app.sons.clic(); } }, ico('i-fantome'));
    root.append(el('div', { class: 'couche', data: { couche: c.id } }, bouton, fantome));
    lignes.push({ c, cats, bouton, etat, fantome, ligne: bouton.parentElement });
  }

  function sync() {
    const masquees = new Map(); for (const s of app.masquees()) masquees.set(s.couche, (masquees.get(s.couche) || 0) + 1);
    for (const { c, cats, bouton, etat, fantome, ligne } of lignes) {
      const membres = c.structures.filter((s) => !s.cat.discret); const n = membres.filter((s) => s.visible).length;
      const mode = n === 0 ? 'eteinte' : n === membres.length ? 'allumee' : 'partielle';
      const k = masquees.get(c.id) || 0; // masquées à la main dans cette couche
      ligne.dataset.etat = c.etat === 'chargement' ? 'chargement' : c.etat === 'erreur' ? 'erreur' : mode;
      ligne.style.setProperty('--p', `${Math.round((c.progres || 0) * 100)}%`);
      bouton.setAttribute('aria-checked', mode === 'eteinte' ? 'false' : mode === 'allumee' ? 'true' : 'mixed');
      etat.textContent = c.etat === 'chargement' ? `${Math.round((c.progres || 0) * 100)} %` : c.etat === 'erreur' ? 'échec' : mode !== 'partielle' ? '' : k ? `${k} masquée${k > 1 ? 's' : ''}` : `${n}/${membres.length}`;
      const poids = `${nf.format(c.octets / 1e6)} Mo`;
      const partielle = k ? `Allumée, ${k > 1 ? `${k} structures masquées` : 'une structure masquée'} à la main : un clic rallume toute la couche.` : `Allumée en partie (${n} sur ${membres.length}) : un clic l’allume en entier.`;
      // en mémoire dans une finesse moindre que celle du réglage : le détail est en route, ou n'est pas arrivé
      const finesse = c.etat !== 'charge' || c.variante === c.cible ? '' : c.affinage?.erreur ? ' Version légère en mémoire : la version détaillée n’a pas pu être chargée.' : ' Version légère en mémoire : la version détaillée arrive.';
      bouton.title = `${c.nom} : ${c.structures.length} structures, ${poids}. ${c.etat === 'charge' ? (mode === 'eteinte' ? 'Chargée, éteinte.' : mode === 'allumee' ? 'Allumée.' : partielle) : c.etat === 'chargement' ? 'Chargement en cours.' : c.etat === 'erreur' ? 'Le chargement a échoué : cliquez pour réessayer.' : 'Se charge au premier allumage.'}${finesse}`;
      fantome.setAttribute('aria-pressed', String(cats.length > 0 && cats.every((id) => app.fantomes.has(id))));
    }
  }
  store.on('visibilite', sync); store.on('couches', sync); sync();
}
