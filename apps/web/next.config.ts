import path from 'node:path';
import type { NextConfig } from 'next';

const config: NextConfig = {
  output: 'export', // site entièrement statique, sans serveur à maintenir
  trailingSlash: true,
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ['@neuromiwa/content', '@neuromiwa/engine', '@neuromiwa/scenes', '@neuromiwa/sim', '@neuromiwa/ui'],
  images: { unoptimized: true },
  experimental: { globalNotFound: true }, // page 404 à nous, avec la signature et sans style en ligne
  turbopack: { root: path.join(import.meta.dirname, '../..') },
};
export default config;
