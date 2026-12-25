import { expect, test, type Page } from '@playwright/test';
import type { Moteur } from '@neuromiwa/engine';
import { attendre3D, changerLangue, ouvrir, ouvrirCarte } from './outils';

const part = (page: Page): Promise<number> => page.evaluate(() => (window as unknown as { neuromiwa: Moteur }).neuromiwa.infos().part);
const poignee = (page: Page): ReturnType<Page['getByRole']> => page.getByRole('slider', { name: 'Déplacer le miroir' });
// La ligne dessinée par la page et la coupe de l'image 3D doivent tomber au même endroit.
const ecartALaLigne = async (page: Page): Promise<number> => {
  const ligne = await page.locator('.miroir-ligne').boundingBox();
  return Math.abs((ligne?.x ?? -99) / (page.viewportSize()?.width ?? 1) - await part(page));
};

test('l’entrée parle du cerveau et de l’IA, puis mène au miroir', async ({ page }) => {
  const erreurs = await ouvrir(page, '/fr/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/cerveau et l’IA/);
  await expect(page.locator('.miroir-nom').last()).toHaveText('Neurone artificiel');
  await page.getByRole('button', { name: 'Voir une autre comparaison' }).click();
  await expect(page.locator('.miroir-nom').last()).toHaveText('Poids');
  await poignee(page).focus();
  await page.keyboard.press('ArrowRight');
  await expect(poignee(page)).toHaveValue('55');
  await page.getByRole('link', { name: 'Traverser le miroir' }).click();
  await expect(page).toHaveURL(/\/fr\/cerveau\/#miroir$/);
  await ouvrirCarte(page, 'neurone');
  await expect(page.getByRole('heading', { name: 'Neurone / Neurone artificiel' })).toBeVisible();
  expect(erreurs).toEqual([]);
});

test('la coupe de l’image 3D suit la ligne, même si le modèle arrive pendant l’ouverture', async ({ page }) => {
  let laisser = (): void => undefined;
  const attente = new Promise<void>((r) => { laisser = r; });
  await page.route('**/*.glb', async (r) => { await attente; await r.continue(); });
  await ouvrir(page, '/fr/cerveau/');
  await expect(page.locator('.visite')).toHaveAttribute('data-phase', 'attente');
  await page.getByRole('button', { name: 'Comparer à l’IA' }).click();
  laisser();
  await attendre3D(page);
  await expect(poignee(page)).toHaveValue('50');
  await expect.poll(() => ecartALaLigne(page)).toBeLessThan(0.005);
  await poignee(page).focus();
  await page.keyboard.press('ArrowLeft');
  expect(await part(page)).toBeCloseTo(0.45, 2);
  expect(await ecartALaLigne(page)).toBeLessThan(0.005);
});

test('ouvrir, comparer, fermer : l’adresse et le clavier suivent', async ({ page, isMobile }) => {
  const erreurs = await ouvrir(page, '/fr/cerveau/');
  await attendre3D(page);
  await page.getByRole('button', { name: 'Comparer à l’IA' }).click();
  await expect(page).toHaveURL(/#miroir$/);
  await ouvrirCarte(page, 'neurone');
  await expect(page.locator('.comparaison h2')).toBeFocused();
  await expect(page.locator('.comparaison .verdict')).toHaveText('Ressemblance partielle');
  await expect(page.getByText('Différences')).toBeVisible();
  for (let i = 0; i < 3; i += 1) await page.getByRole('button', { name: 'Autre comparaison' }).click();
  await expect(page.locator('.comparaison .verdict')).toHaveText('Ressemblance trompeuse');
  await page.keyboard.press('Escape');
  await expect(page.locator('.comparaison')).toHaveCount(0);
  if (isMobile) {
    await expect(page.locator('.repere[data-id="attention"][data-face="cerveau"]')).toBeFocused(); // la carte lue en dernier
    await page.keyboard.press('Escape');
  }
  await expect(page).toHaveURL(/\/fr\/cerveau\/$/);
  await expect(page.getByRole('button', { name: 'Comparer à l’IA' })).toBeFocused();
  await expect.poll(() => part(page)).toBe(1);
  await page.goBack();
  await ouvrirCarte(page, 'neurone');
  await expect(page.locator('.comparaison')).toBeVisible();
  expect(erreurs).toEqual([]);
});

test('côté machine, toucher ne choisit aucune structure ; côté cerveau, si', async ({ page, isMobile }) => {
  await ouvrir(page, '/fr/cerveau/#miroir');
  await attendre3D(page);
  await expect.poll(() => part(page)).toBe(0.5);
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  if (isMobile) await page.mouse.click(width * 0.82, height * 0.55); // sur le réseau, entre les icônes
  else await page.mouse.click(width * 0.6, height * 0.42);
  await page.waitForTimeout(400);
  await expect(page).toHaveURL(/\/fr\/cerveau\/#miroir$/);
  await expect(page.locator('.comparaison')).toHaveCount(isMobile ? 0 : 1);
  await page.mouse.click(width * 0.38, height * 0.45);
  await expect(page).toHaveURL(/hemisphere-[a-z]+\/#miroir$/);
  await ouvrirCarte(page, undefined, 'machine');
  await expect(page.locator('.carte h2')).toHaveText(/Hémisphère/);
  await expect(page.locator('details[open] .verdict')).toBeVisible(); // miroir ouvert : la carte montre d'abord l'IA
});

test('changer de langue garde le miroir ouvert, et sans 3D les comparaisons restent lisibles', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('neuromiwa.preferences', JSON.stringify({ image: 'texte' })); });
  await ouvrir(page, '/fr/cerveau/#miroir');
  await ouvrirCarte(page, 'neurone');
  await expect(page.locator('.comparaison')).toBeVisible();
  await changerLangue(page, 'Kreyòl');
  await expect(page).toHaveURL(/\/ht\/cerveau\/#miroir$/);
  await ouvrirCarte(page, 'neurone');
  await expect(page.getByRole('heading', { name: 'Newòn / Newòn atifisyèl' })).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
});

for (const chemin of ['/fr/cerveau/#miroir', '/ht/cerveau/#miroir', '/en/neurone/#miroir']) {
  test(`« Autre comparaison » ne bouge pas d’une comparaison à l’autre, et chacune cite ses sources (${chemin})`, async ({ page }) => {
    await page.addInitScript(() => { localStorage.setItem('neuromiwa.preferences', JSON.stringify({ image: 'texte', entreeVue: true })); });
    await ouvrir(page, chemin);
    await ouvrirCarte(page);
    const bouton = page.locator('.comparaison .suivante');
    const depart = await bouton.boundingBox();
    const lus = new Set<string>();
    for (let i = 0; i < (chemin.includes('neurone') ? 2 : 4); i += 1) {
      lus.add(await page.locator('.comparaison h2').innerText());
      expect(await bouton.boundingBox()).toEqual(depart);
      const liens = page.locator('.comparaison .sources a');
      expect(await liens.count()).toBeGreaterThan(0);
      for (const lien of await liens.all()) await expect(lien).toHaveAttribute('href', /^https:\/\//);
      await liens.last().scrollIntoViewIfNeeded(); // même en bas du texte, le bouton reste à sa place
      expect(await bouton.boundingBox()).toEqual(depart);
      await bouton.click();
      await expect.poll(() => page.locator('.comparaison').evaluate((c) => c.scrollTop)).toBe(0);
    }
    expect(lus.size).toBe(chemin.includes('neurone') ? 2 : 4);
  });
}
