// Relie la simulation à l'image : la tension du corps cellulaire voyage vers la carte graphique, qui la lit avec le retard dû à la distance.
import { DataTexture, LinearFilter, RedFormat, RepeatWrapping, UnsignedByteType, Vector3, type Node } from 'three/webgpu';
import { float, int, smoothstep, texture, uniform, uv, vec2 } from 'three/tsl';
import type { Contexte } from '@neuromiwa/engine';
import { creerNeurone, REPOS_MV, type Neurone } from '@neuromiwa/sim';
import { cycleDe, eclatDe, entreeDuVisiteur, entreesDuCycle, placeDe, VITESSE_AXONE, VITESSE_DENDRITES, type Arrivee } from './rythme';

type Reel = Node<'float'>;
export const LIEUX = ['neurone', 'somme', 'impulsion'] as const;
export interface Signaux {
  readonly dendrites: Reel; // éclat du corps et des dendrites
  readonly axone: Reel;
  readonly corps: Reel; // le corps cellulaire seul, pour sa lueur
  readonly suivre: (instant: number, anime: boolean) => void;
  readonly envoyer: (instant: number) => void; // une entrée du visiteur
  readonly lieu: (instant: number) => typeof LIEUX[number];
  readonly liberer: () => void;
}

export const CHEMIN_MAX_MM = 2; // valeur 1 dans le modèle
export const TIGES = 16;
const PLACES = 6; // entrées visibles en même temps
const [BAS_MV, HAUT_MV] = [-80, 50];
const RETARD_MIN_MS = 0.12; // la case la plus récente touche la plus ancienne : on ne lit jamais entre les deux
const LARGEUR_ENTREE_MM = 0.016;
const RETOUR_MM = 0.24; // l'impulsion remonte aussi dans les dendrites, en s'affaiblissant
const PIC = 0.55; // sans brûler le relief du corps cellulaire
const SAUT_MS = 2; // au-delà, on rejoue la simulation au lieu de l'avancer
const MEMOIRE_MS = 14;
const CALME_MS = 10; // après un geste du visiteur, le neurone lui laisse la main ; l'annonce reste affichée d'autant
const ECART_REPOS_MV = 10; // en dessous, aucune impulsion n'est en cours : revenir au repos ne change presque pas l'image, et évite d'attendre une membrane qui hésite sous le seuil
const SERIE_MS = 4; // au-delà, un nouveau geste commence une autre série

const part = (mv: number): number => (mv - BAS_MV) / (HAUT_MV - BAS_MV);

