import { expect, type Page } from '@playwright/test';

export const visite = (page: Page): ReturnType<Page['locator']> => page.locator('.visite');
export async function ouvrir(page: Page, chemin: string): Promise<string[]> {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => { erreurs.push(e.message); });
  page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
  await page.goto(chemin);
  return erreurs;
}
export const attendre3D = (page: Page): Promise<void> => expect(visite(page)).toHaveAttribute('data-phase', 'prete', { timeout: 40_000 });
// La langue se change dans les Réglages.
export async function changerLangue(page: Page, nom: string): Promise<void> {
  await page.locator('.outils button').click();
  await page.locator('.menu summary').click();
  await page.getByRole('link', { name: nom, exact: true }).click();
}
