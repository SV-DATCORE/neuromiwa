// Refait les deux images fixes de la tête (assets/affiches/tete*.webp) depuis le site construit, puis les inscrit au manifeste.
// Lancer depuis la racine, après la construction du site : node pipeline/entree/affiches.mjs
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '@playwright/test';

const RACINE = path.resolve(import.meta.dirname, '../..');
const PORT = 4197;
const IMAGES = [['affiche-tete', 'tete.webp', 1280, 800, 1], ['affiche-tete-etroite', 'tete-etroite.webp', 384, 832, 2]];

async function photographier(navigateur, [, , width, height, finesse]) {
  const page = await navigateur.newPage({ viewport: { width, height }, deviceScaleFactor: finesse });
  await page.goto(`http://localhost:${PORT}/fr/cerveau/?webgl=1&finesse=${finesse}`);
  await page.locator('.visite[data-moteur="true"]').waitFor({ timeout: 40_000 });
  const donnees = await page.evaluate(() => {
    const { neuromiwa } = window;
    neuromiwa.figer(0);
    return neuromiwa.toile.toDataURL('image/webp', 0.82);
  });
  await page.close();
  return Buffer.from(donnees.split(',')[1], 'base64');
}

const serveur = spawn(process.execPath, [path.join(RACINE, 'apps/web/scripts/servir.mjs'), String(PORT)], { stdio: 'ignore' });
try {
  await new Promise((r) => { setTimeout(r, 800); });
  const navigateur = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  const fiches = [];
  for (const image of IMAGES) {
    const contenu = await photographier(navigateur, image);
    const fichier = `assets/affiches/${image[1]}`;
    await writeFile(path.join(RACINE, fichier), contenu);
    fiches.push({
      id: image[0], fichier, derive_de: 'entree-tete', octets: contenu.length, sha256: createHash('sha256').update(contenu).digest('hex'), licence: 'SV DATCORE', etiquette_fidelite: 'Schematique',
      modifications: ['première image de l’entrée, sans interface'], statut: 'affichée avant la 3D de l’entrée',
    });
  }
  await navigateur.close();
  const adresse = path.join(RACINE, 'assets/manifest.json');
  const manifeste = JSON.parse(await readFile(adresse, 'utf8'));
  const autres = manifeste.assets.filter((a) => !fiches.some((f) => f.id === a.id));
  await writeFile(adresse, `${JSON.stringify({ ...manifeste, assets: [...autres, ...fiches] }, null, 2)}\n`);
  console.log(fiches.map((f) => `${f.fichier} : ${f.octets} octets`).join('\n'));
} finally { serveur.kill(); }