export function creerSignaux({ vivant }: Pick<Contexte, 'vivant'>): Signaux {
  let neurone: Neurone = creerNeurone();
  const { taille, pas } = neurone.historique;
  const octets = new Uint8Array(taille);
  const image = new DataTexture(octets, taille, 1, RedFormat, UnsignedByteType);
  Object.assign(image, { minFilter: LinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, unpackAlignment: 1 });
  const tete = uniform(0);
  const places = Array.from({ length: PLACES }, () => uniform(new Vector3(-1, 0, 0))); // branche, mm du corps, force

  const chemin = uv().x.mul(CHEMIN_MAX_MM);
  const tige = uv().y.mul(TIGES).sub(0.5);
  const tension = (retard: Reel): Reel => texture(image, vec2(tete.sub(retard.max(RETARD_MIN_MS).div(taille * pas)), 0.5)).level(int(0)).r;
  const pic = (v: Reel): Reel => smoothstep(part(-40), part(15), v);
  const charge = smoothstep(part(-64), part(-44), tension(float(0))).mul(0.3).mul(chemin.div(0.022).negate().exp());
  const entrees = places.reduce<Reel>((total, p) => {
    const ecart = chemin.sub(p.y).div(LARGEUR_ENTREE_MM);
    return total.add(ecart.mul(ecart).negate().exp().mul(p.z).mul(tige.sub(p.x).abs().lessThan(0.5).select(float(1), float(0))));
  }, float(0));

  let jusqua = 0;
  let cycle = 0; // prochain cycle spontané à préparer
  let gestes = 0;
  let dernierGeste = -Infinity;
  let premierGeste = -Infinity; // de la série en cours
  let derniereImpulsion = -Infinity;
  let enAttente = false; // une série commence : ses entrées attendent que le neurone ait fini ce qu'il faisait de lui-même
  let retenues = 0; // entrées du visiteur arrivées pendant cette attente
  let actives: readonly Arrivee[] = [];
  const ajouter = (arrivees: readonly Arrivee[]): void => { actives = [...actives, ...arrivees.filter((a) => a.arrivee >= jusqua)]; }; // le passé ne se rejoue pas d'un bloc
  const rejouer = (instant: number): void => {
    jusqua = Math.floor(Math.max(0, instant - MEMOIRE_MS) / pas) * pas;
    neurone = creerNeurone(jusqua);
    cycle = cycleDe(jusqua);
    actives = [];
    enAttente = false;
    retenues = 0;
  };
  // Juste après une impulsion, un neurone ne répond plus. S'il s'est déclenché de lui-même, le visiteur n'y est pour rien : sa série part d'un neurone au repos.
  const accueillir = (instant: number): void => {
    if (!enAttente || neurone.tension() >= REPOS_MV + ECART_REPOS_MV) return;
    neurone.oublier();
    neurone.reposer();
    Array.from({ length: retenues }).forEach(() => { neurone.recevoir({ instant }); });
    enAttente = false;
    retenues = 0;
  };
  return {
    dendrites: pic(tension(chemin.div(VITESSE_DENDRITES))).mul(chemin.div(RETOUR_MM).negate().exp()).mul(PIC).add(entrees).add(charge),
    corps: pic(tension(float(0))),
    axone: pic(tension(chemin.div(VITESSE_AXONE))),
    suivre: (instant, anime) => {
      if (instant < jusqua || instant - jusqua > SAUT_MS) rejouer(instant);
      while (cycle <= cycleDe(instant)) {
        if (anime && instant - dernierGeste > CALME_MS) ajouter(entreesDuCycle(cycle));
        cycle += 1;
      }
      accueillir(jusqua);
      const avant = neurone.impulsions();
      // Une entrée ne compte qu'une fois arrivée, et une entrée qui s'efface ne compte pas : ce que l'on voit et ce que l'on calcule restent d'accord.
      actives.filter((a) => a.arrivee <= instant && a.eteinte === undefined).forEach(({ arrivee, visiteur }) => {
        if (enAttente && visiteur) retenues += 1; else neurone.recevoir({ instant: arrivee });
      });
      neurone.avancerJusqua(instant);
      jusqua = instant;
      if (neurone.impulsions() > avant && !enAttente) derniereImpulsion = instant;
      actives = actives.filter((a) => a.arrivee > instant);
      const visibles = actives.flatMap((a) => { const mm = placeDe(a, instant); return mm === null ? [] : [{ branche: a.branche, mm, force: eclatDe(a, instant) }]; });
      places.forEach((p, i) => { const v = visibles[i]; p.value.set(v?.branche ?? -1, v?.mm ?? 0, v?.force ?? 0); });
      neurone.historique.tensions.forEach((v, i) => { octets[i] = Math.round(255 * Math.min(1, Math.max(0, part(v)))); });
      image.needsUpdate = true;
      tete.value = ((instant / pas) % taille) / taille;
    },
    envoyer: (instant) => {
      if (instant - dernierGeste > SERIE_MS) {
        premierGeste = instant;
        neurone.oublier(); // l'effet des entrées spontanées ne s'ajoute pas au sien
        enAttente = true;
      }
      dernierGeste = instant;
      if (vivant.value) actives = actives.filter((a) => a.depart <= instant).map((a) => (a.visiteur || a.eteinte !== undefined ? a : { ...a, eteinte: instant })); // les entrées spontanées laissent la place au visiteur : à venir, elles ne partent pas ; en route, elles s'effacent
      ajouter([entreeDuVisiteur(instant, gestes)]);
      gestes += 1;
    },
    lieu: (instant) => {
      if (instant - dernierGeste > CALME_MS) return 'neurone';
      return derniereImpulsion > premierGeste ? 'impulsion' : 'somme';
    },
    liberer: () => { image.dispose(); },
  };
}
