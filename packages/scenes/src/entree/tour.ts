// La tête pendant l'attente : elle tourne sans fin, vivante, puis revient face à l'ouverture. Calculs purs.
import { lisse } from '../lisse';

export const TOUR_S = 24;
export const RETOUR_S = 3.7; // la peau change à 4 secondes : la tête est alors en place, au millimètre
const VITESSE = -2 * Math.PI / TOUR_S; // dans ce sens, le visage vient d'abord vers le visiteur
const ELAN_S = 1.4;
const COU = { tour: 0.2, tour_s: 9.5, hoche: 0.045, hoche_s: 6.7 } as const; // radians, secondes
const SOUFFLE_S = 4.4;

export interface Attitude {
  readonly buste: number; // radians, tout le buste
  readonly cou: number; // radians, la tête seule, par rapport aux épaules
  readonly hoche: number; // radians, de haut en bas
  readonly souffle: number; // de 0 à 1
}

const onde = (t: number, periode: number): number => Math.sin(2 * Math.PI * t / periode);

// veille : secondes d'attente avant « Entrer » ; instant : secondes depuis « Entrer ».
export function attitude(instant: number, veille: number): Attitude {
  const souffle = (1 - Math.cos(2 * Math.PI * (veille + instant) / SOUFFLE_S)) / 2;
  if (instant >= RETOUR_S) return { buste: 0, cou: 0, hoche: 0, souffle };
  const lancee = 1 - Math.exp(-veille / ELAN_S);
  const angle = VITESSE * (veille - ELAN_S * lancee);
  if (instant <= 0) return { buste: angle + 0, cou: COU.tour * lancee * onde(veille, COU.tour_s), hoche: COU.hoche * lancee * onde(veille, COU.hoche_s), souffle };
  // Elle part de son élan et rejoint l'ouverture par le chemin le plus court : le geste reste calme, même pris de dos.
  const elan = VITESSE * lancee * RETOUR_S;
  const face = 2 * Math.PI * Math.round((angle + elan / 3) / (2 * Math.PI));
  const u = instant / RETOUR_S;
  const reste = lisse(RETOUR_S, 0, instant);
  return {
    buste: (angle - face) * (1 + 2 * u) * (1 - u) ** 2 + elan * u * (1 - u) ** 2,
    cou: COU.tour * lancee * onde(veille + instant, COU.tour_s) * reste,
    hoche: COU.hoche * lancee * onde(veille + instant, COU.hoche_s) * reste,
    souffle,
  };
}
