// Copie les fichiers 3D publiés dans le site, après contrôle de leur empreinte et de leur statut dans le manifeste.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const RACINE = path.resolve(import.meta.dirname, '../../..');
const DOSSIER = 'cerveau-v2'; // change à chaque nouvelle version du modèle : les visiteurs ne gardent jamais un ancien fichier
const PUBLIES = ['neuromiwa-cerveau-v2-300k', 'neuromiwa-cerveau-v2-150k', 'neuromiwa-proximite', 'decor-cavite-4k', 'decor-cavite-2k', 'decor-tissu-4k', 'decor-tissu-2k', 'affiche-cerveau', 'affiche-cerveau-etroite',
  'decor-machine-4k', 'decor-machine-2k', 'affiche-machine', 'affiche-machine-etroite', 'affiche-silhouette', 'affiche-silhouette-etroite', 'affiche-reseau', 'entree-tete', 'affiche-tete', 'affiche-tete-etroite'];

const { assets } = JSON.parse(await readFile(path.join(RACINE, 'assets/manifest.json'), 'utf8'));
const sortie = path.join(RACINE, 'apps/web/public/3d', DOSSIER);
await mkdir(sortie, { recursive: true });
const tailles = await Promise.all(PUBLIES.map(async (id) => {
  const fiche = assets.find((a) => a.id === id);
  if (!fiche) throw new Error(`Absent du manifeste : ${id}`);
  if (/jamais publi/i.test(fiche.statut ?? '')) throw new Error(`Interdit de publication : ${id}`);
  const contenu = await readFile(path.join(RACINE, fiche.fichier));
  if (createHash('sha256').update(contenu).digest('hex') !== fiche.sha256) throw new Error(`Empreinte différente du manifeste : ${fiche.fichier}`);
  await writeFile(path.join(sortie, path.basename(fiche.fichier)), contenu);
  return contenu.length;
}));
console.log(`${tailles.length} fichiers 3D contrôlés et copiés, ${(tailles.reduce((a, b) => a + b, 0) / 1e6).toFixed(1)} Mo`);
