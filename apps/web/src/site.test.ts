import { cartesPour, LANGUES } from '@neuromiwa/content';
import { STRUCTURES } from '@neuromiwa/scenes/structures';
import { describe, expect, it } from 'vitest';
import { adresse, lirePoint, lireScene, traduire } from './adresses';
import { detailsDe } from './details';
import { autresLangues, langueConnue } from './langue';
import { mondesPour } from './mondes';
import { nombre } from './nombre';
import { decoder } from './preferences';
import { echellesAutour, SCENES } from './registre';
import { TEXTES, textesPour } from './textes';

describe('adresses', () => {
  it('forme, lit et traduit une adresse', () => {
    expect([adresse('fr'), adresse('ht', 'cerveau'), adresse('en', 'cerveau', 'thalamus-droit')]).toEqual(['/fr/', '/ht/cerveau/', '/en/cerveau/thalamus-droit/']);
    expect(lirePoint('/fr/cerveau/thalamus-droit/', ['thalamus-droit'])).toBe('thalamus-droit');
    expect(lirePoint('/fr/cerveau/inconnu/', ['thalamus-droit'])).toBeNull();
    expect(lirePoint('/fr/cerveau/', ['thalamus-droit'])).toBeNull();
    expect(['/fr/neurone/axone/', '/fr/inconnue/', '/fr/'].map((c) => lireScene(c, ['cerveau', 'neurone'], 'cerveau'))).toEqual(['neurone', 'cerveau', 'cerveau']);
    expect(traduire('/fr/cerveau/thalamus-droit/', 'ht')).toBe('/ht/cerveau/thalamus-droit/');
    expect(autresLangues('/fr/')?.languages).toEqual({ fr: '/fr/', ht: '/ht/', en: '/en/', 'x-default': '/en/' });
  });
  it('refuse une langue inconnue', () => { expect(() => langueConnue('de')).toThrow(/inconnue/); });
});

describe('scènes et textes', () => {
  it('le registre, les données et les fiches parlent des mêmes structures', () => {
    expect(SCENES.map((s) => s.id).toSorted()).toEqual(Object.keys(STRUCTURES).toSorted());
    for (const s of SCENES) {
      expect(STRUCTURES[s.id]?.map((x) => [x.id, x.fidelite])).toEqual(s.points.map((p) => [p, s.fidelite[p]]));
      for (const langue of LANGUES) expect(cartesPour(s.points, langue, 'preversion')).toHaveLength(s.points.length);
    }
  });
  it.each(LANGUES)('chaque scène et chaque lieu a son texte en « %s »', (langue) => {
    for (const s of SCENES) {
      expect(TEXTES[langue].scenes[s.id]).toBeTruthy();
      for (const l of s.lieux) expect(TEXTES[langue].lieux[l]).toBeTruthy();
    }
    for (const l of ['plongee', 'remontee', 'echec']) expect(TEXTES[langue].lieux[l]).toBeTruthy();
    for (const s of ['cerveau', 'neurone']) for (const liste of [TEXTES[langue].passages, TEXTES[langue].signaux, TEXTES[langue].reglages.credits, TEXTES[langue].reglages.illustrations]) expect(liste[s]).toBeTruthy();
    const { explications } = TEXTES[langue];
    expect(Object.keys(explications)).toEqual(['somme', 'impulsion']); // ce que l'on explique au moment où le visiteur le déclenche
    for (const [cle, phrase] of Object.entries(explications)) { expect(SCENES.some((s) => s.lieux.includes(cle))).toBe(true); expect(phrase.split(/\s+/).length).toBeLessThanOrEqual(42); }
    expect(TEXTES[langue].reglages.credits.neurone).toMatch(/Molnár.*NeuroMorpho\.Org.*107146.*CC BY 4\.0/); // demandé par la licence du tracé
    expect(TEXTES[langue].carte.volume).toContain('{v}');
  });
  it.each(LANGUES)('chaque échelle a ses cartes, ses textes longs et ses comparaisons en « %s »', (langue) => {
    const mondes = mondesPour('cerveau', langue, 'preversion');
    expect(Object.keys(mondes)).toEqual(['cerveau', 'neurone']);
    expect(Object.values(mondes).map((m) => [m.comparaisons.length, m.couches.length > 0])).toEqual([[4, true], [2, false]]);
    for (const m of Object.values(mondes)) expect(Object.keys(m.suites)).toEqual(m.fiches.map((f) => f.id));
    expect(Object.keys(mondesPour('temoin', langue, 'preversion'))).toEqual(['temoin']);
  });
  it('la scène témoin ne se traverse pas', () => {
    expect(SCENES.map((s) => echellesAutour(s).map((e) => e.id))).toEqual([['temoin'], ['cerveau', 'neurone'], ['cerveau', 'neurone']]);
  });
  it('une carte dit la mesure et l’origine de la forme', () => {
    const [axone, epines] = ['axone', 'epines'].map((id) => STRUCTURES.neurone?.find((s) => s.id === id));
    const thalamus = STRUCTURES.cerveau?.find((s) => s.id.startsWith('thalamus'));
    if (!axone || !epines || !thalamus) throw new Error('Structures absentes');
    expect(detailsDe(axone, 'fr', TEXTES.fr)).toEqual([TEXTES.fr.carte.longueur.replace('{v}', '23,9'), TEXTES.fr.carte.releve]);
    expect(detailsDe(epines, 'en', TEXTES.en)).toEqual([TEXTES.en.carte.schematique]);
    expect(detailsDe(thalamus, 'ht', TEXTES.ht)).toHaveLength(2);
    expect(detailsDe(thalamus, 'ht', TEXTES.ht)[1]).toBe(TEXTES.ht.carte.reconstruit);
  });
  it.each(LANGUES)('une interface non relue en « %s » ne part pas en ligne', (langue) => {
    expect(textesPour(langue, 'preversion')).toBe(TEXTES[langue]);
    expect(JSON.stringify(TEXTES[langue])).not.toMatch(/brouillon|relire|relu\b|provisoire|pwovizwa|draft|preview/i); // l'état des textes ne se montre pas
    expect(() => textesPour(langue, 'en-ligne')).toThrow(/pas relue/);
  });
  it('écrit les nombres selon la langue', () => { expect([nombre('fr', 3.54, 1), nombre('ht', 3.54, 1), nombre('en', 3.54, 1), nombre('fr', 5)]).toEqual(['3,5', '3,5', '3.5', '5']); });
});

describe('préférences du visiteur', () => {
  it.each([null, '', 'abc', 'null', '{"image":"pirate","mouvement":3}'])('%s revient au réglage de départ', (brut) => { expect(decoder(brut)).toEqual({ image: 'auto', mouvement: 'appareil', inclinaison: false, entreeVue: false }); });
  it('garde l’inclinaison choisie', () => { expect(decoder('{"inclinaison":true}').inclinaison).toBe(true); });
  it('garde un réglage valide', () => { expect(decoder('{"image":"legere","mouvement":"reduit"}')).toEqual({ image: 'legere', mouvement: 'reduit', inclinaison: false, entreeVue: false }); });
});
