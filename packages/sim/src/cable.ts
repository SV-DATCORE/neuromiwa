// L'impulsion le long d'un axone : la même membrane, répétée de proche en proche. Sert à vérifier la simulation contre la vitesse publiée.
import { auRepos, avancer, type Membrane } from './membrane';

export interface Axone { readonly rayonCm: number; readonly resistanceOhmCm: number; readonly temperature: number }
// Hodgkin et Huxley, 1952 : axone 17 du calmar.
export const AXONE_DU_CALMAR: Axone = { rayonCm: 0.0238, resistanceOhmCm: 35.4, temperature: 18.5 };

const PAS_MS = 0.001;
const MAILLE_CM = 0.05;
const MAILLES = 160;
const COURANT = 400;
const DUREE_COURANT_MS = 0.2;
const DUREE_MS = 8;

// Vitesse en mètres par seconde, entre deux points éloignés des bouts.
export function vitesseImpulsion({ rayonCm, resistanceOhmCm, temperature }: Axone): number {
  const diffusion = (rayonCm / (2 * resistanceOhmCm * MAILLE_CM ** 2)) * 1e3; // mS/cm² entre deux mailles
  let ligne: readonly Membrane[] = Array.from({ length: MAILLES }, () => auRepos());
  const [depart, arrivee] = [Math.round(MAILLES * 0.4), Math.round(MAILLES * 0.8)];
  let passage = 0;
  for (let t = 0; t < DUREE_MS; t += PAS_MS) {
    const avant = ligne;
    ligne = avant.map((c, i) => {
      const voisins = (avant[i - 1]?.v ?? c.v) + (avant[i + 1]?.v ?? c.v) - 2 * c.v;
      return avancer(c, diffusion * voisins + (i < 3 && t < DUREE_COURANT_MS ? COURANT : 0), PAS_MS, temperature);
    });
    if (!passage && (ligne[depart]?.v ?? 0) > -20) passage = t;
    if ((ligne[arrivee]?.v ?? -99) > -20) return ((arrivee - depart) * MAILLE_CM * 10) / (t - passage);
  }
  return 0;
}
