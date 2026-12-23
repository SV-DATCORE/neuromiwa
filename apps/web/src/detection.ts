// La langue du visiteur, choisie avant le premier affichage. Ordre : l'adresse, le choix fait dans le menu, le navigateur, puis l'anglais.
import { LANGUES, type Langue } from '@neuromiwa/content/langues';

export const LANGUE_SECOURS: Langue = 'en';
export const CLE_LANGUE = 'neuromiwa.langue';

// Écrit en texte : la page le joue tout de suite, sans attendre le reste du site. La valeur lue n'est jamais utilisée si elle n'est pas dans la liste.
const TROUVER = `var connues=${JSON.stringify(LANGUES)},retenue=null;
try{retenue=localStorage.getItem(${JSON.stringify(CLE_LANGUE)})}catch(e){}
var langue=[location.pathname.split("/")[1],retenue].concat(navigator.languages||[navigator.language])
.map(function(v){return String(v||"").toLowerCase().split("-")[0]})
.find(function(v){return connues.indexOf(v)>=0})||${JSON.stringify(LANGUE_SECOURS)};`;
const isoler = (suite: string): string => `(function(){${TROUVER}${suite}})()`;

// « replace » : le bouton Retour ne revient pas sur l'adresse de départ.
export const SCRIPT_DEPART = isoler('location.replace("/"+langue+"/"+location.search+location.hash)');
export const SCRIPT_INTROUVABLE = isoler('document.documentElement.lang=langue');

export function retenirLangue(langue: Langue): void {
  try { localStorage.setItem(CLE_LANGUE, langue); } catch { /* stockage interdit par le navigateur : le lien change quand même de langue */ }
}
