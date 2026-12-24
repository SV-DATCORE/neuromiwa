import { PerspectiveCamera, Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { projeter } from './reperes';

const camera = new PerspectiveCamera(44, 0.5, 0.001, 4);
camera.position.set(0, 0, 1);
camera.updateMatrixWorld();

describe('un élément de la scène sur l’image', () => {
  it('le point visé est au centre', () => {
    const place = projeter(new Vector3(), camera);
    expect([place?.x, place?.y].map((v) => v?.toFixed(3))).toEqual(['0.500', '0.500']);
  });
  it('la droite et le haut vont dans le bon sens', () => {
    const place = projeter(new Vector3(0.05, 0.05, 0), camera);
    expect(place?.x).toBeGreaterThan(0.5);
    expect(place?.y).toBeLessThan(0.5);
  });
  it('un élément inconnu ou derrière la caméra n’a pas de place', () => { expect([projeter(null, camera), projeter(new Vector3(0, 0, 1.5), camera)]).toEqual([null, null]); });
  it('ne déplace pas l’élément', () => {
    const lieu = new Vector3(0.05, 0.05, 0);
    projeter(lieu, camera);
    expect(lieu.toArray()).toEqual([0.05, 0.05, 0]);
  });
});
