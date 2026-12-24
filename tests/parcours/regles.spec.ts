import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { attendre3D, ouvrir } from './outils';

const PAGES = ['/', '/fr/', '/ht/cerveau/', '/fr/cerveau/#miroir', '/fr/cerveau/hippocampe-gauche/', '/fr/neurone/', '/ht/neurone/#miroir', '/en/neurone/gaine/', '/en/temoin/', '/page-absente/'];
const sansDebordement = (page: Page): Promise<boolean> => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

for (const chemin of PAGES) {
  test(`accessibilité, signature et mise en page : ${chemin}`, async ({ page }, infos) => {
    await page.goto(chemin);
    if (/cerveau|neurone|temoin/.test(chemin)) await attendre3D(page);
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    expect(await sansDebordement(page)).toBe(true);
    const lien = page.locator('.signature a');
    await expect(page.locator('.signature')).toHaveText('Powered by SV\u00a0DATCORE');
    await expect(lien).toHaveAttribute('href', 'https://svdatcore.com');
    await lien.hover();
    await expect(lien).toHaveCSS('text-decoration-line', 'none');
    if (infos.project.name === 'telephone') {
      const boite = await page.locator('.signature').boundingBox();
      expect(Math.abs((boite?.x ?? 0) + (boite?.width ?? 0) / 2 - 192)).toBeLessThan(4);
    }
  });
}

test('réglages et liste ouverts restent accessibles', async ({ page }) => {
  await ouvrir(page, '/fr/cerveau/');
  await attendre3D(page);
  await page.getByRole('button', { name: 'Structures' }).click();
  const liste = await new AxeBuilder({ page }).analyze();
  expect(liste.violations.map((v) => v.id)).toEqual([]);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Réglages' }).click();
  const reglages = await new AxeBuilder({ page }).analyze();
  expect(reglages.violations.map((v) => v.id)).toEqual([]);
});

test('sécurité : politique stricte, aucun fichier venu d’ailleurs', async ({ page, request, baseURL }) => {
  const adresses: string[] = [];
  page.on('request', (r) => { adresses.push(r.url()); });
  const erreurs = await ouvrir(page, '/fr/cerveau/');
  await attendre3D(page);
  expect(adresses.filter((a) => ![`${baseURL ?? ''}/`, 'blob:', 'data:'].some((debut) => a.startsWith(debut)))).toEqual([]);
  expect(erreurs).toEqual([]);
  const politique = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
  expect(politique).not.toMatch(/unsafe-inline|'unsafe-eval'/);
  const entetes = (await request.get('/fr/')).headers();
  expect(entetes['x-content-type-options']).toBe('nosniff');
  expect(entetes['content-security-policy']).toContain('frame-ancestors');
});

test('le cerveau se prépare avec peu de programmes graphiques', async ({ page }) => {
  // Chaque programme coûte environ 100 ms au Galaxy A16 : vingt-huit faisaient saccader les premières secondes.
  await page.addInitScript(() => {
    const suivi = { programmes: 0 };
    const { linkProgram } = WebGL2RenderingContext.prototype;
    WebGL2RenderingContext.prototype.linkProgram = function lier(programme) { suivi.programmes += 1; linkProgram.call(this, programme); };
    Object.assign(window, { suivi });
  });
  await page.goto('/fr/cerveau/?webgl=1');
  await attendre3D(page);
  const compter = (): Promise<number> => page.evaluate(() => (window as unknown as { suivi: { programmes: number } }).suivi.programmes);
  await page.waitForTimeout(500);
  const programmes = await compter();
  console.log(`cerveau : ${programmes} programmes graphiques`);
  expect(programmes).toBeGreaterThan(0);
  expect(programmes).toBeLessThanOrEqual(12);
  // Choisir une structure ne doit rien fabriquer de nouveau : sur l'A16, le premier choix bloquait l'image 200 ms.
  await page.evaluate(() => { (window as unknown as { neuromiwa: { choisir: (id: string) => void } }).neuromiwa.choisir('hippocampe-gauche'); });
  await page.waitForTimeout(500);
  expect(await compter()).toBe(programmes);
});

test('poids : le premier écran et la première scène tiennent dans le budget', async ({ page }, infos) => {
  test.setTimeout(90_000);
  const octets = { premier: 0, scene: 0 };
  let cle: keyof typeof octets = 'premier';
  page.on('response', (r) => { const k = cle; void r.request().sizes().then((t) => { octets[k] += t.responseBodySize; }).catch(() => undefined); });
  await page.goto('/fr/');
  await page.waitForLoadState('networkidle');
  cle = 'scene';
  await page.goto('/fr/cerveau/');
  await attendre3D(page);
  await page.waitForLoadState('networkidle');
  const [premier, scene] = infos.project.name === 'telephone' ? [0.5e6, 3e6] : [1e6, 5e6];
  console.log(`${infos.project.name} : premier écran ${(octets.premier / 1e6).toFixed(2)} Mo, scène ${(octets.scene / 1e6).toFixed(2)} Mo transférés`);
  expect.soft(octets.premier).toBeLessThanOrEqual(premier);
  expect.soft(octets.scene).toBeLessThanOrEqual(scene);
});
