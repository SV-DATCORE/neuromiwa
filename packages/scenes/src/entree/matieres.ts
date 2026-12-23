// L'aspect des couches de l'entrée. Couleurs choisies, sans aucun sang : rien ici n'est une mesure.
import {
  AdditiveBlending, BackSide, Color, Data3DTexture, DoubleSide, LinearFilter, MeshBasicNodeMaterial, MeshPhongNodeMaterial, RedFormat, RepeatWrapping, type Node, type UniformNode, type Vector3,
} from 'three/webgpu';
import {
  attribute, float, int, mix, normalGeometry, normalView, output, positionGeometry, positionLocal, positionViewDirection, positionWorld, screenUV, sin, smoothstep, texture3D,
  normalWorld, transformNormalToView, uniform, uv, varying, vec3, vec4, vertexColor,
} from 'three/tsl';
import type { Contexte } from '@neuromiwa/engine';
import { COTE_IMAGE, MAILLES, tisserGrain } from './bruit';
import { AVANT, AXE, CENTRE_CRANE, COTE, DEMI_AXES, DISQUE, NUQUE, OS_MM, PEAU_MM, ZONE } from './trajet';

type Reel = Node<'float'>;
type Vecteur = Node<'vec3'>;
type Reglage = UniformNode<'float', number>;
type Grain = (place: Vecteur, finesse: number) => Reel; // de -1 à 1 ; finesse : mailles par mètre
export interface Reglages {
  readonly image: Data3DTexture;
  readonly grain: Grain;
  readonly translucide: Reglage;
  readonly peau: Reglage;
  readonly trait: Reglage;
  readonly levee: Reglage;
  readonly voile: Reglage;
  readonly film: Reglage;
  readonly cou: Reglage; // la tête seule tourne, en radians
  readonly hoche: Reglage;
  readonly souffle: Reglage; // de 0 à 1
  readonly temps: Reel; // arrêté quand le mouvement est réduit
}
function creerImage(): Data3DTexture {
  const image = new Data3DTexture(tisserGrain(20261223), COTE_IMAGE, COTE_IMAGE, COTE_IMAGE);
  return Object.assign(image, { format: RedFormat, minFilter: LinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, wrapR: RepeatWrapping, unpackAlignment: 1, needsUpdate: true });
}
export const creerReglages = ({ temps, vivant }: Pick<Contexte, 'temps' | 'vivant'>): Reglages => {
  const image = creerImage();
  return {
    image, grain: (place, finesse) => texture3D(image, place.mul(finesse / MAILLES)).level(int(0)).r.mul(2).sub(1),
    translucide: uniform(0), peau: uniform(0), trait: uniform(0), levee: uniform(0), voile: uniform(0), film: uniform(1),
    cou: uniform(0), hoche: uniform(0), souffle: uniform(0), temps: temps.mul(vivant),
  };
};

const MM = 0.001;
const ONDE = 150; // mailles par mètre des reflets du liquide
const SOMMET = OS_MM + PEAU_MM;
const PEAU = new Color(0x8f5d43);
const constante = (v: Vector3): Vecteur => vec3(v.x, v.y, v.z);
const reperes = attribute<'vec3'>('reperes', 'vec3');
const [rang, tour] = [reperes.x, reperes.y];
const etage = varying(reperes.z);

const vers = (angle: Reel): Vecteur => constante(AXE).mul(angle.cos()).add(constante(AVANT).mul(tour.cos()).add(constante(COTE).mul(tour.sin())).mul(angle.sin()));
const versLeBord = constante(AVANT).mul(tour.cos()).add(constante(COTE).mul(tour.sin()));
const axesA = (hauteur: Reel): Vecteur => constante(DEMI_AXES).add(hauteur.mul(MM));
const poserA = (sens: Vecteur, hauteur: Reel): Vecteur => sens.div(sens.div(axesA(hauteur)).length()).add(constante(CENTRE_CRANE));
const droit = (place: Vecteur, hauteur: Reel): Vecteur => place.sub(constante(CENTRE_CRANE)).div(axesA(hauteur)).div(axesA(hauteur)).normalize();
// Fondu de « debut » vers « fin », dans un sens ou dans l'autre : smoothstep seul n'est pas défini quand les bornes sont inversées.
const fondu = (debut: number, fin: number, x: Reel): Reel => (debut < fin ? smoothstep(debut, fin, x) : smoothstep(fin, debut, x).oneMinus());

