// Le moteur : affichage, caméra, lumières, doigt, qualité. Il reçoit une scène et n'en importe aucune.
import {
  DirectionalLight, Group, HemisphereLight, PerspectiveCamera, Raycaster, Scene, Spherical, Vector2, Vector3, WebGPURenderer,
} from 'three/webgpu';
import { uniform } from 'three/tsl';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { distancePour, metresParPixel } from './cadrage';
import type { Cadre, Contexte, DefinitionScene, Etat, SceneActive, Vue } from './contrat';
import { creerEntree, type Entree } from './entree';
import { glisser, NEUTRE, type Inclinaison } from './inclinaison';
import { creerGardien, FINESSE_MAX, type Niveau } from './qualite';
import { ELAN_S, elan, reculArrivee, sensVers, voiler, type Sens } from './passage';
import { calculerRegle, type Regle } from './regle';
import { projeter, type Demande, type Place } from './reperes';
import { ecouterSeuil } from './seuil';
import { ecouterToucher } from './toucher';
import { creerVol } from './vol';

const CHAMP_DEGRES = 44;
const TOUR_DEHORS = 0.30; // radians, à pleine inclinaison du téléphone
const TOUR_DEDANS = 0.12; // plus doux au milieu du tissu
const POLE = 0.05;
const PAS_MAX_S = 0.1; // après une pause, l'animation reprend sans saut
const REPOS_S = 4; // après un geste ou un trajet, le cerveau laisse le temps de regarder, puis se remet à tourner
const LIMITE_ENTREE_MS = 12_000;
const PRET_S = 0.8; // une fois posé dans le tissu, on prépare l'échelle suivante : la plongée n'attendra pas
const BORD = 1.06; // au plus près ou au plus loin, à six pour cent près
const ARRIVEE_MS = 2600;
const ATTENTE_MAX_S = 30; // une échelle qui n'arrive pas ne retient pas le visiteur
const LOIN = 0.7; // plus près que cette part du recul de départ, il ne tourne pas seul : les plis défileraient trop vite

export interface Evenements {
  readonly surEtat: (etat: Etat) => void;
  readonly surRegle: (regle: Regle) => void;
  readonly surToucher: (point: string | null) => void;
  readonly surPanne: (erreur: Error) => void;
  readonly surEchec: (scene: string) => void; // l'échelle demandée n'a pas pu se charger : on reste dans celle-ci
  readonly surSeuil: (scene: string) => void; // le visiteur insiste au bord de l'échelle : il demande cette autre scène
  readonly surEtape: (etape: string | null) => void; // couche traversée pendant l'entrée ; null : l'entrée est finie
}
export interface OptionsMoteur extends Evenements {
  readonly conteneur: HTMLElement;
  readonly scenes: readonly DefinitionScene[]; // toutes les échelles que l'on peut traverser
  readonly niveau: Niveau;
  readonly calme: boolean;
  readonly entree: boolean; // jouer l'entrée de la scène, si elle en a une
  readonly forcerWebGL: boolean;
  readonly finesseFixe?: number | undefined; // pour les mesures : points d'image par point d'écran, sans baisse automatique
  readonly racine: string; // adresse du dossier des fichiers 3D
  readonly signal: AbortSignal;
}
export interface Moteur {
  readonly aEntree: boolean; // vrai si une entrée est là, même finie
  readonly prete: Promise<void>; // tenue quand la scène est chargée ; l'entrée peut encore se jouer
  readonly commencer: () => void; // lance l'entrée
  readonly passer: () => void; // la termine tout de suite
  readonly aller: (scene: string) => void; // plonge vers une autre échelle, ou remonte
  readonly agir: () => void; // le geste proposé par la scène
  readonly choisir: (point: string | null) => void;
  readonly lire: (oui: boolean) => void; // une carte est ouverte sur le point choisi : le modèle ne tourne pas pendant la lecture
  readonly regarder: (vue: Vue) => void;
  readonly suivre: (demandes: readonly Demande[], poser: (places: readonly (Place | null)[]) => void) => () => void; // dit à chaque image où sont ces éléments, jusqu'à l'appel de la fonction rendue
  readonly calmer: (calme: boolean) => void;
  readonly incliner: (inclinaison: Inclinaison) => void;
  readonly figer: (secondes: number, veille?: number) => void; // arrête la boucle et affiche cet instant, après « veille » secondes d'attente devant l'entrée, pour les contrôles
  readonly toile: HTMLCanvasElement;
  readonly peutEntrer: () => boolean; // la scène affichée a un intérieur
  readonly couper: (part: number) => void; // place du miroir : 1, tout le cerveau ; 0, toute la machine
  readonly infos: () => { readonly scene: string; readonly enPassage: boolean; readonly rendu: 'WebGPU' | 'WebGL 2'; readonly triangles: number; readonly finesse: number; readonly inclinaison: Inclinaison; readonly part: number; readonly azimut: number };
}

