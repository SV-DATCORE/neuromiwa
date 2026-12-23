// Lot 3 (essai) : cerveau complet en 23 pièces, dans un décor vivant où l'on pénètre.
// Options d'adresse : ?modele=150k (300k par défaut), ?webgl=1, ?calme=1 (mouvement réduit).
import * as THREE from 'three/webgpu';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { chargerCerveau } from './cerveau.js';
import { creerDecor } from './decor.js';
import { FICHES } from './fiches.js';
import { creerInterface } from './interface.js';
import { auFond, decoderProximite, immersion, lieu, lireProximite, rayonOuverture } from './penetration.js';
import { creerVol } from './vol.js';

const options = new URLSearchParams(location.search);
const MODELE = options.get('modele') === '150k' ? '150k' : '300k';
const CENTRE = new THREE.Vector3(0, 0, 0);
const DEDANS = { cible: new THREE.Vector3(0.010, -0.002, 0.002), sens: new THREE.Vector3(0.66, 0.30, -0.69), distance: 0.046 };
const SENS_DEPART = new THREE.Vector3(0.9, 0.32, -0.6);
const calme = options.get('calme') === '1' ? { matches: true } : matchMedia('(prefers-reduced-motion: reduce)');

function eclairer(scene, camera) {
  scene.add(new THREE.HemisphereLight(0xffe6dc, 0x4a1420, 0.75));
  const cle = new THREE.DirectionalLight(0xfff0e4, 2.3);
  cle.position.set(-0.6, 0.9, 1);
  const contre = new THREE.DirectionalLight(0xff9a80, 1.1);
  contre.position.set(0.9, 0.1, -0.6);
  camera.add(cle, contre); // les lumières suivent le regard : chaque vue reste lisible
  scene.add(camera);
}

// Distance où un objet de ce rayon tient dans l'écran, même en portrait.
function distancePour(camera, rayon, marge = 1) {
  const demi = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * Math.min(1, camera.aspect));
  return (rayon / Math.sin(demi)) * marge;
}

function creerControles(camera, toile, rayon) {
  const controles = new OrbitControls(camera, toile);
  Object.assign(controles, { enablePan: false, enableDamping: true, minDistance: 0.012, maxDistance: rayon * 7, zoomSpeed: 1.4 });
  controles.autoRotate = !calme.matches;
  controles.autoRotateSpeed = 0.5;
  controles.addEventListener('start', () => { controles.autoRotate = false; });
  return controles;
}

// Un toucher bref, à un seul doigt et sans glissement, choisit la pièce visée.
function ecouterToucher(toile, camera, viser, choisir) {
  const rayon = new THREE.Raycaster();
  const doigts = new Set();
  let appui = null;
  toile.addEventListener('pointerdown', (e) => {
    doigts.add(e.pointerId);
    appui = doigts.size === 1 && e.button === 0 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;
  });
  const lever = (e) => { doigts.delete(e.pointerId); };
  toile.addEventListener('pointercancel', (e) => { lever(e); appui = null; });
  toile.addEventListener('pointerup', (e) => {
    lever(e);
    const bref = appui && Math.hypot(e.clientX - appui.x, e.clientY - appui.y) <= 6 && performance.now() - appui.t <= 400;
    appui = null;
    if (!bref) return;
    rayon.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera);
    const piece = viser(rayon);
    if (piece) choisir(piece);
  });
}

// Quand l'écran tourne, on garde la même place à l'image.
function suivreEcran(renderer, camera, controles) {
  addEventListener('resize', () => {
    const avant = distancePour(camera, 1);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    if (controles.target.lengthSq() > 0) return; // dans le cerveau ou sur une structure, on ne bouge pas le visiteur
    camera.position.multiplyScalar(distancePour(camera, 1) / avant);
  });
}

