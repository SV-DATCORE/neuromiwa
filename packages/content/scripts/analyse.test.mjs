import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cleDe, enMarkdown, jugerArxiv, jugerCrossref, lireEntrees, memeTitre, nettoyer, parGroupes, seulementNouveaux } from './analyse.mjs';

const lire = (chemin) => readFileSync(new URL(`../../../${chemin}`, import.meta.url), 'utf8');
const article = { id: 'S1', titre: 'Brain clearance is reduced during sleep', doi: '10.1000/ABC' };
const notice = (suites = [], titre = article.titre) => ({ DOI: '10.1000/abc', title: [titre], 'updated-by': suites });

describe('titres', () => {
  it('ignore les balises, la casse et les accents', () => {
    expect(nettoyer('<i>In vivo</i>  &amp; plus')).toBe('In vivo & plus');
    expect(memeTitre('Le <b>Cérébral</b> cortex humain', 'cerebral CORTEX humain')).toBe(true);
  });
  it('refuse un autre titre ou un titre vide', () => {
    expect(memeTitre(article.titre, 'Deep learning in games')).toBe(false);
    expect(memeTitre(article.titre, undefined)).toBe(false);
  });
});

describe('contrôle Crossref', () => {
  it('accepte un article intact', () => expect(jugerCrossref(article, notice()).etat).toBe('ok'));
  it('signale une rétractation avant tout le reste', () => expect(jugerCrossref(article, notice([{ type: 'retraction', DOI: '10.1000/r' }], 'RETRACTED')).etat).toBe('RETRACTE'));
  it('signale un titre différent', () => expect(jugerCrossref(article, notice([], 'Deep learning in games')).etat).toBe('ERREUR'));
  it('signale une correction, sauf si elle a déjà été lue', () => {
    const corrige = notice([{ type: 'correction', DOI: '10.1000/C' }]);
    expect(jugerCrossref(article, corrige)).toEqual({ etat: 'A LIRE', detail: 'correction 10.1000/C' });
    expect(jugerCrossref({ ...article, correctionsLues: ['10.1000/c'] }, corrige).etat).toBe('ok');
  });
  it('ignore une nouvelle version sous le même DOI', () => expect(jugerCrossref(article, notice([{ type: 'new_version', DOI: '10.1000/abc' }])).etat).toBe('ok'));
});

describe('flux arXiv et YouTube', () => {
  const arxiv = '<feed><entry><id>http://arxiv.org/abs/1706.03762v7</id><title>Attention Is\n All You Need</title><published>2017-06-12T17:57:34Z</published><summary>Texte</summary></entry></feed>';
  it('lit une prépublication', () => {
    const [e] = lireEntrees(arxiv);
    expect(e).toMatchObject({ arxiv: '1706.03762', titre: 'Attention Is All You Need', date: '2017-06-12', resume: 'Texte' });
    expect(jugerArxiv({ titre: 'Attention Is All You Need' }, e).etat).toBe('ok');
    expect(jugerArxiv({ titre: 'Deep learning in games' }, e).etat).toBe('ERREUR');
    expect(jugerArxiv({ titre: e.titre }, { ...e, commentaire: 'This paper has been withdrawn' }).etat).toBe('RETRACTE');
    expect(jugerArxiv({ titre: e.titre }, undefined).etat).toBe('ERREUR');
  });
  it('lit une vidéo', () => {
    const [e] = lireEntrees('<entry><yt:videoId>abc</yt:videoId><title>Cours</title><published>2026-12-01T00:00:00Z</published><media:description>Le cerveau</media:description></entry>');
    expect(e).toMatchObject({ video: 'abc', titre: 'Cours', date: '2026-12-01', resume: 'Le cerveau' });
  });
  it('rend une liste vide pour un flux vide', () => expect(lireEntrees('<feed></feed>')).toEqual([]));
});

describe('tri des nouveautés', () => {
  it('retire les doublons, les éléments déjà vus et ceux du registre', () => {
    const trouves = [{ id: 'a' }, { id: 'a' }, { id: 'b' }, { id: '10.1000/abc' }];
    expect(seulementNouveaux(trouves, ['b'], [article])).toEqual([{ id: 'a' }]);
  });
  it('donne une clé à chaque genre de source', () => {
    expect([article, { arxiv: '1' }, { pmid: '2' }, { url: 'https://a.b' }].map(cleDe)).toEqual(['10.1000/abc', 'arxiv:1', 'pmid:2', 'https://a.b']);
  });
  it('coupe une liste en groupes', () => expect(parGroupes([1, 2, 3], 2)).toEqual([[1, 2], [3]]));
});

describe('bibliothèque', () => {
  const sources = JSON.parse(lire('packages/content/sources/sources.json'));
  const page = enMarkdown(sources, JSON.parse(lire('veille/themes.json')).chaines);
  it('range chaque source une seule fois', () => {
    for (const { id } of sources) expect(page.split(`**${id}.**`)).toHaveLength(2);
  });
  it('correspond au fichier docs/07-bibliotheque.md', () => expect(lire('docs/07-bibliotheque.md').replaceAll('\r\n', '\n')).toBe(page));
});
