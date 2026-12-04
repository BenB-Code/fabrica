// Vues de la scène : direction de la caméra depuis le centre du modèle.
// Le sujet est debout, face à +Z ; son côté droit est vers −X.
export const VUES = {
  initiale: { nom: 'Vue initiale', dir: [-0.42, 0.1, 1] },
  face: { nom: 'Face', dir: [0, 0.04, 1] },
  arriere: { nom: 'Dos', dir: [0, 0.04, -1] },
  droite: { nom: 'Droite', titre: 'Profil droit', dir: [-1, 0.04, 0] },
  gauche: { nom: 'Gauche', titre: 'Profil gauche', dir: [1, 0.04, 0] },
};

/** Vues proposées par les boutons de la scène et par les touches 1 à 4, dans cet ordre. */
export const BOUTONS = ['face', 'arriere', 'droite', 'gauche'];
