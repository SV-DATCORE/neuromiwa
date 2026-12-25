import { expect, test, type Page } from '@playwright/test';
import type { Moteur } from '@neuromiwa/engine';
import { attendre3D, ouvrir, ouvrirCarte, visite } from './outils';

const infos = (page: Page): Promise<ReturnType<Moteur['infos']>> => page.evaluate(() => (window as unknown as { neuromiwa: Moteur }).neuromiwa.infos());
const statut = (page: Page): ReturnType<Page['getByRole']> => page.getByRole('status');
async function entrerDansLeCerveau(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Entrer dans le cerveau' }).click();
  await expect(statut(page)).toHaveText('Au cœur du cerveau', { timeout: 20_000 });
}
async function regleSansBouton(page: Page): Promise<void> {
  const regle = await page.locator('.regle').boundingBox();
  for (const bouton of await page.locator('.commandes :is(button, a):visible').all()) {
    const b = await bouton.boundingBox();
    expect(regle && b && (regle.y + regle.height <= b.y || b.y + b.height <= regle.y || regle.x + regle.width <= b.x || b.x + b.width <= regle.x), 'la règle ne couvre aucun bouton').toBe(true);
  }
}

// La durée des images ne veut rien dire quand trois navigateurs se partagent la carte graphique : elle n'est jugée que seule (« pnpm fluidite »).
const IMAGE_MAX_MS = 60;
test('du cerveau au neurone sans arrêt visible, puis retour avec le navigateur @fluidite', async ({ page }, projet) => {
  const erreurs = await ouvrir(page, '/fr/cerveau/');
  await attendre3D(page);
  await expect(page.getByRole('link', { name: 'Voir un neurone' })).toHaveCount(0); // on plonge depuis l'intérieur
  await entrerDansLeCerveau(page);
  await regleSansBouton(page);
  await page.waitForTimeout(3500); // le temps de regarder autour de soi : le neurone se prépare
  await page.evaluate(() => {
    const suivi = { pire: 0, images: 0 };
    let avant = performance.now();
    const compter = (t: number): void => { suivi.pire = Math.max(suivi.pire, t - avant); suivi.images += 1; avant = t; requestAnimationFrame(compter); };
    requestAnimationFrame(compter);
    Object.assign(window, { suivi });
  });
  await page.getByRole('link', { name: 'Voir un neurone' }).click();
  await expect(page).toHaveURL(/\/fr\/neurone\/$/);
  await expect(page.locator('.commandes')).toBeFocused(); // le lien a disparu : le clavier reste sur la visite
  await expect(statut(page)).toHaveText('Face à un neurone, dans le cortex', { timeout: 10_000 });
  await page.waitForTimeout(1200);
  const { pire, images } = await page.evaluate(() => (window as unknown as { suivi: { pire: number; images: number } }).suivi);
  console.log(`plongée : ${images} images, la plus longue ${pire.toFixed(0)} ms`);
  if (projet.config.workers === 1) expect(pire).toBeLessThan(IMAGE_MAX_MS);
  await expect(page.locator('.voile')).toHaveCount(0);
  await expect(page).toHaveTitle('Un neurone humain | Neuromiwa');
  await regleSansBouton(page);
  await page.goBack();
  await expect(statut(page)).toHaveText(/cerveau|cortex/i, { timeout: 10_000 });
  await expect.poll(async () => (await infos(page)).scene).toBe('cerveau');
  expect(erreurs).toEqual([]);
});

test('changer d’avis pendant la plongée ramène au cerveau', async ({ page }) => {
  const erreurs = await ouvrir(page, '/fr/cerveau/');
  await attendre3D(page);
  await entrerDansLeCerveau(page);
  await page.getByRole('link', { name: 'Voir un neurone' }).click();
  await page.goBack();
  await expect(page).toHaveURL(/\/fr\/cerveau\/$/);
  await expect.poll(async () => { const i = await infos(page); return [i.scene, i.enPassage]; }, { timeout: 10_000 }).toEqual(['cerveau', false]);
  await expect(page.getByRole('button', { name: /(Entrer dans|Sortir du) (le )?cerveau/ })).toBeVisible();
  await page.getByRole('link', { name: 'Voir un neurone' }).click(); // et l'on peut replonger
  await expect(statut(page)).toHaveText('Face à un neurone, dans le cortex', { timeout: 15_000 });
  expect(erreurs).toEqual([]);
});

