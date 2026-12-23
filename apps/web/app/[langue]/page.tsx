import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { comparaisonsPour } from '@neuromiwa/content';
import { Signature } from '@neuromiwa/ui';
import { adresse } from '../../src/adresses';
import { EnTeteAccueil } from '../../src/EnTeteAccueil';
import { Entree } from '../../src/Entree';
import { autresLangues, langueConnue } from '../../src/langue';
import { MODE } from '../../src/reglages';
import { textesPour } from '../../src/textes';

interface Proprietes { readonly params: Promise<{ langue: string }> }

export const generateMetadata = async ({ params }: Proprietes): Promise<Metadata> => ({ alternates: autresLangues(adresse((await params).langue)) });

export default async function Accueil({ params }: Proprietes): Promise<ReactNode> {
  const langue = langueConnue((await params).langue);
  const textes = textesPour(langue, MODE);
  return (
    <div className="accueil">
      <EnTeteAccueil langue={langue} textes={textes} />
      <Entree textes={textes} comparaisons={comparaisonsPour(langue, MODE)} visite={adresse(langue, 'cerveau')} />
      <footer className="pied"><Signature /></footer>
    </div>
  );
}
