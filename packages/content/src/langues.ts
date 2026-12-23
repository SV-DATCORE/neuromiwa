export const LANGUES = ['fr', 'ht', 'en'] as const; // le français fait référence
export type Langue = (typeof LANGUES)[number];
