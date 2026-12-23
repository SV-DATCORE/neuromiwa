import type { ReactNode } from 'react';
import { LANGUES } from '@neuromiwa/content/langues';
import { Signature } from '@neuromiwa/ui';
import '@neuromiwa/ui/styles.css';
import './site.css';
import { adresse } from '../src/adresses';
import { LANGUE_SECOURS, SCRIPT_INTROUVABLE } from '../src/detection';
import { TEXTES } from '../src/textes';

export const metadata = { title: '404 | Neuromiwa', icons: '/icone.svg', robots: { index: false } };

export default function Introuvable(): ReactNode {
  return (
    // Les trois langues sont dans la page, une seule se voit : celle que le script écrit ici.
    <html lang={LANGUE_SECOURS} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: SCRIPT_INTROUVABLE }} /></head>
      <body>
        <div className="accueil">
          <main>
            <h1>404</h1>
            {LANGUES.map((l) => <div key={l} lang={l} className="selon-langue"><p>{TEXTES[l].introuvable.titre}</p><a className="bouton" href={adresse(l)}>{TEXTES[l].introuvable.retour}</a></div>)}
          </main>
          <footer className="pied"><Signature /></footer>
        </div>
      </body>
    </html>
  );
}
