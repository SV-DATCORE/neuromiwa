// L'entrée : on traverse la peau, l'os et les enveloppes jusqu'au cortex. Étiquette « Schématique » : tout est modelé par nous.
import { Group, Mesh, SphereGeometry, Vector3, type Material, type Object3D, type Scene } from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { Contexte, DefinitionEntree, EntreeActive } from '@neuromiwa/engine';
import { LUMIERE_DU_DECOR } from '../cerveau/decor';
import { deplier, formeDisque, formeOs, formeSouple } from './formes';
import { creerReglages, matiereFilm, matiereOs, matierePeau, matierePoils, matiereSalle, matiereTete, matiereVoile } from './matieres';
import { attitude } from './tour';
import { AVANT, AXE, COTE, DEROULE, gestes, NUQUE, OS_MM, PASSAGE, prise, surface, type Gestes } from './trajet';

const BUSTE = 'buste-20k.glb';

// Le disque monte, bascule et sort de l'image par le haut.
function leverDisque(disque: Object3D, centre: Vector3, { levee }: Gestes): void {
  disque.position.copy(centre).addScaledVector(AXE, 0.03 * levee).addScaledVector(COTE, 0.12 * levee ** 2).addScaledVector(AVANT, 0.02 * levee ** 2);
  disque.quaternion.setFromAxisAngle(AVANT, -0.9 * levee);
}

interface Copie { readonly groupe: Object3D; readonly tete: Object3D; readonly disque: Object3D }
function reperer(groupe: Object3D): Copie {
  const [tete, disque] = [groupe.getObjectByName('tete'), groupe.getObjectByName('disque')];
  if (!tete || !disque) throw new Error('Entrée incomplète');
  return { groupe, tete, disque };
}

async function charger(contexte: Contexte, dehors: Scene): Promise<EntreeActive> {
  const { scene, camera } = contexte;
  const { scene: racine } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(contexte.adresse(BUSTE));
  const reglages = creerReglages(contexte);
  const centre = surface(AXE, OS_MM / 2);
  const poser = (mesh: Mesh, ordre = 0): Mesh => Object.assign(mesh, { renderOrder: ordre, frustumCulled: false });

  racine.updateMatrixWorld();
  const chair: Mesh[] = [];
  racine.traverse((objet) => { if (objet instanceof Mesh) chair.push(poser(new Mesh(deplier(objet), objet.name === 'poils' ? matierePoils(reglages) : matiereTete(reglages)))); });
  const disque = Object.assign(poser(new Mesh(formeDisque(centre), matiereOs(reglages, centre))), { name: 'disque' });
  // Les couches de l'ouverture suivent la tête d'un bloc, autour de la nuque.
  const couches = new Group().add(
    disque, poser(new Mesh(formeOs(), matiereOs(reglages))),
    poser(new Mesh(formeSouple(3), matiereFilm(reglages)), 1), poser(new Mesh(formeSouple(18), matiereVoile(reglages)), 2), poser(new Mesh(formeSouple(30), matierePeau(reglages)), 3),
  );
  couches.position.copy(NUQUE).negate();
  const tete = Object.assign(new Group().add(couches), { name: 'tete' });
  tete.position.copy(NUQUE);
  tete.rotation.order = 'YXZ';
  const groupe = new Group().add(poser(new Mesh(new SphereGeometry(3, 24, 12), matiereSalle()), -10), ...chair, tete);
  dehors.add(groupe);
  let copies: readonly Copie[] = [reperer(groupe)]; // les mêmes couches, au plus une fois par scène
  const mailles: Mesh[] = [];
  groupe.traverse((objet) => { if (objet instanceof Mesh) mailles.push(objet); });

  return {
    triangles: mailles.reduce((n, m) => n + (m.geometry.index?.count ?? 0) / 3, 0),
    poser: (instant, arrivee, veille) => {
      const etat = gestes(instant);
      const { buste, cou, hoche, souffle } = attitude(instant, veille);
      const valeurs = { ...etat, cou, hoche, souffle };
      for (const cle of ['translucide', 'peau', 'trait', 'levee', 'voile', 'film', 'cou', 'hoche', 'souffle'] as const) reglages[cle].value = valeurs[cle];
      for (const copie of copies) {
        copie.groupe.rotation.y = buste;
        copie.tete.rotation.set(hoche, cou, 0);
        leverDisque(copie.disque, centre, etat);
        copie.disque.visible = etat.levee < 1;
        copie.groupe.visible = instant < PASSAGE;
      }
      scene.environmentIntensity = LUMIERE_DU_DECOR * etat.lumiere;
      return prise(instant, camera.fov, camera.aspect, arrivee);
    },
    rejoindre: (autre) => {
      const doublure = groupe.clone(); // formes et matières partagées : rien de plus en mémoire
      autre.add(doublure);
      copies = [...copies, reperer(doublure)];
    },
    liberer: () => {
      copies.forEach((copie) => { copie.groupe.removeFromParent(); });
      scene.environmentIntensity = LUMIERE_DU_DECOR;
      reglages.image.dispose();
      mailles.forEach((m) => { m.geometry.dispose(); (m.material as Material).dispose(); });
    },
  };
}

export const entree: DefinitionEntree = {
  ...DEROULE,
  budget: { octets: 0.2e6, triangles: 40_000 },
  fichiers: [BUSTE],
  charger,
};
