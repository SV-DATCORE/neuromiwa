import type { ReactNode } from 'react';
import { adresse } from '../../src/adresses';
import { LANGUE_SECOURS } from '../../src/detection';
import { TEXTES } from '../../src/textes';

// L'adresse de départ ne montre rien à choisir : le script de la mise en page ouvre déjà le site dans la langue du navigateur.
// En attendant, le même fond que l'accueil.
export default function Depart(): ReactNode {
  return (
    <div className="accueil">
      <div className="face-machine" aria-hidden="true" />
      <div className="voile" />
      <noscript><main><h1>Neuromiwa</h1><a className="bouton" href={adresse(LANGUE_SECOURS)}>{TEXTES[LANGUE_SECOURS].accueil.commencer}</a></main></noscript>
    </div>
  );
}
