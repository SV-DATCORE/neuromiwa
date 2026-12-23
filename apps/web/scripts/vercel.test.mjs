import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CACHE_LONG, ENTETES } from './entetes.mjs';

const { headers } = JSON.parse(await readFile(path.resolve(import.meta.dirname, '../../../vercel.json'), 'utf8'));
const entetes = (source) => Object.fromEntries(headers.find((h) => h.source === source).headers.map(({ key, value }) => [key, value]));

describe('vercel.json', () => {
  it('envoie les mêmes en-têtes de sécurité que le serveur d’essai', () => {
    expect(entetes('/(.*)')).toEqual(ENTETES);
  });
  it.each(['/_next/static/(.*)', '/3d/(.*)'])('garde %s longtemps en mémoire', (source) => {
    expect(entetes(source)).toEqual({ 'Cache-Control': CACHE_LONG });
  });
});
