// L'aspect d'une onde, le même partout : un front net, une traîne qui s'éteint.
import { smoothstep, vec3 } from 'three/tsl';
import type { Node } from 'three/webgpu';

type Reel = Node<'float'>;
export const COULEUR_ONDE = vec3(0.30, 0.85, 1.7);

// « ecart » : distance au front, en mètres, positive devant lui.
export const profil = (ecart: Reel, avant: Reel | number, arriere: Reel | number): Reel =>
  ecart.greaterThan(0).select(smoothstep(0, avant, ecart).oneMinus(), ecart.div(arriere).exp());
