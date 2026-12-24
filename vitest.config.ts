import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/*/src/**/*.test.ts', 'packages/*/scripts/**/*.test.mjs', 'apps/web/{src,scripts}/**/*.test.{ts,mjs}', 'tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      // Les fichiers qui dessinent ou affichent sont contrôlés dans un vrai navigateur (tests/parcours).
      include: ['packages/engine/src/**/*.ts', 'packages/content/src/**/*.ts', 'packages/sim/src/**/*.ts', 'packages/content/scripts/analyse.mjs', 'packages/scenes/src/cerveau/{penetration,ondes,reseau}.ts', 'packages/scenes/src/{structures,lisse}.ts', 'packages/scenes/src/neurone/{rythme,viser,signaux}.ts', 'packages/scenes/src/entree/{trajet,formes}.ts', 'apps/web/src/{adresses,nombre,details,langue,detection,mondes,preferences,reperes}.ts', 'apps/web/scripts/entetes.mjs'],
      exclude: ['**/*.test.*', '**/index.ts', 'packages/engine/src/moteur.ts'],
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
    },
  },
});
