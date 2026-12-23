import { PerspectiveCamera, Vector3 } from 'three/webgpu';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ecouterToucher } from './toucher';
import { creerVol } from './vol';

const CADRE = { left: 100, top: 50, width: 200, height: 100 };
function toucher(): { surface: EventTarget; recus: number[][]; oublier: () => void; jouer: (type: string, x: number, y: number, options?: object) => void } {
  const surface = Object.assign(new EventTarget(), { getBoundingClientRect: () => CADRE });
  const recus: number[][] = [];
  const oublier = ecouterToucher(surface as unknown as HTMLCanvasElement, (x, y) => { recus.push([x, y]); });
  const jouer = (type: string, clientX: number, clientY: number, options: object = {}): void => {
    surface.dispatchEvent(Object.assign(new Event(type), { clientX, clientY, pointerId: 1, button: 0, ...options }));
  };
  return { surface, recus, oublier, jouer };
}

describe('toucher', () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ['performance'] }); });
  afterEach(() => { vi.useRealTimers(); });
  it("rend la place du doigt dans l'image, même si elle ne commence pas en haut à gauche", () => {
    const t = toucher();
    t.jouer('pointerdown', 250, 75);
    t.jouer('pointerup', 252, 75);
    expect(t.recus[0]?.[0]).toBeCloseTo(0.52, 9);
    expect(t.recus[0]?.[1]).toBeCloseTo(0.5, 9);
  });
  it('ignore un glissement, un appui long, un clic droit, deux doigts et un geste annulé', () => {
    const t = toucher();
    t.jouer('pointerdown', 150, 75); t.jouer('pointerup', 170, 75);
    t.jouer('pointerdown', 150, 75); vi.advanceTimersByTime(500); t.jouer('pointerup', 150, 75);
    t.jouer('pointerdown', 150, 75, { button: 2 }); t.jouer('pointerup', 150, 75, { button: 2 });
    t.jouer('pointerdown', 150, 75); t.jouer('pointerdown', 160, 75, { pointerId: 2 }); t.jouer('pointerup', 160, 75, { pointerId: 2 }); t.jouer('pointerup', 150, 75);
    t.jouer('pointerdown', 150, 75); t.jouer('pointercancel', 150, 75); t.jouer('pointerup', 150, 75);
    expect(t.recus).toEqual([]);
    t.jouer('pointerdown', 150, 75); t.jouer('pointerup', 150, 75);
    expect(t.recus).toHaveLength(1);
  });
  it("n'écoute plus après l'arrêt", () => {
    const t = toucher();
    t.oublier();
    t.jouer('pointerdown', 150, 75); t.jouer('pointerup', 150, 75);
    expect(t.recus).toEqual([]);
  });
});

describe('déplacement de la caméra', () => {
  const preparer = (): { camera: PerspectiveCamera; cible: Vector3; vol: ReturnType<typeof creerVol> } => {
    const camera = new PerspectiveCamera();
    camera.position.set(0, 0, 0.4);
    const cible = new Vector3();
    return { camera, cible, vol: creerVol(camera, { target: cible } as unknown as OrbitControls) };
  };
  const cadre = { cible: new Vector3(0.05, 0, 0), sens: new Vector3(2, 0, 0), distance: 0.1, duree: 1000 };
  it('arrive au bon endroit dans le temps prévu', () => {
    const { camera, cible, vol } = preparer();
    vol.aller(cadre, false);
    vol.avancer(5000);
    expect(camera.position.z).toBeCloseTo(0.4, 6);
    vol.avancer(5500);
    expect(camera.position.x).toBeGreaterThan(0.02);
    vol.avancer(6000);
    expect(camera.position.toArray().map((v) => Number(v.toFixed(6)))).toEqual([0.15, 0, 0]);
    camera.position.set(1, 1, 1);
    vol.avancer(7000); // arrivé : le visiteur est libre
    expect([camera.position.x, cible.x]).toEqual([1, 0.05]);
  });
  it('va tout de suite au but en mouvement réduit, et garde ce qui manque', () => {
    const { camera, vol } = preparer();
    vol.aller({ distance: 0.2 }, true);
    expect(camera.position.toArray()).toEqual([0, 0, 0.2]);
  });
  it("s'arrête dès que le visiteur reprend la main", () => {
    const { camera, vol } = preparer();
    vol.aller(cadre, false);
    vol.avancer(0);
    vol.arreter();
    vol.avancer(1000);
    expect(camera.position.z).toBeCloseTo(0.4, 6);
  });
});
