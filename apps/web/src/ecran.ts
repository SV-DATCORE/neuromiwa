'use client';
// Sur un écran de téléphone, une carte cacherait la scène : elle ne s'ouvre que par son icône d'information.
import { useSyncExternalStore } from 'react';

const ETROIT = '(max-width: 640px), (pointer: coarse) and (max-height: 480px)'; // debout, ou couché
const suivre = (f: () => void): (() => void) => {
  const m = matchMedia(ETROIT);
  m.addEventListener('change', f);
  return () => { m.removeEventListener('change', f); };
};
// null : la page vient d'arriver, sans script. Les cartes y sont écrites en entier.
export const useEcran = (): 'etroit' | 'large' | null => useSyncExternalStore(suivre, () => (matchMedia(ETROIT).matches ? 'etroit' : 'large'), () => null);
