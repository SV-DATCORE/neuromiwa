import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { Moteur } from '@neuromiwa/engine';
import { attendre3D, ouvrir, ouvrirCarte } from './outils';

// Sur téléphone, une carte cachait la moitié de l'écran : elle attend derrière une icône d'information posée sur son élément.
const cartes = (page: Page): ReturnType<Page['locator']> => page.locator('.carte, .comparaison');
const icones = (page: Page): ReturnType<Page['locator']> => page.locator('.repere:visible');

interface Boite { readonly gauche: number; readonly droite: number; readonly haut: number; readonly bas: number }
interface Pose { readonly nom: string; readonly face: string; readonly icone: Boite; readonly texte: Boite; readonly touchable: boolean }
interface Mesure { readonly poses: readonly Pose[]; readonly ligne: number; readonly obstacles: readonly Boite[]; readonly largeur: number }
// Tout est lu dans la même image : le modèle tourne, les icônes bougent avec lui.
const mesurer = (page: Page): Promise<Mesure> => page.evaluate(() => {
  const boite = (e: Element): Boite => { const r = e.getBoundingClientRect(); return { gauche: r.left, droite: r.right, haut: r.top, bas: r.bottom }; };
  const tous = (choix: string): Element[] => [...document.querySelectorAll(choix)].filter((e) => getComputedStyle(e).visibility === 'visible' && e.getBoundingClientRect().height > 0);
  return {
    largeur: innerWidth,
    ligne: document.querySelector('.miroir-ligne')?.getBoundingClientRect().left ?? 0,
    obstacles: tous('.commandes button, .commandes a.bouton, .regle, .outils button, .miroir-nom').map(boite),
    poses: tous('.repere').map((e) => {
      const [svg, nom] = [e.querySelector('svg'), e.querySelector('.repere-nom')];
      if (!svg || !nom) throw new Error('Icône incomplète');
      const icone = boite(svg);
      const dessus = document.elementFromPoint((icone.gauche + icone.droite) / 2, (icone.haut + icone.bas) / 2);
      return { nom: nom.textContent, face: (e as HTMLElement).dataset.face ?? '', icone, texte: boite(nom), touchable: dessus !== null && e.contains(dessus) };
    }),
  };
});
const azimut = (page: Page): Promise<number> => page.evaluate(() => (window as unknown as { neuromiwa: Moteur }).neuromiwa.infos().azimut);
const centre = async (page: Page, choix: string): Promise<{ x: number; y: number }> => {
  const b = await page.locator(`${choix} svg`).boundingBox();
  if (!b) throw new Error(`Icône absente : ${choix}`);
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
// De vrais doigts, un ou deux, qui glissent d'un point à l'autre.
async function glisser(page: Page, doigts: readonly { readonly de: { x: number; y: number }; readonly a: { x: number; y: number } }[]): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const points = (part: number): { x: number; y: number; id: number }[] => doigts.map(({ de, a }, id) => ({ x: de.x + (a.x - de.x) * part, y: de.y + (a.y - de.y) * part, id }));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points(0) });
  for (let i = 1; i <= 12; i += 1) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points(i / 12) }); await page.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
const seTouchent = (a: Boite, b: Boite): boolean => a.gauche < b.droite - 0.5 && b.gauche < a.droite - 0.5 && a.haut < b.bas - 0.5 && b.haut < a.bas - 0.5;

