import type { ReactNode } from 'react';
import type { Langue } from '@neuromiwa/content/langues';
import { adresse } from './adresses';
import { ChoixLangue } from './ChoixLangue';
import type { Textes } from './textes';

interface Proprietes {
  readonly langue: Langue;
  readonly textes: Textes;
  readonly chemin: string;
  readonly titre?: string;
  readonly lieu?: string;
  readonly surReglages?: () => void;
}

export function EnTete({ langue, textes, chemin, titre, lieu, surReglages }: Proprietes): ReactNode {
  return (
    <header className="entete">
      <div>
        <a className="marque" href={adresse(langue)}>
          <picture>
            <source media="(max-width: 389px)" srcSet="/symbole.svg" width={30} height={30} />
            <img src="/logo.svg" alt="Neuromiwa" width={158} height={26} />
          </picture>
        </a>
        {titre ? <h1>{titre}</h1> : null}
        {lieu === undefined ? null : <p role="status">{lieu}</p>}
      </div>
      <div className="outils">
        <noscript><ChoixLangue langue={langue} titre={textes.langues} chemin={chemin} /></noscript>{/* avec le script, la langue est dans les Réglages */}
        {surReglages ? <button type="button" onClick={surReglages}>{textes.boutons.reglages}</button> : null}
      </div>
    </header>
  );
}
