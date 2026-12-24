import { expect, test, type Page } from '@playwright/test';
import { ouvrir, ouvrirCarte } from './outils';

const poignee = (page: Page): ReturnType<Page['getByRole']> => page.getByRole('slider', { name: 'Déplacer le miroir' });
const preferer = async (page: Page, choix: object): Promise<void> => { await page.addInitScript((c) => { localStorage.setItem('neuromiwa.preferences', JSON.stringify(c)); }, choix); };
// Nombre de points allumés entre deux colonnes de la toile, en part de la largeur.
const allumes = (page: Page, [de, a]: readonly [number, number]): Promise<number> => page.locator('.onde').evaluate((c, bornes) => {
  const { width, height } = c as HTMLCanvasElement;
  const [x, l] = [Math.round(width * (bornes[0] ?? 0)), Math.max(1, Math.round(width * ((bornes[1] ?? 1) - (bornes[0] ?? 0))))];
  const { data } = (c as HTMLCanvasElement).getContext('2d')?.getImageData(x, 0, l, height) ?? { data: [] as number[] };
  let n = 0;
  for (let i = 3; i < data.length; i += 4) if ((data[i] ?? 0) > 20) n += 1;
  return n;
}, [de, a]);

// Points du réseau de la machine : presque blancs, alors que la lueur du cerveau reste bleue.
const noeuds = (page: Page): Promise<number> => page.locator('.onde').evaluate((c) => {
  const { width, height } = c as HTMLCanvasElement;
  const { data } = (c as HTMLCanvasElement).getContext('2d')?.getImageData(0, 0, width, height) ?? { data: [] as number[] };
  let n = 0;
  for (let i = 0; i < data.length; i += 4) if ((data[i] ?? 0) > 185 && (data[i + 3] ?? 0) > 100) n += 1;
  return n;
});

test('entrée : l’onde se recoupe avec le miroir et suit la taille de l’écran', async ({ page }) => {
  await ouvrir(page, '/fr/');
  await expect.poll(() => allumes(page, [0, 1]), { timeout: 15_000, intervals: [50] }).toBeGreaterThan(30);
  await poignee(page).focus();
  await page.keyboard.press('Home');
  await expect.poll(() => noeuds(page), { timeout: 15_000, intervals: [50] }).toBeGreaterThan(30); // tout est machine
  await page.keyboard.press('End');
  await expect(poignee(page)).toHaveValue('100');
  await page.waitForTimeout(200);
  for (let i = 0; i < 20; i += 1) { expect(await noeuds(page)).toBe(0); await page.waitForTimeout(100); } // tout est cerveau
  await page.setViewportSize({ width: 700, height: 760 });
  await expect.poll(() => page.locator('.onde').evaluate((c) => Math.abs((c as HTMLCanvasElement).width / (c as HTMLCanvasElement).height - c.clientWidth / c.clientHeight))).toBeLessThan(0.01);
  await expect.poll(() => allumes(page, [0, 1]), { timeout: 15_000 }).toBeGreaterThan(30);
});

test('entrée : la ligne reste en place quand le clavier arrive sur un bouton du bord', async ({ page }) => {
  await ouvrir(page, '/fr/');
  await poignee(page).focus();
  await page.keyboard.press('End');
  await expect(poignee(page)).toHaveValue('100');
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('.verdict-miroir')).toBeFocused();
  const largeur = page.viewportSize()?.width ?? 0;
  await expect.poll(async () => Math.abs(((await page.locator('.miroir-ligne').boundingBox())?.x ?? 0) - largeur)).toBeLessThan(1);
});

test('le lecteur d’écran entend la comparaison et la place du miroir', async ({ page }) => {
  await ouvrir(page, '/fr/');
  await expect(poignee(page)).toHaveAttribute('aria-valuetext', 'Cerveau 50\u202f%, machine 50\u202f%');
  await page.getByRole('button', { name: 'Voir une autre comparaison' }).click();
  await expect(page.locator('[aria-live="polite"]')).toHaveText('Synapse / Poids : Ressemblance partielle');
  await poignee(page).focus();
  await page.keyboard.press('ArrowRight');
  await expect(poignee(page)).toHaveAttribute('aria-valuetext', 'Cerveau 55\u202f%, machine 45\u202f%');
});

test('le clavier n’est jamais perdu quand une carte ou le miroir se ferme', async ({ page, isMobile }) => {
  await preferer(page, { image: 'texte' });
  await ouvrir(page, '/fr/cerveau/hippocampe-gauche/#miroir');
  await ouvrirCarte(page, 'hippocampe-gauche');
  await expect(page.locator('#carte-nom')).toBeFocused();
  await page.keyboard.press('Escape');
  if (isMobile) { // la carte se ferme sur son icône, puis la structure, puis le miroir
    await expect(page.locator('.repere[data-id="hippocampe-gauche"][data-face="cerveau"]')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Structures' })).toBeFocused();
  } else await expect(page.locator('#comparaison-nom')).toBeFocused();
  await page.keyboard.press('Escape');
  const bouton = page.getByRole('button', { name: 'Comparer à l’IA' });
  if (isMobile) { // aucune carte n'était ouverte : le clavier n'a pas bougé
    await expect(bouton).toBeVisible();
    await expect(page.getByRole('button', { name: 'Structures' })).toBeFocused();
    await bouton.focus();
  }
  await expect(bouton).toBeFocused();
  await page.keyboard.press('Enter');
  await ouvrirCarte(page, 'neurone');
  await expect(page.locator('#comparaison-nom')).toBeFocused();
  await page.goBack(); // Retour ferme aussi le miroir
  await expect(page.locator('.comparaison')).toHaveCount(0);
  await expect(bouton).toBeFocused();
});

test('mouvement réduit choisi dans le site : le miroir se ferme d’un coup', async ({ page, isMobile }) => {
  await preferer(page, { image: 'texte', mouvement: 'reduit' });
  await ouvrir(page, '/fr/cerveau/#miroir');
  await expect(page.locator(isMobile ? '.repere' : '.comparaison').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.comparaison, .repere')).toHaveCount(0);
  expect(await page.locator('.miroir').evaluate((m) => getComputedStyle(m).visibility)).toBe('hidden');
});
