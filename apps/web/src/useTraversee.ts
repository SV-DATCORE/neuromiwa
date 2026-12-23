'use client';
// Quand jouer l'entrée : à la première visite du cerveau entier, ou sur demande. Un lien partagé va droit au but.
import { useCallback, useEffect, useState } from 'react';
import { changer, lire } from './preferences';

// « inconnue » : la page vient d'arriver, le navigateur n'a pas encore dit si l'entrée a déjà été vue. null : pas d'entrée, ou finie.
export type EtatTraversee = 'inconnue' | 'avant' | 'cours' | null;
export interface Traversee {
  readonly etat: EtatTraversee;
  readonly entrer: () => void;
  readonly finir: () => void; // jouée ou passée : elle ne revient plus d'elle-même
  readonly abandonner: () => void; // la 3D manque : elle sera proposée à la prochaine visite
  readonly revoir: () => void;
}

export function useTraversee(possible: boolean, ailleurs: boolean): Traversee {
  const [etat, setEtat] = useState<EtatTraversee>(possible && !ailleurs ? 'inconnue' : null);
  useEffect(() => {
    // Décidé une seule fois, à l'arrivée : fermer une carte plus tard ne lance pas l'entrée.
    const { entreeVue, image } = lire();
    const directe = entreeVue || image === 'texte' || location.hash !== '';
    setEtat((avant) => (avant === 'inconnue' ? (directe ? null : 'avant') : avant));
  }, []);
  const entrer = useCallback(() => { setEtat('cours'); }, []);
  const abandonner = useCallback(() => { setEtat(null); }, []);
  const revoir = useCallback(() => { setEtat('avant'); }, []);
  const finir = useCallback(() => { setEtat(null); changer({ entreeVue: true }); }, []);
  return { etat, entrer, finir, abandonner, revoir };
}
