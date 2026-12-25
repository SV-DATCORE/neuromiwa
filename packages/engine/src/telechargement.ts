// Télécharge un fichier 3D en surveillant son avancée : coupé ou bloqué en route, il est redemandé.
import { avecReprise } from './reprise';

export const SILENCE_MS = 15_000; // plus rien reçu pendant ce temps : il est bloqué. Une connexion lente, elle, avance toujours un peu.
let dernierOctet = -SILENCE_MS; // commun à tous les fichiers : l'un peut attendre son tour derrière un autre, sur une connexion lente

async function recevoir(adresse: string): Promise<Blob> {
  const arret = new AbortController();
  let minuteur: ReturnType<typeof setTimeout> | undefined;
  const veiller = (delai: number): void => {
    minuteur = setTimeout(() => {
      const reste = dernierOctet + SILENCE_MS - performance.now();
      if (reste > 0) veiller(reste);
      else arret.abort(new Error(`Téléchargement bloqué : ${adresse}`));
    }, delai);
  };
  try {
    veiller(SILENCE_MS);
    const response = await fetch(adresse, { signal: arret.signal });
    if (!response.ok) throw Object.assign(new Error(`${adresse} : ${response.status}`), { response });
    if (!response.body) return await response.blob();
    const suivi = response.body.pipeThrough(new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
      transform: (morceau, sortie) => { dernierOctet = performance.now(); sortie.enqueue(morceau); },
    }));
    return await new Response(suivi, { headers: response.headers }).blob();
  } finally { clearTimeout(minuteur); }
}

export const telecharger = (adresse: string): Promise<Blob> => avecReprise(() => recevoir(adresse));
