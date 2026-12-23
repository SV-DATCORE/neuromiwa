import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Document } from '@gltf-transform/core';
import * as THREE from 'three';
import { alleger, repartir, compresser, compterTriangles, creerIo, mesurerEcart, mesurerPieces, valider } from './modele.mjs';

const io = await creerIo();

function sphere(rayon = 0.05) {
  const g = new THREE.SphereGeometry(rayon, 128, 96);
  const doc = new Document();
  const tampon = doc.createBuffer();
  const attribut = (tableau, type) => doc.createAccessor().setArray(tableau).setType(type).setBuffer(tampon);
  const primitive = doc.createPrimitive()
    .setAttribute('POSITION', attribut(g.getAttribute('position').array, 'VEC3'))
    .setAttribute('NORMAL', attribut(g.getAttribute('normal').array, 'VEC3'))
    .setIndices(attribut(new Uint32Array(g.index.array), 'SCALAR'));
  doc.createScene().addChild(doc.createNode('sphere').setMesh(doc.createMesh('sphere').addPrimitive(primitive)));
  return doc;
}

test('réduit au nombre de triangles demandé sans toucher à la source', async () => {
  const source = sphere();
  const avant = compterTriangles(source);
  const leger = await alleger(source, 4000);
  assert.ok(compterTriangles(leger) <= 4000 && compterTriangles(leger) > 3000);
  assert.equal(compterTriangles(source), avant);
});

test('refuse une cible invalide', async () => {
  await assert.rejects(alleger(sphere(), 0), /invalide/);
});

test('mesure un écart faible après réduction, et un vrai écart entre deux tailles', async () => {
  const source = sphere();
  assert.ok(mesurerEcart(source, await alleger(source, 4000)).maxObserve < 0.2);
  const { moyenne } = mesurerEcart(sphere(0.051), source);
  assert.ok(Math.abs(moyenne - 1) < 0.05, `1 mm attendu, ${moyenne} mesuré`);
});

test('voit une surface en trop dans le modèle allégé', () => {
  const avecBulle = sphere();
  const bulle = sphere(0.01).getRoot().listMeshes()[0].listPrimitives()[0];
  const tampon = avecBulle.getRoot().listBuffers()[0];
  const copie = (acces) => avecBulle.createAccessor().setArray(acces.getArray().slice()).setType(acces.getType()).setBuffer(tampon);
  avecBulle.getRoot().listMeshes()[0].addPrimitive(avecBulle.createPrimitive()
    .setAttribute('POSITION', copie(bulle.getAttribute('POSITION'))).setIndices(copie(bulle.getIndices())));
  assert.ok(mesurerEcart(sphere(), avecBulle).maxObserve > 30);
});

test('le fichier compressé est valide et garde sa forme', async () => {
  const source = await alleger(sphere(), 4000);
  const octets = await io.writeBinary(await compresser(source));
  assert.equal((await valider(octets)).erreurs, 0);
  assert.ok(mesurerEcart(source, await io.readBinary(octets)).maxObserve < 0.05);
});

test('repartir garde un minimum aux petites pièces et respecte la cible', () => {
  const comptes = [800000, 300000, 20000, 6000, 900];
  const gardes = repartir(comptes, 100000, 2000).map((r, i) => r * comptes[i]);
  assert.deepEqual(gardes.slice(2).map(Math.round), [2000, 2000, 900]);
  assert.ok(Math.abs(gardes.reduce((s, n) => s + n, 0) - 100000) < 1);
  assert.ok(Math.abs(gardes[0] / gardes[1] - 800 / 300) < 1e-6);
  assert.deepEqual(repartir([100, 50], 1000, 10), [1, 1]);
  assert.throws(() => repartir([5000, 5000], 1000, 900), /impossible/);
});

test('mesurerPieces voit une petite pièce abîmée que la moyenne cache, et refuse une pièce perdue', () => {
  const deux = (petit) => {
    const doc = sphere();
    const forme = sphere(petit).getRoot().listMeshes()[0].listPrimitives()[0];
    const tampon = doc.getRoot().listBuffers()[0];
    const copie = (acces) => doc.createAccessor().setArray(acces.getArray().slice()).setType(acces.getType()).setBuffer(tampon);
    const primitive = doc.createPrimitive().setAttribute('POSITION', copie(forme.getAttribute('POSITION'))).setIndices(copie(forme.getIndices()));
    doc.getRoot().listScenes()[0].addChild(doc.createNode('petite').setMesh(doc.createMesh('petite').addPrimitive(primitive)));
    return doc;
  };
  const ecarts = mesurerPieces(deux(0.005), deux(0.003));
  assert.ok(ecarts.sphere.p95 < 0.01);
  assert.ok(ecarts.petite.p95 > 1.5);
  assert.throws(() => mesurerPieces(deux(0.005), sphere()), /petite/);
});
