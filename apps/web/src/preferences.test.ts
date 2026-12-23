import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const charger = async (): Promise<typeof import('./preferences')> => { vi.resetModules(); return import('./preferences'); };

describe('réglages gardés dans le navigateur', () => {
  const contenu = new Map<string, string>();
  beforeEach(() => {
    contenu.clear();
    vi.stubGlobal('localStorage', { getItem: (c: string) => contenu.get(c) ?? null, setItem: (c: string, v: string) => { contenu.set(c, v); } });
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('retrouve à la visite suivante le choix du visiteur, sans toucher au reste', async () => {
    const premiere = await charger();
    expect(premiere.lire()).toEqual({ image: 'auto', mouvement: 'appareil', inclinaison: false, entreeVue: false });
    premiere.changer({ mouvement: 'reduit' });
    premiere.changer({ image: 'texte' });
    expect((await charger()).lire()).toEqual({ image: 'texte', mouvement: 'reduit', inclinaison: false, entreeVue: false });
  });
  it('se souvient que l’entrée a été vue', async () => {
    (await charger()).changer({ entreeVue: true });
    expect((await charger()).lire().entreeVue).toBe(true);
    contenu.set('neuromiwa.preferences', '{"entreeVue":"oui"}'); // valeur abîmée : on la rejoue
    expect((await charger()).lire().entreeVue).toBe(false);
  });
  it('marche encore quand le navigateur interdit le stockage', async () => {
    const refuser = (): never => { throw new Error('interdit'); };
    vi.stubGlobal('localStorage', { getItem: refuser, setItem: refuser });
    const { changer, lire } = await charger();
    changer({ image: 'legere' });
    expect(lire()).toEqual({ image: 'legere', mouvement: 'appareil', inclinaison: false, entreeVue: false });
  });
});
