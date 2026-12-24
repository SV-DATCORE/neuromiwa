// Zoomer encore, une fois au plus près, c'est demander l'échelle suivante. Dézoomer encore, une fois au plus loin, c'est remonter.
import type { Sens } from './passage';

const INSISTANCE = 1; // il faut insister un peu : un geste de trop ne fait pas changer d'échelle
const CRAN_DE_MOLETTE = 260;
const PINCEMENT = 0.3; // écart des doigts multiplié ou divisé par 1,35 environ
const OUBLI_MS = 900;

export interface Seuil { readonly pousser: (effort: number, bord: Sens | null, maintenant: number) => Sens | null }
// « effort » : positif vers l'intérieur, négatif vers l'extérieur ; 1 suffit à franchir.
export function creerSeuil(): Seuil {
  let [cumul, dernier] = [0, -Infinity];
  return {
    pousser: (effort, bord, maintenant) => {
      const sens: Sens = effort > 0 ? 'descendre' : 'monter';
      if (effort === 0 || bord !== sens) { cumul = 0; return null; }
      cumul = maintenant - dernier > OUBLI_MS || Math.sign(cumul) !== Math.sign(effort) ? effort : cumul + effort;
      dernier = maintenant;
      if (Math.abs(cumul) < INSISTANCE) return null;
      cumul = 0;
      return sens;
    },
  };
}

// Relie la molette et le pincement au seuil. La fonction rendue retire les écouteurs.
export function ecouterSeuil(toile: HTMLCanvasElement, bord: () => Sens | null, surFranchir: (sens: Sens) => void): () => void {
  const seuil = creerSeuil();
  const doigts = new Map<number, { readonly x: number; readonly y: number }>();
  const pousser = (effort: number): void => {
    const sens = seuil.pousser(effort, bord(), performance.now());
    if (sens) surFranchir(sens);
  };
  const ecart = (): number => { const [a, b] = [...doigts.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
  const rouler = (e: WheelEvent): void => { pousser(-e.deltaY / CRAN_DE_MOLETTE); };
  const poser = (e: PointerEvent): void => { if (e.pointerType === 'touch') doigts.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
  const bouger = (e: PointerEvent): void => {
    if (!doigts.has(e.pointerId)) return;
    const avant = ecart();
    poser(e);
    const apres = ecart();
    if (doigts.size === 2 && avant > 0 && apres > 0) pousser(Math.log(apres / avant) / PINCEMENT);
  };
  const lever = (e: PointerEvent): void => { doigts.delete(e.pointerId); };
  toile.addEventListener('wheel', rouler, { passive: true });
  toile.addEventListener('pointerdown', poser);
  toile.addEventListener('pointermove', bouger);
  toile.addEventListener('pointerup', lever);
  toile.addEventListener('pointercancel', lever);
  return () => {
    toile.removeEventListener('wheel', rouler);
    toile.removeEventListener('pointerdown', poser);
    toile.removeEventListener('pointermove', bouger);
    toile.removeEventListener('pointerup', lever);
    toile.removeEventListener('pointercancel', lever);
  };
}
