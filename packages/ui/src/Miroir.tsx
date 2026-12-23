'use client';
import { useCallback, useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';

export interface ProprietesMiroir {
  readonly ouvert: boolean;
  readonly calme: boolean;
  readonly nom: string; // ce que lit le lecteur d'écran sur la poignée
  readonly valeur: string; // sa place, en toutes lettres : « {c} » pour le cerveau, « {m} » pour la machine
  readonly cerveau: string;
  readonly machine: string;
  readonly depart?: number; // place du miroir au premier affichage
  readonly surChanger?: (part: number) => void;
  readonly children?: ReactNode; // ce qui suit la ligne du miroir
}
const MILIEU = 0.5;
const FERME = 1;
const DUREE_MS = 1100;
const PAS_CLAVIER = 0.05;
const SENS: Readonly<Record<string, number>> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 };
const decrire = (valeur: string, part: number): string => {
  const c = Math.round(part * 100);
  return valeur.replace('{c}', String(c)).replace('{m}', String(100 - c));
};
const doucement = (u: number): number => (u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2);

// Le miroir : une ligne que l'on fait glisser. À gauche le cerveau, à droite la machine.
// Sa place est écrite sur le cadre parent (--part), pour que l'image et la 3D se coupent au même endroit.
export function Miroir({ ouvert, calme, nom, valeur, cerveau, machine, depart = FERME, surChanger, children }: ProprietesMiroir): ReactNode {
  const cadre = useRef<HTMLDivElement>(null);
  const poignee = useRef<HTMLInputElement>(null);
  const part = useRef(depart);
  const image = useRef(0);
  const prevenir = useRef(surChanger); // toujours la dernière : la 3D peut arriver pendant que le miroir s'ouvre
  useEffect(() => { prevenir.current = surChanger; }, [surChanger]);
  const poser = useCallback((nouvelle: number) => {
    part.current = Math.min(1, Math.max(0, nouvelle));
    cadre.current?.parentElement?.style.setProperty('--part', `${part.current * 100}%`);
    if (poignee.current) {
      poignee.current.value = String(part.current * 100);
      poignee.current.setAttribute('aria-valuetext', decrire(valeur, part.current));
    }
    prevenir.current?.(part.current);
  }, [valeur]);

  useEffect(() => {
    const [debut, but, instant] = [part.current, ouvert ? MILIEU : FERME, performance.now()];
    if (debut === but || calme) { poser(but); return; }
    const avancer = (t: number): void => {
      const u = Math.min(1, Math.max(0, (t - instant) / DUREE_MS));
      poser(debut + (but - debut) * doucement(u));
      if (u < 1) image.current = requestAnimationFrame(avancer);
    };
    image.current = requestAnimationFrame(avancer);
    return () => { cancelAnimationFrame(image.current); };
    // « calme » et « poser » ne relancent pas l'ouverture : seul le visiteur ouvre ou ferme.
  }, [ouvert]);

  useEffect(() => { // parti pendant qu'il était ouvert : le cadre ne garde aucune trace de la coupe
    const parent = cadre.current?.parentElement;
    return () => {
      parent?.style.removeProperty('--part');
      prevenir.current?.(FERME);
    };
  }, []);

  const prendre = (nouvelle: number): void => { cancelAnimationFrame(image.current); poser(nouvelle); };
  const surTouche = (e: KeyboardEvent): void => {
    const sens = SENS[e.key];
    if (!sens) return;
    e.preventDefault();
    prendre(part.current + sens * PAS_CLAVIER);
  };
  return (
    <div className="miroir" ref={cadre} data-ouvert={ouvert} data-calme={calme}>
      <div className="miroir-ligne">
        <p className="miroir-nom">{cerveau}</p>
        <p className="miroir-nom machine">{machine}</p>
        {children}
      </div>
      <input ref={poignee} type="range" min="0" max="100" step="0.1" defaultValue={depart * 100} aria-label={nom} aria-valuetext={decrire(valeur, depart)} onKeyDown={surTouche} onChange={(e) => { prendre(Number(e.target.value) / 100); }} />
    </div>
  );
}
