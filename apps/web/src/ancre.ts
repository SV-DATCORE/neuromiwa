'use client';
// Le Miroir ouvert s'écrit dans l'adresse (#miroir) : on peut le partager, et le bouton Retour le ferme.
import { useSyncExternalStore } from 'react';

export const ANCRE_MIROIR = '#miroir';
const abonnes = new Set<() => void>();
const suivre = (f: () => void): (() => void) => {
  abonnes.add(f);
  addEventListener('popstate', f);
  addEventListener('hashchange', f);
  return () => { abonnes.delete(f); removeEventListener('popstate', f); removeEventListener('hashchange', f); };
};
export const useMiroir = (): boolean => useSyncExternalStore(suivre, () => location.hash === ANCRE_MIROIR, () => false);
export function basculerMiroir(ouvrir: boolean): void {
  if (ouvrir === (location.hash === ANCRE_MIROIR)) return;
  history.pushState(null, '', location.pathname + location.search + (ouvrir ? ANCRE_MIROIR : ''));
  abonnes.forEach((f) => { f(); });
}
