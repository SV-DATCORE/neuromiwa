// Toucher un neurone : ses branches sont trop fines pour le doigt. On cherche donc la partie la plus proche du regard. Calcul pur.
import type { Point } from '../cerveau/penetration';

export interface Reperes { readonly places: Float32Array; readonly parties: readonly string[] } // places : x, y, z de chaque repère, en mm

const TOLERANCE = 0.024; // radians, environ la moitié d'un bout de doigt sur l'écran d'un téléphone
const PRIME_AU_CENTRE = 45; // à distance égale, le repère le mieux visé l'emporte

export function viserParmi({ places, parties }: Reperes, origine: Point, sens: Point, distanceMax: number): string | null {
  let [mieux, choix]: [number, string | null] = [Infinity, null];
  for (let i = 0; i < parties.length; i += 1) {
    const [x, y, z] = [(places[i * 3] ?? 0) - origine.x, (places[i * 3 + 1] ?? 0) - origine.y, (places[i * 3 + 2] ?? 0) - origine.z];
    const avance = x * sens.x + y * sens.y + z * sens.z;
    if (avance <= 0 || avance > distanceMax) continue;
    const ecart = Math.hypot(x - sens.x * avance, y - sens.y * avance, z - sens.z * avance) / avance;
    const cout = avance * (1 + ecart * PRIME_AU_CENTRE);
    if (ecart > TOLERANCE || cout >= mieux) continue;
    [mieux, choix] = [cout, parties[i] ?? null];
  }
  return choix;
}
