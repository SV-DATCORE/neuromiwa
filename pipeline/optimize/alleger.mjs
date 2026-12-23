// Étape 3 : allège un modèle, le compresse, le valide et mesure l'écart avec l'original.
// Usage : node alleger.mjs <source.glb> <dossier_sortie> <nom> <triangles> [<triangles> ...] [--minimum=N]
// --minimum : nombre de triangles gardés au moins par pièce, quand le fichier en contient plusieurs.
import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { alleger, compresser, compterTriangles, creerIo, mesurerEcart, mesurerPieces, valider } from './modele.mjs';

const arguments_ = process.argv.slice(2);
const minimum = Number(arguments_.find((a) => a.startsWith('--minimum='))?.split('=')[1] ?? 0);
const [source, sortie, nom, ...cibles] = arguments_.filter((a) => !a.startsWith('--'));
if (!source || !sortie || !nom || cibles.length === 0 || cibles.some((c) => !(Number(c) > 0)) || !(minimum >= 0)) {
  console.error('Usage : node alleger.mjs <source.glb> <dossier_sortie> <nom> <triangles> [...] [--minimum=N]');
  process.exit(1);
}

// Au-delà, le modèle n'est pas écrit : il serait trop lourd ou déformé.
const MARGE_TRIANGLES = 1.02;
const ECART_P95_MAX_MM = 0.5;

const io = await creerIo();
const original = await io.read(source);
await mkdir(sortie, { recursive: true });
const rapports = [];
for (const cible of cibles.map(Number)) {
  const octets = await io.writeBinary(await compresser(await alleger(original, cible, minimum)));
  const validation = await valider(octets);
  if (validation.erreurs > 0) throw new Error(`Modèle invalide à ${cible} triangles : ${validation.messages.join(', ')}`);
  const relu = await io.readBinary(octets);
  const triangles = compterTriangles(relu);
  const ecartMm = mesurerEcart(original, relu);
  if (triangles > cible * MARGE_TRIANGLES) throw new Error(`${triangles} triangles pour une cible de ${cible}`);
  if (ecartMm.p95 > ECART_P95_MAX_MM) throw new Error(`Forme trop déformée à ${cible} triangles : ${JSON.stringify(ecartMm)}`);
  const ecartParPieceMm = mesurerPieces(original, relu);
  const abimees = Object.entries(ecartParPieceMm).filter(([, e]) => e.p95 > ECART_P95_MAX_MM).map(([piece]) => piece);
  if (abimees.length > 0) throw new Error(`Pièces trop déformées à ${cible} triangles : ${abimees.join(', ')}`);
  const fichier = `${nom}-${Math.round(cible / 1000)}k.glb`;
  await writeFile(path.join(sortie, fichier), octets);
  rapports.push({
    fichier,
    octets: octets.byteLength,
    sha256: createHash('sha256').update(octets).digest('hex'),
    trianglesAvant: compterTriangles(original),
    pieces: relu.getRoot().listNodes().filter((n) => n.getMesh()).length,
    triangles,
    ecartMm,
    ecartParPieceMm,
    validation,
  });
}
await writeFile(path.join(sortie, `${nom}.json`), `${JSON.stringify(rapports, null, 1)}\n`);
console.log(JSON.stringify(rapports, null, 1));
