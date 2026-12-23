// Cherche les nouveautés sur le cerveau et l'IA dans Europe PMC, arXiv et des chaînes YouTube de cours. Ne juge pas : il liste.
// Lancer : node packages/content/scripts/chercher-nouveautes.mjs --jours 14
// Après le rapport : ajouter --marquer, pour ne pas revoir les mêmes la semaine suivante.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { lireEntrees, nettoyer, seulementNouveaux } from './analyse.mjs';
import { demander, lireJson, parLots, RACINE } from './outils.mjs';

const VUS = new URL('veille/vus.json', RACINE);
const LISTE = new URL('veille/candidats.json', RACINE);
const lire = (f) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : []);

if (process.argv.includes('--marquer')) {
  const tous = [...new Set([...lire(VUS), ...lire(LISTE).map((c) => c.id)])].sort();
  writeFileSync(VUS, `${JSON.stringify(tous, null, 1)}\n`);
  console.log(`${tous.length} éléments déjà vus`);
  process.exit(0);
}

const jours = Number(process.argv[process.argv.indexOf('--jours') + 1]) || 14;
const jour = (d) => d.toISOString().slice(0, 10);
const debut = jour(new Date(Date.now() - jours * 86400000));
const fin = jour(new Date());
const themes = lireJson('veille/themes.json');
const PAR_THEME = 8;

async function articles({ theme, recherche }) {
  const revues = themes.revues.map((r) => `JOURNAL:"${r}"`).join(' OR ');
  const q = `${recherche} AND (${revues}) AND FIRST_PDATE:[${debut} TO ${fin}] AND SRC:MED NOT PUB_TYPE:("Published Erratum" OR "Comment" OR "News")`;
  const r = await demander(`https://www.ebi.ac.uk/europepmc/webservices/rest/search?format=json&resultType=core&pageSize=25&query=${encodeURIComponent(q)}`);
  const { resultList } = await r.json();
  return (resultList?.result ?? []).filter((x) => x.doi && x.abstractText).slice(0, PAR_THEME).map((x) => ({
    id: x.doi.toLowerCase(), theme, date: x.firstPublicationDate, titre: nettoyer(x.title), lieu: x.journalInfo?.journal?.title ?? '',
    genre: /Review/i.test(JSON.stringify(x.pubTypeList ?? '')) ? 'synthèse' : 'article', lien: `https://doi.org/${x.doi}`, resume: nettoyer(x.abstractText).slice(0, 420),
  }));
}
async function prepublications({ theme, recherche }) {
  const xml = await (await demander(`https://export.arxiv.org/api/query?sortBy=submittedDate&sortOrder=descending&max_results=30&search_query=${encodeURIComponent(recherche)}`)).text();
  return lireEntrees(xml).filter((e) => e.arxiv && e.date >= debut).slice(0, PAR_THEME)
    .map((e) => ({ id: `arxiv:${e.arxiv}`, theme, date: e.date, titre: e.titre, lieu: 'arXiv', genre: 'prépublication', lien: `https://arxiv.org/abs/${e.arxiv}`, resume: e.resume.slice(0, 420) }));
}
async function videos({ nom, id }) {
  const xml = await (await demander(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`)).text();
  const sujet = new RegExp(themes.motsVideo, 'i');
  return lireEntrees(xml).filter((e) => e.date >= debut && sujet.test(`${e.titre} ${e.resume}`)).slice(0, 5)
    .map((e) => ({ id: `yt:${e.video}`, theme: 'Vidéos et cours', date: e.date, titre: e.titre, lieu: nom, genre: 'vidéo', lien: `https://www.youtube.com/watch?v=${e.video}`, resume: e.resume.slice(0, 200) }));
}

const travaux = [...themes.articles.map((t) => [t.theme, () => articles(t)]), ...themes.arxiv.map((t) => [t.theme, () => prepublications(t)]), ...themes.chaines.map((c) => [c.nom, () => videos(c)])];
const pannes = [];
const trouves = (await parLots(travaux, async ([nom, chercher]) => {
  try { return await chercher(); } catch (e) { pannes.push(`${nom} : ${e.message}`); return []; }
})).flat();
const nouveaux = seulementNouveaux(trouves, lire(VUS), lireJson('packages/content/sources/sources.json'));
writeFileSync(LISTE, `${JSON.stringify(nouveaux, null, 1)}\n`);
for (const theme of new Set(nouveaux.map((c) => c.theme))) {
  console.log(`\n# ${theme}`);
  for (const c of nouveaux.filter((x) => x.theme === theme)) console.log(`- [${c.genre}] ${c.titre} | ${c.lieu}, ${c.date} | ${c.id}`);
}
console.log(`\nDu ${debut} au ${fin} : ${nouveaux.length} nouveautés. Résumés dans veille/candidats.json.`);
if (pannes.length) console.log(`Sans réponse : ${pannes.join(' ; ')}`);
