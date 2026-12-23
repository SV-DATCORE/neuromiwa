// Le décor vivant : intérieur du crâne, bulle d'ouverture dans le cortex, tissu, liquide et signaux.
import * as THREE from 'three/webgpu';
import {
  attribute, cameraPosition, equirectUV, float, fog, instancedBufferAttribute, mix, normalView, positionViewDirection,
  positionWorld, positionWorldDirection, sin, smoothstep, texture, texture3D, time, uniform, uv, vec2, vec3,
} from 'three/tsl';
import { lireProximite, PROFONDEUR_DU_TROU_MM } from './penetration.js';

const BATTEMENTS_PAR_S = 1.1;
const GRAINS = 260;
const FIBRES = 170;
const LARGEUR_BORD = 0.0035;
const PORTEE_DU_REGARD = 0.055; // dans le tissu, on voit net à quelques centimètres, puis tout se fond
const TOUR_DU_TISSU = 0.43; // tourne le panorama : ses plus beaux faisceaux sont devant quand on entre

async function chargerPanorama(adresse) {
  const image = await new THREE.TextureLoader().loadAsync(adresse);
  image.colorSpace = THREE.SRGBColorSpace;
  image.mapping = THREE.EquirectangularReflectionMapping;
  image.wrapS = THREE.RepeatWrapping;
  image.generateMipmaps = false; // sinon une couture apparaît à l'arrière du panorama
  image.minFilter = THREE.LinearFilter;
  return image;
}

// Hasard reproductible : le décor est le même à chaque visite.
function creerHasard(graine) {
  let etat = graine;
  return () => { etat = (etat * 16807) % 2147483647; return etat / 2147483647; };
}

// Battement de coeur : deux petites poussées de lumière, puis un repos.
function battement(vivant) {
  const phase = time.mul(BATTEMENTS_PAR_S).fract();
  const coup = (debut) => smoothstep(debut, debut + 0.06, phase).mul(smoothstep(debut + 0.3, debut + 0.06, phase));
  return coup(0).add(coup(0.24).mul(0.6)).mul(vivant);
}

// Poussières du liquide, puis du tissu : elles donnent la profondeur quand on avance.
function creerGrains(reglages, hasard) {
  const places = new Float32Array(GRAINS * 3);
  for (let i = 0; i < GRAINS; i += 1) {
    const sens = new THREE.Vector3(hasard() - 0.5, hasard() - 0.5, hasard() - 0.5).normalize().multiplyScalar(0.03 + 0.25 * hasard() ** 0.8);
    sens.toArray(places, i * 3);
  }
  const place = instancedBufferAttribute(new THREE.InstancedBufferAttribute(places, 3));
  const matiere = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const derive = vec3(sin(time.mul(0.21).add(place.y.mul(90))), sin(time.mul(0.17).add(place.x.mul(80))), sin(time.mul(0.19).add(place.z.mul(70)))).mul(0.004).mul(reglages.vivant);
  matiere.positionNode = place.add(derive);
  matiere.scaleNode = float(0.0011).add(sin(place.x.mul(4000)).mul(0.0005));
  matiere.colorNode = mix(vec3(1, 0.62, 0.48), vec3(0.62, 0.80, 1), reglages.immersion);
  matiere.opacityNode = smoothstep(0.5, 0.05, uv().sub(0.5).length()).mul(0.32);
  const grains = new THREE.Sprite(matiere);
  grains.count = GRAINS;
  grains.frustumCulled = false;
  return grains;
}

// Une fibre part du centre et s'ouvre en éventail vers le cortex, comme la couronne rayonnante.
function tracerFibre(proximite, hasard, cote) {
  const angle = (hasard() - 0.5) * 2.5;
  const ecart = 0.15 + hasard() * 1.05;
  const sens = new THREE.Vector3(cote * Math.sin(ecart), Math.cos(ecart) * Math.cos(angle), Math.sin(angle)).normalize();
  const depart = new THREE.Vector3(cote * (0.017 + 0.007 * hasard()), -0.004 + 0.008 * hasard(), (hasard() - 0.6) * 0.03);
  const points = [depart.clone().add(new THREE.Vector3(-cote * 0.008, -0.022, 0.004)), depart.clone()];
  const vers = new THREE.Vector3(cote * 0.12, 1, 0).normalize();
  for (let i = 0; i < 40; i += 1) {
    vers.lerp(sens, 0.14).normalize();
    const suivant = points.at(-1).clone().addScaledVector(vers, 0.003);
    if (proximite(suivant) > -7) break;
    points.push(suivant);
  }
  return points;
}

// Les deux bouts finissent en pointe : aucune coupe nette ne flotte dans le vide.
function affiner(tube, rayon) {
  const { position, normal, uv: avance } = tube.attributes;
  for (let i = 0; i < position.count; i += 1) {
    const u = avance.getX(i);
    const retrait = rayon * (1 - Math.min(1, u / 0.3, (1 - u) / 0.15));
    position.setXYZ(i, position.getX(i) - normal.getX(i) * retrait, position.getY(i) - normal.getY(i) * retrait, position.getZ(i) - normal.getZ(i) * retrait);
  }
  return tube;
}

