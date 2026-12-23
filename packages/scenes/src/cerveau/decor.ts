// Le décor vivant : intérieur du crâne, bulle d'ouverture dans le cortex, tissu, liquide. Le fond dit toujours où l'on est.
import {
  AdditiveBlending, Data3DTexture, EquirectangularReflectionMapping, InstancedBufferAttribute, LinearFilter, RedFormat, RepeatWrapping, Sprite,
  SpriteNodeMaterial, SRGBColorSpace, TextureLoader, UnsignedByteType, Vector3, Vector4, type Mesh, type Node, type Texture, type UniformNode,
} from 'three/webgpu';
import {
  cameraPosition, equirectUV, float, fog, instancedBufferAttribute, int, mix, positionWorld, positionWorldDirection, screenUV, sin, smoothstep, texture, texture3D,
  uniform, uv, vec2, vec3,
} from 'three/tsl';
import type { Contexte } from '@neuromiwa/engine';
import { creerFibres, creerHasard, PORTEE_DU_REGARD } from './fibres';
import { profil } from './lueur';
import { creerMachine } from './machine';
import { ONDES_SURFACE, type OndeSurface } from './ondes';
import { lireProximite, PROFONDEUR_DU_TROU_MM, type Carte } from './penetration';

export const LUMIERE_DU_DECOR = 0.55;
const BATTEMENTS_PAR_S = 1.1;
const GRAINS = 260;
const LARGEUR_BORD = 0.0035;
const TOUR_DU_TISSU = 0.43; // tourne le panorama : ses plus beaux faisceaux sont devant quand on entre

type Reel = Node<'float'>;
type Vecteur = Node<'vec3'>;
type Reglage = UniformNode<'float', number>;
export interface Reglages { readonly rayon: Reglage; readonly immersion: Reglage; readonly brume: Reglage }
export interface Decor {
  readonly reglages: Reglages;
  readonly visible: Node<'bool'>;
  readonly devant: Node<'bool'>;
  readonly chairDuBord: (couleur: Vecteur) => Vecteur;
  readonly lueurDuBord: Vecteur;
  readonly ondes: { readonly force: (place: Vecteur) => Reel; readonly placer: (ondes: readonly OndeSurface[]) => void };
  readonly chair: Node<'bool'>; // vrai du côté cerveau du miroir
  readonly part: () => number;
  readonly couper: (part: number) => void; // part de l'écran donnée au cerveau, de la gauche vers la droite
  readonly fibres: Mesh;
  readonly grains: Sprite;
  readonly liberer: () => void;
}

async function chargerPanorama(adresse: string): Promise<Texture> {
  const image = await new TextureLoader().loadAsync(adresse);
  // Sans mipmaps, sinon une couture apparaît à l'arrière du panorama.
  return Object.assign(image, { colorSpace: SRGBColorSpace, mapping: EquirectangularReflectionMapping, wrapS: RepeatWrapping, generateMipmaps: false, minFilter: LinearFilter });
}

// Battement de cœur : deux petites poussées de lumière, puis un repos.
function battement({ temps, vivant }: Contexte): Reel {
  const phase = temps.mul(BATTEMENTS_PAR_S).fract();
  const coup = (debut: number): Reel => smoothstep(debut, debut + 0.06, phase).mul(smoothstep(debut + 0.3, debut + 0.06, phase));
  return coup(0).add(coup(0.24).mul(0.6)).mul(vivant);
}

// Les ondes lentes du cortex : un anneau irrégulier qui s'élargit en suivant les plis.
function creerOndes({ vivant }: Contexte): Decor['ondes'] {
  const places = Array.from({ length: ONDES_SURFACE }, () => uniform(new Vector4())); // source et rayon
  const forces = Array.from({ length: ONDES_SURFACE }, () => uniform(0));
  return {
    force: (ou) => {
      const relief = sin(ou.x.mul(170).add(sin(ou.y.mul(130)))).add(sin(ou.z.mul(150).add(ou.y.mul(90)))).mul(0.0022);
      const anneaux = places.map((p, i) => profil(ou.distance(p.xyz).add(relief).sub(p.w), 0.004, 0.009).mul(forces[i] ?? 0));
      return anneaux.reduce<Reel>((total, a) => total.add(a), float(0)).mul(vivant);
    },
    placer: (ondes) => { ondes.forEach(({ source, rayon, force }, i) => {
      places[i]?.value.set(source.x, source.y, source.z, rayon);
      const reglage = forces[i];
      if (reglage) reglage.value = force;
    }); },
  };
}

// Poussières du liquide, puis du tissu : elles donnent la profondeur quand on avance.
function creerGrains({ temps, vivant }: Contexte, reglages: Reglages, chair: Node<'bool'>, hasard: () => number): Sprite {
  const places = Float32Array.from(Array.from({ length: GRAINS }, () =>
    new Vector3(hasard() - 0.5, hasard() - 0.5, hasard() - 0.5).normalize().multiplyScalar(0.03 + 0.25 * hasard() ** 0.8).toArray()).flat());
  const place = instancedBufferAttribute<'vec3'>(new InstancedBufferAttribute(places, 3));
  const matiere = new SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending });
  const derive = vec3(sin(temps.mul(0.21).add(place.y.mul(90))), sin(temps.mul(0.17).add(place.x.mul(80))), sin(temps.mul(0.19).add(place.z.mul(70)))).mul(0.004).mul(vivant);
  matiere.positionNode = place.add(derive);
  matiere.scaleNode = float(0.0011).add(sin(place.x.mul(4000)).mul(0.0005));
  matiere.colorNode = mix(vec3(1, 0.62, 0.48), vec3(0.62, 0.80, 1), reglages.immersion);
  matiere.opacityNode = smoothstep(0.5, 0.05, uv().sub(0.5).length()).mul(0.32);
  matiere.maskNode = chair;
  const grains = new Sprite(matiere);
  grains.count = GRAINS;
  grains.frustumCulled = false;
  return grains;
}

