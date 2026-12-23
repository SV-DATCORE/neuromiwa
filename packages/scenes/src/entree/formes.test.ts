import { Vector3, type BufferGeometry } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { formeDisque, formeOs, formeSouple, TOURS } from './formes';
import { AXE, OS_MM, surface } from './trajet';

const centre = surface(AXE, OS_MM / 2);
const formes: readonly (readonly [string, () => BufferGeometry, number])[] = [
  ['os', formeOs, 18], ['disque', () => formeDisque(centre), 24], ['peau', () => formeSouple(30), 30], ['voile', () => formeSouple(18), 18],
];
const coin = (g: BufferGeometry, nom: string, i: number): Vector3 => new Vector3().fromBufferAttribute(g.getAttribute(nom), g.index?.getX(i) ?? 0);

describe('les maillages de l’entrée', () => {
  it.each(formes)('%s : des nombres valides et la bonne taille', (_nom, creer, rangs) => {
    const g = creer();
    expect((g.index?.count ?? 0) / 3).toBe(rangs * TOURS * 2);
    for (const nom of ['position', 'normal', 'reperes']) expect(Array.from(g.getAttribute(nom).array).every(Number.isFinite)).toBe(true);
  });
  it.each(formes.slice(0, 2))('%s : chaque face regarde du côté de sa normale', (_nom, creer) => {
    const g = creer();
    for (let i = 0; i < (g.index?.count ?? 0); i += 3) {
      const [a, b, c] = [coin(g, 'position', i), coin(g, 'position', i + 1), coin(g, 'position', i + 2)];
      const face = b.sub(a).cross(c.sub(a));
      expect(face.dot(coin(g, 'normal', i))).toBeGreaterThanOrEqual(-1e-12); // au centre du disque, le premier triangle est plat
    }
  });
  it('le disque est posé autour de son propre centre', () => {
    const g = formeDisque(centre);
    g.computeBoundingSphere();
    expect(g.boundingSphere?.center.length()).toBeLessThan(0.006);
  });
});
