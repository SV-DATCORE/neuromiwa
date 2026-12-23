import type { ReactNode } from 'react';

// La règle d'échelle, toujours visible : un trait de longueur connue. La note dit si le temps, lui aussi, est changé.
export function Regle({ pixels, texte, titre, note }: { readonly pixels: number; readonly texte: string; readonly titre: string; readonly note?: string | undefined }): ReactNode {
  return (
    <div className="regle" role="img" aria-label={`${titre} : ${texte}${note ? `. ${note}` : ''}`}>
      {note ? <span aria-hidden="true">{note}</span> : null}
      <svg width={pixels} height="9" aria-hidden="true"><path d={`M1 0v8h${Math.max(0, pixels - 2)}V0`} fill="none" stroke="currentColor" strokeWidth="2" /></svg>
      <span aria-hidden="true">{texte}</span>
    </div>
  );
}
