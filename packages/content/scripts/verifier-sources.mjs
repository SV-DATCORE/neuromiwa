// Contrôle chaque source du registre : elle existe, son titre est le bon, elle n'a pas été rétractée ni corrigée depuis.
// Lancer : node packages/content/scripts/verifier-sources.mjs
import { jugerArxiv, jugerCrossref, lireEntrees, memeTitre, parGroupes, verdict } from './analyse.mjs';
import { demander, lireJson, parLots } from './outils.mjs';

const PMC = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search?format=json&pageSize=100&query=';
const chacun = (sources, juger) => sources.map((s) => ({ s, ...juger(s) }));

async function parDoi(sources) {
  const r = await demander(`https://api.crossref.org/works/${encodeURIComponent(sources[0].doi)}`);
  if (r.status === 404) return chacun(sources, () => verdict('ERREUR', 'DOI inconnu'));
  if (!r.ok) throw new Error(`Crossref répond ${r.status}`);
  const { message } = await r.json();
  return chacun(sources, (s) => jugerCrossref(s, message));
}
async function parPubmed(sources) {
  const r = await demander(`${PMC}${encodeURIComponent(`(${sources.map((s) => `EXT_ID:${s.pmid}`).join(' OR ')}) AND SRC:MED`)}`);
  const fiches = new Map(((await r.json()).resultList?.result ?? []).map((f) => [f.pmid, f]));
  return chacun(sources, (s) => {
    const f = fiches.get(s.pmid);
    if (!f) return verdict('ERREUR', 'fiche PubMed absente');
    return memeTitre(s.titre, f.title) ? verdict('ok') : verdict('ERREUR', `autre titre : ${f.title}`);
  });
}
async function parArxiv(sources) {
  const entrees = lireEntrees(await (await demander(`https://export.arxiv.org/api/query?max_results=100&id_list=${sources.map((s) => s.arxiv).join(',')}`)).text());
  return chacun(sources, (s) => jugerArxiv(s, entrees.find((e) => e.arxiv === s.arxiv)));
}
async function parAdresse(sources) {
  const { status } = await demander(sources[0].url);
  if (status === 404 || status === 410) return chacun(sources, () => verdict('ERREUR', `page disparue (${status})`));
  return chacun(sources, () => (status < 400 ? verdict('ok') : verdict('A REVOIR', `réponse ${status}`)));
}

const sources = lireJson('packages/content/sources/sources.json');
const travaux = [
  ...parGroupes(sources.filter((s) => s.doi), 1).map((g) => [parDoi, g]),
  ...parGroupes(sources.filter((s) => s.pmid), 50).map((g) => [parPubmed, g]),
  ...parGroupes(sources.filter((s) => s.arxiv), 50).map((g) => [parArxiv, g]),
  ...parGroupes(sources.filter((s) => s.url), 1).map((g) => [parAdresse, g]),
];
const resultats = (await parLots(travaux, async ([controler, groupe]) => {
  try { return await controler(groupe); } catch (e) { return chacun(groupe, () => verdict('A REVOIR', `pas de réponse : ${e.message}`)); }
})).flat();
for (const { s, etat, detail } of resultats.filter((r) => r.etat !== 'ok')) console.log(`${etat} | ${s.id} | ${s.titre} | ${detail}`);
const nombre = (etat) => resultats.filter((r) => r.etat === etat).length;
console.log(`${resultats.length} sources : ${nombre('ok')} bonnes, ${nombre('RETRACTE')} rétractées, ${nombre('ERREUR')} en erreur, ${nombre('A LIRE')} à lire, ${nombre('A REVOIR')} sans réponse claire`);
// Trop de silences : le contrôle ne prouve rien, il faut le relancer.
const incomplet = nombre('A REVOIR') > resultats.length / 10;
if (incomplet) console.log('Contrôle incomplet : relancer plus tard.');
process.exitCode = nombre('RETRACTE') + nombre('ERREUR') > 0 ? 1 : incomplet ? 2 : 0;
