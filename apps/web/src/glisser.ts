// Les icônes sont posées sur le modèle : un glissement ou un pincement qui commence sur l'une d'elles appartient à la 3D. Un appui bref reste un clic.
const GLISSE_PX = 8; // un peu plus qu'un « toucher » du moteur : la 3D ne le prendra pas pour un choix

export function laisserGlisser(icones: HTMLElement, toile: () => HTMLCanvasElement | null): () => void {
  const departs = new Map<number, PointerEvent>();
  const presser = (e: PointerEvent): void => { departs.set(e.pointerId, e); };
  const oublier = (e: PointerEvent): void => { departs.delete(e.pointerId); };
  const bouger = (e: PointerEvent): void => {
    const depart = departs.get(e.pointerId);
    const cible = toile();
    if (!depart || !cible || Math.hypot(e.clientX - depart.clientX, e.clientY - depart.clientY) < GLISSE_PX) return;
    oublier(e);
    cible.dispatchEvent(new PointerEvent('pointerdown', depart)); // la 3D prend le doigt là où il s'est posé
    cible.setPointerCapture(e.pointerId); // la suite lui arrive, jusqu'au lever
  };
  const ecoutes = [['pointerdown', presser], ['pointermove', bouger], ['pointerup', oublier], ['pointercancel', oublier]] as const;
  for (const [nom, f] of ecoutes) icones.addEventListener(nom, f);
  return () => { for (const [nom, f] of ecoutes) icones.removeEventListener(nom, f); };
}
