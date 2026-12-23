// Le temps d'une entrée : où l'on en est, ce qu'on attend, et les images fixes du mouvement réduit. Calculs purs.
import type { DefinitionEntree, Etape } from './contrat';

export const IMAGE_FIXE_S = 4;
export const FONDU_S = 0.6;

type Deroule = Pick<DefinitionEntree, 'etapes' | 'duree' | 'attente'>;
export interface Moment {
  readonly instant: number; // où en est l'histoire
  readonly etape: string;
  readonly opacite: number; // sous 1 pendant le fondu entre deux images fixes
  readonly fini: boolean;
}

const images = ({ etapes }: Deroule): readonly { readonly id: string; readonly image: number }[] =>
  etapes.flatMap(({ id, image }) => (image === undefined ? [] : [{ id, image }]));

// Tant que la scène n'est pas prête, le temps s'arrête juste avant le moment où l'on en a besoin.
export function ecouler(deroule: Deroule, ecoule: number, pas: number, prete: boolean, calme: boolean): number {
  const suivant = ecoule + pas;
  if (prete) return suivant;
  const premiere = images(deroule).findIndex(({ image }) => image >= deroule.attente);
  const limite = calme ? premiere * IMAGE_FIXE_S - FONDU_S : deroule.attente;
  return Math.min(suivant, Math.max(ecoule, limite));
}

export function lireMoment(deroule: Deroule, ecoule: number, calme: boolean): Moment {
  if (!calme) {
    const instant = Math.min(deroule.duree, ecoule);
    const etape = deroule.etapes.reduce<Etape | undefined>((derniere, e) => (e.debut <= instant ? e : derniere), undefined);
    return { instant, etape: etape?.id ?? '', opacite: 1, fini: ecoule >= deroule.duree };
  }
  const fixes = images(deroule);
  const rang = Math.min(fixes.length - 1, Math.floor(ecoule / IMAGE_FIXE_S));
  const depuis = ecoule - rang * IMAGE_FIXE_S;
  const reste = rang === fixes.length - 1 ? FONDU_S : IMAGE_FIXE_S - depuis; // la dernière image reste : la visite commence là
  return {
    instant: fixes[rang]?.image ?? deroule.duree,
    etape: fixes[rang]?.id ?? '',
    opacite: Math.min(1, Math.max(0, Math.min(rang === 0 ? FONDU_S : depuis, reste) / FONDU_S)), // la première remplace une image déjà là
    fini: ecoule >= fixes.length * IMAGE_FIXE_S,
  };
}
