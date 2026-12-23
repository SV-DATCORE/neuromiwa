// Niveau de qualité : choisi au départ selon l'appareil, puis finesse d'image baissée si l'affichage ralentit.
export type Niveau = 'mobile' | 'bureau';
export type ChoixQualite = 'auto' | 'legere' | 'fine' | 'texte';
export interface Appareil {
  readonly tactile: boolean;
  readonly largeur: number;
  readonly memoireGo?: number | undefined;
  readonly economie: boolean;
}

// 1,25 mesuré sur le Galaxy A16 : à 1,5 on perd un quart des images par seconde sans gain visible.
export const FINESSE_MAX: Readonly<Record<Niveau, number>> = { mobile: 1.25, bureau: 2 };
const LENTEUR_MS: Readonly<Record<Niveau, number>> = { mobile: 40, bureau: 24 };
const PALIERS = [1, 0.8, 0.65, 0.5] as const;
const IMAGES_PAR_MESURE = 45;
const PAUSE_MS = 250; // au-delà, l'onglet était caché : ce n'est pas une lenteur

// null : pas de 3D, le texte suffit.
export function niveauInitial(choix: ChoixQualite, appareil: Appareil): Niveau | null {
  if (choix === 'texte') return null;
  if (choix === 'legere') return 'mobile';
  if (choix === 'fine') return 'bureau';
  if (appareil.economie || (appareil.memoireGo ?? 8) <= 1) return null;
  const modeste = (appareil.memoireGo ?? 8) <= 4 || (appareil.tactile && appareil.largeur < 1024);
  return modeste ? 'mobile' : 'bureau';
}

// Reçoit la durée de chaque image. Rend la finesse à appliquer quand elle change, sinon null.
export function creerGardien(niveau: Niveau): (dureeMs: number) => number | null {
  let palier = 0;
  let lentes = 0;
  let durees: readonly number[] = [];
  return (dureeMs) => {
    if (dureeMs > PAUSE_MS || dureeMs <= 0) return null;
    durees = [...durees, dureeMs];
    if (durees.length < IMAGES_PAR_MESURE) return null;
    const mediane = durees.toSorted((a, b) => a - b)[Math.floor(durees.length / 2)] ?? 0;
    durees = [];
    lentes = mediane > LENTEUR_MS[niveau] ? lentes + 1 : 0;
    if (lentes < 2 || palier === PALIERS.length - 1) return null; // deux mesures lentes de suite, pas un simple à-coup
    lentes = 0;
    palier += 1;
    return PALIERS[palier] ?? null;
  };
}
