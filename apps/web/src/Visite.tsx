'use client';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Carte as Fiche, Comparaison as FicheComparaison, Couche, Langue, Suite } from '@neuromiwa/content';
import type { Vue } from '@neuromiwa/engine';
import { demanderInclinaison, ecouterInclinaison, NEUTRE } from '@neuromiwa/engine/inclinaison';
import type { Structure } from '@neuromiwa/scenes/structures';
import { Carte, Comparaison, Liste, Miroir, Regle, Signature } from '@neuromiwa/ui';
import { adresse, lirePoint } from './adresses';
import { ANCRE_MIROIR, basculerMiroir, useMiroir } from './ancre';
import { EnTete } from './EnTete';
import { nombre } from './nombre';
import { PanneauReglages } from './PanneauReglages';
import { changer, useCalme, usePenchable, usePreferences } from './preferences';
import type { Textes } from './textes';
import { Traversee } from './Traversee';
import { useMoteur } from './useMoteur';
import { useTraversee } from './useTraversee';

export interface ProprietesVisite {
  readonly langue: Langue;
  readonly scene: string;
  readonly fiches: readonly Fiche[];
  readonly suites: Readonly<Record<string, Suite>>; // « En savoir plus » et « Dans l'IA ? », par structure
  readonly structures: readonly Structure[];
  readonly comparaisons: readonly FicheComparaison[]; // vide : la scène n'a pas de face « machine »
  readonly couches: readonly Couche[]; // vide : la scène n'a pas d'entrée
  readonly textes: Textes;
  readonly preversion: boolean;
}
const VUES = ['droite', 'gauche', 'avant', 'dessus', 'dessous'] as const satisfies readonly Vue[];

