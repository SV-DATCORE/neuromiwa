'use client';
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';

export interface ProprietesMenuLangues<T extends string> {
  readonly titre: string;
  readonly choix: T;
  readonly langues: readonly { readonly code: T; readonly nom: string; readonly adresse: string }[];
  readonly surChoisir: (code: T) => void;
}

// Menu déroulant fait de vrais liens dans un <details> : il s'ouvre aussi sans script. Le script sert à le refermer.
export function MenuLangues<T extends string>({ titre, choix, langues, surChoisir }: ProprietesMenuLangues<T>): ReactNode {
  const boite = useRef<HTMLDetailsElement>(null);
  const fermer = (): void => { boite.current?.removeAttribute('open'); };
  useEffect(() => {
    const surAppui = (e: PointerEvent): void => { if (e.target instanceof Node && !boite.current?.contains(e.target)) fermer(); };
    document.addEventListener('pointerdown', surAppui, true); // avant la 3D, qui garde les gestes pour elle
    return () => { document.removeEventListener('pointerdown', surAppui, true); };
  }, []);
  const surTouche = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape' || !boite.current?.open) return;
    e.preventDefault(); // Échap ferme ce menu, pas la fenêtre qui le contient
    e.stopPropagation();
    fermer();
    boite.current.querySelector('summary')?.focus();
  };
  return (
    <nav aria-label={titre}>
      <details ref={boite} className="menu" onKeyDown={surTouche} onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) fermer(); }}>
        <summary>
          <span className="menu-icone">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3.6 9h16.8M3.6 15h16.8" /></svg>
          </span>
          <span>{titre}</span>
          <span className="menu-choix">{langues.find((l) => l.code === choix)?.nom}</span>
        </summary>
        <ul>
          {langues.map((l) => (
            <li key={l.code}><a href={l.adresse} hrefLang={l.code} lang={l.code} aria-current={l.code === choix ? 'true' : undefined} onClick={() => { surChoisir(l.code); fermer(); }}>{l.nom}</a></li>
          ))}
        </ul>
      </details>
    </nav>
  );
}
