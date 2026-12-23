'use client';
import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react';

export interface Element { readonly id: string; readonly nom: string; readonly couleur: string; readonly adresse: string }
export interface ProprietesListe {
  readonly id: string;
  readonly titre: string;
  readonly fermer: string;
  readonly elements: readonly Element[];
  readonly choix: string | null;
  readonly ouverte: boolean;
  readonly surChoisir: (id: string) => void;
  readonly surFermer: () => void;
}

const nouvelOnglet = (e: MouseEvent): boolean => e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0;

// De vrais liens : la liste marche aussi sans 3D, sans script, et chaque structure a son adresse.
export function Liste({ id, titre, fermer, elements, choix, ouverte, surChoisir, surFermer }: ProprietesListe): ReactNode {
  const boite = useRef<HTMLElement>(null);
  useEffect(() => {
    if (ouverte) boite.current?.querySelector<HTMLElement>('[aria-current], a')?.focus();
  }, [ouverte]);
  return (
    <nav id={id} ref={boite} className="liste" aria-label={titre} data-ouverte={ouverte}>
      <button type="button" className="liste-fermer" onClick={surFermer}>{fermer}</button>
      <ul>
        {elements.map((e) => (
          <li key={e.id}>
            <a href={e.adresse} aria-current={e.id === choix ? 'true' : undefined} onClick={(clic) => {
              if (nouvelOnglet(clic)) return;
              clic.preventDefault();
              surChoisir(e.id);
            }}>
              <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="6" fill={e.couleur} /></svg>
              {e.nom}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
