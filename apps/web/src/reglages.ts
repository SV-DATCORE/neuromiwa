// Réglages de construction, lus une seule fois côté serveur.
import type { Mode } from '@neuromiwa/content';

function lireMode(valeur: string | undefined): Mode {
  if (valeur === undefined || valeur === 'preversion') return 'preversion';
  if (valeur === 'en-ligne') return 'en-ligne';
  throw new Error(`NEUROMIWA_MODE inconnu : « ${valeur} ». Valeurs : preversion, en-ligne`);
}
export const MODE = lireMode(process.env.NEUROMIWA_MODE);
if (MODE === 'en-ligne' && !process.env.NEUROMIWA_ADRESSE) throw new Error('NEUROMIWA_ADRESSE manque : l’adresse publique du site est obligatoire en ligne');
export const ADRESSE = new URL(process.env.NEUROMIWA_ADRESSE ?? 'http://localhost:4180');
