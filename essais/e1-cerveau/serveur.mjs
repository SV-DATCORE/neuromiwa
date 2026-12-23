// Petit serveur local des essais : lecture seule, limité à un dossier et à cette machine.
// Usage : node serveur.mjs [dossier] [port]   (par défaut : le dossier de l'essai E1, port 4173)
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { pipeline } from 'node:stream';
import { fileURLToPath } from 'node:url';

const RACINE = path.resolve(process.argv[2] ?? path.dirname(fileURLToPath(import.meta.url)));
const PORT = Number(process.argv[3] ?? process.env.PORT ?? 4173);
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.webp': 'image/webp',
  '.wasm': 'application/wasm',
};

const resoudre = (url) => {
  const chemin = decodeURIComponent(new URL(url, 'http://localhost').pathname);
  const fichier = path.join(RACINE, chemin === '/' ? 'index.html' : chemin);
  return fichier.startsWith(RACINE + path.sep) ? fichier : null;
};

createServer(async (req, res) => {
  try {
    const fichier = resoudre(req.url);
    const infos = fichier && (await stat(fichier));
    if (!infos?.isFile()) throw new Error('introuvable');
    res.writeHead(200, {
      'Content-Type': TYPES[path.extname(fichier)] ?? 'application/octet-stream',
      'Content-Length': infos.size,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    pipeline(createReadStream(fichier), res, (erreur) => {
      if (erreur) console.error(`Lecture interrompue ${req.url} (${erreur.message})`);
    });
  } catch (erreur) {
    console.error(`404 ${req.url} (${erreur.message})`);
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Introuvable');
  }
}).listen(PORT, '127.0.0.1', () => console.log(`${path.basename(RACINE)} : http://localhost:${PORT}`));
