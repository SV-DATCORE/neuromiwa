import { expect, test } from '@playwright/test';
import type { Moteur, Vue } from '@neuromiwa/engine';
import { flashsLumiere, flashsRouges, luminance, type Couleur } from '../flashs';
import { attendre3D, ouvrir } from './outils';

const CADENCE = 24;
const CASES = 160;
// D'où l'on part, ce que fait le visiteur (« # » : choisir une structure, « > » : changer d'échelle, « + » : envoyer des entrées sans arrêt), puis le temps à mesurer en secondes.
const TRAJETS: readonly (readonly [string, string, number])[] = [
  ['depart', 'depart', 3], ['depart', 'entree', 7], ['entree', 'depart', 4.5], ['entree', '#cervelet-droit', 2], ['entree', '#hippocampe-gauche', 2],
  ['depart', 'dessus', 2], ['dessus', 'dessous', 2], ['droite', 'gauche', 2], ['depart', '#hippocampe-gauche', 2],
  ['#hippocampe-gauche', '#thalamus-droit', 2], ['#thalamus-droit', 'entree', 6], ['#hemisphere-gauche', '#', 2],
  ['miroir', 'miroir', 3], ['miroir', 'entree', 7], ['entree', '>neurone', 7],
];
const TRAJETS_NEURONE: typeof TRAJETS = [['depart', 'depart', 17], ['depart', '+', 9], ['#corps-cellulaire', '+', 9], ['depart', '#axone', 3], ['miroir', 'miroir', 7]];
// Le retour se mesure juste après la plongée : le cerveau est encore en mémoire, comme chez un visiteur.
const RETOUR: typeof TRAJETS = [['>neurone', '>cerveau', 6]];

