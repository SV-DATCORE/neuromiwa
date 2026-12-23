// Distance où un objet de ce rayon tient dans l'écran, même en portrait.
export function distancePour(champDegres: number, proportion: number, rayon: number, marge = 1): number {
  const demi = Math.atan(Math.tan((champDegres * Math.PI) / 360) * Math.min(1, proportion));
  return (rayon / Math.sin(demi)) * marge;
}

// Taille réelle, en mètres, d'un pixel situé à cette distance de la caméra.
export function metresParPixel(champDegres: number, distance: number, hauteurPixels: number, metresParUnite: number): number {
  return (2 * Math.tan((champDegres * Math.PI) / 360) * distance * metresParUnite) / hauteurPixels;
}