// Les lampes suivent le regard : chaque vue reste lisible.
function creerLampes(): Group {
  const cle = new DirectionalLight(0xfff0e4, 2.3);
  cle.position.set(-0.6, 0.9, 1);
  const contre = new DirectionalLight(0xff9a80, 1.1);
  contre.position.set(0.9, 0.1, -0.6);
  return new Group().add(cle, contre);
}
const creerCiel = (): HemisphereLight => new HemisphereLight(0xffe6dc, 0x4a1420, 0.75);

// Tourne un peu autour du point visé, sans jamais pencher sur le côté, le temps d'afficher une image.
function pencher(camera: PerspectiveCamera, cible: Vector3, { x, y }: Inclinaison, tour: number): () => void {
  const [place, sens] = [camera.position.clone(), camera.quaternion.clone()];
  const autour = new Spherical().setFromVector3(place.clone().sub(cible));
  autour.theta += x * tour;
  autour.phi = Math.min(Math.PI - POLE, Math.max(POLE, autour.phi - y * tour));
  camera.position.setFromSpherical(autour).add(cible);
  camera.lookAt(cible);
  camera.updateMatrixWorld();
  return () => { camera.position.copy(place); camera.quaternion.copy(sens); };
}

// Garde en mémoire la dernière valeur envoyée : la page n'est prévenue que des changements.
function siNouveau<T>(cle: (valeur: T) => string, envoyer: (valeur: T) => void): (valeur: T) => void {
  let derniere = '';
  return (valeur) => {
    const actuelle = cle(valeur);
    if (actuelle === derniere) return;
    derniere = actuelle;
    envoyer(valeur);
  };
}

// Une scène montée : son espace, ses lampes, son modèle.
interface Tableau { readonly definition: DefinitionScene; readonly scene: Scene; readonly lampes: Group; readonly active: SceneActive }
type Monter = (definition: DefinitionScene) => Promise<Tableau>;
function creerEspace(): { readonly scene: Scene; readonly lampes: Group } {
  const [scene, lampes] = [new Scene(), creerLampes()];
  scene.add(creerCiel(), lampes);
  return { scene, lampes };
}

export async function creerMoteur(definition: DefinitionScene, options: OptionsMoteur): Promise<Moteur> {
  const { conteneur, niveau, signal } = options;
  const taille = (): { l: number; h: number } => ({ l: Math.max(1, conteneur.clientWidth), h: Math.max(1, conteneur.clientHeight) });
  const rendu = new WebGPURenderer({ antialias: true, forceWebGL: options.forcerWebGL });
  const nettoyages: (() => void)[] = [() => { void rendu.setAnimationLoop(null); rendu.dispose(); rendu.domElement.remove(); }];
  const liberer = (): void => { nettoyages.splice(0).reverse().forEach((f) => { f(); }); };
  try {
    await rendu.init();
    signal.throwIfAborted();
    const depart = taille();
    const camera = new PerspectiveCamera(CHAMP_DEGRES, depart.l / depart.h, 0.001, 4);
    const commun = { camera, niveau, temps: uniform(0), vivant: uniform(options.calme ? 0 : 1) } as const;
    const decrire = ({ dossier }: DefinitionScene, scene: Scene): Contexte => ({ ...commun, scene, adresse: (fichier) => `${options.racine}/${dossier}/${fichier}` });
    signal.addEventListener('abort', liberer, { once: true });
    const monter = async (choisie: DefinitionScene, espace = creerEspace()): Promise<Tableau> => {
      const active = await choisie.charger(decrire(choisie, espace.scene));
      nettoyages.push(active.liberer);
      if (signal.aborted) liberer(); // le visiteur est parti pendant le chargement
      signal.throwIfAborted();
      return { definition: choisie, ...espace, active };
    };
    const premier = creerEspace();
    const contexte = decrire(definition, premier.scene);
    const entree = options.entree ? await ouvrirEntree(definition, contexte, options, nettoyages) : null;
    signal.throwIfAborted();
    const chargement = monter(definition, premier);
    chargement.catch(() => undefined); // une erreur sera dite par « prete » ; ici, elle ne doit pas arrêter la page
    if (entree) await rendu.compileAsync(entree.dehors, camera); // l'image fixe de la tête reste affichée pendant ce temps
    const seule = entree ? null : await chargement;
    signal.throwIfAborted();
    const { moteur, installer } = animer(definition, contexte, rendu, options, nettoyages, entree, async (suivante) => {
      const tableau = await monter(suivante);
      tableau.active.couper?.(0.5); // les deux faces du miroir sont préparées, même si l'une est encore cachée
      await rendu.compileAsync(tableau.scene, camera);
      signal.throwIfAborted();
      return tableau;
    });
    if (seule) installer(seule);
    return { ...moteur, prete: seule ? Promise.resolve() : chargement.then(async (tableau) => {
      // Tout est préparé pour la carte graphique pendant que la tête attend : le cerveau apparaît sans à-coup.
      if (entree?.enCours()) entree.rejoindre(premier.scene);
      await rendu.compileAsync(premier.scene, camera);
      signal.throwIfAborted();
      installer(tableau);
    }) };
  } catch (erreur) {
    liberer();
    throw erreur;
  }
}

