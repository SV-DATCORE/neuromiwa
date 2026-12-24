// Règle d'architecture : le moteur, les fiches et les composants ne se connaissent pas ; seul le site assemble tout.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const RACINE = path.resolve(import.meta.dirname, '..');
const PERMIS: Readonly<Record<string, readonly string[]>> = {
  'packages/engine': ['three'],
  'packages/content': ['zod'],
  'packages/ui': ['react'],
  'packages/sim': [],
  'packages/scenes': ['three', '@neuromiwa/engine', '@neuromiwa/sim'],
  'apps/web': ['next', 'react', '@neuromiwa/content', '@neuromiwa/engine', '@neuromiwa/scenes', '@neuromiwa/ui'],
};
const IMPORT = /(?:from\s+|import\s*\(?\s*)['"]([^'"]+)['"]/g;
const paquet = (nom: string): string => nom.split('/').slice(0, nom.startsWith('@') ? 2 : 1).join('/');

function imports(dossier: string): readonly { fichier: string; nom: string }[] {
  return readdirSync(path.join(RACINE, dossier), { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.tsx?$/.test(f) && !/\.test\.|node_modules|\.next|^out[\\/]|next-env/.test(f))
    .flatMap((fichier) => [...readFileSync(path.join(RACINE, dossier, fichier), 'utf8').matchAll(IMPORT)].map(([, nom = '']) => ({ fichier, nom })));
}

describe('imports permis', () => {
  it.each(Object.entries(PERMIS))('%s', (dossier, permis) => {
    const tous = imports(dossier);
    expect(tous.length).toBeGreaterThan(0);
    const interdits = tous.filter(({ nom }) => !nom.startsWith('.') && !nom.startsWith('node:') && !permis.includes(paquet(nom)));
    expect(interdits).toEqual([]);
    const sorties = tous.filter(({ fichier, nom }) => nom.startsWith('.') && !path.resolve(RACINE, dossier, path.dirname(fichier), nom).startsWith(path.resolve(RACINE, dossier)));
    expect(sorties).toEqual([]);
  });
});
