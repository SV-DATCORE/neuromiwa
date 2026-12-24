// Autour du neurone : le tissu, d'autres neurones et des poussières. Le fond dit toujours que l'on est dans le cerveau.
import {
  AdditiveBlending, Group, InstancedBufferAttribute, Mesh, Sprite, SpriteNodeMaterial, Vector3, type Node, type Texture,
} from 'three/webgpu';
import {
  cameraPosition, equirectUV, float, instancedBufferAttribute, modelWorldMatrix, positionWorldDirection, screenUV, sin, smoothstep, texture, uniform, uv, varying, vec3, vec4,
} from 'three/tsl';
import type { Contexte } from '@neuromiwa/engine';
import { creerHasard } from '../cerveau/fibres';
import { COULEUR_ONDE, profil } from '../cerveau/lueur';
import { chargerPanorama, lireTissu, rendrePanorama } from '../panorama';
import { creerMatiere, type Milieu } from './matiere';
import { CHEMIN_MAX_MM } from './signaux';

const RAYON_HALO_MM = 0.075;
const GRAINS = 130;
const VOISINS = { mobile: 7, bureau: 16 } as const;
const OMBRE_DU_FOND = 0.42; // le neurone se détache du tissu
export interface Decor {
  readonly milieu: Milieu;
  readonly cote: Milieu['cote'];
  readonly couper: (part: number) => void;
  readonly part: () => number;
  readonly peupler: (voisin: Mesh) => number; // rend le nombre de copies
  readonly vivre: Group;
  readonly liberer: () => void;
}

function creerGrains({ temps, vivant }: Contexte, cote: Milieu['cote'], hasard: () => number): Sprite {
  const places = Float32Array.from(Array.from({ length: GRAINS }, () =>
    new Vector3(hasard() - 0.5, hasard() - 0.5, hasard() - 0.5).normalize().multiplyScalar(0.03 + 0.5 * hasard()).toArray()).flat());
  const place = instancedBufferAttribute<'vec3'>(new InstancedBufferAttribute(places, 3));
  const matiere = new SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false });
  matiere.positionNode = place.add(vec3(sin(temps.mul(0.23).add(place.y.mul(60))), sin(temps.mul(0.19).add(place.x.mul(50))), sin(temps.mul(0.21).add(place.z.mul(55)))).mul(0.012).mul(vivant));
  matiere.scaleNode = float(0.0016).add(sin(place.x.mul(900)).mul(0.0007)).min(cameraPosition.distance(place).mul(0.02)); // jamais une tache collée à l'œil
  matiere.colorNode = vec3(0.95, 0.68, 0.6);
  matiere.opacityNode = smoothstep(0.05, 0.5, uv().sub(0.5).length()).oneMinus().mul(0.3);
  matiere.maskNode = cote;
  const grains = new Sprite(matiere);
  grains.count = GRAINS;
  grains.frustumCulled = false;
  return grains;
}

// La lueur du corps cellulaire quand l'impulsion part.
function creerHalo(eclat: Node<'float'>, cote: Milieu['cote']): Sprite {
  const matiere = new SpriteNodeMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending, fog: false });
  matiere.scaleNode = float(RAYON_HALO_MM * 2);
  matiere.colorNode = COULEUR_ONDE;
  matiere.opacityNode = uv().sub(0.5).length().mul(2).oneMinus().max(0).pow(2.4).mul(eclat).mul(0.34).mul(cameraPosition.length().sub(0.03).div(0.17).clamp(0, 1)); // de près, la membrane suffit
  matiere.maskNode = cote;
  return new Sprite(matiere);
}

export async function creerDecor(contexte: Contexte, eclat: Node<'float'>): Promise<Decor> {
  const { scene, niveau, adresse, temps, vivant } = contexte;
  const finesse = niveau === 'mobile' ? '2k' : '4k';
  const [tissu, circuits] = await Promise.all(['tissu', 'machine'].map((nom) => chargerPanorama(adresse(`../cerveau-v2/${nom}-${finesse}.webp`)))) as [Texture, Texture];
  const coupe = uniform(1);
  const cote = screenUV.x.lessThan(coupe);
  const lire = lireTissu(tissu);
  const milieu: Milieu = { fond: (direction) => lire(direction).mul(OMBRE_DU_FOND), portee: uniform(0.4), cote };
  scene.backgroundNode = cote.select(milieu.fond(positionWorldDirection), texture(circuits, equirectUV(positionWorldDirection)).rgb);

  const hasard = creerHasard(20261223);
  const vivre = new Group();
  const grains = creerGrains(contexte, cote, hasard);
  const halo = creerHalo(eclat, cote);
  vivre.add(grains, halo);
  scene.add(vivre);
  // Une onde lente passe dans chaque voisin, à son propre moment.
  const moment = varying(modelWorldMatrix.mul(vec4(0, 0, 0, 1)).x.mul(31.7).fract());
  const front = temps.mul(0.13).add(moment).fract().mul(1.9).sub(0.1);
  const matiereVoisin = creerMatiere({ couleur: '#b9786f', eclat: profil(uv().x.mul(CHEMIN_MAX_MM).sub(front), 0.05, 0.12).mul(vivant).mul(0.55), presence: float(0.72), ecarte: true }, contexte, milieu);
  return {
    milieu, cote, vivre,
    part: () => coupe.value,
    couper: (part) => { coupe.value = part; },
    peupler: (voisin) => {
      const nombre = VOISINS[niveau];
      Array.from({ length: nombre }, (_, i) => {
        const copie = new Mesh(voisin.geometry, matiereVoisin);
        const tour = (i / nombre) * Math.PI * 2 + hasard() * 0.5;
        const recul = 0.45 + 0.75 * hasard();
        copie.scale.copy(voisin.getWorldScale(new Vector3()));
        copie.position.copy(voisin.getWorldPosition(new Vector3()));
        const porteur = new Group().add(copie);
        porteur.position.set(Math.cos(tour) * recul, (hasard() - 0.5) * 0.7, Math.sin(tour) * recul);
        porteur.rotation.set((hasard() - 0.5) * 0.3, hasard() * Math.PI * 2, (hasard() - 0.5) * 0.3); // la grande dendrite reste vers le haut, comme dans le cortex
        vivre.add(porteur);
        return copie;
      });
      return nombre;
    },
    liberer: () => {
      scene.backgroundNode = null;
      vivre.removeFromParent();
      [tissu, circuits].forEach(rendrePanorama);
      [grains.material, halo.material, matiereVoisin].flat().forEach((x) => { x.dispose(); });
    },
  };
}
