'use client';
import { useEffect, useRef, type ReactNode } from 'react';

export interface ProprietesPanneau { readonly titre: string; readonly fermer: string; readonly ouvert: boolean; readonly surFermer: () => void; readonly children: ReactNode }

// Fenêtre de réglages : l'élément <dialog> du navigateur gère seul le clavier et la touche Échap.
export function Panneau({ titre, fermer, ouvert, surFermer, children }: ProprietesPanneau): ReactNode {
  const boite = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (ouvert) boite.current?.showModal(); else boite.current?.close();
  }, [ouvert]);
  return (
    <dialog ref={boite} className="panneau" aria-labelledby="panneau-titre" onClose={surFermer}>
      <h2 id="panneau-titre">{titre}</h2>
      {children}
      <button type="button" onClick={surFermer}>{fermer}</button>
    </dialog>
  );
}
