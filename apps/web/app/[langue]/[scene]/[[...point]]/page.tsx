import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { LANGUES } from '@neuromiwa/content';
import { STRUCTURES } from '@neuromiwa/scenes/structures';
import { adresse } from '../../../../src/adresses';
import { autresLangues, langueConnue } from '../../../../src/langue';
import { cartesDe, mondesPour } from '../../../../src/mondes';
import { MODE } from '../../../../src/reglages';
import { textesPour } from '../../../../src/textes';
import { Visite } from '../../../../src/Visite';

interface Parametres { langue: string; scene: string; point?: string[] }
interface Proprietes { readonly params: Promise<Parametres> }

const SCENES = Object.keys(STRUCTURES).filter((s) => MODE === 'preversion' || s !== 'temoin'); // la scène témoin ne va jamais en ligne
const fichesDe = (scene: string, langue: string): ReturnType<typeof cartesDe> => cartesDe(scene, langueConnue(langue), MODE);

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
  return <Visite langue={langue} depart={scene} mondes={mondesPour(scene, langue, MODE)} textes={textesPour(langue, MODE)} preversion={MODE === 'preversion'} />;
}
