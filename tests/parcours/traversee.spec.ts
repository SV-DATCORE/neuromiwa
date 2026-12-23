import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { Moteur } from '@neuromiwa/engine';
import { attendre3D, ouvrir, visite } from './outils';

test.use({ storageState: { cookies: [], origins: [] } }); // un visiteur qui n'est jamais venu

const bouton = (page: Page, nom: string): ReturnType<Page['getByRole']> => page.getByRole('button', { name: nom, exact: true });
const etat = (page: Page, valeur: string): Promise<void> => expect(visite(page)).toHaveAttribute('data-traversee', valeur);
const finie = async (page: Page): Promise<void> => { await expect(page.locator('.traversee')).toHaveCount(0); await expect(bouton(page, 'Structures')).toBeVisible(); };
const vue = (page: Page): Promise<boolean> => page.evaluate(() => (localStorage.getItem('neuromiwa.preferences') ?? '').includes('"entreeVue":true'));
const figer = (page: Page, t: number): Promise<void> => page.evaluate((s) => { (window as unknown as { neuromiwa: Moteur }).neuromiwa.figer(s); }, t);
// Lue aussitôt dessinée : le navigateur vide la toile après chaque affichage.
const image = (page: Page, t: number, veille = 0): Promise<string> => page.evaluate(([s, v]) => { const m = (window as unknown as { neuromiwa: Moteur }).neuromiwa; m.figer(s, v); return m.toile.toDataURL('image/webp', 0.5); }, [t, veille] as const);

test('« Passer » marche dès la première image, avant tout fichier 3D, et l’entrée ne revient pas', async ({ page }) => {
  let laisser = (): void => undefined;
  const attendre = new Promise<void>((r) => { laisser = r; });
  await page.route('**/3d/**/*.glb', async (route) => { await attendre; await route.continue(); });
  await ouvrir(page, '/fr/cerveau/');
  await expect(page.getByText('Vous allez traverser la peau et l’os. Aucune image de sang.')).toBeVisible();
  await expect(bouton(page, 'Entrer')).toBeVisible();
  await bouton(page, 'Passer l’introduction').click();
  await finie(page);
  laisser();
  await attendre3D(page);
  await expect(page.locator('.traversee')).toHaveCount(0); // l'entrée arrivée après coup ne se joue pas
  expect(await vue(page)).toBe(true);
  await page.reload();
  await attendre3D(page);
  await expect(page.locator('.traversee')).toHaveCount(0);
});

test('les couches se suivent, avec leur épaisseur, leur source et leur étiquette', async ({ page }) => {
  const erreurs = await ouvrir(page, '/fr/cerveau/?webgl=1');
  await attendre3D(page);
  await bouton(page, 'Entrer').click();
  await etat(page, 'cours');
  await expect(bouton(page, 'Passer l’introduction')).toBeFocused();
  for (const [t, nom, chiffre, note] of [
    [6, 'Cuir chevelu', 'Environ 7 mm', 'Dessin schématique. Source : Strangman'], [10, 'Os du crâne', 'Environ 6 mm', 'Alexander'], [13, 'Dure-mère', 'Environ 0,2 mm', 'Hartmann'],
    [16, 'Arachnoïde et liquide', '', 'Dessin schématique'], [19, 'Cortex', '', 'Forme tirée d’une IRM'],
  ] as const) {
    await figer(page, t);
    await expect(page.locator('.couche-nom')).toHaveText(new RegExp(`^${nom}\\s*${chiffre}$`.replaceAll(' ', '\\s')));
    await expect(page.locator('.couche-note').first()).toContainText(note);
    await expect(bouton(page, 'Passer l’introduction')).toBeInViewport();
  }
  await figer(page, 22);
  await finie(page);
  await expect(page.locator('main.commandes')).toBeFocused();
  expect(await vue(page)).toBe(true);
  expect(erreurs).toEqual([]);
});

test('l’entrée se joue seule jusqu’au cerveau', async ({ page }, infos) => {
  test.skip(infos.project.name === 'telephone', 'même durée que sur ordinateur');
  await ouvrir(page, '/en/cerveau/');
  await page.getByRole('button', { name: 'Enter', exact: true }).click();
  await expect(page.locator('.couche-nom')).toContainText('Scalp', { timeout: 15_000 });
  await expect(page.locator('.couche-nom')).toContainText('Cortex', { timeout: 30_000 });
  await expect(page.locator('.traversee')).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByRole('button', { name: 'Enter the brain' })).toBeVisible();
});

test('au clavier : Entrer, puis Échap pour passer', async ({ page }) => {
  await ouvrir(page, '/fr/cerveau/');
  await bouton(page, 'Entrer').focus();
  await page.keyboard.press('Enter');
  await expect(bouton(page, 'Passer l’introduction')).toBeFocused();
  await page.keyboard.press('Escape');
  await finie(page);
  await expect(page.locator('main.commandes')).toBeFocused();
});

test('la tête tourne toute seule tant que le visiteur attend', async ({ page }) => {
  await ouvrir(page, '/fr/cerveau/?webgl=1');
  await attendre3D(page);
  const avant = await page.locator('.visite canvas').screenshot();
  await page.waitForTimeout(900);
  expect((await page.locator('.visite canvas').screenshot()).equals(avant)).toBe(false);
  await etat(page, 'avant');
  expect(await image(page, 0, 8.8)).not.toBe(await image(page, 0)); // 8,8 s : deux souffles entiers, seule la rotation peut changer l'image
  expect(await image(page, 3.8, 8.8)).toBe(await image(page, 3.8)); // face à l'ouverture, quel que soit le moment du clic
});