test.describe('sur téléphone', () => {
  test.skip(({ isMobile }) => !isMobile, 'sur grand écran, les cartes tiennent à côté de la scène');

  for (const [chemin, nombre] of [['/fr/cerveau/', 8], ['/ht/cerveau/', 8], ['/en/cerveau/', 8], ['/fr/neurone/', 4], ['/ht/neurone/', 4], ['/en/neurone/', 4]] as const) {
    test(`miroir ouvert, aucune carte : une icône lisible sur chaque élément, des deux côtés (${chemin})`, async ({ page }) => {
      const erreurs = await ouvrir(page, `${chemin}#miroir`);
      await attendre3D(page);
      await expect(icones(page)).toHaveCount(nombre);
      await expect(cartes(page)).toHaveCount(0);
      await page.waitForTimeout(800); // les icônes finissent de paraître
      const { poses, ligne, obstacles, largeur } = await mesurer(page);
      for (const { nom, face, icone, texte, touchable } of poses) {
        expect(touchable, `${nom} : rien ne couvre l’icône`).toBe(true);
        for (const b of [icone, texte]) {
          expect(b.gauche, `${nom} : dans l’écran et de son côté`).toBeGreaterThanOrEqual(face === 'machine' ? ligne : 0);
          expect(b.droite, `${nom} : dans l’écran et de son côté`).toBeLessThanOrEqual(face === 'machine' ? largeur : ligne);
          for (const obstacle of obstacles) expect(seTouchent(b, obstacle), `${nom} : ne couvre ni bouton ni règle`).toBe(false);
        }
        for (const autre of poses) if (autre.nom !== nom || autre.face !== face) expect(seTouchent(texte, autre.icone) || seTouchent(texte, autre.texte) || seTouchent(icone, autre.icone), `${nom} et ${autre.nom} ne se touchent pas`).toBe(false);
      }
      expect(erreurs).toEqual([]);
    });
  }

  test('une icône ouvre la carte de son élément ; la fermer rend l’écran, et le clavier revient à l’icône', async ({ page }) => {
    await ouvrir(page, '/fr/cerveau/#miroir');
    await attendre3D(page);
    await ouvrirCarte(page, 'dopamine', 'machine');
    await expect(page.locator('.comparaison h2')).toHaveText('Dopamine / Erreur de prédiction');
    await expect(icones(page)).toHaveCount(0);
    await page.waitForTimeout(400);
    expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => v.id)).toEqual([]);
    await page.getByRole('button', { name: 'Fermer la carte' }).click();
    await expect(cartes(page)).toHaveCount(0);
    await expect(page).toHaveURL(/\/fr\/cerveau\/#miroir$/); // le miroir reste ouvert
    await expect(page.locator('.repere[data-id="dopamine"][data-face="cerveau"]')).toBeFocused();
    await expect(page.getByRole('button', { name: 'Informations : Attention', exact: true })).toBeVisible();
  });

  test('une structure choisie ou partagée montre son icône, jamais sa carte d’office', async ({ page }) => {
    await ouvrir(page, '/fr/cerveau/hippocampe-gauche/');
    await attendre3D(page);
    await expect(page.getByRole('button', { name: 'Informations : Hippocampe gauche' })).toBeVisible();
    await expect(cartes(page)).toHaveCount(0);
    await ouvrirCarte(page, 'hippocampe-gauche');
    await expect(page.locator('.carte h2')).toBeFocused();
    await page.getByRole('button', { name: 'Fermer la carte' }).click();
    await expect(page).toHaveURL(/hippocampe-gauche\/$/); // elle reste choisie
    await expect(page.locator('.repere')).toBeFocused();
    await page.getByRole('button', { name: 'Structures' }).click();
    await page.getByRole('link', { name: 'Thalamus droit' }).click();
    await expect(page.getByRole('button', { name: 'Informations : Thalamus droit' })).toBeVisible();
    await expect(cartes(page)).toHaveCount(0);
  });

  test('miroir ouvert sur une structure : l’icône du côté machine mène à ce qu’en dit l’IA', async ({ page }) => {
    await ouvrir(page, '/fr/cerveau/hippocampe-gauche/#miroir');
    await attendre3D(page);
    await expect(icones(page)).toHaveCount(2);
    await ouvrirCarte(page, 'hippocampe-gauche', 'machine');
    await expect(page.locator('details[open] .verdict')).toBeVisible();
  });

  test('l’icône est posée sur son élément : elle suit le modèle quand la vue change', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' }); // aucune rotation : seule la vue compte
    await ouvrir(page, '/fr/cerveau/hippocampe-gauche/');
    await attendre3D(page);
    const hauteur = async (vue: string): Promise<number> => {
      await page.getByRole('button', { name: vue, exact: true }).click();
      await page.waitForTimeout(500);
      return (await centre(page, '.repere')).y;
    };
    const [dessus, avant] = [await hauteur('Dessus'), await hauteur('Avant')];
    expect(avant - dessus).toBeGreaterThan(8); // posée au pied de la structure : de face, il est plus bas que son centre ; de dessus, il est derrière lui
  });

  test('un glissement ou un pincement commencé sur une icône fait bouger le modèle, sans ouvrir de carte', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await ouvrir(page, '/fr/cerveau/#miroir');
    await attendre3D(page);
    await expect(icones(page)).toHaveCount(8);
    const [neurone, reseau] = [await centre(page, '.repere[data-id="neurone"][data-face="cerveau"]'), await centre(page, '.repere[data-id="neurone"][data-face="machine"]')];
    const debut = await azimut(page);
    await glisser(page, [{ de: neurone, a: { x: neurone.x + 80, y: neurone.y } }]);
    await expect.poll(async () => Math.abs(await azimut(page) - debut)).toBeGreaterThan(0.2);
    const echelle = (): Promise<number> => page.locator('.regle').evaluate((e) => parseFloat((e.lastElementChild?.textContent ?? '').replace(',', '.')) / (e.querySelector('svg')?.getBoundingClientRect().width ?? 1)); // centimètres par point d’écran
    const large = await echelle();
    await glisser(page, [{ de: neurone, a: { x: neurone.x - 60, y: neurone.y } }, { de: reseau, a: { x: reseau.x + 60, y: reseau.y } }]);
    await expect.poll(async () => await echelle() / large).toBeLessThan(0.9); // le modèle a grossi : un point d'écran vaut moins de centimètres
    await expect(cartes(page)).toHaveCount(0);
    const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
    await page.touchscreen.tap(width * 0.38, height * 0.45); // les deux doigts sont bien levés : un appui choisit encore
    await expect(page).toHaveURL(/hemisphere-[a-z]+\/#miroir$/);
  });

  test('miroir poussé au bord : le clavier revient à l’icône qui se voit', async ({ page }) => {
    await page.addInitScript(() => { localStorage.setItem('neuromiwa.preferences', JSON.stringify({ image: 'texte', entreeVue: true })); });
    await ouvrir(page, '/fr/cerveau/#miroir');
    await expect(icones(page)).toHaveCount(8);
    await page.getByRole('slider', { name: 'Déplacer le miroir' }).focus();
    await page.keyboard.press('Home');
    await expect(icones(page)).toHaveCount(4); // plus que la machine
    await ouvrirCarte(page, 'synapse', 'machine');
    await expect(page.locator('.comparaison h2')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('.repere[data-id="synapse"][data-face="machine"]')).toBeFocused();
  });

  test('téléphone couché ou petit : au moins une paire d’icônes, et toujours aucune carte', async ({ page }) => {
    await page.addInitScript(() => { localStorage.setItem('neuromiwa.preferences', JSON.stringify({ image: 'texte', entreeVue: true })); });
    await ouvrir(page, '/fr/cerveau/#miroir');
    for (const taille of [{ width: 780, height: 360 }, { width: 360, height: 553 }]) {
      await page.setViewportSize(taille);
      await expect(cartes(page)).toHaveCount(0);
      await expect.poll(async () => { const n = await icones(page).count(); return n >= 2 && n % 2 === 0; }).toBe(true);
    }
  });
});

test('sur grand écran, rien ne change : la carte s’ouvre d’elle-même, sans icône', async ({ page, isMobile }) => {
  test.skip(isMobile, 'voir les essais du téléphone');
  await ouvrir(page, '/fr/cerveau/#miroir');
  await expect(page.locator('.comparaison')).toBeVisible();
  await ouvrir(page, '/fr/cerveau/hippocampe-gauche/');
  await expect(page.locator('.carte')).toBeVisible();
  await expect(page.locator('.repere')).toHaveCount(0);
});
