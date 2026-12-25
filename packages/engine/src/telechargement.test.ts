import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PAUSES_MS } from './reprise';

let [telecharger, SILENCE_MS] = [undefined as unknown as typeof import('./telechargement').telecharger, 15_000];
type Reponse = (signal: AbortSignal) => Promise<Response>;
const octets = (texte: string): Uint8Array => new TextEncoder().encode(texte);
const attendre = (ms: number): Promise<void> => new Promise((fini) => { setTimeout(fini, ms); });
const arrete = (signal: AbortSignal): Promise<never> => new Promise((_, refuser) => { signal.addEventListener('abort', () => { refuser(signal.reason as Error); }); });
const muet: Reponse = (signal) => arrete(signal); // ni réponse, ni erreur
// Envoie ses morceaux un par un, puis se termine ou ne dit plus rien.
const envoi = (morceaux: readonly string[], { pause = 0, bloque = false } = {}): Reponse => (signal) => Promise.resolve(new Response(new ReadableStream<Uint8Array>({
  start: async (sortie) => {
    signal.addEventListener('abort', () => { sortie.error(signal.reason); });
    for (const morceau of morceaux) { await attendre(pause); sortie.enqueue(octets(morceau)); }
    if (!bloque) sortie.close();
  },
}), { headers: { 'Content-Type': 'image/webp' } }));

function servir(...reponses: readonly Reponse[]): { demandes: () => number; signaux: AbortSignal[] } {
  const signaux: AbortSignal[] = [];
  vi.stubGlobal('fetch', (_: string, { signal }: { signal: AbortSignal }) => {
    signaux.push(signal);
    return (reponses[signaux.length - 1] ?? muet)(signal);
  });
  return { demandes: () => signaux.length, signaux };
}

describe('téléchargement surveillé', () => {
  beforeEach(async () => {
    vi.resetModules(); // l'heure du dernier octet reçu est commune à tous les téléchargements
    ({ telecharger, SILENCE_MS } = await import('./telechargement'));
    vi.useFakeTimers(); vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it('rend le fichier entier et son type, sans rien laisser derrière', async () => {
    const { demandes } = servir(envoi(['neu', 'rone']));
    const resultat = telecharger('/a.webp');
    await vi.advanceTimersByTimeAsync(1);
    const fichier = await resultat;
    expect([await fichier.text(), fichier.type, demandes(), vi.getTimerCount()]).toEqual(['neurone', 'image/webp', 1, 0]);
  });
  it.each([['sans réponse', muet], ['en route', envoi(['neu'], { bloque: true })]])('bloqué %s, il est arrêté puis redemandé en entier', async (_, bloque) => {
    const { demandes, signaux } = servir(bloque, envoi(['neurone']));
    const resultat = telecharger('/a.glb');
    await vi.advanceTimersByTimeAsync(SILENCE_MS - 1);
    expect([demandes(), signaux[0]?.aborted]).toEqual([1, false]);
    await vi.advanceTimersByTimeAsync(PAUSES_MS[0] + 2);
    expect([await (await resultat).text(), demandes(), signaux[0]?.aborted]).toEqual(['neurone', 2, true]);
  });
  it('une connexion très lente mais vivante n’est jamais interrompue', async () => {
    const { demandes } = servir(envoi(['n', 'e', 'u', 'r', 'o', 'n', 'e'], { pause: SILENCE_MS - 1000 }));
    const resultat = telecharger('/a.glb');
    await vi.advanceTimersByTimeAsync(SILENCE_MS * 7);
    expect([await (await resultat).text(), demandes()]).toEqual(['neurone', 1]);
  });
  it('un fichier qui attend son tour derrière un autre n’est pas cru bloqué', async () => {
    const { demandes } = servir(envoi(['a', 'b', 'c', 'd'], { pause: 10_000 }), (signal) => Promise.race([arrete(signal), attendre(41_000).then(() => new Response('second'))]));
    const resultats = Promise.all([telecharger('/a.webp'), telecharger('/b.webp')]);
    await vi.advanceTimersByTimeAsync(42_000);
    expect([await Promise.all((await resultats).map((f) => f.text())), demandes()]).toEqual([['abcd', 'second'], 2]);
  });
  it('bloqué deux fois, il le dit au lieu d’attendre sans fin', async () => {
    const { demandes } = servir(muet, muet);
    const resultat = expect(telecharger('/a.glb')).rejects.toThrow('bloqué');
    await vi.advanceTimersByTimeAsync(SILENCE_MS * 2 + PAUSES_MS[0]);
    await resultat;
    expect([demandes(), vi.getTimerCount()]).toEqual([2, 0]);
  });
  it('un fichier absent n’est pas redemandé', async () => {
    const { demandes } = servir(() => Promise.resolve(new Response('', { status: 404 })));
    await expect(telecharger('/a.webp')).rejects.toThrow('404');
    expect([demandes(), vi.getTimerCount()]).toEqual([1, 0]);
  });
});
