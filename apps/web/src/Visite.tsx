'use client';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Langue } from '@neuromiwa/content';
import type { Demande, Vue } from '@neuromiwa/engine';
import { demanderInclinaison, ecouterInclinaison, NEUTRE } from '@neuromiwa/engine/inclinaison';
import { Carte, Comparaison, Liste, Miroir, Regle, Reperes, Signature, type Repere } from '@neuromiwa/ui';
import { adresse, lirePoint, lireScene } from './adresses';
import { ANCRE_MIROIR, basculerMiroir, useMiroir } from './ancre';
import { detailsDe } from './details';
import { useEcran } from './ecran';
import { EnTete } from './EnTete';
import type { Mondes } from './mondes';
import { nombre } from './nombre';
import { PanneauReglages } from './PanneauReglages';
import { changer, useCalme, usePenchable, usePreferences } from './preferences';
import type { Textes } from './textes';
import { Traversee } from './Traversee';
import { useMoteur } from './useMoteur';
import { useReperes } from './useReperes';
import { useTraversee } from './useTraversee';

export interface ProprietesVisite {
  readonly langue: Langue;
  readonly depart: string; // l'échelle de la page ouverte ; ensuite, l'adresse décide
  readonly mondes: Mondes;
  readonly textes: Textes;
  readonly preversion: boolean;
}
const VERS: Readonly<Record<string, string>> = { cerveau: 'neurone', neurone: 'cerveau' }; // l'échelle voisine, et le bouton qui y mène
const AVIS_MS = 9000;
const TITRE_MS = 3000; // le temps que la caméra arrive
const AUCUN: readonly Repere[] = [];
const VUES = ['droite', 'gauche', 'avant', 'dessus', 'dessous'] as const satisfies readonly Vue[];