test('zoomer encore au plus près fait plonger, dézoomer encore fait remonter', async ({ page }, projet) => {
  test.skip(projet.project.name === 'telephone', 'la molette ; le pincement a son essai de calcul');
  await ouvrir(page, '/fr/cerveau/');
  await attendre3D(page);
  await entrerDansLeCerveau(page);
  await page.mouse.move(640, 380);
  const rouler = async (sens: number, scene: string): Promise<void> => {
    for (let i = 0; i < 60 && !page.url().includes(scene); i += 1) { await page.mouse.wheel(0, 240 * sens); await page.waitForTimeout(60); }
    await expect.poll(async () => (await infos(page)).scene, { timeout: 15_000 }).toBe(scene);
  };
  await rouler(-1, 'neurone');
  await page.waitForTimeout(3000);
  await rouler(1, 'cerveau');
});

test('une entrée ne suffit pas, trois entrées rapprochées déclenchent une impulsion', async ({ page }) => {
  await ouvrir(page, '/fr/neurone/');
  await attendre3D(page);
  const envoyer = page.getByRole('button', { name: 'Envoyer une entrée' });
  await envoyer.click();
  await expect(statut(page)).toHaveText(/Entrée envoyée/);
  await expect(page.locator('.explication')).toContainText('trois suffisent pour franchir le seuil');
  await expect(statut(page)).toHaveText('Face à un neurone, dans le cortex', { timeout: 15_000 }); // rien n'est parti
  await expect(page.locator('.explication')).toBeEmpty();
  for (let i = 0; i < 3; i += 1) { await envoyer.click(); await page.waitForTimeout(500); }
  await expect(statut(page)).toHaveText(/Seuil franchi/, { timeout: 10_000 });
  await expect(page.locator('.explication')).toContainText('Vos entrées se sont additionnées');
});

test('en mouvement réduit, on passe d’une échelle à l’autre et l’impulsion se déclenche', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ouvrir(page, '/fr/neurone/');
  await attendre3D(page);
  for (let i = 0; i < 3; i += 1) { await page.getByRole('button', { name: 'Envoyer une entrée' }).click(); await page.waitForTimeout(400); }
  await expect(statut(page)).toHaveText(/Seuil franchi/, { timeout: 10_000 });
  await page.getByRole('link', { name: 'Remonter au cerveau' }).click();
  await expect.poll(async () => (await infos(page)).scene, { timeout: 30_000 }).toBe('cerveau');
  await expect(page).toHaveURL(/\/fr\/cerveau\/$/);
});

test('toucher le corps cellulaire ouvre sa carte ; une adresse partagée ouvre la sienne', async ({ page }) => {
  await ouvrir(page, '/fr/neurone/');
  await attendre3D(page);
  await page.waitForTimeout(300);
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  await page.mouse.click(width / 2, height / 2);
  await expect(page).toHaveURL(/\/fr\/neurone\/corps-cellulaire\/$/);
  await ouvrirCarte(page, 'corps-cellulaire');
  await expect(page.locator('.carte h2')).toHaveText('Corps cellulaire');
  await ouvrir(page, '/en/neurone/axone/');
  await ouvrirCarte(page, 'axone');
  await expect(page.getByRole('heading', { name: 'Axon' })).toBeVisible();
  await expect(page.getByText('23.9 mm of total length in this neuron')).toBeVisible();
  await page.getByText('Learn more').click();
  await expect(page.locator('details[open] .sources a').first()).toHaveAttribute('href', /^https:/);
});

