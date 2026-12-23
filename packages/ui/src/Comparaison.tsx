'use client';
import { useEffect, useRef, type ReactNode } from 'react';

export interface ProprietesComparaison {
  readonly id: string;
  readonly cerveau: string;
  readonly machine: string;
  readonly verdict: string;
  readonly points: readonly { readonly titre: string; readonly texte: string }[];
  readonly note: string;
  readonly suivante: string;
  readonly fermer: string;
  readonly surSuivante: () => void;
  readonly surFermer: () => void;
}

// La petite carte du Miroir : deux noms, un verdict, ce qui rapproche et ce qui sépare.
export function Comparaison({ id, cerveau, machine, verdict, points, note, suivante, fermer, surSuivante, surFermer }: ProprietesComparaison): ReactNode {
  const titre = useRef<HTMLHeadingElement>(null);
  // Comme pour une carte : le lecteur d'écran annonce la comparaison, et le clavier repart d'ici.
  useEffect(() => { titre.current?.focus({ preventScroll: true }); }, [id]);
  return (
    <section className="carte comparaison" aria-labelledby="comparaison-nom">
      <h2 id="comparaison-nom" ref={titre} tabIndex={-1}>{cerveau} <span className="contre">/</span> <span className="machine">{machine}</span></h2>
      <button type="button" className="carte-fermer" aria-label={fermer} onClick={surFermer}>×</button>
      <p className="verdict">{verdict}</p>
      {points.map((p) => <p key={p.titre}><b>{p.titre}</b> {p.texte}</p>)}
      <button type="button" className="suivante" onClick={surSuivante}>{suivante}</button>
      <p className="carte-note">{note}</p>
    </section>
  );
}
