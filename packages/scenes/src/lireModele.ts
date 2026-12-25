// Télécharge un modèle fabriqué dans Blender. Le même chemin pour le cerveau, le neurone et l'entrée.
import type { Group } from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { avecReprise } from '@neuromiwa/engine';

export async function lireModele(adresse: string): Promise<Group> {
  const { scene } = await avecReprise(() => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(adresse));
  return scene;
}
