// Règle d'échelle : une longueur ronde (1, 2 ou 5) qui tient dans la place prévue.
export type Unite = 'm' | 'cm' | 'mm' | 'µm' | 'nm';
export interface Regle { readonly pixels: number; readonly valeur: number; readonly unite: Unite }

const UNITES: readonly (readonly [Unite, number])[] = [['m', 1], ['cm', 1e-2], ['mm', 1e-3], ['µm', 1e-6], ['nm', 1e-9]];

export function calculerRegle(metresParPixel: number, largeurMax = 110): Regle {
  if (!(metresParPixel > 0) || !Number.isFinite(metresParPixel)) throw new Error('Échelle invalide');
  const longueurMax = metresParPixel * largeurMax;
  const puissance = 10 ** Math.floor(Math.log10(longueurMax) + 1e-9);
  const chiffre = [5, 2, 1].find((c) => c * puissance <= longueurMax * (1 + 1e-9)) ?? 1;
  const longueur = chiffre * puissance;
  const [unite, taille] = UNITES.find(([, t]) => longueur >= t * (1 - 1e-9)) ?? ['nm', 1e-9];
  return { pixels: Math.round(longueur / metresParPixel), valeur: Number((longueur / taille).toPrecision(3)), unite };
}