// Dehors : une salle sombre et chaude, un halo derrière la tête.
const salle = (): Vecteur => mix(vec3(0.115, 0.036, 0.034), vec3(0.012, 0.004, 0.006), fondu(0, 0.6, screenUV.sub(0.5).mul(vec3(1.1, 1, 0).xy).length()));
export function matiereSalle(): MeshBasicNodeMaterial {
  const matiere = new MeshBasicNodeMaterial({ side: BackSide, depthWrite: false, depthTest: false, fog: false });
  matiere.colorNode = salle();
  return matiere;
}

const REFLET = new Color(0x5c4234);
const LUISANT = { shininess: 24, specular: REFLET }; // la peau, sur la tête comme sur l'ouverture
// ras : part de cheveux coupés très court, de 0 (visage) à 1 (cuir chevelu).
const teintPeau = (p: Vecteur, grain: Grain, ras: Reel): Vecteur => {
  const nue = vec3(PEAU.r, PEAU.g, PEAU.b).mul(grain(p, 90).mul(0.06).add(grain(p, 900).mul(0.07)).add(1));
  return nue.mul(mix(vec3(1, 1, 1), vec3(0.60, 0.57, 0.60).mul(grain(p, 1700).mul(0.22).add(1)), ras));
};
// Un liseré de lumière sur les bords, jamais sous le menton ni sous les lèvres.
const contreJour = (couleur: Vecteur): Vecteur => couleur.mul(float(1).sub(normalView.dot(positionViewDirection).abs()).pow(3)).mul(fondu(-0.5, 0.05, normalWorld.y));

// Le cou : chaque point suit la tête selon sa part (dans u), les épaules restent en place. Les ouvertures, elles, tournent d'un bloc.
function plier(matiere: MeshPhongNodeMaterial, { cou, hoche, souffle }: Reglages): void {
  const suit = uv().x;
  const [tourne, penche] = [cou.mul(suit), hoche.mul(suit)];
  const tourner = (v: Vecteur): Vecteur => {
    const y = v.y.mul(penche.cos()).sub(v.z.mul(penche.sin()));
    const z = v.y.mul(penche.sin()).add(v.z.mul(penche.cos()));
    return vec3(v.x.mul(tourne.cos()).add(z.mul(tourne.sin())), y, z.mul(tourne.cos()).sub(v.x.mul(tourne.sin())));
  };
  const air = souffle.mul(suit.oneMinus());
  matiere.positionNode = tourner(positionGeometry.sub(constante(NUQUE))).add(constante(NUQUE)).add(normalGeometry.mul(air.mul(0.0014))).add(vec3(0, air.mul(0.0018), 0));
  matiere.normalNode = transformNormalToView(varying(tourner(normalGeometry))).normalize();
}

// Les épaules se perdent dans l'ombre de la salle.
const dansLOmbre = (): Node<'vec4'> => vec4(mix(salle(), output.rgb, fondu(-0.375, -0.255, positionWorld.y)), 1);

export function matiereTete(reglages: Reglages): MeshPhongNodeMaterial {
  const matiere = new MeshPhongNodeMaterial({ ...LUISANT, fog: false });
  plier(matiere, reglages);
  const repos = varying(positionGeometry); // le grain et l'ouverture tiennent à la peau, même quand la tête tourne
  matiere.colorNode = teintPeau(repos, reglages.grain, varying(uv().y)).mul(vertexColor().rgb.pow(1.35)); // les creux un peu plus profonds : le visage a du relief
  matiere.specularNode = vec3(REFLET.r, REFLET.g, REFLET.b).mul(vertexColor().r.pow(3)); // rien ne brille au fond d'un creux
  matiere.emissiveNode = contreJour(vec3(0.30, 0.10, 0.06)).mul(vertexColor().r.pow(2));
  // Sous l'ouverture, une peau plus fine prend le relais (matierePeau).
  matiere.maskNode = repos.sub(constante(CENTRE_CRANE)).normalize().dot(constante(AXE)).lessThan(Math.cos(ZONE - 0.012));
  matiere.outputNode = dansLOmbre();
  return matiere;
}

