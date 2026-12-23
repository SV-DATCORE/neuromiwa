'use client';
import { useEffect, useRef, type ReactNode } from 'react';

export interface Volet {
  readonly cle: string;
  readonly titre: string;
  readonly texte: string;
  readonly chiffre?: string | null;
  readonly verdict?: string;
  readonly sources: readonly { readonly id: string; readonly texte: string; readonly titre: string; readonly lien: string }[];
  readonly ouvert?: boolean;
}
export interface ProprietesCarte {
  readonly id: string;
  readonly nom: string;
  readonly phrase: string;
  readonly details: readonly string[];
  readonly volets?: readonly Volet[];
  readonly titreSources: string;
  readonly fermer: string;
  readonly surFermer: () => void;
  readonly children?: ReactNode;
}

// Un volet natif s'ouvre aussi sans script. Un seul est ouvert à la fois : la carte reste petite.
function VoletCarte({ volet, titreSources }: { readonly volet: Volet; readonly titreSources: string }): ReactNode {
  return (
    <details name="suite" open={volet.ouvert ?? false}>
      <summary>{volet.titre}</summary>
      {volet.verdict ? <p className="verdict">{volet.verdict}</p> : null}
      <p>{volet.texte}</p>
      {volet.chiffre ? <p className="chiffre">{volet.chiffre}</p> : null}
      {volet.sources.length > 0 ? (
        <>
          <p className="carte-detail">{titreSources}</p>
          <ul className="sources">{volet.sources.map((s) => <li key={s.id}><a href={s.lien} target="_blank" rel="noopener noreferrer" title={s.titre}>{s.texte}</a></li>)}</ul>
        </>
      ) : null}
    </details>
  );
}

// Petite carte non modale : la scène continue de vivre derrière elle.
export function Carte({ id, nom, phrase, details, volets = [], titreSources, fermer, surFermer, children }: ProprietesCarte): ReactNode {
  const titre = useRef<HTMLHeadingElement>(null);
  // Le lecteur d'écran annonce la structure choisie, sans faire défiler la page.
  useEffect(() => { titre.current?.focus({ preventScroll: true }); }, [id]);
  return (
    <section className="carte" aria-labelledby="carte-nom">
      <h2 id="carte-nom" ref={titre} tabIndex={-1}>{nom}</h2>
      <button type="button" className="carte-fermer" aria-label={fermer} onClick={surFermer}>×</button>
      <p>{phrase}</p>
      {details.map((d) => <p key={d} className="carte-detail">{d}</p>)}
      {volets.map((v) => <VoletCarte key={`${id} ${v.cle}`} volet={v} titreSources={titreSources} />)}
      {children}
    </section>
  );
}
