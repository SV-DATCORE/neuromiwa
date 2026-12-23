import { defineConfig } from '@playwright/test';

// Pour essayer une copie du site pendant qu'un autre build tourne : SITE_ESSAIS=<dossier avec out/ et scripts/> PORT_ESSAIS=4190
const SITE = process.env.SITE_ESSAIS ?? 'apps/web';
const PORT = Number(process.env.PORT_ESSAIS ?? 4181);
// Le Chrome déjà installé, dans un profil neuf et sans fenêtre.
export default defineConfig({
  testDir: 'tests/parcours',
  timeout: 60_000,
  workers: 3,
  fullyParallel: true, // les essais d'un même fichier ne dépendent pas les uns des autres
  reporter: 'line',
  outputDir: process.env.SITE_ESSAIS ? `tests/resultats-${PORT}` : 'tests/resultats',
  // L'entrée a déjà été vue : seul traversee.spec.ts part d'un navigateur neuf.
  use: { baseURL: `http://localhost:${PORT}`, storageState: { cookies: [], origins: [{ origin: `http://localhost:${PORT}`, localStorage: [{ name: 'neuromiwa.preferences', value: '{"entreeVue":true}' }] }] }, channel: 'chrome', launchOptions: { args: ['--enable-gpu', '--ignore-gpu-blocklist'] } },
  projects: [
    { name: 'ordinateur', use: { viewport: { width: 1280, height: 800 } } },
    { name: 'telephone', use: { viewport: { width: 384, height: 832 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } },
  ],
  webServer: { command: `node "${SITE}/scripts/servir.mjs" ${PORT}`, url: `http://localhost:${PORT}/fr/`, reuseExistingServer: false },
});
