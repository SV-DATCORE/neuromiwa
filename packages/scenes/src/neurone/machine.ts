// La face « machine » : un neurone artificiel. Chaque entrée est multipliée par son poids, tout est additionné, une seule valeur sort. Illustration.
import { BufferGeometry, Float32BufferAttribute, IcosahedronGeometry, LineCurve3, Mesh, MeshBasicNodeMaterial, TubeGeometry, Vector3, type Node } from 'three/webgpu';
import { attribute, float, normalView, positionViewDirection, smoothstep, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Contexte } from '@neuromiwa/engine';
import { COULEUR_ONDE } from '../cerveau/lueur';

type Reel = Node<'float'>;
const CYCLE_S = 3.2; // toutes les entrées partent ensemble, puis la sortie : un calcul, pas une impulsion
const POIDS = [0.9, 0.35, 0.65, 0.2, 1, 0.5, 0.75, 0.3] as const;
const RAYON_SOMME = 0.013;
const RAYON_NOEUD = 0.0052;
export const SORTIE = new Vector3(-0.02, -0.1, -0.015);
export const PIECES_MACHINE = { entrees: POIDS.length, lien: 0.0019 } as const;

// Les entrées, réparties au-dessus et autour de la somme.
export const placeEntree = (rang: number): Vector3 => {
  const hauteur = 0.95 - (rang / (POIDS.length - 1)) * 1.15;
  const tour = rang * 2.4;
  const large = Math.sqrt(1 - Math.min(1, hauteur * hauteur));
  return new Vector3(Math.cos(tour) * large, hauteur, Math.sin(tour) * large).multiplyScalar(0.068 + 0.014 * (rang % 3));
};

// « u » : place sur le trajet, de 0 au départ à 1 à l'arrivée. « role » : 0 une entrée, 1 la somme, 2 la sortie.
function marquer(forme: BufferGeometry, u: (rang: number) => number, poids: number, role: number): BufferGeometry {
  const nombre = forme.getAttribute('position').count;
  forme.setAttribute('trajet', new Float32BufferAttribute(Array.from({ length: nombre }, (_, i) => [u(i), poids, role]).flat(), 3));
  return forme;
}
function lien(a: Vector3, b: Vector3, poids: number, role: number): BufferGeometry {
  const [longs, cotes] = [24, 7];
  const forme = new TubeGeometry(new LineCurve3(a, b), longs, PIECES_MACHINE.lien * (0.22 + 0.78 * poids), cotes);
  return marquer(forme.toNonIndexed(), () => 0, poids, role);
}

export function creerMachine({ temps, vivant }: Contexte, cote: Node<'bool'>): { readonly forme: Mesh; readonly liberer: () => void } {
  const centre = new Vector3();
  const boule = (place: Vector3, rayon: number, u: number, poids: number, role: number): BufferGeometry =>
    marquer(new IcosahedronGeometry(rayon, 3).translate(place.x, place.y, place.z), () => u, poids, role);
  const tubes = POIDS.map((p, i) => ({ de: placeEntree(i), a: centre, poids: p, role: 0 })).concat({ de: centre, a: SORTIE, poids: 1, role: 2 });
  const morceaux = [
    ...tubes.map(({ de, a, poids, role }) => {
      const forme = lien(de, a, poids, role);
      const [place, trajet, axe] = [forme.getAttribute('position'), forme.getAttribute('trajet'), a.clone().sub(de)];
      const point = new Vector3();
      for (let i = 0; i < place.count; i += 1) trajet.setX(i, point.fromBufferAttribute(place, i).sub(de).dot(axe) / axe.lengthSq());
      return forme;
    }),
    ...POIDS.map((p, i) => boule(placeEntree(i), RAYON_NOEUD, 0, p, 0)),
    boule(centre, RAYON_SOMME, 0, 1, 1), boule(SORTIE, RAYON_NOEUD * 1.4, 1, 1, 2),
  ];
  const geometrie = mergeGeometries(morceaux);
  morceaux.forEach((m) => { m.dispose(); });

  const trajet = attribute<'vec3'>('trajet', 'vec3');
  const phase = temps.div(CYCLE_S).fract();
  const cloche = (x: Reel, large: number): Reel => x.div(large).mul(x.div(large)).negate().exp();
  const role = (n: number): Reel => trajet.z.sub(n).abs().lessThan(0.5).select(float(1), float(0));
  const entrees = cloche(trajet.x.sub(phase.div(0.42)), 0.1).mul(trajet.y.mul(0.85).add(0.15)).mul(role(0));
  const somme = smoothstep(0.36, 0.46, phase).mul(smoothstep(0.5, 0.66, phase).oneMinus()).mul(role(1));
  const sortie = cloche(trajet.x.sub(phase.sub(0.52).div(0.3)), 0.12).mul(smoothstep(0.48, 0.54, phase)).mul(role(2));
  const eclat = entrees.add(somme).add(sortie).mul(vivant);

  const matiere = new MeshBasicNodeMaterial({ fog: false });
  const bord = normalView.dot(positionViewDirection).abs().oneMinus();
  const relief = normalView.dot(vec3(-0.48, 0.62, 0.62)).mul(0.5).add(0.5);
  // Des bagues régulières : ici, l'information est découpée en pas, jamais continue.
  const bagues = smoothstep(0.32, 0.4, trajet.x.mul(26).fract().sub(0.5).abs()).mul(role(1).oneMinus()).mul(trajet.x.mul(trajet.x.oneMinus()).greaterThan(0.004).select(float(1), float(0)));
  matiere.colorNode = vec3(0.03, 0.13, 0.26).mul(relief.pow(1.6).add(0.12)).mul(trajet.y.mul(0.9).add(0.5)).add(vec3(0.12, 0.46, 0.8).mul(bord.pow(3)).mul(0.6)).add(vec3(0.04, 0.2, 0.32).mul(bagues)).add(COULEUR_ONDE.mul(eclat));
  matiere.maskNode = cote;
  const forme = new Mesh(geometrie, matiere);
  forme.visible = false; // miroir fermé : la face machine ne coûte rien
  return { forme, liberer: () => { geometrie.dispose(); matiere.dispose(); } };
}
