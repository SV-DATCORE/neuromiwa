'use client';
// Réglages du visiteur, gardés dans son navigateur seulement.
import { useSyncExternalStore } from 'react';
import type { ChoixQualite } from '@neuromiwa/engine/qualite';

export type Mouvement = 'appareil' | 'reduit';
export interface Preferences { readonly image: ChoixQualite; readonly mouvement: Mouvement; readonly inclinaison: boolean; readonly entreeVue: boolean }

const CLE = 'neuromiwa.preferences';
const DEFAUT: Preferences = { image: 'auto', mouvement: 'appareil', inclinaison: false, entreeVue: false };
const IMAGES: readonly string[] = ['auto', 'legere', 'fine', 'texte'];

// Une valeur inconnue ou abîmée revient au réglage de départ.
export function decoder(brut: string | null): Preferences {
  if (!brut) return DEFAUT;
  try {
    const lu = JSON.parse(brut) as Partial<Record<keyof Preferences, unknown>> | null;
    return {
      image: typeof lu?.image === 'string' && IMAGES.includes(lu.image) ? lu.image as ChoixQualite : DEFAUT.image,
      mouvement: lu?.mouvement === 'reduit' ? 'reduit' : 'appareil',
      inclinaison: lu?.inclinaison === true,
      entreeVue: lu?.entreeVue === true,
    };
  } catch { return DEFAUT; } // contenu illisible : le visiteur retrouve les réglages de départ
}

let memoire: Preferences | null = null;
const abonnes = new Set<() => void>();
export function lire(): Preferences {
  if (memoire) return memoire;
  let brut: string | null = null;
  try { brut = localStorage.getItem(CLE); } catch { /* stockage interdit par le navigateur : on garde les réglages en mémoire */ }
  memoire = decoder(brut);
  return memoire;
}
export function changer(nouveau: Partial<Preferences>): void {
  memoire = { ...lire(), ...nouveau };
  try { localStorage.setItem(CLE, JSON.stringify(memoire)); } catch { /* idem : le choix vaut pour cette visite */ }
  abonnes.forEach((f) => { f(); });
}
const suivre = (f: () => void): (() => void) => { abonnes.add(f); return () => { abonnes.delete(f); }; };
export const usePreferences = (): Preferences => useSyncExternalStore(suivre, lire, () => DEFAUT);

const REQUETE = '(prefers-reduced-motion: reduce)';
const suivreAppareil = (f: () => void): (() => void) => {
  const m = matchMedia(REQUETE);
  m.addEventListener('change', f);
  return () => { m.removeEventListener('change', f); };
};
export function useCalme(): boolean {
  const appareil = useSyncExternalStore(suivreAppareil, () => matchMedia(REQUETE).matches, () => false);
  return usePreferences().mouvement === 'reduit' || appareil;
}

// L'inclinaison n'est proposée que sur un appareil tactile qui connaît ces mesures.
const sansSuite = (): (() => void) => () => undefined;
export const usePenchable = (): boolean => useSyncExternalStore(sansSuite, () => matchMedia('(pointer: coarse)').matches && 'DeviceOrientationEvent' in window, () => false);