interface EntreeMontee extends Entree { readonly dehors: Scene; readonly lampes: Group }
// Une entrée qui ne se charge pas, ou trop lentement, ne bloque personne : la visite commence sans elle.
async function ouvrirEntree(definition: DefinitionScene, contexte: Contexte, options: OptionsMoteur, nettoyages: (() => void)[]): Promise<EntreeMontee | null> {
  if (!definition.entree) return null;
  const [dehors, lampes] = [new Scene(), creerLampes()];
  dehors.add(creerCiel(), lampes);
  const chargement = definition.entree.charger(contexte, dehors);
  let minuteur = 0;
  try {
    const active = await Promise.race([chargement, new Promise<never>((_, refuser) => {
      minuteur = window.setTimeout(() => { refuser(new Error('Délai dépassé')); }, LIMITE_ENTREE_MS);
    })]);
    const entree = creerEntree(definition.entree, active, options.surEtape);
    nettoyages.push(entree.liberer);
    return { ...entree, dehors, lampes };
  } catch (erreur) {
    chargement.then((tardive) => { tardive.liberer(); }, () => undefined); // l'erreur est déjà dite ci-dessous
    console.warn('Entrée non chargée, la visite commence sans elle', erreur);
    return null;
  } finally { clearTimeout(minuteur); }
}

