// Les fibres : des fils de lumière du centre vers le cortex, parcourus par des ondes. Illustration, pas des mesures.
import {
  AdditiveBlending, BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, Mesh, MeshBasicNodeMaterial, TubeGeometry, Vector3, type Node,
} from 'three/webgpu';
import { attribute, cameraPosition, normalLocal, normalView, positionLocal, positionViewDirection, positionWorld, smoothstep, vec3 } from 'three/tsl';
import type { Contexte } from '@neuromiwa/engine';
import { COULEUR_ONDE, profil } from './lueur';
import { departDuGroupe, GROUPES, PERIODE_FIBRES_S, RETARD_MAX_S, VITESSE_FIBRES } from './ondes';
import type { Proximite } from './penetration';

const FIBRES = 170;
const EVENTAIL = 2.5; // radians, de l'avant à l'arrière
const GONFLEMENT = 0.00011; // le front élargit un peu le fil, pour qu'on le suive des yeux
export const PORTEE_DU_REGARD = 0.055; // dans le tissu, on voit net à quelques centimètres, puis tout se fond

// Hasard reproductible : le décor est le même à chaque visite.
export function creerHasard(graine: number): () => number {
  let etat = graine;
  return () => { etat = (etat * 16807) % 2147483647; return etat / 2147483647; };
}

// Une fibre part du centre et s'ouvre en éventail vers le cortex, comme la couronne rayonnante.
function tracer(proximite: Proximite, hasard: () => number, cote: number): { points: Vector3[]; groupe: number } {
  const place = hasard();
  const angle = (place - 0.5) * EVENTAIL;
  const ecart = 0.15 + hasard() * 1.05;
  const sens = new Vector3(cote * Math.sin(ecart), Math.cos(ecart) * Math.cos(angle), Math.sin(angle)).normalize();
  const depart = new Vector3(cote * (0.017 + 0.007 * hasard()), -0.004 + 0.008 * hasard(), (hasard() - 0.6) * 0.03);
  const points = [depart.clone().add(new Vector3(-cote * 0.008, -0.022, 0.004)), depart];
  const vers = new Vector3(cote * 0.12, 1, 0).normalize();
  let dernier = depart;
  for (let i = 0; i < 40; i += 1) {
    vers.lerp(sens, 0.14).normalize();
    dernier = dernier.clone().addScaledVector(vers, 0.003);
    if (proximite(dernier) > -7) break;
    points.push(dernier);
  }
  // Les fibres voisines font partie du même groupe : elles s'activent ensemble.
  return { points, groupe: Math.floor(place * GROUPES / 2) * 2 + (cote > 0 ? 1 : 0) };
}

// Un tube dont les deux bouts finissent en pointe : aucune coupe nette ne flotte dans le vide.
function filer(points: Vector3[], rayon: number): { positions: number[]; normales: number[]; avances: number[]; index: number[]; longueur: number } {
  const courbe = new CatmullRomCurve3(points);
  const tube = new TubeGeometry(courbe, 22, rayon, 4);
  const normales = Array.from(tube.getAttribute('normal').array);
  const avances = Array.from({ length: normales.length / 3 }, (_, i) => tube.getAttribute('uv').getX(i));
  const positions = Array.from(tube.getAttribute('position').array).map((p, i) => {
    const u = avances[Math.floor(i / 3)] ?? 0;
    return p - (normales[i] ?? 0) * rayon * (1 - Math.min(1, u / 0.3, (1 - u) / 0.15));
  });
  const index = Array.from(tube.index?.array ?? []);
  tube.dispose();
  return { positions, normales, avances, index, longueur: courbe.getLength() };
}

export function creerGeometrie(proximite: Proximite, hasard: () => number): BufferGeometry {
  const tout = { positions: [] as number[], normales: [] as number[], chemins: [] as number[], departs: [] as number[], index: [] as number[] };
  for (let n = 0; n < FIBRES; n += 1) {
    const { points, groupe } = tracer(proximite, hasard, n % 2 ? 1 : -1);
    const fil = filer(points, 0.00006 + 0.00014 * hasard() ** 2);
    const base = tout.positions.length / 3;
    const depart = departDuGroupe(groupe) + RETARD_MAX_S * hasard();
    const versLeCentre = groupe % 3 === 0; // l'information circule dans les deux sens
    tout.positions.push(...fil.positions);
    tout.normales.push(...fil.normales);
    tout.chemins.push(...fil.avances.map((u) => (versLeCentre ? 1 - u : u) * fil.longueur));
    tout.departs.push(...fil.avances.map(() => depart));
    tout.index.push(...fil.index.map((i) => base + i));
  }
  const geometrie = new BufferGeometry();
  geometrie.setAttribute('position', new Float32BufferAttribute(tout.positions, 3));
  geometrie.setAttribute('normal', new Float32BufferAttribute(tout.normales, 3));
  geometrie.setAttribute('chemin', new Float32BufferAttribute(tout.chemins, 1));
  geometrie.setAttribute('depart', new Float32BufferAttribute(tout.departs, 1));
  geometrie.setIndex(tout.index);
  return geometrie;
}

export function creerFibres({ temps, vivant }: Contexte, proximite: Proximite, chair: Node<'bool'>, hasard: () => number): Mesh {
  // Les fils s'ajoutent à l'image et s'effacent avec la distance.
  const matiere = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false });
  const recul = positionWorld.distance(cameraPosition);
  matiere.maskNode = recul.greaterThan(0.009).and(chair); // jamais une fibre collée à l'œil
  // Même calcul que parcours(), dans ondes.ts.
  const course = temps.mul(vivant).sub(attribute<'float'>('depart', 'float')).div(PERIODE_FIBRES_S).fract().mul(PERIODE_FIBRES_S * VITESSE_FIBRES);
  const ecart = attribute<'float'>('chemin', 'float').sub(course);
  const onde = profil(ecart, 0.0025, 0.007);
  const repos = smoothstep(-0.040, -0.028, ecart).mul(smoothstep(-0.018, -0.008, ecart).oneMinus()); // juste après l'onde, la fibre se repose
  matiere.positionNode = positionLocal.add(normalLocal.mul(onde.mul(GONFLEMENT)));
  const coeur = normalView.dot(positionViewDirection).abs();
  const portee = recul.div(PORTEE_DU_REGARD).negate().exp();
  const fil = vec3(0.30, 0.20, 0.155).mul(coeur.mul(0.8).add(0.2)).mul(repos.mul(-0.6).add(1));
  matiere.colorNode = fil.add(COULEUR_ONDE.mul(onde)).mul(portee);
  return new Mesh(creerGeometrie(proximite, hasard), matiere);
}
