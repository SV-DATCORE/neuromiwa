import { LANGUES } from '@neuromiwa/content';
import { PLACES } from '@neuromiwa/scenes/places';
import { STRUCTURES } from '@neuromiwa/scenes/structures';
import { describe, expect, it } from 'vitest';
import { mondesPour } from './mondes';
import { ancreSansScene, ECART_POIGNEE, placerReperes, RAYON, RAYON_POIGNEE, type Ancre, type Zone } from './reperes';

const ECRAN: Zone = { largeur: 384, haut: 216, bas: 640, ligne: 192, poignee: 383 };
const [UNE_LIGNE, DEUX_LIGNES] = [30, 45]; // du centre de l’icône au bas de son nom
const cerveau = (x: number, y: number, id = 'a'): Ancre => ({ id, face: 'cerveau', x, y, demi: 30, sous: UNE_LIGNE });
const machine = (x: number, y: number, id = 'a'): Ancre => ({ id, face: 'machine', x, y, demi: 40, sous: DEUX_LIGNES });

describe('place des icônes d’information', () => {
  it('sans miroir, une icône reste sur son élément', () => {
    expect(placerReperes([cerveau(250, 400)], { ...ECRAN, ligne: null })).toEqual([{ x: 250, y: 400 }]);
  });
  it('sort de l’image avec le zoom : elle attend au bord, toujours lisible', () => {
    const [place] = placerReperes([cerveau(900, -50)], { ...ECRAN, ligne: null });
    expect(place?.x).toBe(384 - 36);
    expect(place?.y).toBeGreaterThan(ECRAN.haut);
  });
  it('chaque icône reste de son côté du miroir, à la même hauteur que sa paire', () => {
    const [a, b] = placerReperes([cerveau(192, 480), machine(192, 480)], ECRAN);
    expect((a?.x ?? 999) + 30).toBeLessThan(192); // le nom compris
    expect((b?.x ?? 0) - 40).toBeGreaterThan(192);
    expect(a?.y).toBe(b?.y);
  });
  it('aucune icône ne couvre la poignée du miroir', () => {
    for (let y = 300; y < 470; y += 7) {
      for (const place of placerReperes([cerveau(192, y), machine(192, y)], ECRAN)) expect(Math.hypot((place?.x ?? 192) - 192, (place?.y ?? 383) - 383)).toBeGreaterThanOrEqual(ECART_POIGNEE - 0.01);
    }
  });
  it('aucun nom ne mord sur la poignée, même quand son icône est au-dessus', () => {
    for (let y = 300; y < 470; y += 3) {
      const ancres = [cerveau(192, y), machine(192, y)];
      placerReperes(ancres, ECRAN).forEach((place, i) => {
        const { demi, sous } = ancres[i] ?? cerveau(0, 0);
        const dx = Math.max(0, Math.abs((place?.x ?? 192) - 192) - demi);
        const dy = Math.max(0, (place?.y ?? 383) + RAYON - 383, 383 - (place?.y ?? 383) - sous);
        expect(Math.hypot(dx, dy)).toBeGreaterThanOrEqual(RAYON_POIGNEE - 0.01);
      });
    }
  });
  it('un élément passé derrière la caméra n’a plus d’icône, et ne déplace pas les autres', () => {
    const [cachee, a, b] = placerReperes([null, machine(280, 300, 'a'), cerveau(100, 500, 'b')], ECRAN);
    expect([cachee, a?.y, b?.y]).toEqual([null, 300, 500]); // chacune garde sa rangée
  });
  it('un côté trop étroit ne garde pas d’icône, l’autre garde les siennes', () => {
    const [a, b] = placerReperes([cerveau(100, 400), machine(280, 400)], { ...ECRAN, ligne: 40 });
    expect([a, b === null]).toEqual([null, false]);
  });
  it('deux éléments à des hauteurs différentes : leurs icônes se répondent quand même', () => {
    const [a, b] = placerReperes([cerveau(100, 400), machine(280, 440)], ECRAN);
    expect([a?.y, b?.y]).toEqual([420, 420]);
  });
  it('aucune icône ne couvre un nom, même quand les éléments se confondent et que les noms prennent deux lignes', () => {
    const paires = [630, 630, 628, 200].flatMap((y, i) => [cerveau(100, y, `${i}`), machine(280, y, `${i}`)]);
    const hauteurs = placerReperes(paires, ECRAN).flatMap((p, i) => (i % 2 ? [p?.y ?? NaN] : [])).toSorted((a, b) => a - b);
    expect(hauteurs).toHaveLength(4);
    for (let i = 1; i < hauteurs.length; i += 1) expect((hauteurs[i] ?? 0) - RAYON).toBeGreaterThan((hauteurs[i - 1] ?? 0) + DEUX_LIGNES);
    expect((hauteurs.at(-1) ?? 999) + DEUX_LIGNES).toBeLessThanOrEqual(ECRAN.bas);
    expect((hauteurs[0] ?? 0) - RAYON).toBeGreaterThanOrEqual(ECRAN.haut);
  });
  it('sur un petit écran, les paires qui ne tiennent pas s’effacent ensemble', () => {
    const paires = [300, 330, 360, 390].flatMap((y) => [cerveau(100, y, `${y}`), machine(280, y, `${y}`)]);
    const places = placerReperes(paires, { ...ECRAN, bas: 340 });
    const montrees = places.map((p) => p !== null);
    expect(montrees.slice(0, 2)).toEqual([true, true]); // la première comparaison reste
    expect(montrees.filter(Boolean).length).toBeLessThan(8);
    for (let i = 0; i < 8; i += 2) expect(montrees[i]).toBe(montrees[i + 1]);
  });
});

describe('place des comparaisons', () => {
  it.each(LANGUES)('chaque comparaison a sa place de chaque côté du miroir en « %s »', (langue) => {
    for (const [scene, monde] of Object.entries(mondesPour('cerveau', langue, 'preversion'))) {
      expect(Object.keys(PLACES[scene] ?? {}).toSorted()).toEqual(monde.comparaisons.map((c) => c.id).toSorted());
      for (const { id } of monde.comparaisons) expect(STRUCTURES[scene]?.some((s) => s.id === id)).toBe(false); // un nom ne désigne qu'une chose
    }
  });
  it('sans 3D, une comparaison garde sa place et une structure va au centre de l’image', () => {
    const neurone = PLACES.cerveau?.neurone?.cerveau;
    if (!neurone) throw new Error('Place absente');
    expect(ancreSansScene('cerveau', { id: 'neurone', face: 'cerveau' }, 400, 800)).toEqual({ x: 0.5 + neurone.x / 2, y: 0.5 - neurone.y / 4 });
    expect(ancreSansScene('cerveau', { id: 'thalamus-droit', face: 'cerveau' }, 400, 800)).toEqual({ x: 0.5, y: 0.5 });
  });
});
