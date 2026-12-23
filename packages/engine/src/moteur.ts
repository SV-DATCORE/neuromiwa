// Le moteur : affichage, caméra, lumières, doigt, qualité. Il reçoit une scène et n'en importe aucune.
import {
  DirectionalLight, Group, HemisphereLight, PerspectiveCamera, Raycaster, Scene, Spherical, Vector2, Vector3, WebGPURenderer,
} from 'three/webgpu';
import { uniform } from 'three/tsl';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { distancePour, metresParPixel } from './cadrage';
import type { Contexte, DefinitionScene, Etat, SceneActive, Vue } from './contrat';
import { creerEntree, type Entree } from './entree';
import { glisser, NEUTRE, type Inclinaison } from './inclinaison';
import { creerGardien, FINESSE_MAX, type Niveau } from './qualite';
import { calculerRegle, type Regle } from './regle';
import { ecouterToucher } from './toucher';
import { creerVol } from './vol';

const CHAMP_DEGRES = 44;
const TOUR_DEHORS = 0.30; // radians, à pleine inclinaison du téléphone
const TOUR_DEDANS = 0.12; // plus doux au milieu du tissu
const POLE = 0.05;
const PAS_MAX_S = 0.1; // après une pause, l'animation reprend sans saut
const REPOS_S = 4; // après un geste ou un trajet, le cerveau laisse le temps de regarder, puis se remet à tourner
const LIMITE_ENTREE_MS = 12_000;
const LOIN = 0.7; // plus près que cette part du recul de départ, il ne tourne pas seul : les plis défileraient trop vite

