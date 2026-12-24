import { afterEach, describe, expect, it, vi } from 'vitest';
import { elan, ELAN_S, reculArrivee, sensVers, voiler } from './passage';
import { creerSeuil, ecouterSeuil } from './seuil';

describe('passer d’une échelle à l’autre', () => {
  it('du cerveau au neurone on descend, l’inverse remonte', () => { expect([sensVers(1, 4), sensVers(4, 1)]).toEqual(['descendre', 'monter']); });
  it.each(['descendre', 'monter'] as const)('%s : la caméra part sans à-coup et ne s’arrête jamais', (sens) => {
    const signe = sens === 'descendre' ? -1 : 1;
    expect(elan(sens, 0)).toBe(1);
    expect(Math.abs(elan(sens, 0.02) - 1)).toBeLessThan(0.002);
    for (let t = 0.05; t < 6; t += 0.05) expect((elan(sens, t + 0.05) - elan(sens, t)) * signe).toBeGreaterThan(0);
    expect(Math.abs(elan(sens, ELAN_S) - 1)).toBeGreaterThan(0.25); // l'élan est déjà franc quand l'échange a lieu
  });
  it('on arrive de plus loin en plongeant, de plus près en remontant', () => {
    expect(reculArrivee('descendre')).toBeGreaterThan(1);
    expect(reculArrivee('monter')).toBeLessThan(1);
  });
});

describe('l’image quittée', () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  const monter = (dessin: object | null): { copie: Record<string, unknown>; toile: HTMLCanvasElement; apres: ReturnType<typeof vi.fn> } => {
    const copie = { getContext: () => dessin, animate: vi.fn(() => ({ finished: Promise.resolve() })), remove: vi.fn() };
    const apres = vi.fn();
    vi.stubGlobal('document', { createElement: () => copie });
    return { copie, apres, toile: { width: 8, height: 4, parentElement: {}, after: apres } as unknown as HTMLCanvasElement };
  };
  it('est copiée, grandit, s’efface, puis disparaît', async () => {
    const dessin = { drawImage: vi.fn() };
    const { copie, toile, apres } = monter(dessin);
    expect(voiler(toile, 'descendre', false)).toBe(copie);
    expect([copie.width, copie.height, dessin.drawImage.mock.calls.length, apres.mock.calls.length]).toEqual([8, 4, 1, 1]);
    expect(JSON.stringify(vi.mocked(copie.animate as () => void).mock.calls)).toContain('scale(2.6)');
    await Promise.resolve(); await Promise.resolve();
    expect(copie.remove).toHaveBeenCalled();
  });
  it.each([['descendre', true], ['monter', false]] as const)('en mouvement réduit ou en remontant, elle s’efface sans changer de taille (%s)', (sens, calme) => {
    const { copie, toile } = monter({ drawImage: vi.fn() });
    voiler(toile, sens, calme);
    expect(JSON.stringify(vi.mocked(copie.animate as () => void).mock.calls)).not.toContain('scale');
  });
  it('sans dessin possible, le passage a lieu quand même', () => { expect(voiler(monter(null).toile, 'monter', false)).toBeNull(); });
});

describe('insister pour changer d’échelle', () => {
  it('au bord, il faut insister ; ailleurs, rien ne se passe', () => {
    const seuil = creerSeuil();
    expect([0, 100, 200].map((t) => seuil.pousser(0.4, 'descendre', t))).toEqual([null, null, 'descendre']);
    expect([300, 400, 500, 600].map((t) => seuil.pousser(0.6, null, t))).toEqual([null, null, null, null]);
  });
  it('un geste lent, contraire ou nul remet le compte à zéro', () => {
    const seuil = creerSeuil();
    expect([seuil.pousser(0.8, 'descendre', 0), seuil.pousser(0.8, 'descendre', 2000)]).toEqual([null, null]);
    expect([seuil.pousser(-0.8, 'descendre', 2100), seuil.pousser(0.3, 'descendre', 2200), seuil.pousser(0, 'descendre', 2300)]).toEqual([null, null, null]);
    expect([seuil.pousser(-0.6, 'monter', 3000), seuil.pousser(-0.6, 'monter', 3100)]).toEqual([null, 'monter']);
  });
  it('suit la molette et le pincement, puis se retire', () => {
    const ecouteurs = new Map<string, (e: object) => void>();
    const toile = { addEventListener: (n: string, f: (e: object) => void) => { ecouteurs.set(n, f); }, removeEventListener: (n: string) => { ecouteurs.delete(n); } } as unknown as HTMLCanvasElement;
    const franchis: string[] = [];
    let bord: 'descendre' | 'monter' = 'descendre';
    const arreter = ecouterSeuil(toile, () => bord, (s) => { franchis.push(s); });
    const envoyer = (nom: string, e: object): void => { ecouteurs.get(nom)?.({ pointerType: 'touch', ...e }); };
    envoyer('wheel', { deltaY: -300 });
    bord = 'monter';
    envoyer('pointerdown', { pointerId: 1, clientX: 0, clientY: 0 });
    envoyer('pointerdown', { pointerId: 2, clientX: 200, clientY: 0 });
    envoyer('pointermove', { pointerId: 3, clientX: 9, clientY: 9 });
    envoyer('pointermove', { pointerId: 2, clientX: 100, clientY: 0 });
    envoyer('pointerup', { pointerId: 2 });
    envoyer('pointermove', { pointerId: 1, clientX: 90, clientY: 0 });
    expect(franchis).toEqual(['descendre', 'monter']);
    arreter();
    expect(ecouteurs.size).toBe(0);
  });
});
