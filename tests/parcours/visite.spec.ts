import { expect, test } from '@playwright/test';
import type { Moteur } from '@neuromiwa/engine';
import { attendre3D, changerLangue, ouvrir, ouvrirCarte, visite } from './outils';

test('de l’accueil à une structure, puis retour', async ({ page }) => {
  const erreurs = await ouvrir(page, '/fr/');
  await page.getByRole('link', { name: 'Visiter le cerveau' }).click();
  await attendre3D(page);
  await expect(page.getByRole('status')).toHaveText('Dans le crâne, face au cerveau');
  await page.getByRole('button', { name: 'Structures' }).click();
  await page.getByRole('link', { name: 'Hippocampe gauche' }).click();
  await expect(page).toHaveURL(/\/fr\/cerveau\/hippocampe-gauche\/$/);
  await ouvrirCarte(page, 'hippocampe-gauche');
  await expect(page.getByRole('heading', { name: 'Hippocampe gauche' })).toBeFocused();
  await expect(page.getByText('3,5 cm³ dans ce cerveau')).toBeVisible();
  await expect(page.locator('details[open]')).toHaveCount(0); // la carte s'ouvre petite
  await page.getByText('En savoir plus').click();
  await expect(page.locator('details[open] .sources a').first()).toHaveAttribute('href', /^https:/);
  await page.getByText('Dans l’IA ?').click();
  await expect(page.locator('details[open]')).toHaveCount(1);
  await expect(page.locator('details[open] .verdict')).toHaveText('Hypothèse débattue');
  await page.goBack();
  await expect(page.locator('.carte')).toHaveCount(0);
  expect(erreurs).toEqual([]);
});

test('une adresse partagée ouvre la bonne carte, dans la bonne langue', async ({ page }) => {
  await ouvrir(page, '/ht/cerveau/amygdale-droite/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ht');
  await ouvrirCarte(page);
  await expect(page.getByRole('heading', { name: 'Amigdal dwat' })).toBeVisible();
  await changerLangue(page, 'English');
  await expect(page).toHaveURL(/\/en\/cerveau\/amygdale-droite\/$/);
  await ouvrirCarte(page);
  await expect(page.getByRole('heading', { name: 'Right amygdala' })).toBeVisible();
});

test('la carte et la liste se ferment au clavier', async ({ page, isMobile }) => {
  await ouvrir(page, '/fr/cerveau/thalamus-droit/');
  await attendre3D(page);
  await ouvrirCarte(page);
  await page.keyboard.press('Escape');
  await expect(page.locator('.carte')).toHaveCount(0);
  if (isMobile) {
    await expect(page.locator('.repere')).toBeFocused(); // la structure reste choisie, avec son icône
    await page.keyboard.press('Escape');
    await expect(page.locator('.repere')).toHaveCount(0);
  }
  const bouton = page.getByRole('button', { name: 'Structures' });
  await expect(bouton).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#liste')).toBeVisible();
  await expect(page.locator('.regle')).toBeHidden(); // elle ne passe pas par-dessus la liste
  await page.keyboard.press('Escape');
  await expect(page.locator('#liste')).toBeHidden();
  await expect(bouton).toBeFocused();
});

test('toucher le cerveau ouvre une carte, toucher le vide la ferme', async ({ page }) => {
  await ouvrir(page, '/fr/cerveau/');
  await attendre3D(page);
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  await page.mouse.click(width / 2, height * 0.45);
  await ouvrirCarte(page);
  await expect(page.locator('.carte h2')).toHaveText(/Hémisphère/);
  await page.waitForTimeout(1700); // fin du déplacement de la caméra
  await page.mouse.click(12, height * 0.35);
  await expect(page.locator('.carte, .repere')).toHaveCount(0);
});

test('entrer dans le cerveau, puis ressortir', async ({ page }) => {
  await ouvrir(page, '/fr/cerveau/');
  await attendre3D(page);
  await page.getByRole('button', { name: 'Entrer dans le cerveau' }).click();
  await expect(page.getByRole('status')).toHaveText('Au cœur du cerveau', { timeout: 20_000 });
  await page.getByRole('button', { name: 'Sortir du cerveau' }).click();
  await expect(page.getByRole('status')).toHaveText('Dans le crâne, face au cerveau', { timeout: 20_000 });
});

test('sans 3D, les cartes restent lisibles, et le choix est gardé', async ({ page }) => {
  await ouvrir(page, '/fr/cerveau/');
  await page.getByRole('button', { name: 'Réglages' }).click();
  await page.getByRole('radio', { name: 'Texte seul' }).check();
  await page.getByRole('button', { name: 'Fermer', exact: true }).click();
  await expect(visite(page)).toHaveAttribute('data-phase', 'texte');
  await expect(page.locator('canvas')).toHaveCount(0);
  const fichiers: string[] = [];
  page.on('request', (r) => { fichiers.push(r.url()); });
  await page.reload();
  await expect(visite(page)).toHaveAttribute('data-phase', 'texte');
  await page.getByRole('button', { name: 'Structures' }).click();
  await page.getByRole('link', { name: 'Tronc cérébral' }).click();
  await ouvrirCarte(page);
  await expect(page.getByText('Il relie le cerveau à la moelle épinière')).toBeVisible();
  expect(fichiers.filter((f) => /\.glb|proximite|cavite|tissu/.test(f))).toEqual([]);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Charger la 3D' }).click();
  await attendre3D(page);
});

