import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { Moteur } from '@neuromiwa/engine';
import { attendre3D as attendreModele, ouvrir, ouvrirCarte } from './outils';

// Vitesse à laquelle le cerveau tourne seul, en degrés par seconde de temps réel.
const vitesse = (page: Page): Promise<number> => page.evaluate(async () => {
  const lire = (): number => (window as unknown as { neuromiwa: Moteur }).neuromiwa.infos().azimut;
  const image = (): Promise<number> => new Promise((r) => { requestAnimationFrame(r); });
  const [debut, depart] = [await image(), lire()];
  let fin = debut;
  while (fin - debut < 1500) fin = await image();
  const ecart = lire() - depart;
  return Math.abs(Math.atan2(Math.sin(ecart), Math.cos(ecart))) * 180 / Math.PI / ((fin - debut) / 1000);
});
// Au premier affichage, la carte graphique prépare la scène et l'image se fige : on mesure après.
const attendre3D = async (page: Page): Promise<void> => {
  await attendreModele(page);
  await page.evaluate(async () => {
    const image = (): Promise<number> => new Promise((r) => { requestAnimationFrame(r); });
    let [avant, fluides] = [await image(), 0];
    while (fluides < 10) { const t = await image(); fluides = t - avant < 100 ? fluides + 1 : 0; avant = t; }
  });
};
const TOURNE = 2; // degrés par seconde ; la vitesse prévue est 3
const fond = (page: Page): { x: number; y: number } => ({ x: (page.viewportSize()?.width ?? 0) - 12, y: (page.viewportSize()?.height ?? 0) * 0.4 });

test('le cerveau tourne seul, à la même vitesse sur un appareil lent', async ({ page }) => {
  await ouvrir(page, '/fr/cerveau/');
  await attendre3D(page);
  expect(await vitesse(page)).toBeGreaterThan(TOURNE);
  // Une image sur trois : ce que fait un appareil chargé.
  await page.evaluate(() => {
    const vraie = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (f) => vraie(() => vraie(() => vraie(f)));
  });
  // La caméra a une inertie d'une vingtaine d'images : après ce ralentissement brusque, la vitesse se rétablit en une à deux secondes.
  await expect.poll(() => vitesse(page), { timeout: 15_000 }).toBeGreaterThan(2.7);
});

test('après un geste ou une vue, le cerveau se remet à tourner', async ({ page }) => {
  await ouvrir(page, '/fr/cerveau/');
  await attendre3D(page);
  await page.mouse.click(fond(page).x, fond(page).y);
  await expect.poll(() => vitesse(page), { timeout: 15_000 }).toBeGreaterThan(TOURNE);
  await page.getByRole('button', { name: 'Droite' }).click();
  await expect.poll(() => vitesse(page), { timeout: 15_000 }).toBeLessThan(0.1); // arrivé, il laisse le temps de regarder
  await expect.poll(() => vitesse(page), { timeout: 15_000 }).toBeGreaterThan(TOURNE);
});

test('il reste immobile sous une carte ouverte, et repart quand elle se ferme', async ({ page }) => {
  await ouvrir(page, '/fr/cerveau/hippocampe-gauche/');
  await attendre3D(page);
  await ouvrirCarte(page);
  await page.waitForTimeout(6000);
  expect(await vitesse(page)).toBeLessThan(0.1);
  await page.keyboard.press('Escape');
  await expect.poll(() => vitesse(page), { timeout: 15_000 }).toBeGreaterThan(TOURNE);
});

test('de près, il ne tourne pas seul : les plis défileraient trop vite', async ({ page }, infos) => {
  test.skip(infos.project.name === 'telephone', 'la molette n’existe pas sur téléphone');
  await ouvrir(page, '/fr/cerveau/');
  await attendre3D(page);
  await page.mouse.move(fond(page).x, fond(page).y);
  for (let i = 0; i < 12; i += 1) await page.mouse.wheel(0, -240);
  await page.waitForTimeout(6000);
  expect(await vitesse(page)).toBeLessThan(0.1);
});

test('aucun bouton n’arrête l’animation, et l’onde de l’entrée avance', async ({ page }) => {
  const arrets = page.getByRole('button', { name: /arrêter|relancer|couper|pause/i });
  await ouvrir(page, '/fr/');
  const onde = (): Promise<string> => page.locator('.onde').evaluate((c) => (c as HTMLCanvasElement).toDataURL());
  await expect.poll(async () => { const avant = await onde(); await page.waitForTimeout(100); return await onde() !== avant; }).toBe(true);
  await expect(arrets).toHaveCount(0);
  await ouvrir(page, '/fr/cerveau/');
  await attendre3D(page);
  await expect(arrets).toHaveCount(0);
});

test('mouvement réduit : le cerveau ne tourne pas seul', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ouvrir(page, '/fr/cerveau/');
  await attendre3D(page);
  expect(await vitesse(page)).toBeLessThan(0.1);
});

test('accueil : les Réglages calment l’onde, au clavier aussi, et le choix est gardé', async ({ page }) => {
  const erreurs = await ouvrir(page, '/fr/');
  const largeur = (): Promise<number> => page.locator('.onde').evaluate((c) => (c as HTMLCanvasElement).width);
  await expect.poll(largeur).toBeGreaterThan(100);
  const bouton = page.getByRole('button', { name: 'Réglages' });
  await bouton.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Réglages' })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.getByRole('radio', { name: 'Réduit' }).check();
  await expect.poll(largeur).toBe(1); // l'onde est effacée, l'image fixe reste
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(bouton).toBeFocused();
  await page.reload();
  await page.waitForTimeout(500);
  expect(await largeur()).not.toBeGreaterThan(300); // jamais relancée : la toile garde sa taille de départ
  await bouton.click();
  await page.getByRole('radio', { name: 'Selon mon appareil' }).check();
  await expect.poll(largeur).toBeGreaterThan(300);
  expect(erreurs).toEqual([]);
});
