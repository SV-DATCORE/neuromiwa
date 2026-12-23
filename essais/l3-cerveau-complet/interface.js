// Boutons, liste des structures et petite carte. Aucun calcul 3D ici.
const q = (s) => document.querySelector(s);
const nombre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1, minimumFractionDigits: 1 });

export function creerInterface(fiches, pieces, actions) {
  const liste = q('#liste');
  const carte = q('#carte');
  const boutonListe = q('#ouvrir-liste');
  const boutonEntrer = q('#entrer');
  let dedans = false;
  let dernierLieu = '';

  const ouvrirListe = (oui) => {
    liste.hidden = !oui;
    boutonListe.setAttribute('aria-expanded', String(oui));
    if (oui) (liste.querySelector('[aria-pressed="true"]') ?? liste.querySelector('button')).focus();
  };
  const replier = () => ouvrirListe(false);
  const choisir = (id) => { ouvrirListe(false); return actions.choisir(id); };
  const boutons = new Map(fiches.map((f) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = f.nom;
    b.style.setProperty('--pastille', `#${f.couleur.toString(16).padStart(6, '0')}`);
    b.addEventListener('click', () => choisir(f.id));
    liste.append(b);
    return [f.id, b];
  }));

  const montrerFiche = (id) => {
    boutons.forEach((b, cle) => b.setAttribute('aria-pressed', String(cle === id)));
    carte.hidden = !id;
    document.body.classList.toggle('fiche-ouverte', Boolean(id));
    if (!id) return;
    const p = pieces.get(id);
    q('#carte-nom').textContent = p.nom;
    q('#carte-texte').textContent = p.texte;
    q('#carte-volume').textContent = `${nombre.format(p.volume)} cm³ dans ce cerveau`;
    q('#carte-fidelite').textContent = p.externe ? 'Forme mesurée, limite calculée' : 'Contour calculé, à partir de l’IRM';
    q('#carte-nom').focus({ preventScroll: true }); // le lecteur d'écran annonce la structure choisie
  };

  boutonListe.addEventListener('click', () => ouvrirListe(liste.hidden));
  q('#fermer-liste').addEventListener('click', () => { replier(); boutonListe.focus(); });
  q('#fermer').addEventListener('click', () => { choisir(null); boutonListe.focus(); });
  boutonEntrer.addEventListener('click', () => { ouvrirListe(false); (dedans ? actions.sortir : actions.entrer)(); });
  document.querySelectorAll('[data-vue]').forEach((b) => b.addEventListener('click', () => actions.regarder(b.dataset.vue.split(',').map(Number))));
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!liste.hidden) { ouvrirListe(false); boutonListe.focus(); } else if (!carte.hidden) choisir(null);
  });

  const situer = (texte, estDedans) => {
    if (texte === dernierLieu) return; // appelé à chaque image : on n'écrit que les changements
    dernierLieu = texte;
    dedans = estDedans;
    q('#lieu').textContent = texte;
    boutonEntrer.textContent = estDedans ? 'Ressortir' : 'Entrer dans le cerveau';
  };
  return { choisir, montrerFiche, replier, situer };
}
