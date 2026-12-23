// Après la construction : protège chaque page et écrit les en-têtes de l'hébergeur.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { CACHE_LONG, ENTETES, proteger } from './entetes.mjs';

const SORTIE = path.resolve(import.meta.dirname, '../out');
const pages = (await readdir(SORTIE, { recursive: true })).filter((f) => f.endsWith('.html'));
if (pages.length === 0) throw new Error('Aucune page construite');
await Promise.all(pages.map(async (f) => {
  const chemin = path.join(SORTIE, f);
  await writeFile(chemin, proteger(await readFile(chemin, 'utf8')));
}));
const bloc = (chemin, entetes) => `${chemin}\n${Object.entries(entetes).map(([n, v]) => `  ${n}: ${v}`).join('\n')}\n`;
await writeFile(path.join(SORTIE, '_headers'), [bloc('/*', ENTETES), bloc('/_next/static/*', { 'Cache-Control': CACHE_LONG }), bloc('/3d/*', { 'Cache-Control': CACHE_LONG })].join('\n'));
console.log(`${pages.length} pages protégées`);
