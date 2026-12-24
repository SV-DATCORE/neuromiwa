// La face « machine » du Miroir : le réseau de points et de liens, parcouru par les mêmes ondes que le cerveau. Illustration.
import {
  AdditiveBlending, BufferGeometry, Float32BufferAttribute, Group, InstancedBufferAttribute, LineBasicNodeMaterial, LineSegments, Sprite, SpriteNodeMaterial, type Node,
} from 'three/webgpu';
import { cameraPosition, instancedBufferAttribute, mix, positionWorld, smoothstep, uv, vec3 } from 'three/tsl';
import { creerHasard } from './fibres';
import { COULEUR_ONDE } from './lueur';
import type { Proximite } from './penetration';
import { tisser } from './reseau';

type Reel = Node<'float'>;
type Vecteur = Node<'vec3'>;
export interface Machine { readonly groupe: Group; readonly liberer: () => void }
interface Outils {
  readonly onde: (place: Vecteur) => Reel; // force de l'onde à cet endroit
  readonly cote: Node<'bool'>; // vrai du côté machine du miroir
  readonly immersion: Reel;
}
const TAILLE_MAX = 0.04; // vu de près, un point ne remplit jamais l'écran (taille / distance)
const PORTEE = 0.07; // dans le réseau, on voit net à quelques centimètres

export function creerMachine(proximite: Proximite, { onde, cote, immersion }: Outils): Machine {
  const { noeuds, liens } = tisser(proximite, creerHasard(20261223));
  // De dehors, la moitié qui fait face domine. De dedans, tout s'efface avec la distance.
  const presence = (place: Vecteur): Reel => {
    const vers = cameraPosition.sub(place);
    const deFace = smoothstep(-0.5, 0.7, place.normalize().dot(vers.normalize())).mul(0.85).add(0.15);
    const loin = vers.length();
    return mix(deFace, loin.div(PORTEE).negate().exp().mul(1.6), immersion).mul(smoothstep(0.010, 0.030, loin)); // jamais un point collé à l'œil
  };
  const commun = { transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false } as const;

  const places = Float32Array.from(noeuds.flatMap((p) => [p.x, p.y, p.z]));
  const place = instancedBufferAttribute<'vec3'>(new InstancedBufferAttribute(places, 3));
  const matierePoints = new SpriteNodeMaterial(commun);
  const eclat = onde(place);
  matierePoints.positionNode = place;
  matierePoints.scaleNode = eclat.mul(0.0016).add(0.0021).min(cameraPosition.distance(place).mul(TAILLE_MAX));
  matierePoints.colorNode = vec3(0.16, 0.52, 0.86).add(COULEUR_ONDE.mul(eclat).mul(1.4)).mul(presence(place));
  matierePoints.opacityNode = smoothstep(0.18, 0.5, uv().sub(0.5).length()).oneMinus();
  matierePoints.maskNode = cote;
  const points = new Sprite(matierePoints);
  points.count = noeuds.length;
  points.frustumCulled = false;

  const fils = new BufferGeometry();
  fils.setAttribute('position', new Float32BufferAttribute(liens.flatMap(([a, b]) => [a, b].flatMap((i) => { const p = noeuds[i]; return p ? [p.x, p.y, p.z] : []; })), 3));
  const matiereFils = new LineBasicNodeMaterial(commun);
  matiereFils.colorNode = vec3(0.035, 0.13, 0.22).add(COULEUR_ONDE.mul(onde(positionWorld)).mul(0.8)).mul(presence(positionWorld));
  matiereFils.maskNode = cote;

  const groupe = new Group();
  groupe.add(new LineSegments(fils, matiereFils), points);
  return { groupe, liberer: () => { groupe.removeFromParent(); fils.dispose(); matiereFils.dispose(); matierePoints.dispose(); } };
}
