// Les 23 pièces : matières, mise en avant d'une structure, reste du cerveau en transparence.
import {
  Box3, Mesh, MeshBasicNodeMaterial, MeshPhysicalNodeMaterial, type Group, type Intersection, type Node, type NodeMaterial, type Raycaster, type UniformNode,
} from 'three/webgpu';
import { color, float, normalView, positionViewDirection, positionWorld, uniform, vertexColor } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { Contexte } from '@neuromiwa/engine';
import type { Decor } from './decor';
import { COULEUR_ONDE, profil } from './lueur';
import { PROFONDEUR_DU_TROU_MM } from './penetration';
import LISTE from './pieces.json';

const ORDRE_FANTOME = 5;
const ECLAT_CHOISI = 0.16;
const FORCE_ONDE = 0.42;
const OMBRE_ONDE = 0.72;
const PASSAGE_S = 4.5; // une onde traverse la structure choisie, puis un repos

interface Piece {
  readonly id: string;
  readonly externe: boolean;
  readonly maille: Mesh;
  readonly matiere: NodeMaterial;
  readonly eclat: UniformNode<'float', number>;
}
export interface Pieces {
  readonly triangles: number;
  readonly isoler: (id: string | null) => void;
  readonly situer: (auFond: boolean) => void;
  readonly viser: (ligne: Raycaster, bulle: number, distanceAuBout: number) => string | null;
  readonly boite: (id: string | null) => Box3;
  readonly liberer: () => void;
}

function peau(couleur: string, decor: Decor): NodeMaterial {
  const matiere = new MeshPhysicalNodeMaterial({ fog: false, roughness: 0.44, clearcoat: 0.4, clearcoatRoughness: 0.35 });
  const plis = vertexColor().r; // les creux restent sombres : l'onde dessine les plis
  const onde = decor.ondes.force(positionWorld);
  // Sous l'onde, le rose s'efface : sinon le bleu vire au mauve.
  matiere.colorNode = decor.chairDuBord(vertexColor().rgb.mul(color(couleur))).mul(onde.mul(OMBRE_ONDE).oneMinus());
  matiere.maskNode = decor.devant;
  matiere.emissiveNode = decor.lueurDuBord.add(COULEUR_ONDE.mul(onde.mul(plis).mul(plis).mul(FORCE_ONDE)));
  return matiere;
}

function interne(couleur: string, eclat: Node<'float'>, { temps, vivant }: Contexte, boite: Box3, decor: Decor): NodeMaterial {
  const matiere = new MeshPhysicalNodeMaterial({ color: couleur, roughness: 0.4, clearcoat: 0.45, clearcoatRoughness: 0.3 });
  matiere.maskNode = decor.chair;
  const etendue = boite.max.distanceTo(boite.min);
  const course = temps.div(PASSAGE_S).fract().mul(1.7).sub(0.1).mul(etendue);
  const onde = profil(positionWorld.distance(uniform(boite.min.clone())).sub(course), etendue * 0.04, etendue * 0.12).mul(vivant);
  matiere.emissiveNode = COULEUR_ONDE.mul(onde.mul(3)).add(color(couleur)).mul(eclat);
  return matiere;
}

// Contour seul : on garde le repère du cerveau entier sans cacher la structure choisie.
function contour(decor: Decor): NodeMaterial {
  const matiere = new MeshBasicNodeMaterial({ color: 0xffb8a4, transparent: true, depthWrite: false, fog: false });
  const tranche = float(1).sub(normalView.dot(positionViewDirection).abs());
  matiere.opacityNode = tranche.pow(2.6).mul(0.34).add(0.022);
  matiere.maskNode = decor.visible;
  return matiere;
}

function preparer(racine: Group, decor: Decor, contexte: Contexte): readonly Piece[] {
  return LISTE.map(({ id, famille, couleur }) => {
    const objet = racine.getObjectByName(id);
    const maille = objet instanceof Mesh ? objet : objet?.children.find((x): x is Mesh => x instanceof Mesh);
    if (!maille) throw new Error(`Pièce absente du modèle : ${id}`);
    const eclat = uniform(0);
    const matiere = famille === 'externe' ? peau(couleur, decor) : interne(couleur, eclat, contexte, new Box3().setFromObject(maille), decor);
    maille.material = matiere;
    maille.userData.piece = id;
    return { id, externe: famille === 'externe', maille, matiere, eclat };
  });
}

export async function chargerPieces(contexte: Contexte, decor: Decor): Promise<Pieces> {
  const { scene, niveau, adresse } = contexte;
  const fichier = adresse(niveau === 'mobile' ? 'cerveau-150k.glb' : 'cerveau-300k.glb');
  const { scene: racine } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(fichier);
  scene.add(racine);
  racine.updateMatrixWorld(true);
  const pieces = preparer(racine, decor, contexte);
  const fantome = contour(decor);

  let choix: string | null = null;
  let fond = false;
  const habiller = (): void => { pieces.forEach((p) => {
    const choisie = p.id === choix;
    const enContour = choix !== null && !choisie && p.externe;
    p.maille.visible = choix === null ? !(p.externe && fond) : choisie || p.externe;
    p.maille.material = enContour ? fantome : p.matiere;
    p.maille.renderOrder = enContour ? ORDRE_FANTOME : 0;
    p.eclat.value = choisie ? ECLAT_CHOISI : 0;
  }); };

  return {
    triangles: pieces.reduce((n, p) => n + (p.maille.geometry.index?.count ?? 0) / 3, 0),
    isoler: (id) => { choix = id; habiller(); },
    // Appelé à chaque image : on ne change les pièces que si le visiteur atteint ou quitte le fond.
    situer: (auFond) => {
      if (auFond === fond) return;
      fond = auFond;
      habiller();
    },
    // La pièce que le visiteur voit au bout du rayon. Le cortex écarté par l'ouverture ne compte pas.
    viser: (ligne, bulle, distanceAuBout) => {
      const pleines = pieces.filter((p) => p.maille.visible && p.maille.material === p.matiere);
      const touches = (externe: boolean, depuis: number): Intersection[] => {
        ligne.near = depuis;
        return ligne.intersectObjects(pleines.filter((p) => p.externe === externe).map((p) => p.maille), false);
      };
      const parLeTrou = bulle > 0 && distanceAuBout <= PROFONDEUR_DU_TROU_MM;
      const [touche] = [...touches(false, 0), ...(parLeTrou ? [] : touches(true, bulle))].sort((a, b) => a.distance - b.distance);
      const id: unknown = touche?.object.userData.piece;
      return typeof id === 'string' ? id : null;
    },
    boite: (id) => new Box3().setFromObject(pieces.find((p) => p.id === id)?.maille ?? racine),
    liberer: () => {
      racine.removeFromParent();
      fantome.dispose();
      pieces.forEach((p) => { p.maille.geometry.dispose(); p.matiere.dispose(); });
    },
  };
}
