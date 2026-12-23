'use client';
// Relie la page au moteur 3D. Le code 3D n'est chargé qu'ici, après l'affichage du texte.
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { Moteur, Regle } from '@neuromiwa/engine';
import { niveauInitial, type Appareil, type ChoixQualite } from '@neuromiwa/engine/qualite';

export type Phase = 'attente' | 'prete' | 'texte' | 'panne';
export interface Suivi { readonly phase: Phase; readonly lieu: string | null; readonly dedans: boolean; readonly regle: Regle | null; readonly moteur: Moteur | null; readonly etape: string | null }
interface Options {
  readonly scene: string;
  readonly image: ChoixQualite;
  readonly calme: boolean;
  readonly essais: boolean; // préversion : options d'adresse et sonde de contrôle
  readonly entree: boolean | 'inconnue'; // jouer l'entrée ; « inconnue » : attendre la réponse avant de charger quoi que ce soit
  readonly surToucher: (point: string | null) => void;
  readonly surFinEntree: () => void;
}

const RIEN: Suivi = { phase: 'attente', lieu: null, dedans: false, regle: null, moteur: null, etape: null };
interface NavigateurEtendu extends Navigator { readonly deviceMemory?: number; readonly connection?: { readonly saveData?: boolean } }

function lireAppareil(): Appareil {
  const n = navigator as NavigateurEtendu;
  return { tactile: matchMedia('(pointer: coarse)').matches, largeur: innerWidth, memoireGo: n.deviceMemory, economie: n.connection?.saveData ?? false };
}

export function useMoteur(conteneur: RefObject<HTMLElement | null>, { scene, image, calme, essais, entree, surToucher, surFinEntree }: Options): Suivi & { readonly relancer: () => void } {
  const [suivi, setSuivi] = useState<Suivi>(RIEN);
  const [tentative, setTentative] = useState(0);
  const toucher = useRef(surToucher);
  const calmeActuel = useRef(calme);
  const finEntree = useRef(surFinEntree);
  const entreeActuelle = useRef(entree === true);
  useEffect(() => { toucher.current = surToucher; finEntree.current = surFinEntree; }, [surToucher, surFinEntree]);
  useEffect(() => { entreeActuelle.current = entree === true; }, [entree]); // lue au lancement seulement : finir l'entrée ne recharge rien
  const decidee = entree !== 'inconnue';

  useEffect(() => {
    if (!decidee) return;
    const arret = new AbortController();
    const changer = (nouveau: Partial<Suivi>): void => { if (!arret.signal.aborted) setSuivi((avant) => ({ ...avant, ...nouveau })); };
    const lancer = async (): Promise<void> => {
      setSuivi(RIEN);
      const niveau = niveauInitial(image, lireAppareil());
      if (!niveau) { changer({ phase: 'texte' }); return; } // sans 3D, rien d'autre n'est téléchargé
      const [{ creerMoteur }, { SCENES }] = await Promise.all([import('@neuromiwa/engine'), import('./registre')]);
      arret.signal.throwIfAborted();
      const essai = new URLSearchParams(essais ? location.search : ''); // options réservées aux mesures
      const finesse = Number(essai.get('finesse'));
      const definition = SCENES.find((s) => s.id === scene);
      if (!definition || !conteneur.current) throw new Error(`Scène inconnue : ${scene}`);
      const moteur = await creerMoteur(definition, {
        conteneur: conteneur.current, niveau, calme: calmeActuel.current, racine: '/3d', signal: arret.signal, entree: entreeActuelle.current,
        // Sur téléphone, WebGL 2 tant que WebGPU n'est pas mesuré sur le Galaxy A16 (décision D10).
        forcerWebGL: essai.has('webgl') || (niveau === 'mobile' && !essai.has('webgpu')),
        finesseFixe: finesse > 0 && finesse <= 3 ? finesse : undefined,
        surEtat: changer, surRegle: (regle) => { changer({ regle }); },
        surToucher: (point) => { toucher.current(point); },
        surEtape: (etape) => {
          changer({ etape });
          if (etape === null && !arret.signal.aborted) finEntree.current();
        },
        surPanne: (erreur) => {
          if (arret.signal.aborted) return;
          console.error(erreur);
          changer({ ...RIEN, phase: 'panne' });
          arret.abort(); // libère le moteur arrêté ; le visiteur peut le relancer
        },
      });
      if (essais) Object.assign(window, { neuromiwa: moteur });
      changer({ moteur }); // l'entrée peut commencer pendant que la scène se charge
      await moteur.prete;
      changer({ phase: 'prete' });
    };
    lancer().catch((erreur: unknown) => {
      if (arret.signal.aborted) return; // la page a changé pendant le chargement
      console.error(erreur);
      changer({ ...RIEN, phase: 'panne' });
      arret.abort(); // une entrée sans cerveau derrière ne mène nulle part
    });
    return () => { arret.abort(); };
  }, [conteneur, scene, image, essais, tentative, decidee]);

  useEffect(() => { calmeActuel.current = calme; suivi.moteur?.calmer(calme); }, [calme, suivi.moteur]);
  const relancer = useCallback(() => { setTentative((n) => n + 1); }, []);
  return { ...suivi, relancer };
}
