// Lecture polie des services publics : cinq demandes à la fois au plus, 20 secondes chacune, un seul nouvel essai.
import { readFileSync } from 'node:fs';

export const RACINE = new URL('../../../', import.meta.url);
export const lireJson = (chemin) => JSON.parse(readFileSync(new URL(chemin, RACINE), 'utf8'));
const attendre = (ms) => new Promise((fin) => setTimeout(fin, ms));

export async function demander(adresse, essais = 2) {
  try {
    const r = await fetch(adresse, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; link-check)' }, signal: AbortSignal.timeout(20000) });
    if (r.status === 429 || r.status >= 500) throw new Error(`réponse ${r.status}`);
    return r;
  } catch (erreur) {
    if (essais <= 1) throw erreur;
    await attendre(1500);
    return demander(adresse, essais - 1);
  }
}

export async function parLots(liste, travail, largeur = 5) {
  const suivants = liste.entries();
  const resultats = new Map();
  const ouvrier = async () => { for (const [rang, element] of suivants) resultats.set(rang, await travail(element)); };
  await Promise.all(Array.from({ length: largeur }, ouvrier));
  return liste.map((_, rang) => resultats.get(rang));
}
