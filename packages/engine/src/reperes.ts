// Où se trouve un élément de la scène sur l'image, pour que la page pose une icône dessus.
import type { PerspectiveCamera, Vector3 } from 'three/webgpu';
import type { Face } from './contrat';

export interface Demande { readonly id: string; readonly face: Face }
export interface Place { readonly x: number; readonly y: number } // en part de l'image, depuis son coin haut gauche

// null : l'élément est inconnu, ou derrière la caméra.
export function projeter(lieu: Vector3 | null, camera: PerspectiveCamera): Place | null {
  if (!lieu) return null;
  const vu = lieu.clone().project(camera);
  return Math.abs(vu.z) > 1 ? null : { x: vu.x / 2 + 0.5, y: 0.5 - vu.y / 2 };
}