// La carte de distance, lisible par la carte graphique : distance en mm au point donné, négative dans le cerveau.
function creerSonde({ valeurs, forme: [nx, ny, nz], pas, origine }: Carte): { image: Data3DTexture; lire: (p: Vecteur) => Reel } {
  const image = new Data3DTexture(Uint8Array.from(valeurs, (v) => v + 128), nz, ny, nx);
  Object.assign(image, { format: RedFormat, type: UnsignedByteType, minFilter: LinearFilter, magFilter: LinearFilter, unpackAlignment: 1, needsUpdate: true });
  const rang = (coordonnee: Reel, axe: 0 | 1 | 2, taille: number): Reel => coordonnee.mul(1000).sub(origine[axe]).div(pas).add(0.5).div(taille);
  return { image, lire: (p) => texture3D(image, vec3(rang(p.y, 2, nz), rang(p.z.negate(), 1, ny), rang(p.x, 0, nx))).level(int(0)).r.mul(255).sub(128) };
}

export async function creerDecor(contexte: Contexte, carte: Carte): Promise<Decor> {
  const { scene, niveau, adresse } = contexte;
  const finesse = niveau === 'mobile' ? '2k' : '4k';
  const [cavite, tissu, circuits] = await Promise.all(['cavite', 'tissu', 'machine'].map((nom) => chargerPanorama(adresse(`${nom}-${finesse}.webp`))));
  if (!cavite || !tissu || !circuits) throw new Error('Décor incomplet');
  const coupe = uniform(1);
  const chair = screenUV.x.lessThan(coupe);
  const reglages: Reglages = { rayon: uniform(0), immersion: uniform(0), brume: uniform(1) };
  const versLeFond = (direction: Vecteur): Vecteur => texture(tissu, equirectUV(direction).add(vec2(TOUR_DU_TISSU, 0))).rgb.mul(1.3);

  // Où mène un regard au bout de la bulle ? Négatif : il est passé par le trou, on voit le tissu. Positif : on voit encore le crâne.
  const sonde = creerSonde(carte);
  const auBoutDeLaBulle = (direction: Vecteur): Reel => sonde.lire(cameraPosition.add(direction.mul(reglages.rayon)));
  const ouvert = reglages.rayon.greaterThan(0);

  const crane = texture(cavite, equirectUV(positionWorldDirection)).rgb.mul(battement(contexte).mul(0.16).add(0.86));
  const parLeTrou = ouvert.select(smoothstep(0.5, -1.5, auBoutDeLaBulle(positionWorldDirection)), 0);
  const corps = mix(crane, versLeFond(positionWorldDirection), reglages.immersion.max(parLeTrou));
  scene.backgroundNode = chair.select(corps, texture(circuits, equirectUV(positionWorldDirection)).rgb);
  scene.environment = cavite;
  scene.environmentIntensity = LUMIERE_DU_DECOR;

  // L'épaisseur du tissu : les structures se fondent dans le milieu avec la distance.
  const regard = positionWorld.sub(cameraPosition).normalize();
  const eloignement = positionWorld.distance(cameraPosition);
  scene.fogNode = fog(versLeFond(regard), float(1).sub(eloignement.sub(0.012).max(0).div(PORTEE_DU_REGARD).negate().exp()).mul(reglages.brume).mul(0.92));

  // La bulle : tout tissu plus proche que le rayon disparaît, avec un bord irrégulier et humide.
  const grain = sin(positionWorld.x.mul(1500).add(sin(positionWorld.y.mul(900)))).mul(sin(positionWorld.z.mul(1300).add(positionWorld.y.mul(700))));
  const auBord = eloignement.sub(reglages.rayon).sub(grain.mul(0.0005));
  const visible = ouvert.not().or(auBord.greaterThan(0));
  // Un regard qui passe par le trou est déjà dans le tissu : les plis situés derrière ne doivent pas réapparaître.
  const devant = visible.and(ouvert.not().or(auBoutDeLaBulle(regard).greaterThan(PROFONDEUR_DU_TROU_MM)));
  const bord = smoothstep(LARGEUR_BORD, 0, auBord).mul(ouvert.select(float(1), float(0)));

  const hasard = creerHasard(20261223);
  const proximite = lireProximite(carte);
  const fibres = creerFibres(contexte, proximite, chair, hasard);
  const grains = creerGrains(contexte, reglages, chair, hasard);
  const ondes = creerOndes(contexte);
  const machine = creerMachine(proximite, { onde: ondes.force, cote: chair.not(), immersion: reglages.immersion });
  machine.groupe.visible = false;
  scene.add(grains, fibres, machine.groupe);
  return {
    reglages, fibres, grains, ondes, chair,
    visible: visible.and(chair),
    devant: devant.and(chair),
    part: () => coupe.value,
    couper: (part) => { coupe.value = part; machine.groupe.visible = part < 1; }, // miroir fermé : la face machine ne coûte rien
    chairDuBord: (couleur) => mix(couleur, vec3(0.30, 0.012, 0.016), bord.pow(0.7)),
    lueurDuBord: vec3(0.34, 0.03, 0.02).mul(bord.pow(3)),
    liberer: () => {
      scene.backgroundNode = null;
      scene.fogNode = null;
      scene.environment = null;
      machine.liberer();
      [cavite, tissu, circuits, sonde.image, fibres.geometry, fibres.material, grains.material].flat().forEach((x) => { x.dispose(); });
    },
  };
}
