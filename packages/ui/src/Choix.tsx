import type { ReactNode } from 'react';

export interface ProprietesChoix<T extends string> {
  readonly nom: string;
  readonly legende: string;
  readonly valeur: T;
  readonly options: readonly { readonly valeur: T; readonly texte: string }[];
  readonly surChanger: (valeur: T) => void;
}

export function Choix<T extends string>({ nom, legende, valeur, options, surChanger }: ProprietesChoix<T>): ReactNode {
  return (
    <fieldset className="choix">
      <legend>{legende}</legend>
      {options.map((o) => (
        <label key={o.valeur}>
          <input type="radio" name={nom} value={o.valeur} checked={o.valeur === valeur} onChange={() => { surChanger(o.valeur); }} />
          {o.texte}
        </label>
      ))}
    </fieldset>
  );
}
