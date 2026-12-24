'use client';
import type { ReactNode } from 'react';
import type { ChoixQualite } from '@neuromiwa/engine/qualite';
import { Choix, Panneau } from '@neuromiwa/ui';
import type { Langue } from '@neuromiwa/content/langues';
import { ChoixLangue } from './ChoixLangue';
import { changer, usePreferences, type Mouvement } from './preferences';
import type { Textes } from './textes';

const IMAGES = ['auto', 'legere', 'fine', 'texte'] as const satisfies readonly ChoixQualite[];

// Les liens demandés par la licence du modèle (CC BY 4.0 : auteur, source, licence).
const ORIGINES: Readonly<Record<string, readonly { readonly texte: string; readonly lien: string }[]>> = {
  neurone: [
    { texte: 'NeuroMorpho.Org', lien: 'https://neuromorpho.org/neuron_info.jsp?neuron_name=Fig1b_140312-1rm6_pyr' },
    { texte: 'Molnár et al., 2016', lien: 'https://doi.org/10.7554/eLife.18167' },
    { texte: 'CC BY 4.0', lien: 'https://creativecommons.org/licenses/by/4.0/' },
  ],
};

interface Proprietes {
  readonly langue: Langue;
  readonly scene: string;
  readonly chemin: string;
  readonly ancre?: string; // gardée quand on change de langue
  readonly textes: Textes;
  readonly ouvert: boolean;
  readonly surFermer: () => void;
  readonly surRevoir?: (() => void) | undefined; // absent : la scène n'a pas d'entrée
}

export function PanneauReglages({ langue, scene, chemin, ancre, textes, ouvert, surFermer, surRevoir }: Proprietes): ReactNode {
  const { image, mouvement } = usePreferences();
  const t = textes.reglages;
  const origine = ORIGINES[scene];
  return (
    <Panneau titre={textes.boutons.reglages} fermer={textes.boutons.fermer} ouvert={ouvert} surFermer={surFermer}>
      <ChoixLangue langue={langue} titre={textes.langues} chemin={chemin} ancre={ancre} />
      <Choix nom="image" legende={t.image} valeur={image} options={IMAGES.map((valeur) => ({ valeur, texte: t[valeur] }))} surChanger={(v) => { changer({ image: v }); }} />
      <Choix<Mouvement> nom="mouvement" legende={t.mouvement} valeur={mouvement} surChanger={(v) => { changer({ mouvement: v }); }}
        options={[{ valeur: 'appareil', texte: t.selonAppareil }, { valeur: 'reduit', texte: t.reduit }]} />
      {surRevoir && image !== 'texte' ? <p><button type="button" onClick={surRevoir}>{textes.traversee.revoir}</button></p> : null}
      <h3>{t.source}</h3>
      <p>{t.credits[scene]}</p>
      {origine ? <ul className="sources">{origine.map((o) => <li key={o.lien}><a href={o.lien} target="_blank" rel="noopener noreferrer">{o.texte}</a></li>)}</ul> : null}
      <p>{t.illustrations[scene]}</p>
      <p>{t.medical}</p>
    </Panneau>
  );
}