test('mouvement réduit : des images fixes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ouvrir(page, '/fr/cerveau/?webgl=1');
  await attendre3D(page);
  const attente = await page.locator('.visite canvas').screenshot();
  await page.waitForTimeout(900);
  expect((await page.locator('.visite canvas').screenshot()).equals(attente)).toBe(true); // la tête attend sans tourner
  await bouton(page, 'Entrer').click();
  const premiere = await image(page, 5);
  expect(await image(page, 7)).toBe(premiere); // rien ne bouge pendant une même image
  expect(await image(page, 9)).not.toBe(premiere);
  await expect(page.locator('.couche-nom')).toContainText('Os du crâne');
  const voile = await image(page, 12.5); // la membrane et le liquide ont leur propre mouvement
  expect(await image(page, 14)).toBe(voile);
  await figer(page, 21);
  await finie(page);
});

test('un lien vers une structure ou vers le miroir va droit au but', async ({ page }) => {
  for (const chemin of ['/fr/cerveau/hippocampe-gauche/', '/fr/cerveau/#miroir']) {
    await page.goto('about:blank');
    await page.goto(chemin);
    await attendre3D(page);
    await expect(page.locator('.traversee')).toHaveCount(0);
  }
  expect(await vue(page)).toBe(false); // elle reste à voir
});

test('si l’entrée ne se charge pas, la visite commence sans elle', async ({ page }) => {
  await page.route('**/buste-20k.glb', (route) => route.abort());
  await page.goto('/fr/cerveau/');
  await attendre3D(page);
  await finie(page);
  expect(await vue(page)).toBe(false);
});

test('si l’entrée reste bloquée en route, la visite commence sans elle', async ({ page }) => {
  await page.route('**/buste-20k.glb', () => undefined); // ni réponse, ni erreur
  await page.goto('/fr/cerveau/');
  await bouton(page, 'Passer l’introduction').click();
  await attendre3D(page);
  await finie(page);
});

test('si le script ne vient pas, l’image et la liste paraissent quand même', async ({ page }) => {
  await page.route('**/_next/**/*.js', (route) => route.abort());
  await page.goto('/fr/cerveau/');
  await expect(bouton(page, 'Structures')).toBeVisible({ timeout: 8_000 });
  expect(await visite(page).evaluate((e) => getComputedStyle(e).backgroundImage)).toContain('affiche');
});

test('si le cerveau ne se charge pas, l’entrée s’arrête et on peut réessayer', async ({ page }) => {
  await page.route('**/neuromiwa-*.glb', (route) => route.abort());
  await page.route('**/cerveau-*.glb', (route) => route.abort());
  await page.goto('/fr/cerveau/');
  await expect(visite(page)).toHaveAttribute('data-phase', 'panne', { timeout: 30_000 });
  await finie(page);
  await page.unrouteAll();
  await bouton(page, 'Charger la 3D').click();
  await attendre3D(page);
  await expect(bouton(page, 'Entrer dans le cerveau')).toBeVisible();
});

test('« Revoir l’introduction » est dans les réglages, même miroir ouvert', async ({ page }) => {
  await ouvrir(page, '/fr/cerveau/#miroir');
  await attendre3D(page);
  await bouton(page, 'Réglages').click();
  await bouton(page, 'Revoir l’introduction').click();
  await etat(page, 'avant');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page).not.toHaveURL(/miroir/);
  expect(await visite(page).evaluate((e) => getComputedStyle(e).getPropertyValue('--part'))).toBe('100%'); // la tête n'est pas coupée en deux
  await expect(visite(page)).toHaveAttribute('data-moteur', 'true', { timeout: 30_000 });
  await bouton(page, 'Entrer').click();
  await etat(page, 'cours');
  await bouton(page, 'Passer l’introduction').click();
  await finie(page);
});

test('l’entrée est accessible et tient à l’écran', async ({ page }) => {
  await ouvrir(page, '/ht/cerveau/?webgl=1');
  await attendre3D(page);
  const verifier = async (): Promise<void> => {
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(page.locator('.signature')).toHaveText('Powered by SV\u00a0DATCORE');
  };
  await verifier();
  await bouton(page, 'Antre').click();
  await figer(page, 10);
  await expect(page.locator('.couche-nom')).toContainText('Zo tèt la');
  await verifier();
});

test('poids : la première visite, entrée comprise, tient dans le budget', async ({ page }, infos) => {
  let octets = 0;
  const fichiers: string[] = [];
  page.on('request', (r) => { if (r.url().endsWith('.glb')) fichiers.push(r.url().split('/').at(-1) ?? ''); });
  page.on('response', (r) => { void r.request().sizes().then((t) => { octets += t.responseBodySize; }).catch(() => undefined); });
  await page.goto('/fr/cerveau/');
  await attendre3D(page);
  await page.waitForLoadState('networkidle');
  console.log(`${infos.project.name} : première visite ${(octets / 1e6).toFixed(2)} Mo transférés`);
  expect(fichiers[0]).toBe('buste-20k.glb'); // l'entrée d'abord, le cerveau pendant qu'elle se joue
  expect(octets).toBeLessThanOrEqual(infos.project.name === 'telephone' ? 3e6 : 5e6);
});
