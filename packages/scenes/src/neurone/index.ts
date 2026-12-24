// Échelle 4 : un neurone humain, ses entrées, son impulsion. Ici, une unité vaut un millimètre.
import { Vector3 } from 'three/webgpu';
import { distancePour, type Cadre, type Contexte, type DefinitionScene, type Fidelite, type SceneActive } from '@neuromiwa/engine';
import { lisse } from '../lisse';
import { creerDecor } from './decor';
import { creerMachine, SORTIE } from './machine';
import { chargerModele, type Partie } from './modele';
import LISTE from './pieces.json';
import { creerSignaux, LIEUX } from './signaux';
import { viserParmi } from './viser';

const SENS = new Vector3(-0.5, 0.12, -0.86); // de ce côté, aucune branche ne passe devant le corps cellulaire
const RAYON_VU = 0.095; // mm : le corps cellulaire et le départ de toutes ses branches
const CADRES: Readonly<Record<Partie, { readonly rayon: number; readonly sens: Vector3 }>> = {
  'corps-cellulaire': { rayon: 0.024, sens: new Vector3(-0.45, 0.2, -0.87) },
  dendrites: { rayon: 0.13, sens: SENS },
  epines: { rayon: 0.011, sens: new Vector3(-0.7, 0.25, -0.7) },
  axone: { rayon: 0.055, sens: new Vector3(-0.35, -0.1, -0.93) },
  gaine: { rayon: 0.07, sens: new Vector3(-0.4, -0.15, -0.9) },
};
const FICHIERS = { mobile: 'neurone-leger.glb', bureau: 'neurone-fin.glb' } as const;
// Les deux faces d'une comparaison : une partie du vrai neurone, et ce qui lui répond dans le neurone artificiel.
const COMPARAISONS: Readonly<Record<string, { readonly cerveau: Partie; readonly machine: Vector3 }>> = {
  neurone: { cerveau: 'corps-cellulaire', machine: new Vector3() }, // la somme
  impulsion: { cerveau: 'axone', machine: SORTIE.clone().multiplyScalar(0.5) }, // la valeur, en route vers la sortie
};
const SOUS_LE_NOYAU = 0.012; // mm : l'icône du corps cellulaire laisse voir le noyau
const estPartie = (id: string | null): id is Partie => id !== null && id in CADRES;

async function charger(contexte: Contexte): Promise<SceneActive> {
  const { scene, camera, niveau, temps, vivant } = contexte;
  const signaux = creerSignaux(contexte);
  const decor = await creerDecor(contexte, signaux.corps);
  const modele = await chargerModele(contexte, signaux, decor.milieu, FICHIERS[niveau]).catch((erreur: unknown) => {
    decor.liberer(); // rien ne reste en mémoire d'un chargement manqué
    signaux.liberer();
    throw erreur;
  });
  const machine = creerMachine(contexte, decor.cote.not());
  const voisins = decor.peupler(modele.voisin);
  scene.add(modele.groupe, machine.forme);
  const placeDe = (partie: Partie): Vector3 => (partie === 'corps-cellulaire' ? modele.lieu(partie).setY(-SOUS_LE_NOYAU) : modele.lieu(partie));
  const recul = (rayon: number): number => distancePour(camera.fov, camera.aspect, rayon);
  const triangles = modele.triangles + voisins * ((modele.voisin.geometry.index?.count ?? 0) / 3) + (machine.forme.geometry.getAttribute('position').count / 3);
  return {
    triangles,
    suivre: () => {
      signaux.suivre(temps.value, vivant.value > 0);
      // De loin, le neurone entier reste net ; de près, le tissu se referme autour de lui.
      decor.milieu.portee.value = 0.3 + 0.9 * lisse(0.4, 1.3, camera.position.length());
      return { lieu: signaux.lieu(temps.value), dedans: false };
    },
    agir: () => { signaux.envoyer(temps.value); },
    choisir: modele.isoler,
    reperer: (id, face) => {
      if (estPartie(id)) return placeDe(id);
      const paire = COMPARAISONS[id];
      return paire ? (face === 'machine' ? paire.machine : placeDe(paire.cerveau)) : null;
    },
    couper: (part) => { decor.couper(part); machine.forme.visible = part < 1; },
    viser: ({ ray }) => (ray.at(1, new Vector3()).project(camera).x / 2 + 0.5 > decor.part() ? null : viserParmi(modele.reperes, ray.origin, ray.direction, decor.milieu.portee.value * 3)),
    cadrer: (vue, id): Cadre => {
      if (estPartie(id) && vue === 'depart') return { cible: modele.lieu(id), sens: CADRES[id].sens, distance: recul(CADRES[id].rayon) };
      const general = { cible: new Vector3(), distance: recul(RAYON_VU) };
      return vue === 'retour' ? general : { ...general, sens: SENS };
    },
    liberer: () => { machine.forme.removeFromParent(); machine.liberer(); modele.liberer(); decor.liberer(); signaux.liberer(); },
  };
}

export const neurone: DefinitionScene = {
  id: 'neurone',
  echelle: 4,
  metresParUnite: 1e-3,
  dossier: 'neurone-v1',
  points: LISTE.map((p) => p.id),
  lieux: LIEUX,
  fidelite: { ...Object.fromEntries(LISTE.map((p): [string, Fidelite] => [p.id, p.fidelite as Fidelite])), decor: 'schematique' },
  budgets: { mobile: { octets: 2.2e6, triangles: 200_000 }, bureau: { octets: 5e6, triangles: 520_000 } },
  fichiers: {
    mobile: [FICHIERS.mobile, '../cerveau-v2/tissu-2k.webp', '../cerveau-v2/machine-2k.webp'],
    bureau: [FICHIERS.bureau, '../cerveau-v2/tissu-4k.webp', '../cerveau-v2/machine-4k.webp'],
  },
  distances: { min: 0.018, max: 1.5 },
  peutEntrer: false,
  aMiroir: true,
  charger,
};
