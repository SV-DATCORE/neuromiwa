// Les calculs de la veille, sans réseau ni fichier : ils se testent seuls.

export const nettoyer = (t = '') => t.replace(/<[^>]+>/g, ' ').replace(/&lt;[^&]*&gt;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, '’').replace(/\s+/g, ' ').trim();

const mots = (t) => new Set(nettoyer(t).toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^a-z0-9 ]/g, ' ').split(' ').filter((m) => m.length > 3));

// Deux titres désignent le même texte s'ils partagent 70 % de leurs mots longs.
export function memeTitre(a, b) {
  const [x, y] = [mots(a), mots(b)];
  if (x.size === 0 || y.size === 0) return false;
  return [...x].filter((m) => y.has(m)).length >= Math.min(x.size, y.size) * 0.7;
}

export const verdict = (etat, detail = '') => ({ etat, detail });
export const parGroupes = (liste, taille) => Array.from({ length: Math.ceil(liste.length / taille) }, (_, i) => liste.slice(i * taille, (i + 1) * taille));

// Un article retrouvé dans Crossref : bon titre, pas de rétractation, pas de correction encore jamais lue.
export function jugerCrossref(source, notice) {
  const suites = (notice['updated-by'] ?? []).filter((u) => u.DOI?.toLowerCase() !== source.doi.toLowerCase());
  const types = suites.map((u) => u.type);
  if (types.some((t) => /retraction|withdrawal|removal/.test(t))) return verdict('RETRACTE', types.join(', '));
  if (!memeTitre(source.titre, notice.title?.[0])) return verdict('ERREUR', `autre titre : ${nettoyer(notice.title?.[0])}`);
  const lues = (source.correctionsLues ?? []).map((d) => d.toLowerCase());
  const nouvelles = suites.filter((u) => !lues.includes(u.DOI?.toLowerCase()));
  return nouvelles.length ? verdict('A LIRE', nouvelles.map((u) => `${u.type} ${u.DOI}`).join(', ')) : verdict('ok');
}

// Les entrées d'un flux Atom (arXiv, YouTube).
export function lireEntrees(xml) {
  return xml.split('<entry>').slice(1).map((e) => {
    const champ = (nom) => nettoyer(new RegExp(`<${nom}(?: [^>]*)?>([\\s\\S]*?)</${nom}>`).exec(e)?.[1]);
    return { arxiv: /arxiv\.org\/abs\/(\d{4}\.\d{4,5})/.exec(e)?.[1], video: champ('yt:videoId'), titre: champ('title'), date: champ('published').slice(0, 10), resume: champ('summary') || champ('media:description'), commentaire: champ('arxiv:comment') };
  });
}

export function jugerArxiv(source, entree) {
  if (!entree) return verdict('ERREUR', 'texte absent d’arXiv');
  if (/withdrawn/i.test(`${entree.commentaire} ${entree.resume.slice(0, 200)}`)) return verdict('RETRACTE', 'retiré par les auteurs');
  return memeTitre(source.titre, entree.titre) ? verdict('ok') : verdict('ERREUR', `autre titre : ${entree.titre}`);
}

export const cleDe = (s) => (s.doi ? s.doi.toLowerCase() : s.arxiv ? `arxiv:${s.arxiv}` : s.pmid ? `pmid:${s.pmid}` : s.url);

// Garde ce qui n'est ni déjà vu, ni déjà dans le registre, ni en double.
export function seulementNouveaux(trouves, vus, sources) {
  const connus = new Set([...vus, ...sources.map(cleDe)]);
  return [...new Map(trouves.filter((c) => !connus.has(c.id)).map((c) => [c.id, c])).values()];
}

const NIVEAUX = { decouverte: 'découverte', etudiant: 'étudiant', expert: 'expert' };
const LUS = { texte: 'texte lu', extraits: 'extraits lus', resume: 'résumé lu', notice: 'notice lue', recherche: 'page non ouverte' };
const LANGUES = { fr: 'français', ht: 'créole', en: 'anglais' };
const lien = (s) => (s.doi ? `https://doi.org/${s.doi}` : s.arxiv ? `https://arxiv.org/abs/${s.arxiv}` : s.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${s.pmid}/` : s.url);
const ligne = (s) => `- **${s.id}.** [${s.titre}](${lien(s)}). ${[...new Set([s.auteurs, s.annee, s.editeur])].filter(Boolean).join(', ')}. ${s.apport}${s.reserve ? ` *${s.reserve}*` : ''} (${[NIVEAUX[s.niveau], LANGUES[s.langue], LUS[s.lu], s.licence].filter(Boolean).join(', ')})`;

export function enMarkdown(sources, chaines) {
  const de = (genres, theme) => sources.filter((s) => genres.includes(s.genre) && (!theme || s.theme === theme));
  const partie = (titre, liste) => (liste.length ? `## ${titre} (${liste.length})\n\n${liste.map(ligne).join('\n')}\n` : '');
  const articles = ['article', 'synthese', 'prepublication'];
  return [
    '# Bibliothèque\n',
    `${sources.length} sources sur le cerveau et l'IA. Les fiches du site les citent par leur numéro.\n`,
    'Ce fichier est fabriqué à partir de `packages/content/sources/sources.json` : ne pas le modifier à la main. Pour le refaire : `node packages/content/scripts/bibliotheque.mjs`.\n',
    'Chaque ligne dit ce qui a vraiment été lu. « Résumé lu » veut dire que l\'article complet ne l\'a pas été : un spécialiste doit encore le relire avant la mise en ligne.\n',
    partie('Livres gratuits en ligne', de(['livre'])),
    partie('Cours', de(['cours'])),
    partie('Vidéos et sites pour découvrir', de(['video', 'site'])),
    `## Chaînes YouTube suivies chaque semaine (${chaines.length})\n\n${chaines.map((c) => `- [${c.nom}](https://www.youtube.com/channel/${c.id})`).join('\n')}\n`,
    partie('Fiches médicales', de(['fiche-medicale'])),
    partie('Articles : le cerveau', de(articles, 'cerveau')),
    partie('Articles : cerveau et IA comparés', de(articles, 'pont')),
    partie('Articles : l\'IA', de(articles, 'ia')),
  ].filter(Boolean).join('\n');
}
