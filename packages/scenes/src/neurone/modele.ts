// Charge le neurone fabriqué dans Blender, pose ses matières et sait où se trouve chaque partie.
import { Mesh, Vector3, type BufferGeometry, type Group, type Object3D } from 'three/webgpu';
import { float, mix, positionWorld, uniform } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { Contexte } from '@neuromiwa/engine';
import { creerMatiere, type Milieu, type Reglage } from './matiere';
import LISTE from './pieces.json';
import { CHEMIN_MAX_MM, type Signaux } from './signaux';
import type { Reperes } from './viser';

export type Partie = 'corps-cellulaire' | 'dendrites' | 'epines' | 'axone' | 'gaine';
interface Sommet { readonly place: Vector3; readonly chemin: number }
export interface Modele {
  readonly groupe: Group;
  readonly voisin: Mesh;
  readonly triangles: number;
  readonly reperes: Reperes;
  readonly lieu: (partie: Partie) => Vector3;
  readonly isoler: (partie: string | null) => void;
  readonly liberer: () => void;
}
const COULEURS = Object.fromEntries(LISTE.map((p) => [p.id, p.couleur])) as Readonly<Record<Partie, string>>;
const BORD_DU_CORPS = [0.011, 0.02] as const; // mm : le corps cellulaire finit là, les dendrites commencent
const EFFACE = 0.16;
const PAS_REPERES = 11; // un sommet sur onze suffit pour le doigt

function lireSommets(maille: Mesh, pas: number): readonly Sommet[] {
  const [place, uv] = [maille.geometry.getAttribute('position'), maille.geometry.getAttribute('uv')];
  return Array.from({ length: Math.floor(place.count / pas) }, (_, i) => ({ place: new Vector3().fromBufferAttribute(place, i * pas).applyMatrix4(maille.matrixWorld), chemin: uv.getX(i * pas) * CHEMIN_MAX_MM }));
}
function trouver(racine: Object3D, nom: string): Mesh {
  const objet = racine.getObjectByName(nom);
  const maille = objet instanceof Mesh ? objet : objet?.children.find((e): e is Mesh => e instanceof Mesh);
  if (!maille) throw new Error(`Pièce absente du neurone : ${nom}`);
  return maille as Mesh;
}
const compter = (g: BufferGeometry): number => (g.index?.count ?? g.getAttribute('position').count) / 3;
const milieu = (sommets: readonly Sommet[], de: number, a: number): Vector3 => {
  const choisis = sommets.filter((s) => s.chemin >= de && s.chemin <= a);
  return choisis.reduce((total, s) => total.add(s.place), new Vector3()).divideScalar(Math.max(1, choisis.length));
};

export async function chargerModele(contexte: Contexte, signaux: Signaux, milieuVivant: Milieu, fichier: string): Promise<Modele> {
  const { scene: groupe } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(contexte.adresse(fichier));
  groupe.updateMatrixWorld(true);
  const [corps, epines, axone, gaine, voisin] = ['corps', 'epines', 'axone', 'gaine', 'voisin'].map((nom) => trouver(groupe, nom)) as [Mesh, Mesh, Mesh, Mesh, Mesh];
  const presences: Readonly<Record<Partie, Reglage>> = { 'corps-cellulaire': uniform(1), dendrites: uniform(1), epines: uniform(1), axone: uniform(1), gaine: uniform(1) };
  const auCorps = positionWorld.length().sub(BORD_DU_CORPS[0]).div(BORD_DU_CORPS[1] - BORD_DU_CORPS[0]).clamp(0, 1);
  const matieres = [
    [corps, creerMatiere({ couleur: COULEURS.dendrites, eclat: signaux.dendrites, presence: mix(presences['corps-cellulaire'], presences.dendrites, auCorps), noyau: true }, contexte, milieuVivant)],
    [epines, creerMatiere({ couleur: COULEURS.epines, eclat: signaux.dendrites, presence: presences.epines }, contexte, milieuVivant)],
    [axone, creerMatiere({ couleur: COULEURS.axone, eclat: signaux.axone.mul(1.15), presence: presences.axone }, contexte, milieuVivant)],
    [gaine, creerMatiere({ couleur: COULEURS.gaine, eclat: signaux.axone.mul(float(0.4)), presence: presences.gaine }, contexte, milieuVivant)],
  ] as const;
  matieres.forEach(([maille, matiere]) => { maille.material = matiere; });
  voisin.removeFromParent();

  const sommets: Readonly<Record<'corps' | 'epines' | 'axone' | 'gaine', readonly Sommet[]>> = {
    corps: lireSommets(corps, PAS_REPERES), epines: lireSommets(epines, PAS_REPERES), axone: lireSommets(axone, PAS_REPERES), gaine: lireSommets(gaine, 3),
  };
  const reperes = [
    ...sommets.corps.map((s) => ({ s, partie: s.place.length() < 0.014 ? 'corps-cellulaire' : 'dendrites' })),
    ...(['epines', 'axone', 'gaine'] as const).flatMap((partie) => sommets[partie].map((s) => ({ s, partie }))),
  ];
  const epine = sommets.epines.filter((s) => s.place.y > 0.05 && s.place.y < 0.09).toSorted((a, b) => Math.abs(a.place.x) - Math.abs(b.place.x))[0]; // sur la grande dendrite du haut
  const lieux: Readonly<Record<Partie, Vector3>> = {
    'corps-cellulaire': new Vector3(), dendrites: new Vector3(0, 0.03, 0), epines: epine?.place ?? new Vector3(0, 0.07, 0),
    axone: milieu(sommets.axone, 0.02, 0.05), gaine: milieu(sommets.gaine, 0.05, 0.12),
  };
  return {
    groupe, voisin,
    triangles: [corps, epines, axone, gaine].reduce((n, m) => n + compter(m.geometry), 0),
    reperes: { places: Float32Array.from(reperes.flatMap(({ s }) => s.place.toArray())), parties: reperes.map((r) => r.partie) },
    lieu: (partie) => lieux[partie].clone(),
    isoler: (partie) => { (Object.keys(presences) as Partie[]).forEach((p) => { presences[p].value = !partie || p === partie ? 1 : EFFACE; }); },
    liberer: () => {
      groupe.removeFromParent();
      matieres.forEach(([maille, matiere]) => { maille.geometry.dispose(); matiere.dispose(); });
      voisin.geometry.dispose();
    },
  };
}
