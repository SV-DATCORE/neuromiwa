// Passage doux de 0 à 1 entre a et b, le même calcul que smoothstep dans la carte graphique.
export const lisse = (a: number, b: number, x: number): number => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
