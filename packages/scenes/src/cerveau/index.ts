// Échelle 1 : le cerveau entier, ses 23 structures, et l'entrée dans le tissu.
import { Vector3, type Box3 } from 'three/webgpu';
import { avecReprise, distancePour, type Cadre, type Contexte, type DefinitionScene, type Face, type Fidelite, type Presence, type SceneActive, type Vue } from '@neuromiwa/engine';
import { entree } from '../entree';
import { creerDecor } from './decor';
import { creerOndesSurface } from './ondes';
import { auFond, decoderProximite, immersion, lieu, lireProximite, LIEUX, rayonOuverture, type FichierProximite } from './penetration';
import { chargerPieces } from './pieces';
import LISTE from './pieces.json';
import { PLACES } from '../places';

const CENTRE = new Vector3(0, 0, 0);
const MARGE = 0.86;
const FIBRES_VISIBLES_MM = 40;
const DUREE_SORTIE_MS = 4000; // plus vite, les plis défilent à trois flashs par seconde, la limite
const SENS: Readonly<Record<Exclude<Vue, 'retour'>, Vector3>> = {
  depart: new Vector3(0.9, 0.32, -0.6), entree: new Vector3(0.66, 0.30, -0.69),
  droite: new Vector3(1, 0.12, 0), gauche: new Vector3(-1, 0.12, 0), avant: new Vector3(0, 0.12, -1), dessus: new Vector3(0, 1, 0.01), dessous: new Vector3(0, -1, 0.01),
};
const ENTREE: Cadre = { cible: new Vector3(0.010, -0.002, 0.002), sens: SENS.entree, distance: 0.046, duree: 5200 };

const piedDe = (boite: Box3): Vector3 => boite.getCenter(new Vector3()).setY(boite.min.y);

async function lireCarte(adresse: string): Promise<FichierProximite> {
  return await avecReprise(async () => {
    const response = await fetch(adresse);
    if (!response.ok) throw Object.assign(new Error(`Carte de proximité : ${response.status}`), { response });
    return await response.json() as FichierProximite; // la forme est contrôlée par decoderProximite
  });
}

async function charger(contexte: Contexte): Promise<SceneActive> {
  const { camera } = contexte;
  const carte = decoderProximite(await lireCarte(contexte.adresse('proximite.json')));
  const proximite = lireProximite(carte);
  const decor = await creerDecor(contexte, carte);
  const pieces = await chargerPieces(contexte, decor);
  const ondesSurface = creerOndesSurface(proximite);
  const demi = (id: string | null): number => pieces.boite(id).getSize(new Vector3()).length() / 2;
  const rayon = demi(null);
  const recul = (taille: number, marge = 1): number => distancePour(camera.fov, camera.aspect, taille, marge);
  let choix: string | null = null;
  let presence: Exclude<Presence, 'rien'> = 'tout';
  let piedChoisi: Vector3 | null = null; // le bas de la structure choisie : son icône s'y pose sans la cacher

  // Une comparaison ne vise pas une pièce : le cortex et le réseau sont partout. Son icône reste donc devant le modèle pendant qu'il tourne.
  const surLeModele = (id: string, face: Face): Vector3 | null => {
    const place = PLACES.cerveau?.[id]?.[face];
    if (!place) return null;
    const profondeur = camera.position.distanceTo(CENTRE);
    const demi = Math.min(profondeur, recul(rayon, MARGE)) * Math.tan((camera.fov * Math.PI) / 360) * Math.min(1, camera.aspect);
    return new Vector3(place.x * demi, place.y * demi, -profondeur).applyMatrix4(camera.matrixWorld);
  };

  // De près, une structure se regarde par son côté du cerveau, avec le contour entier comme repère.
  const cadrerPiece = (id: string): Cadre => {
    const centre = pieces.boite(id).getCenter(new Vector3());
    const cote = Math.sign(centre.x) || 1;
    return { cible: centre, sens: new Vector3(cote * 0.86, 0.32, -0.45), distance: recul(Math.max(demi(id), rayon * (camera.aspect < 1 ? 0.92 : 0.62))) };
  };
  return {
    triangles: pieces.triangles,
    suivre: () => {
      const distance = proximite(camera.position);
      const { reglages, fibres } = decor;
      reglages.rayon.value = rayonOuverture(distance);
      reglages.immersion.value = immersion(distance);
      reglages.brume.value = choix ? immersion(distance) : 1;
      fibres.visible = presence === 'tout' && distance < FIBRES_VISIBLES_MM;
      decor.ondes.placer(ondesSurface(contexte.temps.value, camera.position));
      pieces.situer(auFond(distance));
      return { lieu: lieu(distance), dedans: distance < 0 };
    },
    choisir: (id) => { choix = id; piedChoisi = id ? piedDe(pieces.boite(id)) : null; pieces.isoler(id); },
    reperer: (id, face) => (id === choix ? piedChoisi : surLeModele(id, face)),
    couper: decor.couper,
    montrer: (nouvelle) => {
      if (nouvelle === presence) return;
      presence = nouvelle;
      decor.grains.visible = presence === 'tout';
    },
    viser: (ligne) => {
      if (ligne.ray.at(1, new Vector3()).project(camera).x / 2 + 0.5 > decor.part()) return null; // côté machine, aucune structure
      const bulle = decor.reglages.rayon.value;
      return pieces.viser(ligne, bulle, proximite(ligne.ray.at(bulle, new Vector3())));
    },
    cadrer: (vue, id) => {
      if (vue === 'entree') return ENTREE;
      if (id && vue === 'depart') return cadrerPiece(id);
      const cible = id ? pieces.boite(id).getCenter(new Vector3()) : CENTRE;
      const distance = recul(rayon, MARGE);
      if (vue === 'retour') return { cible, distance };
      return { cible, sens: SENS[vue], distance, ...(vue === 'depart' ? { duree: DUREE_SORTIE_MS } : {}) };
    },
    liberer: () => { pieces.liberer(); decor.liberer(); },
  };
}

const commun = ['proximite.json'];
export const cerveau: DefinitionScene = {
  id: 'cerveau',
  echelle: 1,
  metresParUnite: 1,
  dossier: 'cerveau-v2',
  points: LISTE.map((p) => p.id),
  lieux: LIEUX,
  // La forme extérieure vient de l'IRM. Les contours internes sont calculés à partir d'elle.
  fidelite: { ...Object.fromEntries(LISTE.map((p): [string, Fidelite] => [p.id, p.famille === 'externe' ? 'mesure' : 'reconstruit'])), decor: 'schematique' },
  budgets: { mobile: { octets: 2e6, triangles: 151_000 }, bureau: { octets: 4e6, triangles: 301_000 } },
  fichiers: {
    mobile: [...commun, 'cerveau-150k.glb', 'cavite-2k.webp', 'tissu-2k.webp', 'machine-2k.webp'],
    bureau: [...commun, 'cerveau-300k.glb', 'cavite-4k.webp', 'tissu-4k.webp', 'machine-4k.webp'],
  },
  distances: { min: 0.012, max: 0.75 },
  peutEntrer: true,
  aMiroir: true,
  entree,
  charger,
};
