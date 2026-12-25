import { describe, expect, it } from 'vitest';
import { auRepos, avancer, AXONE_DU_CALMAR, creerNeurone, REPOS_MV, vitesseImpulsion } from './index';

// Rejoue une suite d'entrées et rend le nombre d'impulsions et la tension la plus haute.
function jouer(instants: readonly number[], duree = 12): { impulsions: number; pic: number; creux: number } {
  const neurone = creerNeurone();
  instants.forEach((instant) => { neurone.recevoir({ instant }); });
  const releve = Array.from({ length: duree * 50 }, (_, i) => { neurone.avancerJusqua(i / 50); return neurone.tension(); });
  return { impulsions: neurone.impulsions(), pic: Math.max(...releve), creux: Math.min(...releve) };
}

describe('la membrane', () => {
  it('au repos, elle reste au repos', () => {
    let etat = auRepos();
    for (let i = 0; i < 5000; i += 1) etat = avancer(etat, 0, 0.01, 18.5);
    expect(Math.abs(etat.v - REPOS_MV)).toBeLessThan(0.2);
  });
  it('les formules passent par leurs points délicats sans division par zéro', () => {
    for (const v of [-40, -55]) expect(Object.values(auRepos(v)).every(Number.isFinite)).toBe(true);
  });
  it('un pas ne modifie pas l’état reçu', () => {
    const etat = Object.freeze(auRepos());
    expect(avancer(etat, 10, 0.01, 6.3)).not.toBe(etat);
  });
});

describe('le neurone', () => {
  it('une ou deux entrées ne suffisent pas, trois rapprochées déclenchent une seule impulsion', () => {
    expect([[1], [1, 1.5], [1, 1.5, 2]].map((e) => jouer(e).impulsions)).toEqual([0, 0, 1]);
  });
  it('la largeur de l’impulsion reste proche d’une milliseconde', () => {
    const neurone = creerNeurone();
    [1, 1.5, 2].forEach((instant) => { neurone.recevoir({ instant }); });
    const hautes = Array.from({ length: 1000 }, (_, i) => { neurone.avancerJusqua(i / 100); return neurone.tension(); }).filter((v) => v > -20).length / 100;
    expect(hautes).toBeGreaterThan(0.4);
    expect(hautes).toBeLessThan(1.6);
  });
  it('trois entrées trop espacées ne s’additionnent pas', () => { expect(jouer([1, 9, 17], 24).impulsions).toBe(0); });
  it('le visiteur a le temps : trois appuis en deux secondes suffisent', () => { expect(jouer([1, 2, 3]).impulsions).toBe(1); });
  it('tout ou rien : plus d’entrées ne rendent pas l’impulsion bien plus haute', () => {
    const [trois, six] = [jouer([1, 1.5, 2]).pic, jouer([1, 1.1, 1.2, 1.3, 1.4, 1.5]).pic];
    expect(trois).toBeGreaterThan(10);
    expect(Math.abs(six - trois)).toBeLessThan(15);
  });
  it('après l’impulsion, la tension passe sous le repos', () => { expect(jouer([1, 1.5, 2]).creux).toBeLessThan(REPOS_MV - 3); });
  it('juste après une impulsion, il ne répond plus', () => {
    const volee = [1, 1.1, 1.2];
    expect(jouer([...volee, ...volee.map((t) => t + 1.6)]).impulsions).toBe(1);
    expect(jouer([...volee, ...volee.map((t) => t + 12)], 20).impulsions).toBe(2);
  });
  it('remis au repos juste après une impulsion, il répond de nouveau, sans effacer l’impulsion déjà partie', () => {
    const volee = [1, 1.1, 1.2];
    const neurone = creerNeurone();
    [...volee, ...volee.map((t) => t + 3)].forEach((instant) => { neurone.recevoir({ instant }); });
    neurone.avancerJusqua(3.9);
    expect(neurone.impulsions()).toBe(1);
    const avant = Math.max(...neurone.historique.tensions);
    neurone.reposer();
    expect(neurone.tension()).toBe(REPOS_MV);
    expect(Math.max(...neurone.historique.tensions)).toBe(avant);
    neurone.avancerJusqua(12);
    expect(neurone.impulsions()).toBe(2);
  });
  it('oublier éteint toutes les entrées reçues, même celle arrivée dans le dernier pas de calcul', () => {
    const neurone = creerNeurone();
    [1, 1.1, 1.2045].forEach((instant) => { neurone.recevoir({ instant }); });
    neurone.avancerJusqua(1.205); // la troisième est reçue, mais pas encore comptée
    neurone.oublier();
    neurone.reposer();
    neurone.avancerJusqua(2.5);
    expect(Math.abs(neurone.tension() - REPOS_MV)).toBeLessThan(0.2);
  });
  it('garde les dernières tensions, au bon endroit', () => {
    const neurone = creerNeurone(500);
    neurone.recevoir({ instant: 501, force: 3 });
    neurone.avancerJusqua(505);
    const { tensions, pas, taille } = neurone.historique;
    expect(taille * pas).toBeCloseTo(12.8);
    const rangPic = tensions.indexOf(Math.max(...tensions));
    const instantPic = Array.from({ length: 80 }, (_, i) => 501 + i * pas).find((t) => Math.round(t / pas) % taille === rangPic);
    expect(instantPic).toBeGreaterThan(501);
    expect(instantPic).toBeLessThan(504);
    expect(neurone.impulsions()).toBe(1);
  });
});

describe('l’impulsion le long d’un axone', () => {
  it('retrouve la vitesse calculée par Hodgkin et Huxley en 1952 : 18,8 m/s', () => {
    const vitesse = vitesseImpulsion(AXONE_DU_CALMAR);
    expect(vitesse).toBeGreaterThan(18.8 * 0.95);
    expect(vitesse).toBeLessThan(18.8 * 1.05);
  });
  it('un axone plus fin conduit moins vite, comme la racine du rayon', () => {
    const [gros, fin] = [vitesseImpulsion(AXONE_DU_CALMAR), vitesseImpulsion({ ...AXONE_DU_CALMAR, rayonCm: 0.0238 / 4 })];
    expect(gros / fin).toBeGreaterThan(1.7);
    expect(gros / fin).toBeLessThan(2.3);
  });
});
