// L'aspect d'un neurone vivant : une membrane translucide, éclairée de côté, qui s'illumine au passage du signal.
import { MeshBasicNodeMaterial, type Node, type NodeMaterial, type UniformNode } from 'three/webgpu';
import {
  cameraPosition, color, float, mix, modelScale, modelWorldMatrix, normalLocal, normalView, positionLocal, positionViewDirection, positionWorld, screenSize, sin, varying, vec3, vec4, vertexColor,
} from 'three/tsl';
import type { Contexte } from '@neuromiwa/engine';
import { COULEUR_ONDE } from '../cerveau/lueur';

type Reel = Node<'float'>;
type Vecteur = Node<'vec3'>;
export type Reglage = UniformNode<'float', number>;
export interface Milieu {
  readonly fond: (direction: Vecteur) => Vecteur; // ce que l'on voit au loin dans cette direction
  readonly portee: Reglage; // distance à laquelle le tissu cache les formes, en mm
  readonly cote: Node<'bool'>; // vrai du côté cerveau du miroir
}
export interface Aspect {
  readonly couleur: string;
  readonly eclat: Reel;
  readonly presence?: Reel; // 1 : bien visible, 0 : fondu dans le tissu
  readonly noyau?: boolean;
  readonly ecarte?: boolean; // un voisin : il s'efface avant de passer devant le neurone étudié
}

const RAYON_MAX_MM = 0.005; // valeur 1 dans le modèle
const DEMI_PIXELS = 0.8; // un prolongement plus fin que l'écran garde cette largeur, et pâlit d'autant
const ONDULATION_MM = 0.0011;
const PRES_MM = 0.04; // aucune brume avant
const RAYON_NOYAU_MM = 0.0049;
const GONFLEMENT = 1.1; // en demi-pixels : le signal élargit un peu les branches fines, pour qu'on le suive des yeux
const [ECART_MIN_MM, ECART_MAX_MM] = [0.3, 0.55];
const LUMIERE = vec3(-0.48, 0.62, 0.62);

export function creerMatiere({ couleur, eclat, presence = float(1), noyau = false, ecarte = false }: Aspect, { temps, vivant, camera }: Contexte, { fond, portee, cote }: Milieu): NodeMaterial {
  const matiere = new MeshBasicNodeMaterial({ fog: false });
  const lieu = modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz;
  const pixel = cameraPosition.distance(lieu).mul(2 * Math.tan((camera.fov * Math.PI) / 360)).div(screenSize.y);
  const rayon = vertexColor().g.mul(RAYON_MAX_MM).max(0.0001);
  const manque = pixel.mul(DEMI_PIXELS).sub(rayon).max(0).add(pixel.mul(eclat.min(1).mul(GONFLEMENT)));
  // Rien n'est figé dans un tissu vivant : tout ondule un peu, sauf le corps cellulaire.
  const souplesse = lieu.length().sub(0.012).div(0.15).clamp(0, 1).mul(ONDULATION_MM).mul(vivant);
  const houle = vec3(sin(temps.mul(0.7).add(lieu.y.mul(19))), sin(temps.mul(0.53).add(lieu.x.mul(23))), sin(temps.mul(0.61).add(lieu.z.mul(21)))).mul(souplesse);
  matiere.positionNode = positionLocal.add(normalLocal.mul(manque).add(houle).div(modelScale.x));

  const finesse = varying(rayon.div(rayon.add(pixel.mul(DEMI_PIXELS).sub(rayon).max(0))).max(0.34));
  const regard = positionWorld.sub(cameraPosition);
  const distance = regard.length();
  const vers = regard.div(distance);
  const lumiere = normalView.dot(LUMIERE).mul(0.5).add(0.5).pow(1.7);
  const bord = normalView.dot(positionViewDirection).abs().oneMinus().pow(2.2);
  const teinte = vertexColor().r.mul(0.4).add(0.8);
  // Le cytoplasme n'est jamais lisse : un grain fin, attaché à la membrane, que l'on ne voit que de près.
  const p = positionWorld.mul(1000);
  const grain = sin(p.x.mul(1.9).add(sin(p.y.mul(1.3)).mul(1.7))).mul(sin(p.y.mul(2.3).add(sin(p.z.mul(1.7)).mul(1.4)))).mul(sin(p.z.mul(2.1).add(p.x.mul(0.6))));
  const base = color(couleur).mul(teinte).mul(grain.mul(0.16).mul(distance.div(0.12).oneMinus().clamp(0, 1)).add(1));
  const membrane = base.mul(lumiere.mul(1.05).add(0.13)).add(mix(base, vec3(1, 0.72, 0.6), 0.5).mul(bord).mul(0.5));
  // Le noyau se devine à travers le corps cellulaire : le regard passe-t-il assez près du centre ?
  const ecart = vers.cross(cameraPosition).length();
  const dedans = noyau ? ecart.div(RAYON_NOYAU_MM).oneMinus().mul(5).clamp(0, 1).mul(positionWorld.length().lessThan(0.013).select(float(1), float(0))) : float(0);
  const surface = mix(membrane, vec3(0.30, 0.10, 0.24).mul(lumiere.add(0.35)).add(vec3(0.5, 0.2, 0.36).mul(ecart.div(0.0013).oneMinus().clamp(0, 1))), dedans.mul(0.5));
  const brume = distance.sub(PRES_MM).max(0).div(portee).negate().exp().oneMinus();
  const retrait = ecarte ? positionWorld.length().sub(ECART_MIN_MM).div(ECART_MAX_MM - ECART_MIN_MM).clamp(0, 1) : float(1);
  const voile = brume.mul(0.94).max(finesse.oneMinus()).max(presence.oneMinus().mul(0.88)).max(retrait.oneMinus());
  matiere.colorNode = mix(surface, fond(vers), voile).add(COULEUR_ONDE.mul(eclat).mul(retrait).mul(brume.mul(0.7).oneMinus()).mul(presence.mul(0.6).add(0.4)).mul(lumiere.mul(0.5).add(bord.mul(0.45)).add(0.25)));
  matiere.maskNode = ecarte ? cote.and(retrait.greaterThan(0.01)) : cote;
  return matiere;
}
