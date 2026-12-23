// Joue l'entrée d'une scène : elle attend le visiteur, se déroule, puis s'efface. « Passer » marche à tout moment.
import type { Cadre, DefinitionEntree, EntreeActive, Prise } from './contrat';
import { ecouler, lireMoment } from './deroulement';

// L'entrée attend sur place pendant que l'appareil prépare le cerveau : aucune saccade pendant la traversée. Au-delà, on part quand même.
export const PATIENCE_S = 5;

export interface Vue3D extends Prise { readonly opacite: number }
export interface Entree {
  readonly enCours: () => boolean; // vrai tant que l'entrée tient l'écran, même avant « Entrer »
  readonly commencer: () => boolean; // vrai si elle vient de partir
  readonly passer: () => void;
  readonly liberer: () => void; // rend la mémoire, sans rien annoncer
  readonly rejoindre: EntreeActive['rejoindre'];
  readonly avancer: (temps: { readonly pas: number; readonly duree: number }, prete: boolean, calme: boolean) => void; // duree : le vrai temps passé, même après un arrêt
  readonly figer: (secondes: number, attente?: number) => void;
  readonly prendre: (calme: boolean, arrivee: Cadre | null) => Vue3D | null; // null : la visite reprend la main
}

export function creerEntree(definition: DefinitionEntree, active: EntreeActive, surEtape: (etape: string | null) => void): Entree {
  let etat: 'avant' | 'cours' | 'finie' = 'avant';
  let ecoule = 0;
  let patience = 0;
  let veille = 0; // tant qu'elle attend, l'entrée vit quand même : ce temps-là ne la fait pas avancer
  let liberee = false;
  let annoncee: string | null = null;
  const liberer = (): void => {
    if (liberee) return;
    liberee = true;
    etat = 'finie';
    active.liberer();
  };
  const passer = (): void => {
    if (etat === 'finie') return;
    etat = 'finie';
    surEtape(null);
  };
  return {
    enCours: () => etat !== 'finie',
    commencer: () => {
      if (etat !== 'avant') return false;
      etat = 'cours';
      return true;
    },
    passer,
    liberer,
    rejoindre: active.rejoindre,
    avancer: ({ pas, duree }, prete, calme) => {
      const patiente = etat === 'cours' && ecoule === 0 && !prete && !calme && patience < PATIENCE_S;
      if (calme) veille = 0;
      else if (etat === 'avant' || patiente) veille += pas;
      if (patiente) patience += duree;
      if (etat !== 'cours' || patiente) return;
      ecoule = ecouler(definition, ecoule, pas, prete, calme);
    },
    figer: (secondes, attente = 0) => {
      if (etat === 'finie') return;
      etat = 'cours';
      ecoule = secondes;
      veille = attente;
    },
    prendre: (calme, arrivee) => {
      if (etat === 'finie') return null;
      if (etat === 'avant') return { ...active.poser(0, arrivee, veille), opacite: 1 };
      const moment = lireMoment(definition, ecoule, calme);
      if (moment.fini) { passer(); return null; }
      if (moment.etape !== annoncee) { annoncee = moment.etape; surEtape(annoncee); }
      return { ...active.poser(moment.instant, arrivee, veille), opacite: moment.opacite };
    },
  };
}
