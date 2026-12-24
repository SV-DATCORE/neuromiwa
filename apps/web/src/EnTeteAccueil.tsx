'use client';
// L'en-tête de l'accueil, avec les mêmes réglages que la visite : le mouvement se réduit dès la première page.
import { useCallback, useState, type ReactNode } from 'react';
import type { Langue } from '@neuromiwa/content/langues';
import { adresse } from './adresses';
import { EnTete } from './EnTete';
import { PanneauReglages } from './PanneauReglages';
import type { Textes } from './textes';

interface Proprietes { readonly langue: Langue; readonly textes: Textes }

export function EnTeteAccueil({ langue, textes }: Proprietes): ReactNode {
  const [ouvert, setOuvert] = useState(false);
  const fermer = useCallback(() => { setOuvert(false); }, []);
  return (
    <>
      <EnTete langue={langue} textes={textes} chemin={adresse(langue)} surReglages={() => { setOuvert(true); }} />
      <PanneauReglages scene="cerveau" langue={langue} chemin={adresse(langue)} textes={textes} ouvert={ouvert} surFermer={fermer} />
    </>
  );
}
