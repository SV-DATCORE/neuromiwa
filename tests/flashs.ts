// Compte les flashs selon la règle WCAG 2.3.1 : jamais plus de trois par seconde.
export type Couleur = readonly [number, number, number]; // 0 à 255
type Compte = (avant: number, apres: number) => boolean;

const ECART_LUMIERE = 0.1; // un dixième de la lumière maximale
const DEJA_CLAIR = 0.8; // entre deux images très claires, la règle ne compte pas de flash
const ECART_ROUGE = 20;
const PART_ROUGE = 0.8;

const lineaire = (v: number): number => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
export const luminance = ([r, g, b]: Couleur): number => 0.2126 * lineaire(r) + 0.7152 * lineaire(g) + 0.0722 * lineaire(b);
export const rouge = ([r, g, b]: Couleur): { readonly valeur: number; readonly sature: boolean } => {
  const [R, V, B] = [lineaire(r), lineaire(g), lineaire(b)];
  return { valeur: Math.max(0, (R - V - B) * 320), sature: R > 0 && R / (R + V + B) >= PART_ROUGE };
};

// Instants où la valeur a changé de sens après une variation d'au moins « seuil ».
export function changements(valeurs: readonly number[], seuil: number, compte: Compte = () => true): readonly number[] {
  const instants: number[] = [];
  let extreme = 0; // rang de la dernière valeur extrême
  let sens = 0;
  valeurs.forEach((v, i) => {
    const ecart = v - (valeurs[extreme] ?? 0);
    if (sens !== 0 && Math.sign(ecart) === sens) { extreme = i; return; }
    if (Math.abs(ecart) < seuil || !compte(extreme, i)) return;
    sens = Math.sign(ecart);
    extreme = i;
    instants.push(i);
  });
  return instants;
}

// Un flash est une paire de changements opposés. Rend le plus grand nombre de flashs sur une seconde.
export const pireSeconde = (instants: readonly number[], cadence: number): number =>
  Math.max(0, ...instants.map((debut) => Math.floor(instants.filter((i) => i >= debut && i < debut + cadence).length / 2)));

export function flashsLumiere(couleurs: readonly Couleur[], cadence: number): number {
  const l = couleurs.map(luminance);
  return pireSeconde(changements(l, ECART_LUMIERE, (a, b) => Math.min(l[a] ?? 0, l[b] ?? 0) < DEJA_CLAIR), cadence);
}
// Flash rouge : l'une des deux couleurs au moins est un rouge saturé.
export function flashsRouges(couleurs: readonly Couleur[], cadence: number): number {
  const r = couleurs.map(rouge);
  return pireSeconde(changements(r.map((x) => x.valeur), ECART_ROUGE, (a, b) => Boolean(r[a]?.sature || r[b]?.sature)), cadence);
}
