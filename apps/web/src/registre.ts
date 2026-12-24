// La liste ordonnée des scènes. Ajouter une échelle : un dossier dans packages/scenes, une ligne ici, une ligne dans structures.ts.
import type { DefinitionScene } from '@neuromiwa/engine';
import { cerveau, neurone, temoin } from '@neuromiwa/scenes';

export const SCENES: readonly DefinitionScene[] = [temoin, cerveau, neurone];
// Les échelles que l'on traverse sans recharger. La scène témoin reste seule.
export const echellesAutour = (scene: DefinitionScene): readonly DefinitionScene[] => (scene === temoin ? [temoin] : SCENES.filter((s) => s !== temoin));
