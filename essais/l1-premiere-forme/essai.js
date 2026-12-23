// Lot 1 (essai) : affiche notre cerveau. Options d'adresse : ?modele=150k (300k par défaut), ?webgl=1.
import * as THREE from 'three/webgpu';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const options = new URLSearchParams(location.search);
const MODELE = options.get('modele') === '150k' ? '150k' : '300k';
const COULEUR = 0xe58f86;
const DUREE_VUE_MS = 700;
const calme = matchMedia('(prefers-reduced-motion: reduce)');
const etat = document.querySelector('#etat');

function eclairer(scene, camera) {
  scene.add(new THREE.HemisphereLight(0xffeee6, 0x3a1626, 1.1));
  const cle = new THREE.DirectionalLight(0xfff0e4, 2.8);
  cle.position.set(-0.6, 0.9, 1);
  const contre = new THREE.DirectionalLight(0x9fd4ff, 1.4);
  contre.position.set(0.9, 0.1, -0.6);
  camera.add(cle, contre); // les lumières suivent le regard : chaque vue reste lisible
  scene.add(camera);
}

function creerCadrage(camera, controles, rayon) {
  const distance = () => {
    const demi = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * Math.min(1, camera.aspect));
    return (rayon / Math.sin(demi)) * 0.8;
  };
  const placer = (sens) => {
    camera.position.copy(sens).normalize().multiplyScalar(distance());
    controles.update();
  };
  const redimensionner = () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    placer(camera.position.clone());
  };
  const tourner = (sens) => {
    const depart = camera.position.clone().normalize();
    const arrivee = sens.clone().normalize();
    if (calme.matches) return placer(arrivee);
    const rotation = new THREE.Quaternion().setFromUnitVectors(depart, arrivee);
    const debut = performance.now();
    const etape = (t) => {
      const u = Math.min(1, Math.max(0, (t - debut) / DUREE_VUE_MS));
      placer(depart.clone().applyQuaternion(new THREE.Quaternion().slerp(rotation, u * u * (3 - 2 * u))));
      if (u < 1) requestAnimationFrame(etape);
    };
    return requestAnimationFrame(etape);
  };
  return { redimensionner, tourner };
}

async function demarrer() {
  const debut = performance.now();
  const renderer = new THREE.WebGPURenderer({ antialias: true, forceWebGL: options.get('webgl') === '1' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight);
  await renderer.init();
  document.body.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x160a13);
  const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.01, 10);
  camera.position.set(1, 0.35, -0.55);
  eclairer(scene, camera);

  const { scene: racine } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`./modeles/cerveau-${MODELE}.glb`);
  const tissu = new THREE.MeshPhysicalNodeMaterial({ color: COULEUR, vertexColors: true, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  let triangles = 0;
  racine.traverse((o) => {
    if (!o.isMesh) return;
    o.material = tissu;
    triangles += o.geometry.index.count / 3;
  });
  scene.add(racine);
  const rayon = new THREE.Box3().setFromObject(racine).getSize(new THREE.Vector3()).length() / 2;

  const controles = new OrbitControls(camera, renderer.domElement);
  controles.enablePan = false;
  controles.enableDamping = true;
  controles.minDistance = rayon * 1.1;
  controles.maxDistance = rayon * 8;
  controles.autoRotate = !calme.matches;
  controles.autoRotateSpeed = 0.7;
  controles.addEventListener('start', () => { controles.autoRotate = false; });

  const { redimensionner, tourner } = creerCadrage(camera, controles, rayon);
  redimensionner();
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); redimensionner(); });
  document.querySelectorAll('button[data-vue]').forEach((b) => b.addEventListener('click', () => {
    controles.autoRotate = false;
    tourner(new THREE.Vector3(...b.dataset.vue.split(',').map(Number)));
  }));

  renderer.setAnimationLoop(() => { controles.update(); renderer.render(scene, camera); });
  etat.textContent = 'Glissez pour tourner, pincez pour approcher';
  // Sonde de contrôle, réservée à l'essai.
  window.essai = { renderer, scene, camera, triangles, moteur: renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2', pretMs: Math.round(performance.now() - debut) };
}

demarrer().catch((erreur) => {
  console.error(erreur);
  etat.textContent = 'Le modèle 3D ne s’est pas chargé. Rechargez la page.';
});