function animer(
  premiere: DefinitionScene, contexte: Contexte, rendu: WebGPURenderer, options: OptionsMoteur, nettoyages: (() => void)[], entree: EntreeMontee | null, monter: Monter,
): { readonly moteur: Omit<Moteur, 'prete'>; readonly installer: (tableau: Tableau) => void } {
  const { conteneur, niveau } = options;
  const { camera } = contexte;
  const toile = rendu.domElement;
  let courant: Tableau | null = null; // absent tant qu'il se charge derrière l'entrée
  let active: SceneActive | null = null; // la scène de « courant »
  let definition = premiere;
  let passage: { readonly vers: string; readonly sens: Sens; readonly age: number; readonly distance: number } | null = null;
  let demande: string | null = null; // autre échelle demandée avant la fin du premier chargement
  let pose = 0; // secondes passées sans bouger dans le tissu
  const prets = new Map<string, Tableau>();
  const montages = new Set<string>();
  const echecs = new Set<string>(); // on ne redemande pas tout seul une échelle qui a manqué
  let calme = options.calme;
  let finesse = 1;
  let point: string | null = null;
  let [visee, inclinaison] = [NEUTRE, NEUTRE];
  let dedans = false;
  let part = 1;
  let lecture = false;
  let suivi: { readonly demandes: readonly Demande[]; readonly poser: (places: readonly (Place | null)[]) => void } | null = null;
  let tenu = false; // un doigt ou la souris tient le cerveau
  let repos = 0;
  let recul = 0;

  const controles = new OrbitControls(camera, toile);
  const limiter = (): void => { Object.assign(controles, { minDistance: definition.distances.min, maxDistance: definition.distances.max }); };
  Object.assign(controles, { enablePan: false, enableDamping: true, zoomSpeed: 1.4, autoRotateSpeed: 0.5 });
  limiter();
  const vol = creerVol(camera, controles);
  controles.addEventListener('start', () => { tenu = true; vol.arreter(); });
  controles.addEventListener('end', () => { tenu = false; repos = REPOS_S; });
  camera.position.set(0, 0, 1);

  const dimensionner = (): void => {
    const l = Math.max(1, conteneur.clientWidth);
    const h = Math.max(1, conteneur.clientHeight);
    const avant = distancePour(CHAMP_DEGRES, camera.aspect, 1);
    camera.aspect = l / h;
    camera.updateProjectionMatrix();
    recul = active?.cadrer('depart', null).distance ?? 0;
    rendu.setPixelRatio(options.finesseFixe ?? Math.min(devicePixelRatio, FINESSE_MAX[niveau]) * finesse);
    rendu.setSize(l, h);
    // Quand l'écran tourne, on garde la même place à l'image, sauf si le visiteur s'est approché.
    if (controles.target.lengthSq() === 0) camera.position.multiplyScalar(distancePour(CHAMP_DEGRES, camera.aspect, 1) / avant);
  };
  dimensionner();
  conteneur.append(toile);
  const observateur = new ResizeObserver(dimensionner);
  observateur.observe(conteneur);

  const surEtat = siNouveau<Etat>((e) => `${e.lieu} ${e.dedans}`, options.surEtat);
  const surRegle = siNouveau<Regle>((r) => `${r.pixels} ${r.valeur} ${r.unite}`, options.surRegle);
  const incliner = (): (() => void) | null =>
    inclinaison.x || inclinaison.y ? pencher(camera, controles.target, inclinaison, dedans ? TOUR_DEDANS : TOUR_DEHORS) : null;
  const tourner = (pas: number): void => {
    repos = tenu ? REPOS_S : Math.max(0, repos - pas);
    controles.autoRotate = !calme && !(point && lecture) && repos === 0 && controles.getDistance() >= recul * LOIN;
    controles.update(pas); // en temps réel : même vitesse sur un appareil lent
  };
  // Les lampes suivent le regard, dans la scène affichée.
  const rendre = ({ scene, lampes }: Pick<Tableau, 'scene' | 'lampes'>): void => {
    lampes.position.copy(camera.position);
    lampes.quaternion.copy(camera.quaternion);
    rendu.render(scene, camera);
  };
  const reprendre = (tableau: Tableau): void => {
    [courant, active, definition] = [tableau, tableau.active, tableau.definition];
    prets.set(definition.id, tableau);
    limiter();
    active.couper?.(part);
    active.choisir(point);
    recul = active.cadrer('depart', null).distance ?? 0;
  };
  // Prépare une échelle à l'avance. Un échec ne se dit que si le visiteur l'attend.
  const preparer = (suivante: DefinitionScene | undefined): void => {
    if (!suivante || prets.has(suivante.id) || montages.has(suivante.id) || echecs.has(suivante.id)) return;
    montages.add(suivante.id);
    monter(suivante).then((tableau) => { prets.set(suivante.id, tableau); }, (erreur: unknown) => {
      if (options.signal.aborted) return;
      console.warn(`Échelle « ${suivante.id} » non chargée`, erreur);
      echecs.add(suivante.id);
      if (passage?.vers === suivante.id) renoncer();
    }).finally(() => { montages.delete(suivante.id); });
  };
  const voisine = (sens: Sens): DefinitionScene | undefined => options.scenes.filter((s) => (sens === 'descendre' ? s.echelle > definition.echelle : s.echelle < definition.echelle))
    .toSorted((a, b) => Math.abs(a.echelle - definition.echelle) - Math.abs(b.echelle - definition.echelle))[0];
  const cadreArrivee = (tableau: Tableau, sens: Sens): Cadre =>
    ({ ...tableau.active.cadrer(!point && sens === 'monter' && tableau.definition.peutEntrer ? 'entree' : 'depart', point), duree: ARRIVEE_MS });
  // On revient d'où l'on part, dans l'échelle que l'on n'a pas encore quittée.
  const rebrousser = (): void => {
    if (!courant || !passage) return;
    const sens = passage.sens === 'descendre' ? 'monter' : 'descendre';
    passage = null;
    controles.enabled = true;
    courant.active.choisir(point);
    vol.aller(cadreArrivee(courant, sens), calme, true);
  };
  const renoncer = (): void => { rebrousser(); options.surEchec(definition.id); };
  const aller = (id: string): void => {
    if (!courant || entree?.enCours()) { demande = id; return; }
    if (passage?.vers === id || (!passage && definition.id === id)) return;
    if (definition.id === id) { rebrousser(); return; } // le visiteur a changé d'avis en route
    const suivante = options.scenes.find((s) => s.id === id);
    if (!suivante) throw new Error(`Échelle inconnue : ${id}`);
    vol.arreter();
    passage = { vers: id, sens: sensVers(definition.echelle, suivante.echelle), age: 0, distance: camera.position.distanceTo(controles.target) };
    controles.enabled = false;
    surEtat({ lieu: passage.sens === 'descendre' ? 'plongee' : 'remontee', dedans: false });
    echecs.delete(id); // demandée par le visiteur : on réessaie
    preparer(suivante);
  };
  // Un pas du passage : la caméra garde son élan, puis la nouvelle échelle prend la place dès qu'elle est prête.
  const franchir = (pas: number): void => {
    if (!passage || !courant) return;
    const { sens, vers, distance } = passage;
    const age = passage.age + pas;
    passage = { ...passage, age };
    if (!calme) {
      const ecart = camera.position.clone().sub(controles.target).normalize();
      camera.position.copy(controles.target).addScaledVector(ecart, distance * elan(sens, age));
    }
    courant.active.suivre();
    rendre(courant);
    const suite = prets.get(vers);
    if (!suite && age > ATTENTE_MAX_S) { renoncer(); return; }
    if (!suite || (!calme && age < ELAN_S)) return;
    voiler(toile, sens, calme); // dans la même image que l'affichage : la copie est toujours pleine
    passage = null;
    reprendre(suite);
    const arrivee = cadreArrivee(suite, sens);
    vol.aller({ ...arrivee, distance: (arrivee.distance ?? 1) * reculArrivee(sens) }, true);
    vol.aller(arrivee, calme, true);
    controles.enabled = true;
    repos = REPOS_S;
    pose = 0;
  };
  // L'entrée est finie et la scène est là : le visiteur prend la main.
  const accueillir = (): void => {
    if (!courant || entree?.enCours()) return;
    entree?.liberer();
    courant.active.montrer?.('tout');
    reprendre(courant);
    controles.enabled = true;
    if (entree) repos = REPOS_S;
    vol.aller(courant.active.cadrer('depart', point), true);
    const voulue = demande;
    demande = null;
    if (voulue) aller(voulue);
  };
  const finirEntree = (): void => { toile.style.opacity = ''; accueillir(); };
  const traverser = (): boolean => {
    if (!entree?.enCours()) return false;
    const vue = entree.prendre(calme, active?.cadrer('depart', null) ?? null);
    if (!vue) { finirEntree(); return false; }
    camera.position.copy(vue.cible).addScaledVector(vue.sens, vue.distance);
    camera.lookAt(vue.cible);
    camera.updateMatrixWorld();
    toile.style.opacity = String(vue.opacite); // fondu entre les images fixes, en mouvement réduit
    if (!courant || vue.presence === 'rien') { rendre({ scene: entree.dehors, lampes: entree.lampes }); return true; }
    courant.active.montrer?.(vue.presence);
    courant.active.suivre();
    rendre(courant);
    return true;
  };
  const afficher = (pas: number): void => {
    if (traverser() || !courant || !active) return;
    if (passage) { franchir(pas); return; }
    tourner(pas);
    const redresser = incliner();
    const etat = active.suivre();
    dedans = etat.dedans;
    surEtat(etat);
    const distance = camera.position.distanceTo(controles.target);
    surRegle(calculerRegle(metresParPixel(CHAMP_DEGRES, distance, conteneur.clientHeight || 1, definition.metresParUnite)));
    rendre(courant);
    suivi?.poser(suivi.demandes.map(({ id, face }) => projeter(active?.reperer?.(id, face) ?? null, camera))); // avant de redresser : l'icône suit aussi l'inclinaison
    redresser?.();
    pose = etat.dedans && !vol.enCours() ? pose + pas : 0;
    if (pose > PRET_S) preparer(voisine('descendre'));
  };
  const auBord = (): Sens | null => {
    if (!courant || passage || entree?.enCours()) return null;
    const distance = controles.getDistance();
    return distance <= definition.distances.min * BORD ? 'descendre' : distance >= definition.distances.max / BORD ? 'monter' : null;
  };
  const surveiller = creerGardien(niveau);
  let precedent: number | null = null;
  const boucle = (t: number): void => {
    const dureeMs = precedent === null ? 0 : t - precedent;
    precedent = t;
    const pas = Math.min(PAS_MAX_S, dureeMs / 1000);
    contexte.temps.value += pas;
    entree?.avancer({ pas, duree: dureeMs / 1000 }, active !== null, calme);
    inclinaison = glisser(inclinaison, visee, pas);
    const nouvelle = options.finesseFixe || !active ? null : surveiller(dureeMs); // le chargement ralentit l'image : on ne juge l'appareil qu'après
    if (nouvelle !== null) { finesse = nouvelle; dimensionner(); }
    vol.avancer(t);
    afficher(pas);
  };
  const ligne = new Raycaster();
  const oublierToucher = ecouterToucher(toile, (x, y) => {
    if (!active || passage || entree?.enCours()) return;
    const redresser = incliner(); // on touche ce qu'on voit
    ligne.setFromCamera(new Vector2(x, y), camera);
    const touche = active.viser(ligne);
    redresser?.();
    options.surToucher(touche);
  });
  rendu.onDeviceLost = () => {
    void rendu.setAnimationLoop(null);
    options.surPanne(new Error('La carte graphique a cessé de répondre'));
  };
  const oublierSeuil = ecouterSeuil(toile, auBord, (sens) => { const autre = voisine(sens); if (autre) options.surSeuil(autre.id); });
  nettoyages.push(oublierToucher, oublierSeuil, () => { observateur.disconnect(); controles.dispose(); });
  controles.enabled = entree === null;
  void rendu.setAnimationLoop(boucle);

  const moteur: Omit<Moteur, 'prete'> = {
    toile,
    aEntree: entree !== null,
    commencer: () => {
      if (!entree?.commencer()) return;
      contexte.temps.value = 0; // la première onde passe toujours au même moment
    },
    passer: () => {
      if (!entree?.enCours()) return;
      entree.passer();
      finirEntree();
    },
    peutEntrer: () => definition.peutEntrer,
    aller,
    agir: () => { if (!passage) active?.agir?.(); },
    couper: (nouvelle) => {
      part = Math.min(1, Math.max(0, nouvelle));
      active?.couper?.(part);
    },
    choisir: (nouveau) => {
      if (nouveau === point) return;
      point = nouveau;
      if (!active || passage || entree?.enCours()) return; // sera appliqué à l'arrivée
      active.choisir(point);
      repos = REPOS_S;
      vol.aller(active.cadrer(point ? 'depart' : 'retour', point), calme);
    },
    lire: (oui) => { lecture = oui; },
    suivre: (demandes, poser) => {
      const nouveau = { demandes, poser };
      suivi = nouveau;
      return () => { if (suivi === nouveau) suivi = null; };
    },
    regarder: (vue) => {
      if (!active || passage || entree?.enCours()) return;
      repos = REPOS_S;
      vol.aller(active.cadrer(vue, point), calme);
    },
    calmer: (oui) => {
      calme = oui;
      contexte.vivant.value = oui ? 0 : 1;
    },
    incliner: (nouvelle) => { visee = nouvelle; },
    figer: (secondes, veille) => {
      void rendu.setAnimationLoop(null);
      const ecoule = Math.max(0, secondes - contexte.temps.value);
      contexte.temps.value = secondes;
      entree?.figer(secondes, veille);
      vol.avancer(secondes * 1000);
      afficher(passage ? ecoule : 0);
    },
    infos: () => ({ scene: definition.id, enPassage: passage !== null, rendu: 'isWebGPUBackend' in rendu.backend ? 'WebGPU' : 'WebGL 2', triangles: active?.triangles ?? 0, finesse: rendu.getPixelRatio(), inclinaison, part, azimut: controles.getAzimuthalAngle() }),
  };
  return { moteur, installer: (tableau) => { [courant, active] = [tableau, tableau.active]; accueillir(); } };
}
