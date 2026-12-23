'use client';
// L'entrée vue de la page : une phrase d'avertissement, puis le nom de chaque couche. « Passer » est là du début à la fin.
import { useEffect, useRef, type ReactNode } from 'react';
import type { Couche } from '@neuromiwa/content';
import type { Textes } from './textes';

interface Proprietes {
  readonly textes: Textes;
  readonly enCours: boolean;
  readonly couche: Couche | undefined;
  readonly attente: boolean; // le cerveau n'a pas fini de se charger
  readonly surEntrer: () => void;
  readonly surPasser: () => void;
}

export function Traversee({ textes, enCours, couche, attente, surEntrer, surPasser }: Proprietes): ReactNode {
  const passer = useRef<HTMLButtonElement>(null);
  const t = textes.traversee;
  useEffect(() => { if (enCours) passer.current?.focus({ preventScroll: true }); }, [enCours]); // « Entrer » vient de disparaître
  return (
    <section className="traversee" aria-label={t.titre}>
      {enCours ? null : <p className="avertissement">{t.avertissement}</p>}
      <div className="couche" role="status">
        {enCours && couche ? (
          <>
            <p className="couche-nom"><strong>{couche.nom}</strong> {couche.chiffre ? <span>{couche.chiffre}</span> : null}</p>
            <p>{couche.phrase}</p>
          </>
        ) : null}
      </div>
      {enCours && couche ? <p className="couche-note">{t[couche.fidelite]}. {t.source} : {couche.sources.map((s) => s.texte).join(' ; ')}</p> : null}
      {enCours && attente ? <p className="couche-note">{t.charge}</p> : null}
      <div className="rang">
        {enCours ? null : <button type="button" className="principal" onClick={surEntrer}>{t.entrer}</button>}
        <button type="button" ref={passer} onClick={surPasser}>{t.passer}</button>
      </div>
    </section>
  );
}
