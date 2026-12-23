import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { auFond, decoderProximite, immersion, lieu, lireProximite, rayonOuverture } from './penetration.js';

const carte = JSON.parse(await readFile(new URL('./modeles/proximite.json', import.meta.url), 'utf8'));
const proximite = lireProximite(decoderProximite(carte));

test('le centre est dans le cerveau, le lointain est dehors', () => {
  assert.ok(proximite({ x: 0.02, y: 0.02, z: 0 }) < -15);
  assert.ok(proximite({ x: 0.3, y: 0, z: 0 }) > 200);
});

test('la distance baisse sans saut quand on avance vers le centre', () => {
  let avant = Infinity;
  for (let x = 0.4; x > 0.03; x -= 0.001) {
    const d = proximite({ x, y: 0.03, z: 0 });
    assert.ok(d < avant + 0.3 && avant - d < 4 || avant === Infinity, `saut à ${x}`);
    avant = d;
  }
});

test('la surface tombe au bon endroit : demi-largeur, dessus et arrière', () => {
  const bord = (axe) => { let t = 0.2; while (proximite({ x: axe[0] * t, y: axe[1] * t, z: axe[2] * t }) > 0) t -= 0.0005; return t * 1000; };
  assert.ok(Math.abs(bord([1, 0.1, 0]) - 60) < 8);
  assert.ok(Math.abs(bord([0.25, 1, 0]) - 55) < 8);
  assert.ok(Math.abs(bord([0.2, 0.1, 1]) - 80) < 8);
});

test("l'ouverture naît à la surface et reste ouverte dedans", () => {
  assert.equal(rayonOuverture(60), 0);
  for (let d = 33; d > -40; d -= 0.5) assert.ok(rayonOuverture(d) * 1000 >= Math.max(0, d), `trou fermé à ${d}`);
  assert.ok(Math.abs(rayonOuverture(-10) - 0.015) < 1e-9);
});

test('immersion et lieu suivent la profondeur', () => {
  assert.deepEqual([immersion(20), immersion(-20)], [0, 1]);
  assert.equal(new Set([80, 10, -4, -30].map(lieu)).size, 4);
});

test('le cortex ne disparaît que lorsque le décor a pris toute la place', () => {
  assert.deepEqual([80, 0, -8, -13, -30].map(auFond), [false, false, false, true, true]);
  assert.equal(immersion(-12.5), 1);
});

test('une carte tronquée est refusée', () => {
  assert.throws(() => decoderProximite({ ...carte, forme: [3, 3, 3] }), /incomplète/);
});
