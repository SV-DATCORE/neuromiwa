// Où est le visiteur par rapport au cerveau ? Calculs purs, sans 3D, testés dans penetration.test.mjs.
const MM = 1000;
const DEBUT_OUVERTURE_MM = 34; // à cette distance de la surface, le cortex commence à s'ouvrir
const RAYON_OUVERTURE_MM = 15;
export const PROFONDEUR_DU_TROU_MM = -2.5; // tolérance : la carte de distance a un pas de 4 mm

const lisse = (a, b, x) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

export function decoderProximite({ forme, pas_mm: pas, origine_mm: origine, distances_mm: donnees }) {
  const valeurs = Int8Array.from(atob(donnees), (c) => c.charCodeAt(0));
  if (valeurs.length !== forme[0] * forme[1] * forme[2]) throw new Error('Carte de proximité incomplète');
  return { valeurs, forme, pas, origine };
}

// Rend une fonction : position dans la scène (mètres) -> distance à la surface en mm, négative dans le cerveau.
export function lireProximite({ valeurs, forme, pas, origine }) {
  const [, ny, nz] = forme;
  const lire = (i, j, k) => valeurs[(i * ny + j) * nz + k];
  return ({ x, y, z }) => {
    const p = [x * MM, -z * MM, y * MM]; // la scène a Y vers le haut, l'IRM a Z vers le haut
    const q = p.map((v, a) => Math.min(forme[a] - 1.001, Math.max(0, (v - origine[a]) / pas)));
    const [i, j, k] = q.map(Math.floor);
    const [u, v, w] = [q[0] - i, q[1] - j, q[2] - k];
    const melange = (a, b, t) => a + (b - a) * t;
    const face = (n) => melange(melange(lire(n, j, k), lire(n, j, k + 1), w), melange(lire(n, j + 1, k), lire(n, j + 1, k + 1), w), v);
    const horsGrille = Math.hypot(...p.map((c, a) => c - (origine[a] + q[a] * pas)));
    return melange(face(i), face(i + 1), u) + horsGrille;
  };
}

// Rayon, en mètres, de la bulle qui écarte le tissu autour du visiteur. Le trou naît sur la surface puis s'élargit.
export function rayonOuverture(distanceMm) {
  if (distanceMm >= DEBUT_OUVERTURE_MM) return 0;
  return (Math.max(0, distanceMm) + RAYON_OUVERTURE_MM * lisse(DEBUT_OUVERTURE_MM, 4, distanceMm)) / MM;
}

// 0 : dans le crâne, 1 : entouré de tissu.
export const immersion = (distanceMm) => lisse(6, -8, distanceMm);

// Assez profond, plus aucun regard ne ressort de la bulle : le cortex n'a plus besoin d'être dessiné.
export const auFond = (distanceMm) => distanceMm + RAYON_OUVERTURE_MM <= -PROFONDEUR_DU_TROU_MM;

// Phrase qui dit au visiteur où il se trouve.
export function lieu(distanceMm) {
  if (distanceMm > DEBUT_OUVERTURE_MM) return 'Dans le crâne, face au cerveau';
  if (distanceMm > 0) return 'Le cortex s’ouvre devant vous';
  if (distanceMm > -8) return 'Dans le cortex';
  return 'Au cœur du cerveau';
}
