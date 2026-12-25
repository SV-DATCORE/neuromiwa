// Un neurone réduit à un point : il additionne ses entrées dans le temps et déclenche une impulsion quand le seuil est franchi.
import { auRepos, avancer, REPOS_MV, type Membrane } from './membrane';

export interface Entree { readonly instant: number; readonly force?: number } // instant d'arrivée au corps cellulaire, en ms ; force : 1 par défaut
export interface Historique { readonly taille: number; readonly pas: number; readonly tensions: Float32Array } // les dernières tensions, rangées en anneau
export interface Neurone {
  readonly historique: Historique;
  readonly tension: () => number;
  readonly impulsions: () => number; // nombre d'impulsions depuis le début
  readonly recevoir: (entree: Entree) => void;
  readonly oublier: () => void; // l'effet des entrées déjà reçues s'éteint
  readonly reposer: () => void; // la membrane revient au repos ; les tensions passées restent
  readonly avancerJusqua: (instant: number) => void;
}

const PAS_MS = 0.01;
const TEMPERATURE_C = 12; // réglée pour une impulsion d'environ une milliseconde
const COURANT_ENTREE = 3; // µA/cm² à l'arrivée d'une entrée ; il en faut trois, rapprochées, pour franchir le seuil
const EXTINCTION_MS = 2;
const IMPULSION_MV = 0; // au-dessus, c'est une impulsion
const TAILLE = 256;
const PAS_HISTORIQUE_MS = 0.05;

export function creerNeurone(depart = 0): Neurone {
  let membrane: Membrane = auRepos();
  let rang = Math.round(depart / PAS_MS); // compté en pas entiers : aucune dérive, même après des heures
  let courant = 0;
  let impulsions = 0;
  let attente: readonly Entree[] = [];
  const tensions = new Float32Array(TAILLE).fill(REPOS_MV);
  const parCase = Math.round(PAS_HISTORIQUE_MS / PAS_MS);
  const faireUnPas = (): void => {
    const instant = rang * PAS_MS;
    if (attente.length > 0) {
      courant = attente.filter((e) => e.instant <= instant).reduce((total, e) => total + COURANT_ENTREE * (e.force ?? 1), courant);
      attente = attente.filter((e) => e.instant > instant);
    }
    const suivante = avancer(membrane, courant, PAS_MS, TEMPERATURE_C);
    if (membrane.v < IMPULSION_MV && suivante.v >= IMPULSION_MV) impulsions += 1;
    membrane = suivante;
    courant *= Math.exp(-PAS_MS / EXTINCTION_MS);
    if (rang % parCase === 0) tensions[(rang / parCase) % TAILLE] = membrane.v;
    rang += 1;
  };
  return {
    historique: { taille: TAILLE, pas: PAS_HISTORIQUE_MS, tensions },
    tension: () => membrane.v,
    impulsions: () => impulsions,
    recevoir: (entree) => { attente = [...attente, entree]; },
    oublier: () => {
      courant = 0;
      attente = [];
    },
    reposer: () => { membrane = auRepos(); },
    avancerJusqua: (instant) => { while (rang * PAS_MS < instant) faireUnPas(); },
  };
}
