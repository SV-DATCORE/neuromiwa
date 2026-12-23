// Un toucher bref, à un seul doigt et sans glissement, désigne un point de l'image.
const GLISSE_MAX_PX = 6;
const DUREE_MAX_MS = 400;

export interface Appui { readonly x: number; readonly y: number; readonly t: number }
export const estBref = (debut: Appui, fin: Appui): boolean =>
  Math.hypot(fin.x - debut.x, fin.y - debut.y) <= GLISSE_MAX_PX && fin.t - debut.t <= DUREE_MAX_MS;

// Rend au moteur des coordonnées entre -1 et 1. La fonction rendue retire les écouteurs.
export function ecouterToucher(toile: HTMLCanvasElement, surToucher: (x: number, y: number) => void): () => void {
  const doigts = new Set<number>();
  let debut: Appui | null = null;
  const appui = (e: PointerEvent): Appui => ({ x: e.clientX, y: e.clientY, t: performance.now() });
  const presser = (e: PointerEvent): void => {
    doigts.add(e.pointerId);
    debut = doigts.size === 1 && e.button === 0 ? appui(e) : null;
  };
  const annuler = (e: PointerEvent): void => { doigts.delete(e.pointerId); debut = null; };
  const lever = (e: PointerEvent): void => {
    const depart = debut;
    annuler(e);
    if (!depart || !estBref(depart, appui(e))) return;
    const cadre = toile.getBoundingClientRect();
    surToucher(((e.clientX - cadre.left) / cadre.width) * 2 - 1, 1 - ((e.clientY - cadre.top) / cadre.height) * 2);
  };
  toile.addEventListener('pointerdown', presser);
  toile.addEventListener('pointercancel', annuler);
  toile.addEventListener('pointerup', lever);
  return () => {
    toile.removeEventListener('pointerdown', presser);
    toile.removeEventListener('pointercancel', annuler);
    toile.removeEventListener('pointerup', lever);
  };
}
