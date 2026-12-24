// Dernière étape du neurone : compresse un modèle déjà à la bonne taille, le valide et note ses mesures.
// Usage : node neurone.mjs <source.glb> <sortie.glb> <triangles au plus> <octets au plus>
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { cloneDocument, meshopt, weld } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { compterTriangles, creerIo, valider } from './modele.mjs';

const PIECES = ['axone', 'corps', 'epines', 'gaine', 'voisin'];
const BITS_POSITION = 16; // à 14 bits, un prolongement d'un demi-micromètre deviendrait anguleux

const [source, sortie, triangles, poids] = process.argv.slice(2);
if (!source || !sortie || !(Number(triangles) > 0) || !(Number(poids) > 0)) {
  console.error('Usage : node neurone.mjs <source.glb> <sortie.glb> <triangles au plus> <octets au plus>');
  process.exit(1);
}
const io = await creerIo();
const doc = cloneDocument(await io.read(source));
await doc.transform(weld(), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: BITS_POSITION }));
const octets = await io.writeBinary(doc);
const validation = await valider(octets);
const relu = await io.readBinary(octets);
const noms = relu.getRoot().listNodes().filter((n) => n.getMesh()).map((n) => n.getName()).toSorted();
const total = compterTriangles(relu);
const manquements = [
  validation.erreurs > 0 && `modèle invalide : ${validation.messages.join(', ')}`,
  noms.join() !== PIECES.join() && `pièces inattendues : ${noms.join(', ')}`,
  total > Number(triangles) && `${total} triangles, limite ${triangles}`,
  octets.byteLength > Number(poids) && `${octets.byteLength} octets, limite ${poids}`,
].filter(Boolean);
if (manquements.length > 0) throw new Error(manquements.join(' ; '));
await mkdir(path.dirname(sortie), { recursive: true });
await writeFile(sortie, octets);
console.log(JSON.stringify({ fichier: path.basename(sortie), octets: octets.byteLength, sha256: createHash('sha256').update(octets).digest('hex'), triangles: total, validation }));
