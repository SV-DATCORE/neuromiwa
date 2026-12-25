import type { ReactNode } from 'react';

export interface SourceAffichee { readonly id: string; readonly texte: string; readonly titre: string; readonly lien: string }

// Les références d'un texte, les mêmes sous une structure et sous une comparaison.
export function Sources({ titre, sources }: { readonly titre: string; readonly sources: readonly SourceAffichee[] }): ReactNode {
  if (sources.length === 0) return null;
  return (
    <>
      <p className="carte-detail">{titre}</p>
      <ul className="sources">{sources.map((s) => <li key={s.id}><a href={s.lien} target="_blank" rel="noopener noreferrer" title={s.titre}>{s.texte}</a></li>)}</ul>
    </>
  );
}
