// Déplacements de la caméra : sens, distance et point visé changent ensemble, sans à-coup.
import { Quaternion, type PerspectiveCamera, type Vector3 } from 'three/webgpu';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Cadre } from './contrat';

export interface Pose { readonly cible: Vector3; readonly sens: Vector3; readonly distance: number }
const DUREE_MS = 1400;
const adoucir = (u: number): number => u * u * u * (u * (u * 6 - 15) + 10);
const freiner = (u: number): number => 1 - (1 - u) ** 3; // déjà lancé au départ, il ralentit jusqu'à l'arrivée

// Pose à l'avancement u (0 au départ, 1 à l'arrivée). La distance suit une progression régulière à l'œil.
export function poseEntre(depart: Pose, fin: Pose, avance: number, lance = false): Pose {
  const borne = Math.min(1, Math.max(0, avance));
  const u = lance ? freiner(borne) : adoucir(borne);
  const rotation = new Quaternion().slerp(new Quaternion().setFromUnitVectors(depart.sens, fin.sens), u);
  return {
    cible: depart.cible.clone().lerp(fin.cible, u),
    sens: depart.sens.clone().applyQuaternion(rotation),
    distance: depart.distance * (fin.distance / depart.distance) ** u,
  };
}

export interface Vol {
  readonly aller: (cadre: Cadre, immediat: boolean, lance?: boolean) => void; // lancé : la caméra bouge déjà quand le trajet commence
  readonly enCours: () => boolean;
  readonly arreter: () => void;
  readonly avancer: (maintenantMs: number) => void;
}

export function creerVol(camera: PerspectiveCamera, controles: OrbitControls): Vol {
  let trajet: { depart: Pose; fin: Pose; duree: number; lance: boolean; debut: number | null } | null = null;
  const poser = ({ cible, sens, distance }: Pose): void => {
    controles.target.copy(cible);
    camera.position.copy(cible).addScaledVector(sens, distance);
  };
  return {
    aller: ({ cible, sens, distance, duree = DUREE_MS }, immediat, lance = false) => {
      const ecart = camera.position.clone().sub(controles.target);
      const depart: Pose = { cible: controles.target.clone(), sens: ecart.clone().normalize(), distance: ecart.length() };
      const fin: Pose = { cible: cible?.clone() ?? depart.cible, sens: (sens?.clone() ?? depart.sens).normalize(), distance: distance ?? depart.distance };
      trajet = immediat ? null : { depart, fin, duree, lance, debut: null };
      if (immediat) poser(fin);
    },
    enCours: () => trajet !== null,
    arreter: () => { trajet = null; },
    avancer: (maintenantMs) => {
      if (!trajet) return;
      const debut = trajet.debut ?? maintenantMs;
      const avance = (maintenantMs - debut) / trajet.duree;
      poser(poseEntre(trajet.depart, trajet.fin, avance, trajet.lance));
      trajet = avance >= 1 ? null : { ...trajet, debut };
    },
  };
}