export interface Evenements {
  readonly surEtat: (etat: Etat) => void;
  readonly surRegle: (regle: Regle) => void;
  readonly surToucher: (point: string | null) => void;
  readonly surPanne: (erreur: Error) => void;
  readonly surEtape: (etape: string | null) => void; // couche traversée pendant l'entrée ; null : l'entrée est finie
}
export interface OptionsMoteur extends Evenements {
  readonly conteneur: HTMLElement;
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
  readonly choisir: (point: string | null) => void;
  readonly regarder: (vue: Vue) => void;
  readonly calmer: (calme: boolean) => void;
  readonly incliner: (inclinaison: Inclinaison) => void;
  readonly figer: (secondes: number, veille?: number) => void; // arrête la boucle et affiche cet instant, après « veille » secondes d'attente devant l'entrée, pour les contrôles
  readonly toile: HTMLCanvasElement;
  readonly peutEntrer: boolean;
  readonly couper: (part: number) => void; // place du miroir : 1, tout le cerveau ; 0, toute la machine
  readonly infos: () => { readonly rendu: 'WebGPU' | 'WebGL 2'; readonly triangles: number; readonly finesse: number; readonly inclinaison: Inclinaison; readonly part: number; readonly azimut: number };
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
    const scene = new Scene();
    const camera = new PerspectiveCamera(CHAMP_DEGRES, depart.l / depart.h, 0.001, 4);
    camera.add(creerLampes());
    scene.add(creerCiel(), camera);
    const contexte: Contexte = {
      scene, camera, niveau,
      temps: uniform(0), vivant: uniform(options.calme ? 0 : 1),
      adresse: (fichier) => `${options.racine}/${definition.dossier}/${fichier}`,
    };
    signal.addEventListener('abort', liberer, { once: true });
    const charger = async (): Promise<SceneActive> => {
      const active = await definition.charger(contexte);
      nettoyages.push(active.liberer);
      if (signal.aborted) liberer(); // le visiteur est parti pendant le chargement
      signal.throwIfAborted();
      return active;
    };
    const entree = options.entree ? await ouvrirEntree(definition, contexte, options, nettoyages) : null;
    signal.throwIfAborted();
    const chargement = charger();
    chargement.catch(() => undefined); // une erreur sera dite par « prete » ; ici, elle ne doit pas arrêter la page
    if (entree) await rendu.compileAsync(entree.dehors, camera); // l'image fixe de la tête reste affichée pendant ce temps
    const seule = entree ? null : await chargement;
    signal.throwIfAborted();
    const { moteur, installer } = animer(definition, contexte, rendu, options, nettoyages, entree);
    if (seule) installer(seule);
    return { ...moteur, prete: seule ? Promise.resolve() : chargement.then(async (active) => {
      // Tout est préparé pour la carte graphique pendant que la tête attend : le cerveau apparaît sans à-coup.
      if (entree?.enCours()) entree.rejoindre(scene);
      await rendu.compileAsync(scene, camera);
      signal.throwIfAborted();
      installer(active);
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
  definition: DefinitionScene, contexte: Contexte, rendu: WebGPURenderer, options: OptionsMoteur, nettoyages: (() => void)[], entree: EntreeMontee | null,
): { readonly moteur: Omit<Moteur, 'prete'>; readonly installer: (scene: SceneActive) => void } {
  const { conteneur, niveau } = options;
  const { scene, camera } = contexte;
  const toile = rendu.domElement;
  let active: SceneActive | null = null; // absente tant qu'elle se charge derrière l'entrée
  let calme = options.calme;
  let finesse = 1;
  let point: string | null = null;
  let [visee, inclinaison] = [NEUTRE, NEUTRE];
  let dedans = false;
  let part = 1;
  let tenu = false; // un doigt ou la souris tient le cerveau
  let repos = 0;
  let recul = 0;

  const controles = new OrbitControls(camera, toile);
  Object.assign(controles, { enablePan: false, enableDamping: true, minDistance: definition.distances.min, maxDistance: definition.distances.max, zoomSpeed: 1.4, autoRotateSpeed: 0.5 });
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
    controles.autoRotate = !calme && !point && repos === 0 && controles.getDistance() >= recul * LOIN;
    controles.update(pas); // en temps réel : même vitesse sur un appareil lent
  };
  // L'entrée est finie et la scène est là : le visiteur prend la main.
  const accueillir = (): void => {
    if (!active || entree?.enCours()) return;
    entree?.liberer();
    active.montrer?.('tout');
    active.couper?.(part);
    active.choisir(point);
    controles.enabled = true;
    if (entree) repos = REPOS_S;
    recul = active.cadrer('depart', null).distance ?? 0;
    vol.aller(active.cadrer('depart', point), true);
  };
  const finirEntree = (): void => { toile.style.opacity = ''; accueillir(); };
  const traverser = (): boolean => {
    if (!entree?.enCours()) return false;
    const vue = entree.prendre(calme, active?.cadrer('depart', null) ?? null);
    if (!vue) { finirEntree(); return false; }
    camera.position.copy(vue.cible).addScaledVector(vue.sens, vue.distance);
    camera.lookAt(vue.cible);
    camera.updateMatrixWorld();
    entree.lampes.position.copy(camera.position);
    entree.lampes.quaternion.copy(camera.quaternion);
    toile.style.opacity = String(vue.opacite); // fondu entre les images fixes, en mouvement réduit
    if (!active || vue.presence === 'rien') { rendu.render(entree.dehors, camera); return true; }
    active.montrer?.(vue.presence);
    active.suivre();
    rendu.render(scene, camera);
    return true;
  };
  const afficher = (pas: number): void => {
    if (traverser() || !active) return;
    tourner(pas);
    const redresser = incliner();
    const etat = active.suivre();
    dedans = etat.dedans;
    surEtat(etat);
    const distance = camera.position.distanceTo(controles.target);
    surRegle(calculerRegle(metresParPixel(CHAMP_DEGRES, distance, conteneur.clientHeight || 1, definition.metresParUnite)));
    rendu.render(scene, camera);
    redresser?.();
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
    if (!active || entree?.enCours()) return;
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
  nettoyages.push(oublierToucher, () => { observateur.disconnect(); controles.dispose(); });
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
    peutEntrer: definition.peutEntrer,
    couper: (nouvelle) => {
      part = Math.min(1, Math.max(0, nouvelle));
      active?.couper?.(part);
    },
    choisir: (nouveau) => {
      if (nouveau === point) return;
      point = nouveau;
      if (!active || entree?.enCours()) return; // sera appliqué à l'arrivée
      active.choisir(point);
      repos = REPOS_S;
      vol.aller(active.cadrer(point ? 'depart' : 'retour', point), calme);
    },
    regarder: (vue) => {
      if (!active || entree?.enCours()) return;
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
      contexte.temps.value = secondes;
      entree?.figer(secondes, veille);
      vol.avancer(secondes * 1000);
      afficher(0);
    },
    infos: () => ({ rendu: 'isWebGPUBackend' in rendu.backend ? 'WebGPU' : 'WebGL 2', triangles: active?.triangles ?? 0, finesse: rendu.getPixelRatio(), inclinaison, part, azimut: controles.getAzimuthalAngle() }),
  };
  return { moteur, installer: (nouvelle) => { active = nouvelle; accueillir(); } };
}
