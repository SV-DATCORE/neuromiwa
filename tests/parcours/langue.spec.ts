import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { attendre3D, changerLangue, ouvrir, ouvrirCarte } from './outils';

const menu = (page: Page): ReturnType<Page['locator']> => page.locator('.menu');
const bouton = (page: Page): ReturnType<Page['locator']> => page.locator('.menu summary');

for (const [locale, langue] of [['fr-CA', 'fr'], ['ht-HT', 'ht'], ['en-US', 'en'], ['de-DE', 'en']] as const) {
  test(`navigateur en ${locale} : le site s’ouvre en « ${langue} », sans écran de choix`, async ({ browser }) => {
    const contexte = await browser.newContext({ locale });
    const page = await contexte.newPage();
    const erreurs = await ouvrir(page, '/');
    await expect(page).toHaveURL(new RegExp(`/${langue}/$`));
    await expect(page.locator('html')).toHaveAttribute('lang', langue);
    expect(erreurs).toEqual([]);
    await contexte.close();
  });
}

test('le choix fait dans le menu est gardé à la visite suivante', async ({ page }) => {
  await ouvrir(page, '/');
  await expect(page).toHaveURL(/\/en\/$/);
  await changerLangue(page, 'Kreyòl');
  await expect(page).toHaveURL(/\/ht\/$/);
  await expect(bouton(page)).toContainText('Kreyòl');
  await page.goto('/');
  await expect(page).toHaveURL(/\/ht\/$/);
});

test('la langue est dans les Réglages, avec son icône, et plus dans l’en-tête', async ({ page }) => {
  for (const chemin of ['/fr/', '/fr/cerveau/']) {
    await ouvrir(page, chemin);
    await expect(page.locator('.entete .menu')).toHaveCount(0);
    await page.getByRole('button', { name: 'Réglages' }).click();
    await expect(page.getByRole('dialog').locator('.menu-icone svg')).toBeVisible();
    await expect(bouton(page)).toHaveText('LangueFrançais');
  }
});

test('Échap et un appui ailleurs ferment le menu, sans fermer les Réglages ni la carte', async ({ page }) => {
  await ouvrir(page, '/fr/cerveau/thalamus-droit/');
  await attendre3D(page);
  await ouvrirCarte(page);
  const reglages = page.getByRole('dialog', { name: 'Réglages' });
  await page.getByRole('button', { name: 'Réglages' }).click();
  await bouton(page).focus();
  await page.keyboard.press('Enter');
  await expect(menu(page)).toHaveAttribute('open', '');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Français' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu(page)).not.toHaveAttribute('open');
  await expect(bouton(page)).toBeFocused();
  await expect(reglages).toBeVisible();
  await bouton(page).click();
  await reglages.getByRole('heading', { name: 'Réglages' }).click();
  await expect(menu(page)).not.toHaveAttribute('open');
  await page.keyboard.press('Escape');
  await expect(reglages).toHaveCount(0);
  await expect(page.locator('.carte')).toBeVisible();
});

test('menu ouvert : accessible, dans l’écran, et rien ne le recouvre', async ({ page }) => {
  await ouvrir(page, '/fr/cerveau/hippocampe-gauche/');
  await attendre3D(page);
  await page.getByRole('button', { name: 'Réglages' }).click();
  await bouton(page).click();
  for (const nom of ['Français', 'Kreyòl', 'English']) await page.getByRole('link', { name: nom, exact: true }).click({ trial: true });
  const boite = await page.locator('.menu ul').boundingBox();
  expect(boite && boite.x >= 0 && boite.x + boite.width <= (page.viewportSize()?.width ?? 0)).toBe(true);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
});

test('page introuvable : une seule langue, celle du visiteur', async ({ page }) => {
  await page.goto('/ht/rien/');
  await expect(page.getByRole('link', { name: 'Tounen nan akèy la' })).toBeVisible();
  await expect(page.locator('.selon-langue:visible')).toHaveCount(1);
});

test('sans script, l’adresse de départ mène au site et le menu marche', async ({ browser }) => {
  const contexte = await browser.newContext({ javaScriptEnabled: false });
  const page = await contexte.newPage();
  await page.goto('/');
  await expect(page).toHaveURL(/\/en\/$/);
  await page.locator('.entete .menu summary').click(); // sans script, les Réglages ne s'ouvrent pas : le menu revient dans l'en-tête
  await page.getByRole('link', { name: 'Français' }).click();
  await expect(page).toHaveURL(/\/fr\/$/);
  await contexte.close();
});