test('le miroir ouvert suit le visiteur d’une échelle à l’autre', async ({ page }) => {
  await ouvrir(page, '/fr/neurone/#miroir');
  await attendre3D(page);
  await ouvrirCarte(page, 'neurone');
  await expect(page.locator('.comparaison')).toContainText('Neurone artificiel');
  await page.getByRole('button', { name: /Autre comparaison/ }).click();
  await expect(page.locator('.comparaison')).toContainText('Valeur d’activation');
  await page.evaluate(() => { document.querySelector<HTMLAnchorElement>('a.bouton[href="/fr/cerveau/"]')?.click(); }); // sur téléphone, la comparaison couvre les boutons
  await expect(page).toHaveURL(/\/fr\/cerveau\/#miroir$/);
  await expect.poll(async () => { const i = await infos(page); return [i.scene, i.part < 1]; }, { timeout: 30_000 }).toEqual(['cerveau', true]);
});

test('sans 3D ou sans script, on va quand même d’une échelle à l’autre', async ({ page, browser }) => {
  await ouvrir(page, '/fr/cerveau/');
  await page.getByRole('button', { name: 'Réglages' }).click();
  await page.getByRole('radio', { name: 'Texte seul' }).check();
  const fichiers: string[] = [];
  page.on('request', (r) => { fichiers.push(r.url()); });
  await page.getByRole('button', { name: 'Fermer', exact: true }).click();
  await page.getByRole('link', { name: 'Voir un neurone' }).click();
  await expect(page.getByRole('heading', { name: 'Un neurone humain' })).toBeVisible();
  await page.getByRole('button', { name: 'Structures' }).click();
  await page.getByRole('link', { name: 'Gaine de myéline' }).click();
  await ouvrirCarte(page, 'gaine');
  await expect(page.getByText('Cette enveloppe isolante')).toBeVisible();
  expect(fichiers.filter((f) => /\.glb/.test(f))).toEqual([]);
  const contexte = await browser.newContext({ javaScriptEnabled: false });
  const nue = await contexte.newPage();
  await nue.goto(`${new URL(page.url()).origin}/fr/neurone/`);
  await nue.getByRole('link', { name: 'Dendrites', exact: true }).click();
  await expect(nue.getByRole('heading', { name: 'Dendrites' })).toBeVisible();
  await nue.getByRole('link', { name: 'Remonter au cerveau' }).click();
  await expect(nue.getByRole('heading', { name: 'Le cerveau entier' })).toBeVisible();
  await contexte.close();
});

test('si le neurone ne se charge pas, la page le dit et permet de réessayer', async ({ page }) => {
  let demandes = 0;
  await page.route('**/neurone-*.glb', (r) => { demandes += 1; return r.abort(); });
  await page.goto('/fr/cerveau/');
  await attendre3D(page);
  await entrerDansLeCerveau(page);
  await expect.poll(() => demandes, { timeout: 15_000 }).toBe(3); // la préparation échoue en silence, après trois tentatives
  await expect(visite(page)).toHaveAttribute('data-phase', 'prete');
  await page.waitForTimeout(1500);
  expect(demandes, 'une échelle qui manque n’est pas redemandée sans fin').toBe(3);
  await page.getByRole('link', { name: 'Voir un neurone' }).click();
  await expect(statut(page)).toHaveText(/n’a pas pu se charger/, { timeout: 15_000 }); // on reste dans le cerveau, et on le dit
  await expect(page).toHaveURL(/\/fr\/cerveau\/$/);
  await expect(visite(page)).toHaveAttribute('data-phase', 'prete');
  await expect.poll(async () => { const i = await infos(page); return [i.scene, i.enPassage]; }).toEqual(['cerveau', false]);
  await page.unroute('**/neurone-*.glb');
  await page.getByRole('link', { name: 'Voir un neurone' }).click();
  await expect(statut(page)).toHaveText('Face à un neurone, dans le cortex', { timeout: 20_000 });
});

test('poids : la page du neurone tient dans le budget', async ({ page }, projet) => {
  let octets = 0;
  page.on('response', (r) => { void r.request().sizes().then((t) => { octets += t.responseBodySize; }).catch(() => undefined); });
  await page.goto('/fr/neurone/');
  await attendre3D(page);
  await page.waitForLoadState('networkidle');
  console.log(`${projet.project.name} : neurone ${(octets / 1e6).toFixed(2)} Mo transférés`);
  expect(octets).toBeLessThanOrEqual(projet.project.name === 'telephone' ? 3e6 : 6e6);
});