function creerFibres(reglages, proximite, hasard) {
  const morceaux = { position: [], normal: [], avance: [], phase: [], index: [] };
  for (let n = 0; n < FIBRES; n += 1) {
    const points = tracerFibre(proximite, hasard, n % 2 ? 1 : -1);
    const rayon = 0.00006 + 0.00014 * hasard() ** 2;
    const tube = affiner(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 22, rayon, 4), rayon);
    const base = morceaux.position.length / 3;
    const phase = hasard();
    morceaux.position.push(...tube.attributes.position.array);
    morceaux.normal.push(...tube.attributes.normal.array);
    for (let i = 0; i < tube.attributes.uv.count; i += 1) { morceaux.avance.push(tube.attributes.uv.getX(i)); morceaux.phase.push(phase); }
    tube.index.array.forEach((i) => morceaux.index.push(base + i));
  }
  const geometrie = new THREE.BufferGeometry();
  geometrie.setAttribute('position', new THREE.Float32BufferAttribute(morceaux.position, 3));
  geometrie.setAttribute('normal', new THREE.Float32BufferAttribute(morceaux.normal, 3));
  geometrie.setAttribute('avance', new THREE.Float32BufferAttribute(morceaux.avance, 1));
  geometrie.setAttribute('phase', new THREE.Float32BufferAttribute(morceaux.phase, 1));
  geometrie.setIndex(morceaux.index);
  // Des fils de lumière, pas des tiges : ils s'ajoutent à l'image et s'effacent avec la distance.
  const matiere = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const recul = positionWorld.distance(cameraPosition);
  matiere.maskNode = recul.greaterThan(0.009); // jamais une fibre collée à l'oeil
  const phase = attribute('phase', 'float');
  const course = time.mul(phase.mul(0.16).add(0.22)).mul(reglages.vivant).add(phase.mul(7)).fract().mul(1.3).sub(0.15);
  const ecart = attribute('avance', 'float').sub(course);
  const onde = smoothstep(0.035, 0, ecart.abs()).add(smoothstep(-0.22, 0, ecart).mul(ecart.lessThan(0).select(0.35, 0))); // tête vive, traîne douce
  const coeur = normalView.dot(positionViewDirection).abs();
  const portee = recul.div(PORTEE_DU_REGARD).negate().exp();
  matiere.colorNode = vec3(0.30, 0.20, 0.155).mul(coeur.mul(0.8).add(0.2)).add(vec3(0.30, 0.85, 1.7).mul(onde)).mul(portee);
  return new THREE.Mesh(geometrie, matiere);
}

// La carte de distance, lisible par la carte graphique : distance en mm au point donné, négative dans le cerveau.
function creerSonde({ valeurs, forme: [nx, ny, nz], pas, origine }) {
  const image = new THREE.Data3DTexture(Uint8Array.from(valeurs, (v) => v + 128), nz, ny, nx);
  Object.assign(image, { format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, unpackAlignment: 1, needsUpdate: true });
  const rang = (coordonnee, axe, taille) => coordonnee.mul(1000).sub(origine[axe]).div(pas).add(0.5).div(taille);
  return (p) => texture3D(image, vec3(rang(p.y, 2, nz), rang(p.z.negate(), 1, ny), rang(p.x, 0, nx))).level(0).r.mul(255).sub(128);
}

export async function creerDecor(scene, carte, { vivant, finesse }) {
  const [cavite, tissu] = await Promise.all(['cavite', 'tissu'].map((nom) => chargerPanorama(`./decor/${nom}-${finesse}.webp`)));
  const reglages = { rayon: uniform(0), immersion: uniform(0), brume: uniform(1), vivant: uniform(vivant ? 1 : 0) };
  const pouls = battement(reglages.vivant);
  const versLeFond = (direction) => texture(tissu, equirectUV(direction).add(vec2(TOUR_DU_TISSU, 0))).rgb.mul(1.3);

  // Où mène un regard au bout de la bulle ? Négatif : il est passé par le trou, on voit le tissu. Positif : on voit encore le crâne.
  const sonde = creerSonde(carte);
  const auBoutDeLaBulle = (direction) => sonde(cameraPosition.add(direction.mul(reglages.rayon)));
  const ouvert = reglages.rayon.greaterThan(0);

  const crane = texture(cavite, equirectUV(positionWorldDirection)).rgb.mul(pouls.mul(0.16).add(0.86));
  const parLeTrou = ouvert.select(smoothstep(0.5, -1.5, auBoutDeLaBulle(positionWorldDirection)), 0);
  scene.backgroundNode = mix(crane, versLeFond(positionWorldDirection), reglages.immersion.max(parLeTrou));
  scene.environment = cavite;
  scene.environmentIntensity = 0.55;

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
  const chairDuBord = (couleur) => mix(couleur, vec3(0.30, 0.012, 0.016), bord.pow(0.7));
  const lueurDuBord = vec3(0.34, 0.03, 0.02).mul(bord.pow(3));

  const hasard = creerHasard(20261223);
  const fibres = creerFibres(reglages, lireProximite(carte), hasard);
  scene.add(creerGrains(reglages, hasard), fibres);
  return { reglages, visible, devant, chairDuBord, lueurDuBord, fibres };
}
