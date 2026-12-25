// Le rythme des entrées : quand elles partent d'une dendrite et quand elles atteignent le corps cellulaire. Calcul pur, sans 3D.
// À l'écran, une seconde vaut une milliseconde du neurone : tout est montré 1 000 fois plus lentement.
export interface Arrivee { readonly branche: number; readonly mm: number; readonly depart: number; readonly arrivee: number; readonly visiteur?: boolean; readonly eteinte?: number } // éteinte : l'instant où elle a laissé la place au visiteur

export const DENDRITES = 7; // grandes branches qui partent du corps cellulaire de ce neurone, sans l'axone
export const VITESSE_AXONE = 0.85; // mm par ms, dans des axones humains du cortex (source S28)
export const VITESSE_DENDRITES = 0.3; // mm par ms : allure choisie pour l'image
const CYCLE = 8;
const PREMIERE = 1.3;
const ECART = 0.45;
const MOTIF = [4, 2, 5, 2] as const; // deux entrées ne suffisent pas, quatre franchissent le seuil : on voit les deux cas
const LOIN = [0.13, 0.17, 0.11, 0.19, 0.15] as const; // d'où partent les entrées, en mm du corps cellulaire
const parmi = (liste: readonly number[], rang: number): number => liste[rang % liste.length] ?? 0;

export const cycleDe = (instant: number): number => Math.max(0, Math.floor(instant / CYCLE));

// Les entrées d'un cycle : toujours les mêmes pour un même numéro, donc rejouables à l'identique.
export function entreesDuCycle(cycle: number): readonly Arrivee[] {
  return Array.from({ length: parmi(MOTIF, cycle) }, (_, i) => {
    const arrivee = cycle * CYCLE + PREMIERE + i * ECART;
    const mm = parmi(LOIN, i + cycle);
    return { branche: (cycle * 2 + i * 3) % DENDRITES, mm, arrivee, depart: arrivee - mm / VITESSE_DENDRITES };
  });
}

// L'entrée envoyée par le visiteur, une branche après l'autre.
export function entreeDuVisiteur(instant: number, rang: number): Arrivee {
  const mm = parmi(LOIN, rang);
  return { branche: (rang * 3) % DENDRITES, mm, depart: instant, arrivee: instant + mm / VITESSE_DENDRITES, visiteur: true };
}

export const EFFACEMENT_MS = 0.3;
// Son éclat, de 0 à 1 : elle paraît vite, et s'efface en douceur si le visiteur prend la main.
export function eclatDe({ depart, eteinte }: Arrivee, instant: number): number {
  const reste = eteinte === undefined ? 1 : 1 - (instant - eteinte) / EFFACEMENT_MS;
  return Math.max(0, Math.min(1, (instant - depart) * 8, reste));
}

// Où se trouve l'entrée, en mm du corps cellulaire. Null avant son départ et une fois absorbée.
export function placeDe({ depart, arrivee, mm }: Arrivee, instant: number): number | null {
  if (instant < depart || instant > arrivee) return null;
  return mm * (1 - (instant - depart) / (arrivee - depart));
}
