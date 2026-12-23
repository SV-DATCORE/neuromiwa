'use client';
import type { ReactNode } from 'react';
import { LANGUES, type Langue } from '@neuromiwa/content/langues';
import { MenuLangues } from '@neuromiwa/ui';
import { traduire } from './adresses';
import { retenirLangue } from './detection';

const NOMS: Readonly<Record<Langue, string>> = { fr: 'Français', ht: 'Kreyòl', en: 'English' };

interface Proprietes { readonly langue: Langue; readonly titre: string; readonly chemin: string; readonly ancre?: string }

export function ChoixLangue({ langue, titre, chemin, ancre = '' }: Proprietes): ReactNode {
  return <MenuLangues titre={titre} choix={langue} langues={LANGUES.map((l) => ({ code: l, nom: NOMS[l], adresse: traduire(chemin, l) + ancre }))} surChoisir={retenirLangue} />;
}
