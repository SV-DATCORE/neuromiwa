// Télécharge un modèle fabriqué dans Blender. Le même chemin pour le cerveau, le neurone et l'entrée.
import type { Group } from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { telecharger } from '@neuromiwa/engine';

export async function lireModele(adresse: string): Promise<Group> {
  const fichier = await telecharger(adresse);
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await fichier.arrayBuffer(), ''); // tout est dans le fichier : aucune autre adresse à lire
  return scene;
}
