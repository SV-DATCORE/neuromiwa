import { cartesPour, LANGUES } from '@neuromiwa/content';
import { STRUCTURES } from '@neuromiwa/scenes/structures';
import { describe, expect, it } from 'vitest';
import { adresse, lirePoint, traduire } from './adresses';
import { autresLangues, langueConnue } from './langue';
import { nombre } from './nombre';
import { decoder } from './preferences';
import { SCENES } from './registre';
import { TEXTES, textesPour } from './textes';

describe('adresses', () => {
  it('forme, lit et traduit une adresse', () => {
    expect([adresse('fr'), adresse('ht', 'cerveau'), adresse('en', 'cerveau', 'thalamus-droit')]).toEqual(['/fr/', '/ht/cerveau/', '/en/cerveau/thalamus-droit/']);
    expect(lirePoint('/fr/cerveau/thalamus-droit/', ['thalamus-droit'])).toBe('thalamus-droit');
    expect(lirePoint('/fr/cerveau/inconnu/', ['thalamus-droit'])).toBeNull();
    expect(lirePoint('/fr/cerveau/', ['thalamus-droit'])).toBeNull();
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
    expect(TEXTES[langue].carte.volume).toContain('{v}');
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
