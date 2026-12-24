// Le contrat d'une scène. Ajouter une échelle, c'est ajouter un dossier dans packages/scenes et une ligne dans la liste du site.
import type { PerspectiveCamera, Raycaster, Scene, UniformNode, Vector3 } from 'three/webgpu';
import type { Niveau } from './qualite';

export type Fidelite = 'mesure' | 'reconstruit' | 'schematique';
export interface Budget { readonly octets: number; readonly triangles: number }

export interface Contexte {
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  readonly niveau: Niveau;
  readonly temps: UniformNode<'float', number>; // secondes ; toute animation passe par lui, jamais par l'horloge
  readonly vivant: UniformNode<'float', number>; // 1 : animé, 0 : mouvement réduit
  readonly adresse: (fichier: string) => string;
}

// Où placer la caméra. Ce qui manque garde sa valeur actuelle.
export interface Cadre {
  readonly cible?: Vector3;
  readonly sens?: Vector3;
  readonly distance?: number;
  readonly duree?: number;
}

export interface Etat {
  readonly lieu: string; // clé de texte, traduite par le site
  readonly dedans: boolean;
}

// Les deux côtés du miroir.
export type Face = 'cerveau' | 'machine';

export interface SceneActive {
  readonly triangles: number;
  readonly suivre: () => Etat; // appelé à chaque image, avant l'affichage
  readonly choisir: (point: string | null) => void;
  readonly viser: (ligne: Raycaster) => string | null;
  readonly agir?: () => void; // le geste que la scène propose : sur le neurone, envoyer une entrée
  readonly couper?: (part: number) => void; // miroir : part de l'écran donnée au cerveau, de 1 (tout) à 0
  readonly montrer?: (presence: Exclude<Presence, 'rien'>) => void; // à la fin de l'entrée, le modèle paraît d'abord seul
  readonly reperer?: (id: string, face: Face) => Vector3 | null; // où se trouve cet élément maintenant : la page y pose son icône d'information
  readonly cadrer: (vue: Vue, point: string | null) => Cadre;
  readonly liberer: () => void;
}

// « retour » : revenir au tout sans changer l'angle choisi par le visiteur.
export type Vue = 'depart' | 'retour' | 'entree' | 'droite' | 'gauche' | 'avant' | 'dessus' | 'dessous';

// L'entrée d'une scène : elle se joue une fois, pendant que la scène se charge, et finit exactement sur la vue « depart ».
export type Presence = 'rien' | 'sujet' | 'tout'; // ce que l'entrée laisse voir de la scène : rien, son modèle seul, ou tout
export interface Etape {
  readonly id: string; // clé de texte
  readonly debut: number; // secondes
  readonly image?: number; // instant montré en image fixe quand le mouvement est réduit
}
export interface Prise {
  readonly cible: Vector3;
  readonly sens: Vector3;
  readonly distance: number;
  readonly presence: Presence;
}
export interface EntreeActive {
  readonly triangles: number;
  readonly poser: (instant: number, arrivee: Cadre | null, veille: number) => Prise; // met les couches en place et rend la place de la caméra ; veille : secondes d'attente avant le départ
  readonly rejoindre: (scene: Scene) => void; // place une doublure des couches dans la scène, pour les moments où l'on voit les deux
  readonly liberer: () => void;
}
export interface DefinitionEntree {
  readonly etapes: readonly Etape[];
  readonly duree: number;
  readonly attente: number; // instant où l'entrée patiente si la scène n'est pas encore prête
  readonly budget: Budget;
  readonly fichiers: readonly string[];
  // « dehors » : sa propre scène, déjà éclairée. Préparer le cerveau à côté ne la dérange pas.
  readonly charger: (contexte: Contexte, dehors: Scene) => Promise<EntreeActive>;
}

export interface DefinitionScene {
  readonly id: string;
  readonly echelle: number; // rang dans la plongée : 0 l'entrée, 6 la molécule
  readonly metresParUnite: number;
  readonly dossier: string; // sous-dossier des fichiers 3D
  readonly points: readonly string[]; // structures que l'on peut choisir ; chacune a sa carte
  readonly lieux: readonly string[]; // toutes les clés que suivre() peut rendre
  readonly fidelite: Readonly<Record<string, Fidelite>>; // une étiquette par point, plus « decor »
  readonly budgets: Readonly<Record<Niveau, Budget>>;
  readonly fichiers: Readonly<Record<Niveau, readonly string[]>>;
  readonly distances: { readonly min: number; readonly max: number };
  readonly peutEntrer: boolean;
  readonly aMiroir: boolean; // la scène a une face « machine »
  readonly entree?: DefinitionEntree;
  readonly charger: (contexte: Contexte) => Promise<SceneActive>;
}

const PLAFONDS: Readonly<Record<Niveau, Budget>> = {
  mobile: { octets: 8e6, triangles: 300_000 },
  bureau: { octets: 25e6, triangles: 1_500_000 },
};

// Contrôle automatique : rend la liste des manquements, vide si la scène respecte le contrat.
export function verifierScene(scene: DefinitionScene): readonly string[] {
  const doublons = scene.points.filter((p, i) => scene.points.indexOf(p) !== i);
  const sansEtiquette = [...scene.points, 'decor'].filter((p) => !scene.fidelite[p]);
  const niveaux = Object.keys(PLAFONDS) as Niveau[];
  return [
    /^[a-z][a-z0-9-]*$/.test(scene.id) ? '' : `identifiant invalide : « ${scene.id} »`,
    Number.isInteger(scene.echelle) && scene.echelle >= 0 && scene.echelle <= 6 ? '' : 'échelle hors de 0 à 6',
    scene.metresParUnite > 0 ? '' : 'unité de longueur absente',
    scene.distances.min > 0 && scene.distances.max > scene.distances.min ? '' : 'distances de caméra incohérentes',
    scene.lieux.length > 0 ? '' : 'aucun lieu déclaré',
    ...doublons.map((p) => `point en double : ${p}`),
    ...sansEtiquette.map((p) => `étiquette de fidélité absente : ${p}`),
    ...niveaux.flatMap((n) => (['octets', 'triangles'] as const)
      .filter((k) => !(scene.budgets[n][k] >= 0 && scene.budgets[n][k] <= PLAFONDS[n][k]))
      .map((k) => `budget ${n} dépassé : ${k}`)),
  ].filter(Boolean);
}
