// Les maillages de l'entrée : des grilles « rang × tour » autour de l'axe d'ouverture.
import { BufferGeometry, Float32BufferAttribute, Vector3, type Mesh } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AXE, direction, DISQUE, normale, OS_MM, surface, ZONE } from './trajet';

export const TOURS = 96;
interface Sommet { readonly place: Vector3; readonly normale: Vector3; readonly etage: number } // étage : de 0 (dedans) à 1 (dehors), 2 sur une face
type Poser = (rang: number, tour: number) => Sommet;

// Tourne chaque triangle du côté de sa normale : aucune face n'est vue à l'envers.
function orienter(places: readonly Vector3[], normales: readonly Vector3[], [a, b, c]: readonly [number, number, number]): readonly number[] {
  const [pa, pb, pc, n] = [places[a], places[b], places[c], normales[a]];
  if (!pa || !pb || !pc || !n) return [];
  return pb.clone().sub(pa).cross(pc.clone().sub(pa)).dot(n) < 0 ? [a, c, b] : [a, b, c];
}

export function grille(rangs: number, poser: Poser): BufferGeometry {
  const sommets = Array.from({ length: (rangs + 1) * (TOURS + 1) }, (_, i) => {
    const [rang, tour] = [Math.floor(i / (TOURS + 1)) / rangs, i % (TOURS + 1) / TOURS * 2 * Math.PI];
    return { ...poser(rang, tour), rang, tour };
  });
  const [places, normales] = [sommets.map((s) => s.place), sommets.map((s) => s.normale)];
  const index = Array.from({ length: rangs * TOURS }, (_, i) => {
    const a = Math.floor(i / TOURS) * (TOURS + 1) + i % TOURS;
    const b = a + TOURS + 1;
    return [...orienter(places, normales, [b, a, a + 1]), ...orienter(places, normales, [b, a + 1, b + 1])];
  }).flat();
  const geometrie = new BufferGeometry();
  geometrie.setAttribute('position', new Float32BufferAttribute(places.flatMap((v) => v.toArray()), 3));
  geometrie.setAttribute('normal', new Float32BufferAttribute(normales.flatMap((v) => v.toArray()), 3));
  geometrie.setAttribute('reperes', new Float32BufferAttribute(sommets.flatMap((s) => [s.rang, s.tour, s.etage]), 3));
  geometrie.setIndex(index);
  return geometrie;
}

const face = (debut: number, fin: number, hauteur: number, vers: 1 | -1): Poser => (rang, tour) => {
  const place = surface(direction(debut + (fin - debut) * rang, tour), hauteur);
  return { place, normale: normale(place, hauteur).multiplyScalar(vers), etage: 2 };
};
const tranche = (vers: 1 | -1): Poser => (rang, tour) => {
  const place = surface(direction(DISQUE, tour), OS_MM * rang);
  return { place, normale: direction(Math.PI / 2, tour).multiplyScalar(vers), etage: rang };
};
const reunir = (parties: readonly BufferGeometry[]): BufferGeometry => {
  const tout = mergeGeometries([...parties]);
  parties.forEach((g) => { g.dispose(); });
  return tout;
};

export const formeOs = (): BufferGeometry => reunir([grille(14, face(DISQUE, ZONE + 0.03, OS_MM, 1)), grille(4, tranche(-1))]);
// Le disque découpé, posé autour de son propre centre pour pouvoir basculer.
export function formeDisque(centre: Vector3): BufferGeometry {
  const forme = reunir([grille(10, face(0, DISQUE, OS_MM, 1)), grille(4, tranche(1)), grille(10, face(0, DISQUE, 0, -1))]);
  return forme.translate(-centre.x, -centre.y, -centre.z);
}
// Peau, dure-mère et liquide bougent : la carte graphique calcule leur place. Seuls les rangs et les tours comptent ici.
export const formeSouple = (rangs: number): BufferGeometry => grille(rangs, (rang, tour) => ({ place: surface(direction(0.1 + rang * 0.6, tour), 0), normale: AXE, etage: 2 }));

// Le fichier range ses nombres serrés, à une échelle à lui. Ici, tout revient en mètres : la carte graphique peut plier le cou sans rien convertir.
export function deplier({ geometry, matrixWorld }: Mesh): BufferGeometry {
  const lire = (nom: string, taille: number): Float32BufferAttribute => {
    const source = geometry.getAttribute(nom);
    return new Float32BufferAttribute(Array.from({ length: source.count * taille }, (_, i) => source.getComponent(Math.floor(i / taille), i % taille)), taille);
  };
  const forme = new BufferGeometry().setAttribute('position', lire('position', 3)).setAttribute('normal', lire('normal', 3)).applyMatrix4(matrixWorld);
  forme.setAttribute('color', lire('color', 3)).setAttribute('uv', lire('uv', 2)).setIndex(geometry.index);
  forme.normalizeNormals();
  geometry.dispose();
  return forme;
}
