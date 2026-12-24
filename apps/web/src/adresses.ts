// Chaque vue a une adresse à partager : /langue/scène/structure/
export const adresse = (langue: string, scene?: string, point?: string | null): string => `/${[langue, scene, point].filter(Boolean).join('/')}/`;
export const lireScene = (chemin: string, connues: readonly string[], sinon: string): string => {
  const [, scene] = chemin.split('/').filter(Boolean);
  return scene && connues.includes(scene) ? scene : sinon;
};
export const lirePoint = (chemin: string, connus: readonly string[]): string | null => {
  const [, , point] = chemin.split('/').filter(Boolean);
  return point && connus.includes(point) ? point : null;
};
// La même page dans une autre langue.
export const traduire = (chemin: string, langue: string): string => `/${[langue, ...chemin.split('/').filter(Boolean).slice(1)].join('/')}/`;
