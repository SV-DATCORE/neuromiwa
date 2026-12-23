// La liste ordonnée des scènes. Ajouter une échelle : un dossier dans packages/scenes, une ligne ici, une ligne dans structures.ts.
import type { DefinitionScene } from '@neuromiwa/engine';
import { cerveau, temoin } from '@neuromiwa/scenes';

export const SCENES: readonly DefinitionScene[] = [temoin, cerveau];
