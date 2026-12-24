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
// Sur téléphone, une carte ne s'ouvre que par son icône d'information ; sur grand écran, elle est déjà là.
export async function ouvrirCarte(page: Page, id?: string, face: 'cerveau' | 'machine' = 'cerveau'): Promise<void> {
  await expect(visite(page)).toHaveAttribute('data-ecran', /etroit|large/);
  if (await visite(page).getAttribute('data-ecran') === 'large') return;
  const icone = page.locator(`.repere[data-face="${face}"]${id ? `[data-id="${id}"]` : ''}`).first();
  await expect(icone).toBeVisible();
  await expect(page.locator('.carte, .comparaison')).toHaveCount(0);
  // Elle prend sa place quand la 3D arrive, puis suit la caméra : on la touche une fois posée, comme un visiteur.
  await expect.poll(() => icone.evaluate(async (e) => {
    const avant = e.getBoundingClientRect();
    await new Promise((r) => { setTimeout(r, 150); });
    const apres = e.getBoundingClientRect();
    return document.querySelector('.visite')?.getAttribute('data-phase') !== 'attente' && Math.hypot(apres.x - avant.x, apres.y - avant.y) < 3;
  }), { timeout: 40_000 }).toBe(true);
  await icone.click({ force: true }); // le modèle tourne lentement : elle n'est jamais tout à fait immobile
}
// La langue se change dans les Réglages.
export async function changerLangue(page: Page, nom: string): Promise<void> {
  await page.locator('.outils button').click();
  await page.locator('.menu summary').click();
  await page.getByRole('link', { name: nom, exact: true }).click();
}
