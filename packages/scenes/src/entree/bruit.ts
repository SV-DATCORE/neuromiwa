// Un grain doux et sans couture, calculé une fois puis lu dans une petite image 3D.
// Le recalculer à chaque point demandait à la carte graphique des secondes de préparation.
import { creerHasard } from '../cerveau/fibres';

export const COTE_IMAGE = 64;
export const MAILLES = 8; // le motif se répète toutes les 8 mailles

const AMPLITUDE = 0.982;
const courbe = (t: number): number => t ** 3 * (t * (t * 6 - 15) + 10);
const meler = (a: number, b: number, t: number): number => a + (b - a) * t;
const modulo = (n: number): number => ((n % MAILLES) + MAILLES) % MAILLES;

// Une pente au hasard à chaque coin de maille, puis un mélange doux entre les huit coins (Perlin, 2002). Rend une valeur entre -1 et 1.
export function creerGrain(graine: number): (x: number, y: number, z: number) => number {
  const hasard = creerHasard(graine);
  const pentes = Float32Array.from(Array.from({ length: MAILLES ** 3 }, () => {
    const [sur, [a, b]] = [Math.floor(hasard() * 3), [hasard() < 0.5 ? -1 : 1, hasard() < 0.5 ? -1 : 1]] as const;
    return sur === 0 ? [0, a, b] : sur === 1 ? [a, 0, b] : [a, b, 0];
  }).flat());
  const coin = (i: number, j: number, k: number, x: number, y: number, z: number): number => {
    const n = 3 * (modulo(i) + MAILLES * (modulo(j) + MAILLES * modulo(k)));
    return (pentes[n] ?? 0) * x + (pentes[n + 1] ?? 0) * y + (pentes[n + 2] ?? 0) * z;
  };
  return (x, y, z) => {
    const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
    const [a, b, c] = [x - i, y - j, z - k];
    const [u, v, w] = [courbe(a), courbe(b), courbe(c)];
    const face = (dk: number): number => meler(
      meler(coin(i, j, k + dk, a, b, c - dk), coin(i + 1, j, k + dk, a - 1, b, c - dk), u),
      meler(coin(i, j + 1, k + dk, a, b - 1, c - dk), coin(i + 1, j + 1, k + dk, a - 1, b - 1, c - dk), u), v);
    return meler(face(0), face(1), w) * AMPLITUDE;
  };
}

// L'image : de 0 à 255, le milieu vaut zéro.
export function tisserGrain(graine: number): Uint8Array<ArrayBuffer> {
  const grain = creerGrain(graine);
  const pas = MAILLES / COTE_IMAGE;
  const image = new Uint8Array(COTE_IMAGE ** 3);
  for (let n = 0; n < image.length; n += 1) {
    image[n] = Math.round((grain((n % COTE_IMAGE) * pas, (Math.floor(n / COTE_IMAGE) % COTE_IMAGE) * pas, Math.floor(n / COTE_IMAGE ** 2) * pas) * 0.5 + 0.5) * 255);
  }
  return image;
}