// Cils et sourcils : de vrais poils, un ruban chacun.
export function matierePoils(reglages: Reglages): MeshPhongNodeMaterial {
  const matiere = new MeshPhongNodeMaterial({ shininess: 30, specular: 0x14100e, side: DoubleSide, fog: false });
  plier(matiere, reglages);
  matiere.colorNode = vertexColor().rgb;
  return matiere;
}

// La peau de l'ouverture : elle devient translucide, puis s'écarte. Sa tranche montre ses couches.
export function matierePeau({ grain, peau, translucide }: Reglages): MeshPhongNodeMaterial {
  const matiere = new MeshPhongNodeMaterial({ ...LUISANT, transparent: true, fog: false });
  const bord = peau.mul(sin(tour.mul(2).add(1)).mul(0.05).add(sin(tour.mul(3)).mul(0.03)).add(1));
  const surLaTranche = rang.lessThan(0.3).select(1, 0);
  const haut = rang.div(0.3).min(1); // le premier tiers de la grille descend dans la tranche
  const loin = rang.sub(0.3).max(0).div(0.7);
  const angle = mix(bord, float(ZONE), loin.pow(1.7));
  const gonfle = angle.sub(bord).div(0.075).pow(2).negate().exp().mul(fondu(0, 0.25, peau)).mul(1.5); // la peau écartée se ramasse au bord
  const creux = sin(haut.mul(Math.PI)).mul(surLaTranche).mul(-0.012).mul(fondu(0, 0.2, peau));
  const hauteur = mix(float(OS_MM), float(SOMMET).add(gonfle), haut);
  const place = poserA(vers(angle.add(creux)), hauteur);
  matiere.positionNode = place;
  const face = droit(place, hauteur);
  matiere.normalNode = transformNormalToView(varying(mix(versLeBord.negate(), face, fondu(0.6, 1, haut)))).normalize();
  const h = varying(haut);
  const ecart = varying(angle);
  const p = positionLocal;
  const graisse = vec3(0.80, 0.60, 0.36).mul(grain(p, 520).mul(0.28).add(1));
  const profonde = mix(vec3(0.62, 0.36, 0.30), vec3(0.88, 0.79, 0.70), fondu(0.10, 0.16, h).mul(fondu(0.26, 0.20, h)));
  const coupe = mix(mix(profonde, graisse, fondu(0.22, 0.30, h)), vec3(0.76, 0.50, 0.40), fondu(0.66, 0.74, h)).mul(mix(0.45, 1, h));
  matiere.colorNode = mix(coupe, teintPeau(p, grain, float(1)), fondu(0.93, 0.985, h));
  matiere.emissiveNode = contreJour(vec3(0.30, 0.10, 0.06));
  matiere.opacityNode = mix(1, 0.4, translucide.mul(fondu(ZONE - 0.02, ZONE - 0.34, ecart)).mul(fondu(0.98, 1, h)).mul(fondu(0, 0.12, ecart.sub(varying(bord)))));
  return matiere;
}

