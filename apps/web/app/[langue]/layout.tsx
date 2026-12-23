import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { LANGUES } from '@neuromiwa/content/langues';
import '@neuromiwa/ui/styles.css';
import '../site.css';
import { langueConnue } from '../../src/langue';
import { ADRESSE, MODE } from '../../src/reglages';
import { textesPour } from '../../src/textes';

interface Proprietes { readonly children: ReactNode; readonly params: Promise<{ langue: string }> }

export const dynamicParams = false;
export const generateStaticParams = (): { langue: string }[] => LANGUES.map((langue) => ({ langue }));
export const viewport: Viewport = { themeColor: '#1a0709', viewportFit: 'cover' };

export async function generateMetadata({ params }: Proprietes): Promise<Metadata> {
  const { accueil } = textesPour(langueConnue((await params).langue), MODE);
  return {
    metadataBase: ADRESSE, title: { default: accueil.onglet, template: '%s | Neuromiwa' }, description: accueil.description, icons: '/icone.svg',
    robots: MODE === 'en-ligne' ? undefined : { index: false, follow: false }, // un brouillon ne doit pas apparaître dans un moteur de recherche
  };
}

export default async function MiseEnPage({ children, params }: Proprietes): Promise<ReactNode> {
  return <html lang={langueConnue((await params).langue)}><body>{children}</body></html>;
}
