// Passer d'une échelle à l'autre sans arrêt visible : la caméra garde son élan, l'image quittée grandit et s'efface, la nouvelle bouge déjà.
export type Sens = 'descendre' | 'monter';
export const sensVers = (de: number, vers: number): Sens => (vers > de ? 'descendre' : 'monter');

export const ELAN_S = 1; // au plus tôt, l'échange a lieu après ce temps
const PALIER_S = 0.35; // démarrage en douceur
const FIN = { descendre: 0.22, monter: 2.3 } as const; // part du recul atteinte si l'attente se prolonge
const ARRIVEE = { descendre: 2.3, monter: 0.5 } as const; // on arrive de plus loin en plongeant, de plus près en remontant
const FONDU_MS = 1100;
const FONDU_COURT_MS = 500;
const AGRANDI = 2.6; // en remontant, l'image ne rétrécit pas : on verrait son cadre

// Part du recul de départ après t secondes. Elle change toujours un peu : même si la suite tarde, rien ne se fige.
export function elan(sens: Sens, t: number): number {
  const avance = 1 - Math.exp(-(t * t) / (t + PALIER_S) / 1.1);
  return 1 + (FIN[sens] - 1) * avance;
}
export const reculArrivee = (sens: Sens): number => ARRIVEE[sens];

// Copie de la dernière image, posée par-dessus la nouvelle scène. Le navigateur l'anime seul : un calcul long ne l'arrête pas.
export function voiler(toile: HTMLCanvasElement, sens: Sens, calme: boolean): HTMLCanvasElement | null {
  const copie = document.createElement('canvas');
  [copie.width, copie.height] = [toile.width, toile.height];
  const dessin = copie.getContext('2d');
  if (!dessin || !toile.parentElement) return null;
  dessin.drawImage(toile, 0, 0);
  copie.className = 'voile';
  toile.after(copie);
  const fin = calme || sens === 'monter' ? 'none' : `scale(${AGRANDI})`;
  const fondu = copie.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: fin }], { duration: calme || sens === 'monter' ? FONDU_COURT_MS : FONDU_MS, easing: 'cubic-bezier(.25,.4,.45,1)', fill: 'forwards' });
  const retirer = (): void => { copie.remove(); };
  fondu.finished.then(retirer, retirer);
  return copie;
}
