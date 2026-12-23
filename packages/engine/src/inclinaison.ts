// Quand le téléphone bouge, le cerveau bouge. On lit la direction du haut (la gravité), connue même sans gyroscope.
// Tourner sur soi, téléphone droit, ne se voit pas ainsi : c'est la limite d'un appareil sans gyroscope.
export interface Inclinaison { readonly x: number; readonly y: number } // de -1 à 1 ; x : vers la droite, y : vers le haut
interface Haut { readonly x: number; readonly y: number; readonly z: number }

export const NEUTRE: Inclinaison = { x: 0, y: 0 };
const RADIAN = Math.PI / 180;
const PLEINE = 24 * RADIAN; // inclinaison du téléphone qui donne tout l'effet
const TREMBLEMENT = 0.04; // en dessous, la main ne fait que trembler
const RECENTRAGE_MS = 8000; // le visiteur change de position : le repère le suit lentement
const DOUCEUR_S = 0.18;

// Direction du haut dans le repère de l'écran : x à droite, y en haut, z vers le visiteur. Sans saut, même téléphone droit.
export function haut(beta: number, gamma: number, angleEcran: number): Haut {
  const [b, g, a] = [beta * RADIAN, gamma * RADIAN, angleEcran * RADIAN];
  const [x, y] = [-Math.cos(b) * Math.sin(g), Math.sin(b)];
  return { x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a), z: Math.cos(b) * Math.cos(g) };
}

const enTour = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));
const doser = (angle: number): number => {
  const part = Math.min(1, Math.abs(angle) / PLEINE);
  return part <= TREMBLEMENT ? 0 : Math.sign(angle) * (part - TREMBLEMENT) / (1 - TREMBLEMENT);
};

// Mesure l'écart avec la position où le visiteur tient son téléphone.
export function creerRepere(): (vers: Haut, maintenantMs: number) => Inclinaison {
  let repere: { cote: number; bascule: number; quand: number } | null = null;
  return ({ x, y, z }, quand) => {
    const cote = Math.asin(Math.min(1, Math.max(-1, x)));
    const bascule = Math.atan2(z, y); // 0 : téléphone droit, 90° : à plat
    const avant = repere ?? { cote, bascule, quand };
    const [dc, db] = [cote - avant.cote, enTour(bascule - avant.bascule)];
    const suivi = 1 - Math.exp(-Math.max(0, quand - avant.quand) / RECENTRAGE_MS);
    repere = { cote: avant.cote + dc * suivi, bascule: avant.bascule + db * suivi, quand };
    return { x: doser(dc), y: doser(-db) + 0 };
  };
}

// Rapproche la valeur actuelle de la valeur visée, au même rythme quel que soit le nombre d'images par seconde.
export function glisser(actuelle: Inclinaison, visee: Inclinaison, dureeS: number): Inclinaison {
  const part = 1 - Math.exp(-dureeS / DOUCEUR_S);
  return { x: actuelle.x + (visee.x - actuelle.x) * part, y: actuelle.y + (visee.y - actuelle.y) * part };
}

export function ecouterInclinaison(surMesure: (inclinaison: Inclinaison) => void): () => void {
  const lire = creerRepere();
  const surOrientation = (e: DeviceOrientationEvent): void => {
    if (e.beta === null || e.gamma === null) return; // appareil sans capteur : rien ne se passe
    surMesure(lire(haut(e.beta, e.gamma, screen.orientation?.angle ?? 0), e.timeStamp));
  };
  window.addEventListener('deviceorientation', surOrientation);
  return () => { window.removeEventListener('deviceorientation', surOrientation); };
}

// Sur iPhone, l'autorisation se demande au moment où le visiteur touche le bouton. Ailleurs, elle n'existe pas.
export async function demanderInclinaison(): Promise<boolean> {
  const type = (globalThis as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
  if (!type) return false;
  if (!type.requestPermission) return true;
  try { return await type.requestPermission() === 'granted'; } catch { return false; } // refus ou demande sans geste : même effet pour le visiteur
}
