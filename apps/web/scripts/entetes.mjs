// En-têtes de sécurité, communs au serveur d'essai et à l'hébergeur (fichier _headers).
import { createHash } from 'node:crypto';

export const ENTETES = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), accelerometer=(self), gyroscope=(self), magnetometer=(self)',
  'Content-Security-Policy': "frame-ancestors 'self'",
  'Strict-Transport-Security': 'max-age=31536000',
};
export const CACHE_LONG = 'public, max-age=31536000, immutable';

const SCRIPT_EN_LIGNE = /<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g;

// Politique d'une page : aucun script tiers, et seuls les scripts écrits à la construction, reconnus par leur empreinte.
export function politique(html) {
  const empreintes = [...html.matchAll(SCRIPT_EN_LIGNE)].map(([, code]) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`);
  return [
    "default-src 'none'",
    `script-src 'self' 'wasm-unsafe-eval' ${[...new Set(empreintes)].join(' ')}`.trim(), // WebAssembly : décodeur des modèles 3D
    "style-src 'self'", "img-src 'self' data: blob:", "font-src 'self'", "connect-src 'self' data: blob:", "worker-src 'self' blob:", "manifest-src 'self'",
    "base-uri 'none'", "form-action 'none'",
  ].join('; ');
}

export function proteger(html) {
  if (html.includes('http-equiv="Content-Security-Policy"')) throw new Error('Page déjà protégée');
  if (!html.includes('<head>')) throw new Error('Page sans en-tête HTML');
  return html.replace('<head>', () => `<head><meta http-equiv="Content-Security-Policy" content="${politique(html)}"/>`);
}