export function Visite({ langue, scene, fiches, suites, structures, comparaisons, couches, textes, preversion }: ProprietesVisite): ReactNode {
  const chemin = usePathname();
  const point = lirePoint(chemin, fiches.map((f) => f.id));
  const { image, inclinaison } = usePreferences();
  const penchable = usePenchable();
  const calme = useCalme();
  const conteneur = useRef<HTMLDivElement>(null);
  const boutonListe = useRef<HTMLButtonElement>(null);
  const boutonMiroir = useRef<HTMLButtonElement>(null);
  const part = useRef(1);
  const [rang, setRang] = useState(0);
  const miroir = useMiroir() && comparaisons.length > 0;
  const [listeOuverte, setListeOuverte] = useState(false);
  const [reglagesOuverts, setReglagesOuverts] = useState(false);

  // L'adresse est la seule mémoire du choix : le bouton Retour et les liens partagés marchent toujours.
  const choisir = useCallback((id: string | null) => {
    setListeOuverte(false);
    if (id && !fiches.some((f) => f.id === id)) return; // structure sans carte
    if (id !== lirePoint(location.pathname, fiches.map((f) => f.id))) history.pushState(null, '', adresse(langue, scene, id) + location.search + location.hash);
  }, [fiches, langue, scene]);
  const commandes = useRef<HTMLElement>(null);
  const { etat: traversee, entrer, finir, abandonner, revoir } = useTraversee(couches.length > 0, point !== null);
  const enTraversee = traversee === 'avant' || traversee === 'cours';
  const { phase, lieu, dedans, regle, moteur, etape, relancer } = useMoteur(conteneur, {
    scene, image, calme, essais: preversion, entree: traversee === 'inconnue' ? traversee : enTraversee, surToucher: choisir, surFinEntree: finir,
  });
  useEffect(() => { if (traversee === 'cours') moteur?.commencer(); else if (traversee === null) moteur?.passer(); }, [moteur, traversee]);
  const sansEntree = phase === 'panne' || phase === 'texte' || (phase === 'prete' && moteur?.aEntree === false);
  useEffect(() => { if (sansEntree) abandonner(); }, [sansEntree, abandonner]);
  const venaitDEntrer = useRef(false);
  useEffect(() => { // l'entrée finie, le clavier arrive sur la visite
    if (venaitDEntrer.current && !enTraversee && document.activeElement === document.body) commandes.current?.focus({ preventScroll: true });
    venaitDEntrer.current = enTraversee;
  }, [enTraversee]);
  const revoirEntree = (): void => { setReglagesOuverts(false); setListeOuverte(false); choisir(null); basculerMiroir(false); revoir(); relancer(); };
  useEffect(() => { moteur?.choisir(point); }, [moteur, point]);
  useEffect(() => { moteur?.couper(part.current); }, [moteur]); // le miroir a pu bouger pendant le chargement
  const deplacerMiroir = useCallback((nouvelle: number) => { part.current = nouvelle; moteur?.couper(nouvelle); }, [moteur]);
  const proposerInclinaison = penchable && !calme;
  const penche = proposerInclinaison && inclinaison; // une fois activée, seul le réglage « Mouvement » la coupe
  const resteAActiver = proposerInclinaison && !inclinaison;
  useEffect(() => {
    if (!moteur || !penche) return;
    const arreter = ecouterInclinaison(moteur.incliner);
    return () => { arreter(); moteur.incliner(NEUTRE); };
  }, [moteur, penche]);
  const activerInclinaison = (): void => {
    void demanderInclinaison().then((permis) => { if (permis) changer({ inclinaison: true }); });
  };

  const fermerCarte = useCallback(() => { choisir(null); }, [choisir]);
  const ouvrirMiroir = (): void => { setListeOuverte(false); if (point) choisir(null); basculerMiroir(true); };
  const fermerMiroir = useCallback(() => { basculerMiroir(false); }, []);
  // Une carte se ferme au bouton, au clavier ou avec Retour. Si le clavier était dedans, il revient au bouton qui l'ouvre.
  // Quand la comparaison prend sa place, c'est elle qui reçoit le clavier.
  const avant = useRef({ point, miroir });
  useEffect(() => {
    const bouton = avant.current.miroir && !miroir ? boutonMiroir : avant.current.point && !point ? boutonListe : null;
    avant.current = { point, miroir };
    if (document.activeElement === document.body) bouton?.current?.focus({ preventScroll: true });
  }, [point, miroir]);
  const fermerListe = useCallback(() => { setListeOuverte(false); boutonListe.current?.focus(); }, []);
  useEffect(() => {
    const surTouche = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || reglagesOuverts) return;
      if (enTraversee) finir(); else if (listeOuverte) fermerListe(); else if (point) fermerCarte(); else if (miroir) fermerMiroir();
    };
    addEventListener('keydown', surTouche);
    return () => { removeEventListener('keydown', surTouche); };
  }, [enTraversee, fermerCarte, fermerListe, fermerMiroir, finir, listeOuverte, miroir, point, reglagesOuverts]);

  const elements = useMemo(() => fiches.map((f) => ({
    id: f.id, nom: f.nom, adresse: adresse(langue, scene, f.id), couleur: structures.find((s) => s.id === f.id)?.couleur ?? '#fff3ed',
  })), [fiches, langue, scene, structures]);
  const fiche = fiches.find((f) => f.id === point);
  const structure = structures.find((s) => s.id === point);
  const prete = phase === 'prete' && moteur !== null && !enTraversee;
  const comparaison = miroir && !fiche ? comparaisons[rang % comparaisons.length] : undefined;
  const suite = point ? suites[point] : undefined;
  const volets = suite ? [
    { cle: 'plus', titre: textes.carte.savoirPlus, texte: suite.savoirPlus, chiffre: suite.chiffre, sources: suite.sources },
    { cle: 'ia', titre: textes.carte.ia, texte: suite.ia.texte, verdict: textes.miroir.verdicts[suite.ia.verdict], sources: suite.ia.sources, ouvert: miroir }, // miroir ouvert : la comparaison d'abord
  ] : [];

  return (
    <div className="visite" data-phase={phase} data-carte={Boolean(fiche ?? comparaison)} data-liste={listeOuverte} data-inclinable={resteAActiver} data-scene={scene} data-face={comparaisons.length > 0} data-traversee={traversee ?? undefined} data-moteur={moteur !== null}>
      <div className="face-machine" aria-hidden="true" />
      <div className="toile" ref={conteneur} aria-hidden="true" onPointerDown={() => { setListeOuverte(false); }} />
      {comparaisons.length > 0 && !enTraversee ? <Miroir ouvert={miroir} calme={calme} nom={textes.miroir.poignee} valeur={textes.miroir.valeur} cerveau={textes.miroir.cerveau} machine={textes.miroir.machine} surChanger={deplacerMiroir} /> : null}
      <EnTete langue={langue} textes={textes} chemin={chemin} titre={textes.scenes[scene] ?? scene}
        lieu={enTraversee ? '' : textes.lieux[prete ? lieu ?? 'attente' : phase] ?? ''} surReglages={() => { setReglagesOuverts(true); }} />
      <main className="commandes" ref={commandes} tabIndex={-1}>
        {enTraversee ? (
          <Traversee textes={textes} enCours={traversee === 'cours'} couche={couches.find((c) => c.id === etape)} attente={phase === 'attente'} surEntrer={entrer} surPasser={finir} />
        ) : <>
        <div className="rang">
          {prete && moteur.peutEntrer ? (
            <button type="button" className="principal" onClick={() => { if (point) choisir(null); moteur.choisir(null); moteur.regarder(dedans ? 'depart' : 'entree'); }}>
              {dedans ? textes.boutons.sortir : textes.boutons.entrer}
            </button>
          ) : null}
          {phase === 'panne' || phase === 'texte' ? (
            <button type="button" onClick={() => { if (phase === 'texte') changer({ image: 'legere' }); else relancer(); }}>{textes.boutons.charger3d}</button>
          ) : null}
          {comparaisons.length > 0 ? (
            <button type="button" className="versMachine" ref={boutonMiroir} aria-expanded={miroir} onClick={miroir ? fermerMiroir : ouvrirMiroir}>{miroir ? textes.boutons.fermerMiroir : textes.boutons.miroir}</button>
          ) : null}
          {elements.length > 0 ? (
            <button type="button" ref={boutonListe} aria-expanded={listeOuverte} aria-controls="liste" onClick={() => { setListeOuverte(!listeOuverte); }}>{textes.boutons.structures}</button>
          ) : null}
          {prete && resteAActiver ? (
            <button type="button" onClick={activerInclinaison}>{textes.boutons.incliner}</button>
          ) : null}
        </div>
        {prete ? (
          <div className="rang vues" role="group" aria-label={textes.vues.titre}>
            {VUES.map((v) => <button key={v} type="button" onClick={() => { moteur.regarder(v); }}>{textes.vues[v]}</button>)}
          </div>
        ) : null}
        {elements.length > 0 ? (
          <Liste id="liste" titre={textes.boutons.structures} fermer={textes.boutons.fermerListe} elements={elements} choix={point} ouverte={listeOuverte} surChoisir={choisir} surFermer={fermerListe} />
        ) : null}
        {fiche && structure ? (
          <Carte id={fiche.id} nom={fiche.nom} phrase={fiche.phrase} volets={volets} titreSources={textes.carte.sources} fermer={textes.boutons.fermerCarte} surFermer={fermerCarte}
            details={[textes.carte.volume.replace('{v}', nombre(langue, structure.volumeCm3, 1)), textes.carte[structure.fidelite]]} />
        ) : null}
        {comparaison ? (
          <Comparaison id={comparaison.id} cerveau={comparaison.cerveau} machine={comparaison.machine} verdict={textes.miroir.verdicts[comparaison.verdict]}
            points={[{ titre: textes.miroir.rapproche, texte: comparaison.rapproche }, { titre: textes.miroir.casse, texte: comparaison.casse }]}
            note={textes.miroir.illustration}
            suivante={textes.miroir.suivante.replace('{n}', String(rang % comparaisons.length + 1)).replace('{total}', String(comparaisons.length))} fermer={textes.boutons.fermerMiroir}
            surSuivante={() => { setRang(rang + 1); }} surFermer={fermerMiroir} />
        ) : null}
        </>}
      </main>
      <footer className="pied">
        <Signature />
        {prete && regle ? <Regle pixels={regle.pixels} titre={textes.regle} note={calme ? undefined : textes.signaux[scene]} texte={`${nombre(langue, regle.valeur)} ${regle.unite}`} /> : null}
      </footer>
      <PanneauReglages langue={langue} chemin={chemin} ancre={miroir ? ANCRE_MIROIR : ''} textes={textes} ouvert={reglagesOuverts} surFermer={() => { setReglagesOuverts(false); }} surRevoir={couches.length > 0 ? revoirEntree : undefined} />
    </div>
  );
}
