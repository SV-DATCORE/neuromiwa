// Refait docs/07-bibliotheque.md à partir du registre des sources.
// Lancer : node packages/content/scripts/bibliotheque.mjs
import { writeFileSync } from 'node:fs';
import { enMarkdown } from './analyse.mjs';
import { lireJson, RACINE } from './outils.mjs';

const sources = lireJson('packages/content/sources/sources.json');
writeFileSync(new URL('docs/07-bibliotheque.md', RACINE), enMarkdown(sources, lireJson('veille/themes.json').chaines));
console.log(`docs/07-bibliotheque.md : ${sources.length} sources`);
