// La membrane d'un neurone, d'après les équations de Hodgkin et Huxley (1952), établies sur l'axone géant du calmar.
// Unités : millivolts, millisecondes, microampères par cm². Calcul pur, sans 3D.
export interface Membrane { readonly v: number; readonly m: number; readonly h: number; readonly n: number }

export const REPOS_MV = -65;
const [G_NA, G_K, G_L] = [120, 36, 0.3]; // mS/cm²
const [E_NA, E_K, E_L] = [50, -77, -54.387]; // mV
const CAPACITE = 1; // µF/cm²
const REFERENCE_C = 6.3; // température des mesures d'origine
const Q10 = 3;

// x / (1 - e^-x), sans division par zéro.
const rapport = (x: number): number => (Math.abs(x) < 1e-6 ? 1 + x / 2 : x / (1 - Math.exp(-x)));
const vitesses = (v: number): Readonly<Record<'m' | 'h' | 'n', readonly [number, number]>> => ({
  m: [rapport((v + 40) / 10), 4 * Math.exp(-(v + 65) / 18)],
  h: [0.07 * Math.exp(-(v + 65) / 20), 1 / (1 + Math.exp(-(v + 35) / 10))],
  n: [0.1 * rapport((v + 55) / 10), 0.125 * Math.exp(-(v + 65) / 80)],
});

export function auRepos(v = REPOS_MV): Membrane {
  const { m, h, n } = vitesses(v);
  const equilibre = ([a, b]: readonly [number, number]): number => a / (a + b);
  return { v, m: equilibre(m), h: equilibre(h), n: equilibre(n) };
}

// Un pas de temps. Les portes suivent leur solution exacte sur le pas : le calcul reste stable.
export function avancer({ v, m, h, n }: Membrane, courant: number, pas: number, temperature: number): Membrane {
  const phi = Q10 ** ((temperature - REFERENCE_C) / 10);
  const taux = vitesses(v);
  const porte = (x: number, [a, b]: readonly [number, number]): number => {
    const but = a / (a + b);
    return but + (x - but) * Math.exp(-pas * phi * (a + b));
  };
  const suivante = { m: porte(m, taux.m), h: porte(h, taux.h), n: porte(n, taux.n) };
  const [gNa, gK] = [G_NA * suivante.m ** 3 * suivante.h, G_K * suivante.n ** 4];
  const total = gNa + gK + G_L;
  const but = (gNa * E_NA + gK * E_K + G_L * E_L + courant) / total;
  return { v: but + (v - but) * Math.exp((-pas * total) / CAPACITE), ...suivante };
}
