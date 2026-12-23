// Scène témoin : presque vide. Elle prouve que le moteur, la page et les contrôles marchent sans aucun modèle 3D.
import { Color, Vector3 } from 'three/webgpu';
import { mix, positionWorldDirection, sin, vec3 } from 'three/tsl';
import type { DefinitionScene } from '@neuromiwa/engine';

const SENS: Readonly<Record<string, Vector3>> = {
  droite: new Vector3(1, 0, 0), gauche: new Vector3(-1, 0, 0), avant: new Vector3(0, 0, -1), dessus: new Vector3(0, 1, 0.01), dessous: new Vector3(0, -1, 0.01),
};

export const temoin: DefinitionScene = {
  id: 'temoin',
  echelle: 0,
  metresParUnite: 1,
  dossier: 'temoin',
  points: [],
  lieux: ['vide'],
  fidelite: { decor: 'schematique' },
  budgets: { mobile: { octets: 0, triangles: 0 }, bureau: { octets: 0, triangles: 0 } },
  fichiers: { mobile: [], bureau: [] },
  distances: { min: 0.1, max: 1 },
  peutEntrer: false,
  aMiroir: false,
  charger: async ({ scene, temps, vivant }) => {
    scene.background = new Color(0x2a0d10);
    const lueur = sin(temps.mul(0.6)).mul(0.03).mul(vivant).add(0.16);
    scene.backgroundNode = mix(vec3(0.05, 0.012, 0.014), vec3(1, 0.3, 0.24).mul(lueur), positionWorldDirection.y.mul(0.5).add(0.5));
    return {
      triangles: 0,
      suivre: () => ({ lieu: 'vide', dedans: false }),
      choisir: () => undefined,
      viser: () => null,
      cadrer: (vue) => ({ cible: new Vector3(), sens: SENS[vue] ?? new Vector3(0.9, 0.3, -0.6), distance: 0.4 }),
      liberer: () => { scene.backgroundNode = null; },
    };
  },
};