for (const scene of ['cerveau', 'neurone']) {
  test(`une connexion coupée une fois sur chaque fichier 3D passe inaperçue (${scene})`, async ({ page }) => {
    const demandes = new Map<string, number>();
    await page.route(/\/3d\/.*(\.glb|proximite\.json|(cavite|tissu|machine)-\d+k\.webp)$/, (r) => {
      const adresse = r.request().url();
      demandes.set(adresse, (demandes.get(adresse) ?? 0) + 1);
      return demandes.get(adresse) === 1 ? r.abort('connectionreset') : r.continue();
    });
    await page.goto(`/fr/${scene}/`);
    await expect(visite(page)).toHaveAttribute('data-phase', /prete|panne/, { timeout: 40_000 });
    await expect(visite(page)).toHaveAttribute('data-phase', 'prete');
    expect(demandes.size).toBeGreaterThanOrEqual(3);
    const siens = [...demandes].filter(([adresse]) => scene === 'neurone' || !adresse.includes('neurone-v1')); // depuis le cerveau, le neurone se prépare encore
    expect(siens.map(([, fois]) => fois)).toEqual(siens.map(() => 2));
  });
}

for (const [scene, fichier] of [['cerveau', /tissu-\d+k\.webp$/], ['neurone', /neurone-\w+\.glb$/]] as const) {
  test(`un fichier 3D bloqué est redemandé (${scene})`, async ({ page }) => {
    let demandes = 0;
    await page.route(fichier, (r) => { demandes += 1; return demandes === 1 ? undefined : r.continue(); }); // la première fois, ni réponse, ni erreur
    await page.goto(`/fr/${scene}/`);
    await expect(visite(page)).toHaveAttribute('data-phase', 'prete', { timeout: 40_000 });
    expect(demandes).toBeGreaterThanOrEqual(2);
  });
}

test('si une image du décor est absente, elle n’est demandée qu’une fois', async ({ page }) => {
  let demandes = 0;
  await page.route(/tissu-\d+k\.webp$/, (r) => { demandes += 1; return r.fulfill({ status: 404 }); });
  await page.goto('/fr/cerveau/');
  await expect(visite(page)).toHaveAttribute('data-phase', 'panne', { timeout: 30_000 });
  expect(demandes).toBe(1);
});

test('si le modèle manque, la page le dit et reste utilisable', async ({ page }) => {
  await page.route('**/*.glb', (r) => r.abort());
  await page.goto('/fr/cerveau/putamen-gauche/');
  await expect(visite(page)).toHaveAttribute('data-phase', 'panne', { timeout: 40_000 });
  await expect(page.getByText('La 3D n’a pas pu être chargée.')).toBeVisible();
  await ouvrirCarte(page);
  await expect(page.getByRole('heading', { name: 'Putamen gauche' })).toBeVisible();
  await page.unroute('**/*.glb');
  await page.getByRole('button', { name: 'Fermer la carte' }).click();
  await page.getByRole('button', { name: 'Charger la 3D' }).click();
  await attendre3D(page);
});

test('sans script, la liste et les cartes marchent encore', async ({ browser }) => {
  const contexte = await browser.newContext({ javaScriptEnabled: false });
  const page = await contexte.newPage();
  await page.goto('/fr/cerveau/');
  await page.getByRole('link', { name: 'Pallidum droit' }).click();
  await expect(page.getByRole('heading', { name: 'Pallidum droit' })).toBeVisible();
  await page.locator('.carte p').first().click({ trial: true }); // rien ne recouvre la carte
  await expect(page.getByRole('status')).toBeHidden();
  await page.getByText('Dans l’IA ?').click();
  await expect(page.locator('details[open] .verdict')).toBeVisible();
  await contexte.close();
});

test('la scène témoin passe par le même moteur', async ({ page }) => {
  const erreurs = await ouvrir(page, '/fr/temoin/');
  await attendre3D(page);
  await expect(page.getByRole('status')).toHaveText('Scène vide, pour les essais');
  await expect(page.locator('.regle')).toBeAttached();
  expect(erreurs).toEqual([]);
});

test('quand le téléphone bouge, le cerveau bouge, et le réglage « Mouvement » le coupe', async ({ page }, infos) => {
  await ouvrir(page, '/fr/cerveau/');
  await attendre3D(page);
  const activer = page.getByRole('button', { name: 'Incliner pour explorer' });
  if (infos.project.name === 'ordinateur') { await expect(activer).toHaveCount(0); return; }
  const incliner = (gamma: number): Promise<void> => page.evaluate((g) => { dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: 50, gamma: g })); }, gamma);
  const lire = (): Promise<number> => page.evaluate(() => (window as unknown as { neuromiwa: Moteur }).neuromiwa.infos().inclinaison.x);
  await incliner(20);
  expect(await lire()).toBe(0); // rien sans l'accord du visiteur
  const regle = await page.locator('.regle').boundingBox();
  for (const bouton of await page.locator('.commandes button:visible').all()) {
    const b = await bouton.boundingBox();
    expect(regle && b && (regle.y + regle.height <= b.y || b.y + b.height <= regle.y || regle.x + regle.width <= b.x || b.x + b.width <= regle.x), 'la règle ne couvre aucun bouton').toBe(true);
  }
  await activer.click();
  await expect(activer).toHaveCount(0); // une fois activé, plus aucun bouton
  await page.evaluate(() => new Promise((r) => { requestAnimationFrame(() => { requestAnimationFrame(r); }); })); // la page écoute à partir d'ici
  await incliner(0);
  await incliner(20);
  await expect.poll(lire).toBeLessThan(-0.3);
  await page.getByRole('button', { name: 'Réglages' }).click();
  await page.getByRole('radio', { name: 'Réduit' }).check();
  await expect.poll(async () => Math.abs(await lire())).toBeLessThan(0.02);
});
