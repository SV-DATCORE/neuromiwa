'use client';
import type { ReactNode } from 'react';
import type { ChoixQualite } from '@neuromiwa/engine/qualite';
import { Choix, Panneau } from '@neuromiwa/ui';
import type { Langue } from '@neuromiwa/content/langues';
import { ChoixLangue } from './ChoixLangue';
import { changer, usePreferences, type Mouvement } from './preferences';
import type { Textes } from './textes';

const IMAGES = ['auto', 'legere', 'fine', 'texte'] as const satisfies readonly ChoixQualite[];

interface Proprietes {
  readonly langue: Langue;
  readonly chemin: string;
  readonly ancre?: string; // gardée quand on change de langue
  readonly textes: Textes;
  readonly ouvert: boolean;
  readonly surFermer: () => void;
  readonly surRevoir?: (() => void) | undefined; // absent : la scène n'a pas d'entrée
}

export function PanneauReglages({ langue, chemin, ancre, textes, ouvert, surFermer, surRevoir }: Proprietes): ReactNode {
  const { image, mouvement } = usePreferences();
  const t = textes.reglages;
  return (
    <Panneau titre={textes.boutons.reglages} fermer={textes.boutons.fermer} ouvert={ouvert} surFermer={surFermer}>
      <ChoixLangue langue={langue} titre={textes.langues} chemin={chemin} ancre={ancre} />
      <Choix nom="image" legende={t.image} valeur={image} options={IMAGES.map((valeur) => ({ valeur, texte: t[valeur] }))} surChanger={(v) => { changer({ image: v }); }} />
      <Choix<Mouvement> nom="mouvement" legende={t.mouvement} valeur={mouvement} surChanger={(v) => { changer({ mouvement: v }); }}
        options={[{ valeur: 'appareil', texte: t.selonAppareil }, { valeur: 'reduit', texte: t.reduit }]} />
      {surRevoir && image !== 'texte' ? <p><button type="button" onClick={surRevoir}>{textes.traversee.revoir}</button></p> : null}
      <h3>{t.source}</h3>
      <p>{t.credit}</p>
      <p>{t.illustration}</p>
      <p>{t.medical}</p>
    </Panneau>
  );
}
