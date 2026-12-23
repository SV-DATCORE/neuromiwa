import type { Langue } from '@neuromiwa/content';

// Le créole haïtien écrit les nombres comme le français ; les navigateurs ne connaissent pas tous « ht ».
const FORMATS: Readonly<Record<Langue, string>> = { fr: 'fr', ht: 'fr', en: 'en' };
export const nombre = (langue: Langue, valeur: number, decimales = 0): string =>
  new Intl.NumberFormat(FORMATS[langue], { minimumFractionDigits: decimales, maximumFractionDigits: Math.max(decimales, 1) }).format(valeur);