export function Visite({ langue, depart, mondes, textes, preversion }: ProprietesVisite): ReactNode {
  const chemin = usePathname();
  const connues = useMemo(() => Object.keys(mondes), [mondes]);
  const scene = lireScene(chemin, connues, depart);
  const monde = mondes[scene];
  if (!monde) throw new Error(`Échelle inconnue : ${scene}`);
  const { fiches, suites, structures, comparaisons, couches } = monde;
  const point = lirePoint(chemin, fiches.map((f) => f.id));
  const { image, inclinaison } = usePreferences();
  const penchable = usePenchable();
  const calme = useCalme();
  const conteneur = useRef<HTMLDivElement>(null);
  const boutonListe = useRef<HTMLButtonElement>(null);
  const boutonMiroir = useRef<HTMLButtonElement>(null);
  const calque = useRef<HTMLDivElement>(null);
  const part = useRef(1);
  const [rang, setRang] = useState(0);
  const miroir = useMiroir() && comparaisons.length > 0;
  const [listeOuverte, setListeOuverte] = useState(false);
  const [reglagesOuverts, setReglagesOuverts] = useState(false);
  // Sur téléphone, une carte ne s'ouvre que par son icône. On retient ce qui était affiché à ce moment : dès que le choix change, la carte est refermée.
  const ecran = useEcran();
  const parIcone = ecran === 'etroit';
  const affiche = `${scene} ${point ?? ''} ${miroir}`;
  const [lue, setLue] = useState<string | null>(null);
  const montrerCarte = !parIcone || lue === affiche;
  useEffect(() => { setLue(null); }, [affiche]);

  // L'adresse est la seule mémoire du choix : le bouton Retour et les liens partagés marchent toujours.
  const choisir = useCallback((id: string | null) => {
    setListeOuverte(false);
    if (id && !fiches.some((f) => f.id === id)) return; // structure sans carte
    if (id !== lirePoint(location.pathname, fiches.map((f) => f.id))) history.pushState(null, '', adresse(langue, scene, id) + location.search + location.hash);
  }, [fiches, langue, scene]);
  const toucher = useCallback((id: string | null) => {
    if (id === null) setLue(null); // à côté du modèle : la carte ouverte se ferme
    choisir(id);
  }, [choisir]);
  const [avis, setAvis] = useState(false); // l'autre échelle n'a pas pu se charger
  const choisirScene = useCallback((id: string) => {
    setListeOuverte(false);
    setAvis(false);
    if (connues.includes(id) && id !== lireScene(location.pathname, connues, depart)) history.pushState(null, '', adresse(langue, id) + location.search + location.hash);
  }, [connues, depart, langue]);
  const resterIci = useCallback((id: string) => { choisirScene(id); setAvis(true); }, [choisirScene]);
  useEffect(() => {
    if (!avis) return;
    const minuteur = setTimeout(() => { setAvis(false); }, AVIS_MS);
    return () => { clearTimeout(minuteur); };
  }, [avis]);
  const commandes = useRef<HTMLElement>(null);
  const { etat: traversee, entrer, finir, abandonner, revoir } = useTraversee((mondes[depart]?.couches.length ?? 0) > 0, point !== null);
  const enTraversee = traversee === 'avant' || traversee === 'cours';
  const { phase, lieu, dedans, regle, moteur, etape, relancer } = useMoteur(conteneur, {
    scene, image, calme, essais: preversion, entree: traversee === 'inconnue' ? traversee : enTraversee, surToucher: toucher, surEchec: resterIci, surSeuil: choisirScene, surFinEntree: finir,
  });
  useEffect(() => { if (traversee === 'cours') moteur?.commencer(); else if (traversee === null) moteur?.passer(); }, [moteur, traversee]);
  const sansEntree = phase === 'panne' || phase === 'texte' || (phase === 'prete' && moteur?.aEntree === false);
  useEffect(() => { if (sansEntree) abandonner(); }, [sansEntree, abandonner]);
  const venaitDEntrer = useRef(false);
  useEffect(() => { // l'entrée finie, le clavier arrive sur la visite
    if (venaitDEntrer.current && !enTraversee && document.activeElement === document.body) commandes.current?.focus({ preventScroll: true });
    venaitDEntrer.current = enTraversee;
  }, [enTraversee]);
  const sceneAvant = useRef(scene);
  useEffect(() => { // on a changé d'échelle : le lien suivi a disparu, le clavier reste sur la visite
    if (sceneAvant.current !== scene && document.activeElement === document.body) commandes.current?.focus({ preventScroll: true });
    sceneAvant.current = scene;
  }, [scene]);
  const revoirEntree = (): void => { setReglagesOuverts(false); setListeOuverte(false); choisir(null); basculerMiroir(false); revoir(); relancer(); };
  useEffect(() => { moteur?.choisir(point); }, [moteur, point]);
  useEffect(() => { moteur?.couper(part.current); }, [moteur]); // le miroir a pu bouger pendant le chargement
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

  const fermerCarte = useCallback(() => { if (parIcone) setLue(null); else choisir(null); }, [choisir, parIcone]); // sur téléphone, la structure reste choisie, avec son icône
  const ouvrirMiroir = (): void => { setListeOuverte(false); if (point) choisir(null); basculerMiroir(true); };
  const fermerMiroir = useCallback(() => { basculerMiroir(false); }, []);
  const comparaisonActuelle = comparaisons[rang % comparaisons.length];
  // Une carte se ferme au bouton, au clavier ou avec Retour. Si le clavier était dedans, il revient au bouton qui l'ouvre.
  // Quand la comparaison prend sa place, c'est elle qui reçoit le clavier.
  // Sur téléphone, il va à l'icône de la structure choisie, ou de la carte refermée.
  const avant = useRef({ point, miroir, montrerCarte, ecran });
  useEffect(() => {
    const { point: ancien, miroir: ouvert, montrerCarte: montree, ecran: connu } = avant.current;
    avant.current = { point, miroir, montrerCarte, ecran };
    if (document.activeElement !== document.body || connu !== ecran) return; // la page arrive, ou le téléphone tourne : rien n'a été fermé
    const versIcone = !montrerCarte && (point ? point !== ancien || montree : miroir && montree);
    const icone = versIcone ? Array.from(calque.current?.querySelectorAll<HTMLElement>(`[data-id="${point ?? comparaisonActuelle?.id}"]`) ?? []).find((i) => i.style.visibility === 'visible') : null; // une icône hors de l'écran ne reçoit pas le clavier
    const bouton = ouvert && !miroir || versIcone && !point ? boutonMiroir : versIcone || ancien && !point ? boutonListe : null;
    (icone ?? bouton?.current)?.focus({ preventScroll: true });
  }, [point, miroir, montrerCarte, ecran]);
  const fermerListe = useCallback(() => { setListeOuverte(false); boutonListe.current?.focus(); }, []);
  useEffect(() => {
    const surTouche = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || reglagesOuverts) return;
      if (enTraversee) finir(); else if (listeOuverte) fermerListe(); else if (parIcone && lue === affiche) setLue(null); else if (point) choisir(null); else if (miroir) fermerMiroir();
    };
    addEventListener('keydown', surTouche);
    return () => { removeEventListener('keydown', surTouche); };
  }, [affiche, choisir, enTraversee, fermerListe, fermerMiroir, finir, listeOuverte, lue, miroir, parIcone, point, reglagesOuverts]);

  const elements = useMemo(() => fiches.map((f) => ({
    id: f.id, nom: f.nom, adresse: adresse(langue, scene, f.id), couleur: structures.find((s) => s.id === f.id)?.couleur ?? '#fff3ed',
  })), [fiches, langue, scene, structures]);
  const fiche = fiches.find((f) => f.id === point);
  const structure = structures.find((s) => s.id === point);
  const nomPage = fiche?.nom ?? textes.scenes[scene] ?? scene;
  const prete = phase === 'prete' && moteur !== null && !enTraversee;
  const suite = point ? suites[point] : undefined;
  const enPassage = lieu === 'plongee' || lieu === 'remontee';
  const comparaison = miroir && !fiche && montrerCarte ? comparaisonActuelle : undefined;
  const ficheLue = montrerCarte ? fiche : undefined;
  useEffect(() => { moteur?.lire(ficheLue !== undefined); }, [moteur, ficheLue]);
  const avecIcones = parIcone && !montrerCarte && !enTraversee && !enPassage;
  const reperes = useMemo((): readonly Repere[] => {
    if (!avecIcones) return AUCUN;
    if (fiche) return [{ id: fiche.id, face: 'cerveau', nom: fiche.nom }, ...(miroir && suites[fiche.id] ? [{ id: fiche.id, face: 'machine', nom: textes.carte.ia } as const] : [])];
    return miroir ? comparaisons.flatMap((c) => [{ id: c.id, face: 'cerveau', nom: c.cerveau }, { id: c.id, face: 'machine', nom: c.machine }] as const) : AUCUN;
  }, [avecIcones, comparaisons, fiche, miroir, suites, textes]);
  const demandes: readonly Demande[] = reperes;
  const reposer = useReperes(calque, { scene, demandes, moteur: phase === 'prete' ? moteur : null, miroir, part, toile: conteneur });
  const deplacerMiroir = useCallback((nouvelle: number) => { part.current = nouvelle; moteur?.couper(nouvelle); reposer(); }, [moteur, reposer]);
  const ouvrirCarte = (id: string): void => {
    const voulue = comparaisons.findIndex((c) => c.id === id);
    if (!fiche && voulue >= 0) setRang(voulue);
    setLue(affiche);
  };
  useEffect(() => { // l'onglet et l'historique suivent. Jamais pendant un déplacement : redessiner l'onglet fait attendre la 3D de 80 à 150 ms.
    if (enPassage) return;
    const minuteur = setTimeout(() => { document.title = `${nomPage} | Neuromiwa`; }, phase === 'prete' ? TITRE_MS : 0);
    return () => { clearTimeout(minuteur); };
  }, [nomPage, enPassage, phase]);
  const action = textes.actions[scene]; // le geste propre à cette échelle
  const placeLibre = !parIcone || (!comparaison && !ficheLue && reperes.length === 0); // sur téléphone, elle ne couvre ni carte ni icône
  const explication = prete && lieu && placeLibre ? textes.explications[lieu] : undefined; // ce que le visiteur vient de déclencher
  const voisine = VERS[scene];
  const passage = voisine && connues.includes(voisine) && (action !== undefined || dedans || enPassage || !prete) ? textes.passages[scene] : undefined; // du cerveau, on plonge depuis l'intérieur
  const volets = suite ? [
    { cle: 'plus', titre: textes.carte.savoirPlus, texte: suite.savoirPlus, chiffre: suite.chiffre, sources: suite.sources },
    { cle: 'ia', titre: textes.carte.ia, texte: suite.ia.texte, verdict: textes.miroir.verdicts[suite.ia.verdict], sources: suite.ia.sources, ouvert: miroir }, // miroir ouvert : la comparaison d'abord
  ] : [];
  // Sur téléphone, la règle se range au-dessus des boutons, quel que soit leur nombre de rangées.
  const echelle = prete && regle && !enPassage ? <Regle pixels={regle.pixels} titre={textes.regle} note={calme ? undefined : textes.signaux[scene]} texte={`${nombre(langue, regle.valeur)} ${regle.unite}`} /> : null;

  return (
    <div className="visite" data-phase={phase} data-ecran={ecran ?? undefined} data-miroir={miroir} data-carte={Boolean(ficheLue ?? comparaison)} data-liste={listeOuverte} data-inclinable={resteAActiver} data-scene={scene} data-dedans={dedans} data-face={comparaisons.length > 0} data-traversee={traversee ?? undefined} data-moteur={moteur !== null}>
      <div className="face-machine" aria-hidden="true" />
      <div className="toile" ref={conteneur} aria-hidden="true" onPointerDown={() => { setListeOuverte(false); }} />
      {comparaisons.length > 0 && !enTraversee ? <Miroir ouvert={miroir} calme={calme} nom={textes.miroir.poignee} valeur={textes.miroir.valeur} cerveau={textes.miroir.cerveau} machine={textes.miroir.machine} surChanger={deplacerMiroir} /> : null}
      {reperes.length > 0 ? <Reperes cadre={calque} reperes={reperes} information={textes.boutons.information} surOuvrir={ouvrirCarte} /> : null}
      <EnTete langue={langue} textes={textes} chemin={chemin} titre={textes.scenes[scene] ?? scene}
        lieu={enTraversee ? '' : textes.lieux[prete ? (avis ? 'echec' : lieu ?? 'attente') : phase] ?? ''} surReglages={() => { setReglagesOuverts(true); }} />
      <main className="commandes" ref={commandes} tabIndex={-1}>
        {enTraversee ? (
          <Traversee textes={textes} enCours={traversee === 'cours'} couche={couches.find((c) => c.id === etape)} attente={phase === 'attente'} surEntrer={entrer} surPasser={finir} />
        ) : <>
        {action ? <div className="explication" aria-live="polite">{explication ? <p>{explication}</p> : null}</div> : null}
        {parIcone ? echelle : null}
        <div className="rang">
          {prete && action ? <button type="button" className="principal" onClick={moteur.agir}>{action}</button> : null}
          {prete && !action && moteur.peutEntrer() ? (
            <button type="button" className="principal" onClick={() => { if (point) choisir(null); moteur.choisir(null); moteur.regarder(dedans ? 'depart' : 'entree'); }}>
              {dedans ? textes.boutons.sortir : textes.boutons.entrer}
            </button>
          ) : null}
          {voisine && passage ? (
            <a key={voisine} className="bouton" href={adresse(langue, voisine)} onClick={(e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); choisirScene(voisine); }}>{passage}</a>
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
        {prete && !action && !enPassage ? (
          <div className="rang vues" role="group" aria-label={textes.vues.titre}>
            {VUES.map((v) => <button key={v} type="button" onClick={() => { moteur.regarder(v); }}>{textes.vues[v]}</button>)}
          </div>
        ) : null}
        {elements.length > 0 ? (
          <Liste id="liste" titre={textes.boutons.structures} fermer={textes.boutons.fermerListe} elements={elements} choix={point} ouverte={listeOuverte} surChoisir={choisir} surFermer={fermerListe} />
        ) : null}
        {ficheLue && structure ? (
          <Carte id={ficheLue.id} nom={ficheLue.nom} phrase={ficheLue.phrase} volets={volets} titreSources={textes.carte.sources} fermer={textes.boutons.fermerCarte} surFermer={fermerCarte}
            details={detailsDe(structure, langue, textes)} />
        ) : null}
        {comparaison ? (
          <Comparaison id={comparaison.id} cerveau={comparaison.cerveau} machine={comparaison.machine} verdict={textes.miroir.verdicts[comparaison.verdict]}
            points={[{ titre: textes.miroir.rapproche, texte: comparaison.rapproche }, { titre: textes.miroir.casse, texte: comparaison.casse }]}
            titreSources={textes.carte.sources} sources={comparaison.sources}
            note={textes.miroir.illustration}
            suivante={textes.miroir.suivante.replace('{n}', String(rang % comparaisons.length + 1)).replace('{total}', String(comparaisons.length))} fermer={parIcone ? textes.boutons.fermerCarte : textes.boutons.fermerMiroir}
            surSuivante={() => { setRang(rang + 1); }} surFermer={parIcone ? fermerCarte : fermerMiroir} />
        ) : null}
        </>}
      </main>
      <footer className="pied">
        <Signature />
        {parIcone ? null : echelle}
      </footer>
      <PanneauReglages langue={langue} scene={scene} chemin={chemin} ancre={miroir ? ANCRE_MIROIR : ''} textes={textes} ouvert={reglagesOuverts} surFermer={() => { setReglagesOuverts(false); }} surRevoir={couches.length > 0 ? revoirEntree : undefined} />
    </div>
  );
}