async function demarrer() {
  const debut = performance.now();
  const renderer = new THREE.WebGPURenderer({ antialias: true, forceWebGL: options.get('webgl') === '1' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight);
  await renderer.init();
  document.body.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, innerWidth / innerHeight, 0.001, 4);
  eclairer(scene, camera);
  const reponse = await fetch('./modeles/proximite.json');
  if (!reponse.ok) throw new Error(`Carte de proximité : ${reponse.status}`);
  const carte = decoderProximite(await reponse.json());
  const proximite = lireProximite(carte);
  const decor = await creerDecor(scene, carte, { vivant: !calme.matches, finesse: MODELE === '150k' ? '2k' : '4k' });
  const cerveau = await chargerCerveau(scene, decor, FICHES, MODELE);

  const rayon = cerveau.boite().getSize(new THREE.Vector3()).length() / 2;
  const controles = creerControles(camera, renderer.domElement, rayon);
  const vol = creerVol(camera, controles, calme);
  controles.addEventListener('start', vol.arreter);
  camera.position.copy(SENS_DEPART).normalize().multiplyScalar(distancePour(camera, rayon, 0.86));

  let choix = null;
  const partir = (trajet) => { controles.autoRotate = false; return vol.aller(trajet); };
  const interfaceEssai = creerInterface(FICHES, cerveau.pieces, {
    choisir: (id) => {
      choix = id;
      cerveau.isoler(id);
      interfaceEssai.montrerFiche(id);
      if (!id) return partir({ cible: CENTRE, distance: distancePour(camera, rayon, 0.86) });
      const boite = cerveau.boite(id);
      const taille = boite.getSize(new THREE.Vector3()).length() / 2;
      const cote = Math.sign(boite.getCenter(new THREE.Vector3()).x) || 1;
      return partir({ cible: boite.getCenter(new THREE.Vector3()), sens: new THREE.Vector3(cote * 0.86, 0.32, -0.45), distance: distancePour(camera, Math.max(taille, rayon * (camera.aspect < 1 ? 0.92 : 0.62))) });
    },
    entrer: () => { if (choix) { choix = null; cerveau.isoler(null); interfaceEssai.montrerFiche(null); } return partir({ ...DEDANS, duree: 5200 }); },
    sortir: () => partir({ cible: CENTRE, sens: SENS_DEPART, distance: distancePour(camera, rayon, 0.86), duree: 3000 }),
    regarder: (sens) => partir({ cible: choix ? controles.target.clone() : CENTRE, sens: new THREE.Vector3(...sens), distance: distancePour(camera, rayon, 0.86) }),
  });
  const viser = (ligne) => {
    const bulle = decor.reglages.rayon.value;
    return cerveau.viser(ligne, bulle, proximite(ligne.ray.at(bulle, new THREE.Vector3())));
  };
  ecouterToucher(renderer.domElement, camera, viser, (id) => interfaceEssai.choisir(id));
  renderer.domElement.addEventListener('pointerdown', interfaceEssai.replier);
  suivreEcran(renderer, camera, controles);
  const suivre = () => {
    const distance = proximite(camera.position);
    decor.reglages.rayon.value = rayonOuverture(distance);
    decor.reglages.immersion.value = immersion(distance);
    decor.fibres.visible = distance < 40;
    decor.reglages.brume.value = choix ? immersion(distance) : 1;
    cerveau.situer(auFond(distance));
    interfaceEssai.situer(lieu(distance), distance < 0);
    return distance;
  };
  renderer.setAnimationLoop(() => { controles.update(); suivre(); renderer.render(scene, camera); });
  // Sonde de contrôle, réservée à l'essai.
  window.essai = { renderer, scene, camera, controles, cerveau, suivre, triangles: cerveau.triangles, moteur: renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2', pretMs: Math.round(performance.now() - debut) };
}

demarrer().catch((erreur) => {
  console.error(erreur);
  document.querySelector('#lieu').textContent = 'Le modèle 3D ne s’est pas chargé. Rechargez la page.';
});
