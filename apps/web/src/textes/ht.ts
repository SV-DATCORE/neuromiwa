import type { Textes } from './fr';

export const ht: Textes = {
  accueil: {
    titre: 'Sèvo ou ak IA : kisa yo genyen an komen vre ?',
    titreMachine: 'IA',
    onglet: 'Neuromiwa : sèvo a ak IA fasafas',
    texte: 'Antre nan yon sèvo moun, epi travèse miwa a pou w wè machin nan. Sa ki sanble, ak sa ki diferan nèt.',
    traverser: 'Travèse miwa a',
    commencer: 'Vizite sèvo a',
    description: 'Yon vizit an 3D andedan sèvo moun, fasafas ak entèlijans atifisyèl : sa ki sanble ak sa ki diferan.',
  },
  scenes: { cerveau: 'Tout sèvo a', neurone: 'Yon newòn moun', temoin: 'Sèn temwen' },
  lieux: {
    crane: 'Nan zo tèt la, anfas sèvo a', ouverture: 'Kòtèks la louvri devan ou', cortex: 'Nan kòtèks la', coeur: 'Nan fon sèvo a',
    neurone: 'Anfas yon newòn, nan kòtèks la', somme: 'Siyal la ale: voye plizyè youn dèyè lòt', impulsion: 'Limit la depase: enpilsyon an ap travèse aksòn nan', plongee: 'N ap plonje nan yon newòn…', echec: 'Vi sa a pa t ka chaje. Eseye ankò talè.', remontee: 'N ap remonte nan sèvo a…',
    vide: 'Sèn vid, pou tès', attente: 'Modèl 3D a ap chaje…', texte: 'Vèsyon san 3D', panne: '3D a pa chaje. Tèks yo toujou disponib.',
  },
  boutons: { information: 'Enfòmasyon', entrer: 'Antre nan sèvo a', sortir: 'Soti', structures: 'Estrikti', fermerListe: 'Fèmen lis la', fermerCarte: 'Fèmen kat la', reglages: 'Reglaj', fermer: 'Fèmen', charger3d: 'Chaje 3D a', incliner: 'Limen mouvman an', miroir: 'Konpare ak IA', fermerMiroir: 'Fèmen miwa a' },
  passages: { cerveau: 'Wè yon newòn', neurone: 'Remonte nan sèvo a' },
  actions: { neurone: 'Voye yon siyal' },
  explications: {
    somme: 'Yon sèl siyal efase vit. Lè yo rapwoche, yo adisyone: nan similasyon sa a, twa siyal sifi pou depase limit la.',
    impulsion: 'Siyal ou yo adisyone jiskaske yo depase limit la. Lè sa a, newòn nan voye yon enpilsyon, prèske toujou menm fòs, epi li bezwen yon ti repo anvan li reponn ankò.',
  },
  traversee: { titre: 'Antre', avertissement: 'Ou pral antre nan yon sèvo moun.', entrer: 'Antre', passer: 'Sote', revoir: 'Revwa antre a', schematique: 'Desen chematik', mesure: 'Fòm ki soti nan yon IRM', source: 'Sous', charge: 'Sèvo a ap chaje…' },
  vues: { titre: 'Vi', droite: 'Dwat', gauche: 'Goch', avant: 'Devan', dessus: 'Anwo', dessous: 'Anba' },
  langues: 'Lang',
  regle: 'Echèl',
  signaux: { cerveau: 'Siyal yo ralanti anpil', neurone: 'Siyal yo 1 000 fwa pi dousman' },
  miroir: {
    poignee: 'Deplase miwa a : plis sèvo, oswa plis machin', valeur: 'Sèvo {c} %, machin {m} %', cerveau: 'Sèvo', machine: 'Machin',
    rapproche: 'Sa ki sanble', casse: 'Sa ki diferan', suivante: 'Lòt konparezon ({n} sou {total})', autre: 'Wè yon lòt konparezon',
    illustration: 'Bò machin nan : se yon desen, se pa yon vrè modèl IA.',
    verdicts: { 'meme-principe': 'Menm prensip, yo toujou ap diskite l', 'ressemblance-partielle': 'Yo sanble an pati', 'hypothese-debattue': 'Ipotèz yo ap diskite', 'faux-ami': 'Resanblans ki ka twonpe', 'sans-equivalent': 'Pa gen ekivalan yo konnen' },
  },
  carte: {
    savoirPlus: 'Aprann plis', ia: 'E nan IA ?', sources: 'Sous',
    volume: '{v} cm³ nan sèvo sa a',
    longueur: '{v} mm longè an tou nan newòn sa a',
    mesure: 'Mezire : fòm ki soti nan IRM nan, limit kalkile', reconstruit: 'Rekonstwi : kontou kalkile apati IRM nan',
    releve: 'Trase sou yon vrè newòn moun, sifas la rekonstwi ak kalkil', schematique: 'Fòm ki desine: li pa nan done newòn sa a',
  },
  reglages: {
    image: 'Imaj 3D', auto: 'Otomatik', legere: 'Lejè', fine: 'Fen', texte: 'San 3D',
    mouvement: 'Mouvman', selonAppareil: 'Menm jan ak aparèy mwen', reduit: 'Redui',
    source: 'Sa w ap gade a',
    credits: {
      cerveau: 'Sèvo a soti nan yon IRM yo te fè apre lanmò yon fanm 58 an, sèvo a te konsève nan fòmòl (Edlow et al., 2019, CC0). Se kalkil ki separe estrikti yo, ak SynthSeg.',
      neurone: 'Newòn sa a soti nan kòtèks yon fanm granmoun. Yo te trase l nan yon tranch tisi (Molnár et al., 2016), epi yo te pibliye l sou NeuroMorpho.Org ak nimewo 107146, sou lisans CC BY 4.0. Nou adousi trase a epi nou rekonstwi sifas branch yo.',
    },
    illustrations: {
      cerveau: 'Zo tèt la, veso yo, fib yo, siyal yo ak koulè yo se ilistrasyon.',
      neurone: 'Pikan yo, gèn myelin nan, newòn ki bò kote yo, siyal yo ak koulè yo se ilistrasyon. Nou fè branch ki pi fen yo pi gwo pou yo ka parèt.',
    },
    medical: 'Sit sa a fèt pou aprann. Li pa bay okenn konsèy medikal.',
  },
  introuvable: { titre: 'Nou pa jwenn paj la', retour: 'Tounen nan akèy la' },
};
