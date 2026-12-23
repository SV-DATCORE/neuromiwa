// Les 23 pièces : matières, mise en avant d'une structure, reste du cerveau en transparence.
import * as THREE from 'three/webgpu';
import { color, float, normalView, positionViewDirection, uniform, vertexColor } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { PROFONDEUR_DU_TROU_MM } from './penetration.js';

const ORDRE_FANTOME = 5;

const peau = (couleur, decor) => {
  const matiere = new THREE.MeshPhysicalNodeMaterial({ fog: false, roughness: 0.44, clearcoat: 0.4, clearcoatRoughness: 0.35 });
  matiere.colorNode = decor.chairDuBord(color(couleur).mul(vertexColor().rgb));
  matiere.maskNode = decor.devant;
  matiere.emissiveNode = decor.lueurDuBord;
  return matiere;
};

// Contour seul : on garde le repère du cerveau entier sans cacher la structure choisie.
const contour = (decor) => {
  const matiere = new THREE.MeshBasicNodeMaterial({ color: 0xffb8a4, transparent: true, depthWrite: false, fog: false });
  const tranche = float(1).sub(normalView.dot(positionViewDirection).abs());
  matiere.opacityNode = tranche.pow(2.6).mul(0.34).add(0.022);
  matiere.maskNode = decor.visible;
  return matiere;
};

export async function chargerCerveau(scene, decor, fiches, modele) {
  const { scene: racine } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`./modeles/cerveau-${modele}.glb`);
  const fantome = contour(decor);
  const pieces = new Map();
  let triangles = 0;
  for (const fiche of fiches) {
    const objet = racine.getObjectByName(fiche.id);
    if (!objet) throw new Error(`Pièce absente du modèle : ${fiche.id}`);
    const maille = objet.isMesh ? objet : objet.getObjectByProperty('isMesh', true);
    const externe = objet.userData.famille === 'externe';
    const eclat = uniform(0);
    const matiere = externe ? peau(fiche.couleur, decor) : new THREE.MeshPhysicalNodeMaterial({ color: fiche.couleur, roughness: 0.4, clearcoat: 0.45, clearcoatRoughness: 0.3 });
    if (!externe) matiere.emissiveNode = uniform(new THREE.Color(fiche.couleur)).mul(eclat);
    maille.material = matiere;
    maille.userData.piece = fiche.id;
    triangles += maille.geometry.index.count / 3;
    pieces.set(fiche.id, { ...fiche, externe, maille, matiere, eclat, volume: objet.userData.volume_cm3 });
  }
  scene.add(racine);
  racine.updateMatrixWorld(true);

  let choix = null;
  let fond = false;
  const habiller = () => pieces.forEach((p) => {
    const choisie = p.id === choix;
    const enContour = Boolean(choix) && !choisie && p.externe;
    p.maille.visible = choix ? choisie || p.externe : !(p.externe && fond);
    p.maille.material = enContour ? fantome : p.matiere;
    p.maille.renderOrder = enContour ? ORDRE_FANTOME : 0;
    p.eclat.value = choisie ? 0.16 : 0;
  });
  const isoler = (id) => { choix = id; habiller(); };
  // Appelé à chaque image : on ne change les pièces que si le visiteur atteint ou quitte le fond.
  const situer = (auFond) => {
    if (auFond === fond) return;
    fond = auFond;
    habiller();
  };

  // La pièce que le visiteur voit au bout du rayon. Le cortex écarté par l'ouverture ne compte pas.
  const viser = (rayon, bulle, distanceAuBout) => {
    const pleines = [...pieces.values()].filter((p) => p.maille.visible && p.maille.material === p.matiere);
    const touches = (externe, depuis) => {
      rayon.near = depuis;
      return rayon.intersectObjects(pleines.filter((p) => p.externe === externe).map((p) => p.maille), false);
    };
    const parLeTrou = bulle > 0 && distanceAuBout <= PROFONDEUR_DU_TROU_MM;
    const [touche] = [...touches(false, 0), ...(parLeTrou ? [] : touches(true, bulle))].sort((a, b) => a.distance - b.distance);
    return touche?.object.userData.piece ?? null;
  };
  const boite = (id) => new THREE.Box3().setFromObject(id ? pieces.get(id).maille : racine);
  return { racine, pieces, isoler, situer, viser, boite, triangles };
}
