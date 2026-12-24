// Ce que la page sait de chaque échelle : ses cartes, ses comparaisons, son entrée. Préparé à la construction du site, sans aucune 3D.
import {
  cartesPour, comparaisonsPour, couchesPour, decouper, suitePour, type Carte, type Comparaison, type Couche, type Langue, type Mode, type Suite,
} from '@neuromiwa/content';
import { STRUCTURES, type Structure } from '@neuromiwa/scenes/structures';

export interface Monde {
  readonly fiches: readonly Carte[];
  readonly suites: Readonly<Record<string, Suite>>; // « En savoir plus » et « Dans l'IA ? », par structure
  readonly structures: readonly Structure[];
  readonly comparaisons: readonly Comparaison[]; // vide : la scène n'a pas de face « machine »
  readonly couches: readonly Couche[]; // vide : la scène n'a pas d'entrée
}
export type Mondes = Readonly<Record<string, Monde>>;

const COMPARAISONS: Readonly<Record<string, readonly string[]>> = { cerveau: ['neurone', 'synapse', 'dopamine', 'attention'], neurone: ['neurone', 'impulsion'] };
const AVEC_ENTREE = 'cerveau';
const A_PART = 'temoin'; // scène d'essai : aucune échelle voisine

export const cartesDe = (scene: string, langue: Langue, mode: Mode): readonly Carte[] => cartesPour((STRUCTURES[scene] ?? []).map((s) => s.id), langue, mode);

// La gauche et la droite partagent le même texte long : un seul objet, écrit une seule fois dans la page.
function suitesDe(points: readonly string[], langue: Langue, mode: Mode): Readonly<Record<string, Suite>> {
  const lues = new Map(points.map((p) => [decouper(p).fiche, suitePour(p, langue, mode)]));
  return Object.fromEntries(points.flatMap((p) => { const s = lues.get(decouper(p).fiche); return s ? [[p, s]] : []; }));
}

function mondeDe(scene: string, langue: Langue, mode: Mode): Monde {
  const fiches = cartesDe(scene, langue, mode);
  const choisies = COMPARAISONS[scene] ?? [];
  return {
    fiches, suites: suitesDe(fiches.map((f) => f.id), langue, mode), structures: STRUCTURES[scene] ?? [],
    comparaisons: comparaisonsPour(langue, mode).filter((c) => choisies.includes(c.id)),
    couches: scene === AVEC_ENTREE ? couchesPour(langue, mode) : [],
  };
}

// La page d'une échelle connaît aussi les autres : on plonge et on remonte sans recharger.
export function mondesPour(scene: string, langue: Langue, mode: Mode): Mondes {
  const scenes = scene === A_PART ? [scene] : Object.keys(STRUCTURES).filter((s) => s !== A_PART);
  return Object.fromEntries(scenes.map((s) => [s, mondeDe(s, langue, mode)]));
}
