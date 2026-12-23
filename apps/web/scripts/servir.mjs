// Petit serveur d'essai du site construit, avec les mêmes en-têtes que l'hébergeur. Visible depuis ce PC seulement.
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { createGzip } from 'node:zlib';
import { CACHE_LONG, ENTETES } from './entetes.mjs';

const RACINE = path.resolve(import.meta.dirname, '../out');
const PORT = Number(process.argv[2] ?? 4180);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
};
const COMPRESSIBLES = new Set(['.html', '.js', '.css', '.json', '.txt', '.svg']); // comme chez un hébergeur ; les modèles et les images le sont déjà
const existe = async (f) => (await stat(f).catch(() => null))?.isFile() ?? false;

const serveur = createServer(async (requete, reponse) => {
  let chemin;
  try { chemin = decodeURIComponent(new URL(requete.url ?? '/', 'http://localhost').pathname); } catch { reponse.writeHead(400).end(); return; }
  const demande = path.join(RACINE, chemin.endsWith('/') ? `${chemin}index.html` : chemin);
  const permis = demande.startsWith(RACINE + path.sep) && await existe(demande);
  const fichier = permis ? demande : path.join(RACINE, '404.html');
  const compresser = COMPRESSIBLES.has(path.extname(fichier)) && /\bgzip\b/.test(requete.headers['accept-encoding'] ?? '');
  reponse.writeHead(permis ? 200 : 404, {
    ...ENTETES,
    'Content-Type': TYPES[path.extname(fichier)] ?? 'application/octet-stream',
    'Cache-Control': permis && /^\/(_next\/static|3d)\//.test(chemin) ? CACHE_LONG : 'no-cache',
    ...(compresser ? { 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' } : {}),
  });
  const lecture = createReadStream(fichier).on('error', () => { reponse.destroy(); });
  (compresser ? lecture.pipe(createGzip()) : lecture).pipe(reponse);
});
serveur.listen(PORT, '127.0.0.1', () => { console.log(`Site : http://localhost:${PORT}`); });
