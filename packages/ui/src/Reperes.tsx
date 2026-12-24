import type { ReactNode, Ref } from 'react';

export interface Repere {
  readonly id: string;
  readonly face: 'cerveau' | 'machine';
  readonly nom: string;
}
export interface ProprietesReperes {
  readonly cadre: Ref<HTMLDivElement>; // celui qui pose les icônes écrit leur place sur chaque bouton
  readonly reperes: readonly Repere[];
  readonly information: string; // dit au lecteur d'écran ce que fait l'icône
  readonly surOuvrir: (id: string) => void;
}

// Sur téléphone, une carte cache la scène. Elle attend donc derrière une petite icône, posée sur l'élément dont elle parle.
export function Reperes({ cadre, reperes, information, surOuvrir }: ProprietesReperes): ReactNode {
  return (
    <div className="reperes" ref={cadre}>
      {reperes.map(({ id, face, nom }) => (
        <button key={`${face} ${id}`} type="button" className="repere" data-id={id} data-face={face} onClick={() => { surOuvrir(id); }}>
          <svg viewBox="0 0 30 30" width="30" height="30" aria-hidden="true"><circle cx="15" cy="15" r="14" /><path d="M15 13.6v7.6M15 9v.2" /></svg>
          <span className="lu-seulement">{information} : </span>
          <span className="repere-nom">{nom}</span>
        </button>
      ))}
    </div>
  );
}
