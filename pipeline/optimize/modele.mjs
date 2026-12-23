// Fonctions d'allègement : elles rendent un nouveau document et ne modifient pas la source.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { cloneDocument, meshopt, prune, simplifyPrimitive, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import validator from 'gltf-validator';

const ERREUR_MAX = 0.05; // garde-fou, relatif à la taille du modèle ; l'écart réel est mesuré ensuite
const PAS_INDICE = 3;

export async function creerIo() {
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
  return new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
}

const primitives = (doc) => doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives());

const triangles = (p) => (p.getIndices() ?? p.getAttribute('POSITION')).getCount() / PAS_INDICE;

export const compterTriangles = (doc) =>
  primitives(doc).reduce((n, p) => n + triangles(p), 0);

// Part de triangles à garder par pièce : les petites gardent un minimum, les grandes se partagent le reste.
export function repartir(comptes, cible, minimum = 0) {
  const total = comptes.reduce((s, n) => s + n, 0);
  let ratio = Math.min(1, cible / total);
  for (let tour = 0; tour < comptes.length; tour += 1) {
    const fixes = comptes.map((n) => n * ratio < Math.min(n, minimum));
    const reserve = comptes.reduce((s, n, i) => s + (fixes[i] ? Math.min(n, minimum) : 0), 0);
    const libres = comptes.reduce((s, n, i) => s + (fixes[i] ? 0 : n), 0);
    if (reserve > cible) throw new Error(`Minimum de ${minimum} triangles impossible pour une cible de ${cible}`);
    const suivant = libres > 0 ? Math.min(1, (cible - reserve) / libres) : ratio;
    if (Math.abs(suivant - ratio) < 1e-9) break;
    ratio = suivant;
  }
  return comptes.map((n) => Math.max(ratio, Math.min(1, minimum / n)));
}

export async function alleger(source, cible, minimum = 0) {
  if (!(cible > 0)) throw new Error(`Nombre de triangles invalide : ${cible}`);
  const doc = cloneDocument(source);
  await doc.transform(weld());
  const parts = repartir(primitives(doc).map(triangles), cible, minimum);
  primitives(doc).forEach((p, i) => simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: parts[i], error: ERREUR_MAX }));
  await doc.transform(prune({ keepLeaves: true }));
  return doc;
}

export const compresser = async (source) => {
  const doc = cloneDocument(source);
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  return doc;
};

// Sommets et indices réunis, transformations des noeuds appliquées.
const noeudsAvecForme = (doc) => doc.getRoot().listNodes().filter((n) => n.getMesh());

function geometrie(doc, nom = null) {
  const positions = [];
  const indices = [];
  noeudsAvecForme(doc).filter((n) => nom === null || n.getName() === nom).forEach((noeud) => {
    const matrice = new THREE.Matrix4().fromArray(noeud.getWorldMatrix());
    noeud.getMesh().listPrimitives().forEach((p) => {
      const depart = positions.length / 3;
      const acces = p.getAttribute('POSITION');
      const point = new THREE.Vector3();
      for (let i = 0; i < acces.getCount(); i += 1) {
        point.fromArray(acces.getElement(i, [])).applyMatrix4(matrice);
        positions.push(point.x, point.y, point.z);
      }
      const idx = p.getIndices();
      for (let i = 0; i < idx.getCount(); i += 1) indices.push(depart + idx.getScalar(i));
    });
  });
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3))
    .setIndex(new THREE.BufferAttribute(new Uint32Array(indices), 1));
}

// Distances, en millimètres, entre des sommets répartis d'un modèle et la surface de l'autre.
function distancesVers(points, surface, echantillon) {
  const arbre = new MeshBVH(surface);
  const pas = Math.max(1, Math.floor(points.count / echantillon));
  const distances = [];
  const cible = {};
  for (let i = 0; i < points.count; i += pas) {
    arbre.closestPointToPoint(new THREE.Vector3().fromBufferAttribute(points, i), cible);
    distances.push(cible.distance * 1000);
  }
  return distances;
}

// Écart dans les deux sens : l'aller seul ne verrait pas une surface ajoutée par erreur.
export function mesurerEcart(original, allege, echantillon = 40000, nom = null) {
  const [a, b] = [geometrie(original, nom), geometrie(allege, nom)];
  if (a.index.count === 0 || b.index.count === 0) throw new Error(`Pièce vide ou absente : ${nom ?? 'modèle entier'}`);
  const distances = [
    ...distancesVers(a.getAttribute('position').clone(), b, echantillon),
    ...distancesVers(b.getAttribute('position').clone(), a, echantillon),
  ].sort((x, y) => x - y);
  const arrondi = (x) => Math.round(x * 1000) / 1000;
  return {
    points: distances.length,
    moyenne: arrondi(distances.reduce((s, d) => s + d, 0) / distances.length),
    p95: arrondi(distances[Math.floor(distances.length * 0.95)]),
    maxObserve: arrondi(distances.at(-1)),
  };
}

// Pièce par pièce : une petite structure abîmée se perd dans la moyenne du modèle entier.
export function mesurerPieces(original, allege, echantillon = 4000) {
  const noms = [...new Set(noeudsAvecForme(original).map((n) => n.getName()))];
  return Object.fromEntries(noms.map((nom) => [nom, mesurerEcart(original, allege, echantillon, nom)]));
}

export async function valider(octets) {
  const { issues } = await validator.validateBytes(new Uint8Array(octets));
  return { erreurs: issues.numErrors, avertissements: issues.numWarnings, messages: [...new Set(issues.messages.map((m) => `${m.severity} ${m.code}`))] };
}
