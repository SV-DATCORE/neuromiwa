'use client';
// Pose les icônes d'information sur leur élément, à chaque image de la 3D. Rien ne passe par React : seule la place des boutons change.
import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import type { Demande, Moteur, Place } from '@neuromiwa/engine';
import { laisserGlisser } from './glisser';
import { ancreSansScene, placerReperes, type Ancre, type Zone } from './reperes';

interface Options {
  readonly scene: string;
  readonly demandes: readonly Demande[]; // même ordre que les boutons ; vide : aucune icône
  readonly moteur: Moteur | null;
  readonly miroir: boolean;
  readonly part: RefObject<number>; // place du miroir, de 0 à 1
  readonly toile: RefObject<HTMLElement | null>; // la 3D, sous les icônes
}
const POIGNEE = 0.46; // comme « --haut » dans le style du miroir
const VIDE: Zone & { readonly hauteur: number } = { largeur: 0, hauteur: 0, haut: 0, bas: 0, ligne: null, poignee: 0 };

function mesurer(cadre: HTMLElement): typeof VIDE {
  const { width, height, top } = cadre.getBoundingClientRect();
  const page = cadre.parentElement;
  const bord = (choix: string, cote: 'top' | 'bottom', sinon: number): number => {
    const boite = page?.querySelector(choix)?.getBoundingClientRect();
    return boite && boite.height > 0 ? boite[cote] - top : sinon;
  };
  return {
    largeur: width, hauteur: height, ligne: null, poignee: height * POIGNEE,
    haut: Math.max(bord('.entete [role="status"]', 'bottom', 0), bord('.miroir[data-ouvert="true"] .miroir-nom', 'bottom', 0)),
    bas: Math.min(bord('.commandes .rang', 'top', height), bord('.regle', 'top', height)),
  };
}

// Rend de quoi reposer les icônes quand le miroir bouge.
export function useReperes(cadre: RefObject<HTMLElement | null>, { scene, demandes, moteur, miroir, part, toile }: Options): () => void {
  const zone = useRef(VIDE);
  const noms = useRef<readonly Pick<Ancre, 'demi' | 'sous'>[]>([]); // la place que prend chaque nom
  const places = useRef<readonly (Place | null)[]>([]);
  const poser = useCallback((): void => {
    const { largeur, hauteur } = zone.current;
    if (!largeur || !hauteur) return;
    const ancres = demandes.map((d, i) => {
      const place = places.current[i];
      if (place === null) return null; // derrière la caméra
      const { x, y } = place ?? ancreSansScene(scene, d, largeur, hauteur);
      return { id: d.id, face: d.face, x: x * largeur, y: y * hauteur, ...(noms.current[i] ?? { demi: 0, sous: 0 }) };
    });
    const posees = placerReperes(ancres, { ...zone.current, ligne: miroir ? part.current * largeur : null });
    cadre.current?.querySelectorAll<HTMLElement>('.repere').forEach((bouton, i) => {
      const place = posees[i];
      bouton.style.visibility = place ? 'visible' : 'hidden';
      if (place) bouton.style.transform = `translate(calc(${place.x.toFixed(1)}px - 50%), ${place.y.toFixed(1)}px)`;
    });
  }, [cadre, demandes, miroir, part, scene]);

  useLayoutEffect(() => { places.current = []; }, [demandes]);
  useLayoutEffect(() => { // les boutons du bas changent avec chaque état de la page
    if (!cadre.current || demandes.length === 0) return;
    zone.current = mesurer(cadre.current);
    noms.current = Array.from(cadre.current.querySelectorAll<HTMLElement>('.repere'), (bouton) => ({ demi: (bouton.querySelector<HTMLElement>('.repere-nom')?.offsetWidth ?? 0) / 2, sous: bouton.offsetTop + bouton.offsetHeight }));
    poser();
  });
  useEffect(() => {
    if (!cadre.current || demandes.length === 0) return;
    const observateur = new ResizeObserver(() => { if (cadre.current) zone.current = mesurer(cadre.current); poser(); });
    observateur.observe(cadre.current);
    return () => { observateur.disconnect(); };
  }, [cadre, demandes, poser]);
  useEffect(() => {
    if (!moteur || demandes.length === 0) return;
    return moteur.suivre(demandes, (nouvelles) => { places.current = nouvelles; poser(); });
  }, [demandes, moteur, poser]);
  useEffect(() => cadre.current && demandes.length > 0 ? laisserGlisser(cadre.current, () => toile.current?.querySelector('canvas') ?? null) : undefined, [cadre, demandes, toile]);
  return poser;
}
