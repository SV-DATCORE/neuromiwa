'use client';
// L'entrée du site : le cerveau et la machine de part et d'autre du miroir. Sans script, l'image et le texte suffisent.
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import type { Comparaison } from '@neuromiwa/content';
import { Miroir } from '@neuromiwa/ui';
import { ANCRE_MIROIR } from './ancre';
import { creerDessin, type Reseau } from './onde';
import { useCalme } from './preferences';
import type { Textes } from './textes';

interface Proprietes { readonly textes: Textes; readonly comparaisons: readonly Comparaison[]; readonly visite: string }

const DOSSIER = '/3d/cerveau-v2';
const FINESSE_MAX = 1.5;
const rien = (): void => undefined;
const ETROIT = '(max-aspect-ratio: 4/5)'; // la même limite que dans site.css

async function preparer(toile: HTMLCanvasElement, etroit: boolean, signal: AbortSignal): Promise<ReturnType<typeof creerDessin>> {
  const reponse = await fetch(`${DOSSIER}/miroir.json`, { signal });
  if (!reponse.ok) throw new Error(`Réseau de l'entrée : ${reponse.status}`);
  const reseaux = await reponse.json() as Readonly<Record<'large' | 'etroite', Reseau>>;
  const silhouette = new Image();
  silhouette.src = `${DOSSIER}/silhouette${etroit ? '-etroite' : ''}.webp`;
  await silhouette.decode();
  return creerDessin(toile, silhouette, reseaux[etroit ? 'etroite' : 'large']);
}

function useEtroit(): boolean | null {
  const [etroit, setEtroit] = useState<boolean | null>(null);
  useEffect(() => {
    const requete = matchMedia(ETROIT);
    const lire = (): void => { setEtroit(requete.matches); };
    lire();
    requete.addEventListener('change', lire);
    return () => { requete.removeEventListener('change', lire); };
  }, []);
  return etroit;
}

// L'onde qui traverse le miroir. L'image fixe reste dessous : si quelque chose manque, l'entrée est seulement plus calme.
function useOnde(calme: boolean): { readonly toile: RefObject<HTMLCanvasElement | null>; readonly suivre: (part: number) => void } {
  const toile = useRef<HTMLCanvasElement>(null);
  const part = useRef(0.5);
  const temps = useRef(0);
  const peindre = useRef<() => void>(rien);
  const etroit = useEtroit();
  useEffect(() => {
    const cadre = toile.current;
    if (!cadre || etroit === null || calme) return;
    const arret = new AbortController();
    const dimensionner = (): void => {
      const f = Math.min(devicePixelRatio, FINESSE_MAX);
      Object.assign(cadre, { width: Math.max(1, Math.round(cadre.clientWidth * f)), height: Math.max(1, Math.round(cadre.clientHeight * f)) });
      peindre.current(); // changer la taille efface la toile
    };
    const observateur = new ResizeObserver(dimensionner);
    observateur.observe(cadre);
    preparer(cadre, etroit, arret.signal).then((dessiner) => {
      if (arret.signal.aborted) return;
      peindre.current = () => { dessiner(temps.current, part.current); };
      peindre.current();
    }).catch((erreur: unknown) => { if (!arret.signal.aborted) console.warn('Entrée sans animation', erreur); });
    return () => {
      arret.abort();
      observateur.disconnect();
      peindre.current = rien;
      cadre.width = 1; // efface la dernière image
    };
  }, [calme, etroit]);
  useEffect(() => {
    if (calme) return;
    let avant: number | null = null;
    let image = 0;
    const boucle = (t: number): void => {
      if (peindre.current !== rien) temps.current += Math.min(100, avant === null ? 0 : t - avant) / 1000;
      avant = t;
      peindre.current();
      image = requestAnimationFrame(boucle);
    };
    image = requestAnimationFrame(boucle);
    return () => { cancelAnimationFrame(image); };
  }, [calme]);
  const suivre = useCallback((nouvelle: number) => { part.current = nouvelle; }, []);
  return { toile, suivre };
}

export function Entree({ textes, comparaisons, visite }: Proprietes): ReactNode {
  const calme = useCalme();
  const [rang, setRang] = useState(0);
  const { toile, suivre } = useOnde(calme);
  const { accueil, miroir } = textes;
  const paire = comparaisons[rang % comparaisons.length];
  if (!paire) throw new Error('Aucune comparaison pour l’entrée');
  const [avant = '', apres = ''] = accueil.titre.split(accueil.titreMachine);
  const verdict = miroir.verdicts[paire.verdict];
  return (
    <>
      <div className="face-machine" aria-hidden="true" />
      <canvas className="onde" ref={toile} aria-hidden="true" />
      <div className="voile" />
      <Miroir ouvert calme={calme} depart={0.5} nom={miroir.poignee} valeur={miroir.valeur} cerveau={paire.cerveau} machine={paire.machine} surChanger={suivre}>
        <button type="button" className="verdict-miroir" aria-label={`${verdict}. ${miroir.autre}`} onClick={() => { setRang(rang + 1); }}>{verdict} <span aria-hidden="true">›</span></button>
      </Miroir>
      <p className="lu-seulement" aria-live="polite">{rang > 0 ? `${paire.cerveau} / ${paire.machine} : ${verdict}` : ''}</p>
      <main>
        <h1>{avant}<span className="machine">{accueil.titreMachine}</span>{apres}</h1>
        <p>{accueil.texte}</p>
        <div className="rang">
          <a className="bouton principal" href={visite + ANCRE_MIROIR}>{accueil.traverser}</a>
          <a className="bouton" href={visite}>{accueil.commencer}</a>
        </div>
        <p className="limite">{miroir.illustration}</p>
      </main>
    </>
  );
}