// Rejoue un déplacement à des instants exacts et relève la couleur moyenne de chaque case de l'écran (16 × 10).
// La moyenne porte sur tous les points de la case : réduire l'image d'un seul coup n'en garderait que quelques-uns,
// et une fibre très fine passerait pour un flash.
// « attente » : secondes passées devant la tête qui tourne avant le clic sur « Entrer ».
async function relever([avant, action, images, cadence, attente = 0]: [string, string, number, number, number?]): Promise<number[][]> {
  const moteur = (window as unknown as { neuromiwa: Moteur }).neuromiwa;
  if (avant === 'miroir') moteur.couper(0.5); else moteur.couper(1);
  const aller = (nom: string): void => { const ou = nom === 'miroir' || nom === '+' ? 'depart' : nom; if (ou.startsWith('>')) moteur.aller(ou.slice(1)); else if (ou.startsWith('#')) moteur.choisir(ou.slice(1) || null); else { moteur.choisir(null); moteur.regarder(ou as Vue); } };
  const [largeur, hauteur, cote] = [640, 400, 40];
  const copie = Object.assign(document.createElement('canvas'), { width: largeur, height: hauteur }).getContext('2d', { willReadFrequently: true });
  if (!copie) throw new Error('Mesure impossible');
  const lumieres = Float64Array.from({ length: 256 }, (_, v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  const coder = (l: number): number => 255 * (l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055);
  const mesurer = (): number[] => {
    copie.drawImage(moteur.toile, 0, 0, largeur, hauteur);
    const { data } = copie.getImageData(0, 0, largeur, hauteur);
    const sommes = new Float64Array(16 * 10 * 4);
    for (let i = 0; i < data.length; i += 4) {
      const n = i / 4;
      const place = (Math.floor(Math.floor(n / largeur) / cote) * 16 + Math.floor((n % largeur) / cote)) * 4;
      for (let k = 0; k < 3; k += 1) sommes[place + k] = (sommes[place + k] ?? 0) + (lumieres[data[i + k] ?? 0] ?? 0);
    }
    return Array.from(sommes, (s) => coder(s / cote ** 2));
  };
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  moteur.calmer(true); // le point de départ est atteint d'un coup
  aller(avant);
  moteur.calmer(calme);
  moteur.figer(0);
  if (action !== avant && action !== '+') aller(action);
  const releves: number[][] = [];
  for (let i = 0; i < images; i += 1) {
    const t = i / cadence;
    if (action === '+' && i % 6 === 0) moteur.agir(); // quatre appuis par seconde
    moteur.figer(Math.max(0, t - attente), Math.min(t, attente));
    releves.push(mesurer());
    if (i % 8 === 0) await new Promise((r) => setTimeout(r));
  }
  return releves;
}

const versCases = (releves: number[][]): Couleur[][] => Array.from({ length: CASES }, (_, c) => releves.map((r): Couleur => [r[c * 4] ?? 0, r[c * 4 + 1] ?? 0, r[c * 4 + 2] ?? 0]));

// L'appareil de mesure lui-même : il doit voir un vrai clignotement, et ne pas se tromper sur un trait très fin.
for (const [nom, largeur, dangereux] of [['un clignotement franc est repéré', 200, true], ['un trait très fin qui bouge n’en est pas un', 3, false]] as const) {
  test(`mesure des flashs : ${nom}`, async ({ page }, infos) => {
    test.skip(infos.project.name === 'telephone', 'même mesure que sur ordinateur');
    await page.goto('/fr/');
    await page.evaluate((l) => {
      const toile = Object.assign(document.createElement('canvas'), { width: 1280, height: 800 });
      const dessin = toile.getContext('2d');
      const figer = (t: number): void => {
        if (!dessin) return;
        dessin.fillStyle = '#300';
        dessin.fillRect(0, 0, 1280, 800);
        dessin.fillStyle = '#fff';
        if (Math.floor(t * 12) % 2) dessin.fillRect(400, 0, l, 800); // six fois par seconde
      };
      const rien = (): void => undefined;
      Object.assign(window, { neuromiwa: { toile, figer, choisir: rien, regarder: rien, calmer: rien, couper: rien } });
    }, largeur);
    const releves = await page.evaluate(relever, ['depart', 'depart', CADENCE * 2, CADENCE] as [string, string, number, number]);
    const pire = Math.max(...versCases(releves).map((c) => flashsLumiere(c, CADENCE)));
    if (dangereux) expect(pire).toBeGreaterThan(3); else expect(pire).toBe(0);
  });
}

const LOTS = [0, 1, 2].flatMap((reste) => ([['cerveau', TRAJETS], ['neurone', TRAJETS_NEURONE]] as const).map(([scene, trajets]) => ({ scene, reste, trajets: [...trajets.filter((_, i) => i % 3 === reste), ...(scene === 'cerveau' && reste === (TRAJETS.length - 1) % 3 ? RETOUR : [])] })));
for (const { scene, reste, trajets } of LOTS) {
  test(`jamais plus de trois flashs par seconde, sur les vues fixes et les déplacements : ${scene} (${reste + 1}/3)`, async ({ page }, infos) => {
    test.skip(infos.project.name === 'telephone', 'même animation que sur ordinateur');
    test.setTimeout(90_000);
    await ouvrir(page, `/fr/${scene}/?webgl=1`);
    await attendre3D(page);
    for (const [avant, action, secondes] of trajets) {
      const releves = await page.evaluate(relever, [avant, action, Math.ceil(secondes * CADENCE), CADENCE] as [string, string, number, number]);
      const cases = versCases(releves);
      const lumiere = cases.map((c) => flashsLumiere(c, CADENCE));
      const rouge = Math.max(...cases.map((c) => flashsRouges(c, CADENCE)));
      const fin = await page.evaluate(() => (window as unknown as { neuromiwa: Moteur }).neuromiwa.infos().scene);
      console.log(`${scene}, ${avant} > ${action} : lumière ${Math.max(...lumiere)}, rouge ${rouge}, cases au-dessus de trois ${lumiere.filter((n) => n > 3).length}, fin ${fin}`);
      expect(Math.max(...cases.flat().map(luminance)), `${avant} > ${action} : image vide`).toBeGreaterThan(0.01);
      expect(cases.some((c) => new Set(c.map((x) => x.join())).size > 5), `${avant} > ${action} : rien ne bouge`).toBe(true);
      if (action.startsWith('>')) expect(`>${fin}`, 'le passage a eu lieu pendant la mesure').toBe(action);
      expect.soft(Math.max(...lumiere), `${avant} > ${action} : flashs de lumière`).toBeLessThanOrEqual(3);
      expect.soft(rouge, `${avant} > ${action} : flashs rouges`).toBeLessThanOrEqual(3);
    }
  });
}

test.describe('à la première visite', () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test('jamais plus de trois flashs par seconde pendant l’entrée, de la peau au cortex', async ({ page }, infos) => {
    test.skip(infos.project.name === 'telephone', 'même animation que sur ordinateur');
    test.setTimeout(90_000);
    await ouvrir(page, '/fr/cerveau/?webgl=1');
    await attendre3D(page); // le cerveau est chargé, l'entrée attend encore
    await expect(page.locator('.visite')).toHaveAttribute('data-traversee', 'avant');
    const releves = await page.evaluate(relever, ['depart', 'depart', 22 * CADENCE, CADENCE] as [string, string, number, number]);
    const cases = versCases(releves);
    const [lumiere, rouge] = [Math.max(...cases.map((c) => flashsLumiere(c, CADENCE))), Math.max(...cases.map((c) => flashsRouges(c, CADENCE)))];
    console.log(`entrée : lumière ${lumiere}, rouge ${rouge}`);
    expect(cases.every((c) => new Set(c.map((x) => x.join())).size > 5), 'rien ne bouge').toBe(true);
    expect.soft(lumiere).toBeLessThanOrEqual(3);
    expect.soft(rouge).toBeLessThanOrEqual(3);
  });
  test('jamais plus de trois flashs par seconde quand la tête tourne, puis finit son tour après le clic', async ({ page }, infos) => {
    test.skip(infos.project.name === 'telephone', 'même animation que sur ordinateur');
    test.setTimeout(90_000);
    await ouvrir(page, '/fr/cerveau/?webgl=1');
    await attendre3D(page);
    const attente = 12.2; // de dos : c'est là que le retour est le plus rapide
    const releves = await page.evaluate(relever, ['depart', 'depart', (attente + 5) * CADENCE, CADENCE, attente] as [string, string, number, number, number]);
    const cases = versCases(releves);
    const [lumiere, rouge] = [Math.max(...cases.map((c) => flashsLumiere(c, CADENCE))), Math.max(...cases.map((c) => flashsRouges(c, CADENCE)))];
    console.log(`tête qui tourne : lumière ${lumiere}, rouge ${rouge}`);
    expect(cases.filter((c) => new Set(c.map((x) => x.join())).size > 5).length, 'rien ne bouge').toBeGreaterThan(CASES / 3);
    expect.soft(lumiere).toBeLessThanOrEqual(3);
    expect.soft(rouge).toBeLessThanOrEqual(3);
  });
});

for (const scene of ['cerveau', 'neurone']) test(`mouvement réduit : plus rien ne bouge seul (${scene})`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ouvrir(page, `/fr/${scene}/?webgl=1`);
  await attendre3D(page);
  const releves = await page.evaluate(relever, ['depart', 'depart', 12, 4] as [string, string, number, number]);
  const ecart = Math.max(...releves.flatMap((r) => r.map((v, i) => Math.abs(v - (releves[0]?.[i] ?? 0)))));
  expect(ecart).toBeLessThanOrEqual(2);
});
