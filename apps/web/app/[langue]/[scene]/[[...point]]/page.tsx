import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { cartesPour, comparaisonsPour, couchesPour, decouper, LANGUES, suitePour, type Langue, type Suite } from '@neuromiwa/content';
import { STRUCTURES } from '@neuromiwa/scenes/structures';
import { adresse } from '../../../../src/adresses';
import { autresLangues, langueConnue } from '../../../../src/langue';
import { MODE } from '../../../../src/reglages';
import { textesPour } from '../../../../src/textes';
import { Visite } from '../../../../src/Visite';

interface Parametres { langue: string; scene: string; point?: string[] }
interface Proprietes { readonly params: Promise<Parametres> }

const SCENES = Object.keys(STRUCTURES).filter((s) => MODE === 'preversion' || s !== 'temoin'); // la scène témoin ne va jamais en ligne
const fichesDe = (scene: string, langue: string): ReturnType<typeof cartesPour> =>
  cartesPour((STRUCTURES[scene] ?? []).map((s) => s.id), langueConnue(langue), MODE);

// La gauche et la droite partagent le même texte long : un seul objet, écrit une seule fois dans la page.
function suitesDe(points: readonly string[], langue: Langue): Readonly<Record<string, Suite>> {
  const lues = new Map(points.map((p) => [decouper(p).fiche, suitePour(p, langue, MODE)]));
  return Object.fromEntries(points.flatMap((p) => { const s = lues.get(decouper(p).fiche); return s ? [[p, s]] : []; }));
}

export const dynamicParams = false;
// Une page par langue, par scène et par structure : chaque carte a son adresse et reste lisible sans 3D.
export const generateStaticParams = (): Parametres[] => LANGUES.flatMap((langue) => SCENES.flatMap((scene) =>
  [{ langue, scene, point: [] }, ...fichesDe(scene, langue).map((f) => ({ langue, scene, point: [f.id] }))]));

export async function generateMetadata({ params }: Proprietes): Promise<Metadata> {
  const { langue, scene, point: [id] = [] } = await params;
  const fiche = fichesDe(scene, langue).find((f) => f.id === id);
  const textes = textesPour(langueConnue(langue), MODE);
  return { title: fiche?.nom ?? textes.scenes[scene], description: fiche?.phrase ?? textes.accueil.description, alternates: autresLangues(adresse(langue, scene, fiche?.id)) };
}

export default async function Page({ params }: Proprietes): Promise<ReactNode> {
  const { langue: brute, scene } = await params;
  const langue = langueConnue(brute);
  const fiches = fichesDe(scene, langue);
  return <Visite langue={langue} scene={scene} fiches={fiches} suites={suitesDe(fiches.map((f) => f.id), langue)} structures={STRUCTURES[scene] ?? []} comparaisons={scene === 'cerveau' ? comparaisonsPour(langue, MODE) : []} couches={scene === 'cerveau' ? couchesPour(langue, MODE) : []} textes={textesPour(langue, MODE)} preversion={MODE === 'preversion'} />;
}