// L'os : ivoire dehors et dedans, spongieux entre les deux. Les sutures sont dessinées, pas mesurées.
function teintOs(p: Vecteur, grain: Grain): Vecteur {
  const detour = grain(p, 260).mul(0.0016).add(grain(p, 700).mul(0.0006));
  const trait = (ecart: Reel): Reel => fondu(0.0007, 0.0002, ecart.add(detour).abs());
  const sutures = trait(p.x).max(trait(p.z.add(0.027)));
  const ivoire = vec3(0.80, 0.70, 0.55).mul(grain(p, 130).mul(0.10).add(grain(p, 800).mul(0.06)).add(1));
  return mix(ivoire, vec3(0.33, 0.20, 0.13), sutures.mul(0.75));
}
export function matiereOs({ grain, trait, levee }: Reglages, centre?: Vector3): MeshPhongNodeMaterial {
  const matiere = new MeshPhongNodeMaterial({ shininess: 26, specular: 0x3a342a, fog: false });
  const p = centre ? positionLocal.add(constante(centre)) : positionLocal;
  const pores = fondu(-0.05, 0.35, grain(p, 1500));
  const spongieux = mix(vec3(0.42, 0.20, 0.14), vec3(0.74, 0.55, 0.42), pores);
  const milieu = fondu(0.24, 0.32, etage).mul(fondu(0.76, 0.68, etage));
  const coupe = mix(vec3(0.82, 0.74, 0.60), spongieux, milieu).mul(centre ? float(1) : mix(0.5, 1, etage.min(1)));
  matiere.colorNode = etage.greaterThan(1.001).select(teintOs(p, grain), coupe);
  // Le trait de découpe avance le long du disque, puis s'éteint quand l'os se lève.
  const sens = p.sub(constante(CENTRE_CRANE)).normalize();
  const angle = sens.dot(constante(AXE)).clamp(-1, 1).acos();
  const avance = varying(tour).div(2 * Math.PI);
  const fait = smoothstep(avance.sub(0.012), avance, trait);
  const pointe = fondu(0.045, 0, trait.sub(avance).abs()).mul(fondu(1, 0.96, trait)).mul(fondu(0, 0.01, trait));
  const ligne = fondu(0.011, 0.002, angle.sub(DISQUE).abs()).mul(etage.greaterThan(1.001).select(1, 0));
  matiere.emissiveNode = vec3(1, 0.72, 0.42).mul(ligne).mul(fait.mul(0.42).add(pointe.mul(0.9))).mul(levee.oneMinus());
  return matiere;
}

// La dure-mère : une membrane fine qui s'ouvre du centre vers les bords, comme un voile.
export function matiereVoile({ grain, voile, levee, temps }: Reglages): MeshPhongNodeMaterial {
  const matiere = new MeshPhongNodeMaterial({ transparent: true, shininess: 40, specular: 0x2c2522, fog: false });
  const limite = DISQUE + 0.02;
  const bord = voile.mul(limite).mul(sin(tour.mul(4).add(0.6)).mul(voile.oneMinus()).mul(0.22).add(1)).min(limite);
  const angle = mix(bord, float(limite), rang);
  const souleve = voile.mul(4).mul(voile.oneMinus()); // le bord se soulève pendant l'ouverture, puis se range sous l'os
  const pres = rang.div(0.3).negate().exp();
  const plis = sin(tour.mul(11)).mul(0.35).add(sin(tour.mul(6).add(2)).mul(0.3));
  const respire = sin(temps.mul(6.9)).mul(0.12).mul(voile.oneMinus()); // le battement du cœur la soulève à peine
  const hauteur = float(-0.4).add(souleve.mul(pres).mul(plis.add(3.4))).add(respire.mul(levee));
  const place = poserA(vers(angle), hauteur);
  matiere.positionNode = place;
  matiere.normalNode = transformNormalToView(varying(droit(place, hauteur).add(versLeBord.mul(souleve.mul(pres).mul(0.9))).add(constante(AVANT).mul(plis.mul(souleve).mul(0.12))))).normalize();
  const p = positionLocal;
  const veine = grain(p.add(grain(p, 120).mul(0.004)), 75).abs();
  const vaisseaux = fondu(0.075, 0.02, veine).mul(fondu(-0.25, 0.25, grain(p.add(3), 60)));
  matiere.colorNode = mix(vec3(0.78, 0.60, 0.54).mul(grain(p, 300).mul(0.09).add(1)), vec3(0.50, 0.17, 0.17), vaisseaux.mul(0.6));
  matiere.opacityNode = mix(0.96, 0.74, souleve);
  return matiere;
}

// Arachnoïde et liquide : des reflets d'eau sur le cortex, jamais assez vifs pour clignoter.
export function matiereFilm({ grain, film, temps }: Reglages): MeshBasicNodeMaterial {
  const matiere = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false });
  const place = poserA(vers(rang.mul(DISQUE + 0.02)), float(-1.2));
  matiere.positionNode = place;
  const p = positionLocal;
  const onde = float(1).sub(grain(p.add(vec3(0, temps.mul(0.35 / ONDE), temps.mul(0.2 / ONDE))), ONDE).abs().mul(2.2)).max(0).pow(6);
  const toile = float(1).sub(grain(p, 420).abs().mul(5)).max(0).pow(3);
  matiere.colorNode = vec3(0.42, 0.62, 0.72).mul(onde.mul(0.2).add(toile.mul(0.05)).add(0.035));
  matiere.opacityNode = film;
  return matiere;
}
