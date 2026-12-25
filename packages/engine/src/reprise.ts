// Une connexion coupée en route ne prive personne de la 3D : le fichier est redemandé, deux fois au plus, avant de dire la panne.
export const PAUSES_MS = [500, 1500] as const;
const LIMITE_MS = 20_000; // au-delà, une seule reprise : mieux vaut dire la panne que faire attendre encore
const PASSAGERS = [408, 429]; // trop lent, trop de demandes : à l'instant d'après, la réponse peut changer

interface Reglages { readonly attendre?: (ms: number) => Promise<void>; readonly heure?: () => number }
const patienter = (ms: number): Promise<void> => new Promise((fini) => { setTimeout(fini, ms); });

// Un fichier absent ou refusé le restera. L'erreur porte alors la réponse reçue ; une coupure n'en a pas.
function definitive(erreur: unknown): boolean {
  const status = (erreur as { readonly response?: { readonly status?: number } } | null)?.response?.status ?? 0;
  return status >= 400 && status < 500 && !PASSAGERS.includes(status);
}

export async function avecReprise<T>(demander: () => Promise<T>, { attendre = patienter, heure = () => performance.now() }: Reglages = {}): Promise<T> {
  const debut = heure();
  for (const [rang, pause] of PAUSES_MS.entries()) {
    try {
      return await demander();
    } catch (erreur) {
      if (definitive(erreur) || (rang > 0 && heure() - debut > LIMITE_MS)) throw erreur;
      console.warn('Fichier 3D coupé ou bloqué en route, nouvelle tentative', erreur);
      await attendre(pause);
    }
  }
  return await demander();
}
