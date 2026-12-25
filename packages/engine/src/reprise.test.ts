import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { avecReprise, PAUSES_MS } from './reprise';

const coupure = (): Error => new TypeError('Failed to fetch');
const refus = (status: number): Error => Object.assign(new Error(`responded with ${status}`), { response: { status } });
// Rejoue une suite de réponses : une erreur est lancée, le reste est rendu. Les pauses sont notées, sans attendre.
function jouer(reponses: readonly unknown[], dureeMs = 100): { resultat: Promise<unknown>; demandes: () => number; pauses: number[] } {
  let demandes = 0;
  let heure = 0;
  const pauses: number[] = [];
  const resultat = avecReprise(() => {
    const reponse = reponses[demandes];
    demandes += 1;
    heure += dureeMs;
    return reponse instanceof Error ? Promise.reject(reponse) : Promise.resolve(reponse);
  }, { attendre: (ms) => { pauses.push(ms); return Promise.resolve(); }, heure: () => heure });
  return { resultat, demandes: () => demandes, pauses };
}

describe('reprise d’un fichier coupé', () => {
  beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => undefined); });
  afterEach(() => { vi.restoreAllMocks(); });

  it('un fichier qui arrive n’est demandé qu’une fois', async () => {
    const { resultat, demandes, pauses } = jouer(['modèle']);
    expect([await resultat, demandes(), pauses]).toEqual(['modèle', 1, []]);
  });
  it('une ou deux coupures passent inaperçues', async () => {
    const une = jouer([coupure(), 'modèle']);
    expect([await une.resultat, une.demandes()]).toEqual(['modèle', 2]);
    const deux = jouer([coupure(), coupure(), 'modèle']);
    expect([await deux.resultat, deux.demandes(), deux.pauses]).toEqual(['modèle', 3, [...PAUSES_MS]]);
  });
  it('au bout de trois tentatives, la dernière erreur est dite', async () => {
    const derniere = coupure();
    const { resultat, demandes } = jouer([coupure(), coupure(), derniere, 'trop tard']);
    await expect(resultat).rejects.toBe(derniere);
    expect(demandes()).toBe(3);
  });
  it.each([403, 404, 410])('un fichier refusé (%i) n’est pas redemandé', async (status) => {
    const { resultat, demandes } = jouer([refus(status), 'jamais lu']);
    await expect(resultat).rejects.toThrow(String(status));
    expect(demandes()).toBe(1);
  });
  it.each([408, 429, 500, 503])('un hébergeur débordé (%i) l’est peut-être moins l’instant d’après', async (status) => {
    const { resultat, demandes } = jouer([refus(status), 'modèle']);
    expect([await resultat, demandes()]).toEqual(['modèle', 2]);
  });
  it('sur une connexion très lente, on n’attend pas sans fin avant de le dire', async () => {
    const { resultat, demandes } = jouer([coupure(), coupure(), 'trop tard'], 12_000);
    await expect(resultat).rejects.toThrow('Failed to fetch');
    expect(demandes()).toBe(2);
  });
  it('la première coupure est toujours reprise, même tardive', async () => {
    const { resultat, demandes } = jouer([coupure(), 'modèle'], 60_000);
    expect([await resultat, demandes()]).toEqual(['modèle', 2]);
  });
  it('la vraie pause dure le temps demandé', async () => {
    vi.useFakeTimers();
    let demandes = 0;
    const resultat = avecReprise(() => { demandes += 1; return demandes === 1 ? Promise.reject(coupure()) : Promise.resolve('modèle'); });
    await vi.advanceTimersByTimeAsync(PAUSES_MS[0] - 1);
    expect(demandes).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(await resultat).toBe('modèle');
    vi.useRealTimers();
  });
});
