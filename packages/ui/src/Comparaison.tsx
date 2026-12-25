'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { Sources, type SourceAffichee } from './Sources';

export interface ProprietesComparaison {
  readonly id: string;
  readonly cerveau: string;
  readonly machine: string;
  readonly verdict: string;
  readonly points: readonly { readonly titre: string; readonly texte: string }[];
  readonly titreSources: string;
  readonly sources: readonly SourceAffichee[];
  readonly note: string;
  readonly suivante: string;
  readonly fermer: string;
  readonly surSuivante: () => void;
  readonly surFermer: () => void;
}

// La petite carte du Miroir : deux noms, un verdict, ce qui rapproche et ce qui sépare.
export function Comparaison({ id, cerveau, machine, verdict, points, titreSources, sources, note, suivante, fermer, surSuivante, surFermer }: ProprietesComparaison): ReactNode {
  const carte = useRef<HTMLElement>(null);
  const titre = useRef<HTMLHeadingElement>(null);
  // Comme pour une carte : le lecteur d'écran annonce la comparaison, et le clavier repart d'ici. Une nouvelle comparaison se lit depuis le début.
  useEffect(() => {
    if (carte.current) carte.current.scrollTop = 0;
    titre.current?.focus({ preventScroll: true });
  }, [id]);
  return (
    <section className="carte comparaison" ref={carte} aria-labelledby="comparaison-nom">
      <h2 id="comparaison-nom" ref={titre} tabIndex={-1}>{cerveau} <span className="contre">/</span> <span className="machine">{machine}</span></h2>
      {/* À l'écran, cette barre est en haut de la carte et y reste : le bouton ne bouge pas, quelle que soit la longueur du texte. */}
      <div className="comparaison-barre">
        <button type="button" className="suivante" onClick={surSuivante}>{suivante}</button>
        <button type="button" className="carte-fermer" aria-label={fermer} onClick={surFermer}>×</button>
      </div>
      <p className="verdict">{verdict}</p>
      {points.map((p) => <p key={p.titre}><b>{p.titre}</b> {p.texte}</p>)}
      <Sources titre={titreSources} sources={sources} />
      <p className="carte-note">{note}</p>
    </section>
  );
}
