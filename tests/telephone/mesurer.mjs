// Mesure le site sur un vrai téléphone Android branché en USB : fluidité, chaleur, capteurs.
// node tests/telephone/mesurer.mjs <capteurs|matrice|duree|entree> [secondes]
// N'ouvre et ne pilote que son propre onglet : les autres onglets du téléphone ne sont ni lus, ni touchés.
import { execFile } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const ADB = process.env.ADB ?? path.join(process.env.LOCALAPPDATA ?? '', 'Android/Sdk/platform-tools/adb.exe');
const [PORT_SITE, PORT_CHROME] = [4180, 9333];
const SORTIE = path.join(import.meta.dirname, 'resultats'); // pas dans tests/resultats : Playwright le vide à chaque essai
const executer = promisify(execFile);
const adb = async (...args) => (await executer(ADB, args)).stdout.trim();
const attendre = (ms) => new Promise((r) => { setTimeout(r, ms); });

// Un lien avec Chrome : on envoie une commande, on attend sa réponse.
async function relier(chemin) {
  const lien = new WebSocket(`ws://127.0.0.1:${PORT_CHROME}${chemin}`);
  await new Promise((oui, non) => { lien.addEventListener('open', oui, { once: true }); lien.addEventListener('error', () => { non(new Error('Chrome du téléphone injoignable')); }, { once: true }); });
  const attentes = new Map();
  let numero = 0;
  lien.addEventListener('message', ({ data }) => { const m = JSON.parse(data); attentes.get(m.id)?.oui(m); attentes.delete(m.id); });
  lien.addEventListener('close', () => { attentes.forEach(({ non }) => { non(new Error('Lien coupé avec le téléphone')); }); });
  const envoyer = async (method, params = {}) => {
    numero += 1;
    const id = numero;
    const m = await new Promise((oui, non) => { attentes.set(id, { oui, non }); lien.send(JSON.stringify({ id, method, params })); });
    if (m.error) throw new Error(m.error.message);
    return m.result;
  };
  return { envoyer, fermer: () => { lien.close(); } };
}

// Chrome sur Android refuse /json/new : l'onglet s'ouvre par le lien du navigateur.
async function ouvrirOnglet(adresse) {
  const { webSocketDebuggerUrl } = await (await fetch(`http://127.0.0.1:${PORT_CHROME}/json/version`)).json();
  const chrome = await relier(new URL(webSocketDebuggerUrl).pathname);
  const { targetId } = await chrome.envoyer('Target.createTarget', { url: adresse });
  const page = await relier(`/devtools/page/${targetId}`);
  const { envoyer } = page;
  const evaluer = async (fonction, ...args) => {
    const r = await envoyer('Runtime.evaluate', { expression: `(${fonction})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true, userGesture: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  // Avant l'arrivée de la page, le navigateur refuse de lire ou d'écrire les réglages du site.
  for (let i = 0; i < 40 && !await evaluer(() => location.protocol === 'http:' && document.readyState === 'complete').catch(() => false); i += 1) await attendre(250);
  const fermer = async () => { page.fermer(); await chrome.envoyer('Target.closeTarget', { targetId }); chrome.fermer(); };
  const photo = async (nom) => { const { data } = await envoyer('Page.captureScreenshot', { format: 'jpeg', quality: 80 }); await writeFile(path.join(SORTIE, `${nom}.jpg`), Buffer.from(data, 'base64')); };
  return { evaluer, fermer, photo, aller: (url) => envoyer('Page.navigate', { url }) };
}

const attendre3D = async (onglet) => {
  for (let i = 0; i < 120; i += 1) {
    const phase = await onglet.evaluer(() => document.querySelector('.visite')?.dataset.phase).catch(() => null);
    if (phase === 'prete') {
      // Sans toucher l'écran, le téléphone s'éteindrait pendant la mesure. La demande s'arrête seule avec l'onglet.
      await onglet.evaluer(async () => { window.veille = await navigator.wakeLock.request('screen'); });
      return;
    }
    if (phase === 'panne') throw new Error('La 3D ne s’est pas chargée');
    await attendre(500);
  }
  throw new Error('3D trop longue à charger');
};

// Relève la durée de chaque image pendant un moment, dans la page.
const cadencer = async (secondes) => {
  const durees = [];
  await new Promise((fin) => {
    let avant = performance.now();
    const debut = avant;
    const image = (t) => { durees.push(t - avant); avant = t; if (t - debut < secondes * 1000) requestAnimationFrame(image); else fin(); };
    requestAnimationFrame(image);
  });
  const tri = durees.slice(1).toSorted((a, b) => a - b);
  const part = (p) => tri[Math.min(tri.length - 1, Math.floor(p * tri.length))];
  const total = tri.reduce((s, d) => s + d, 0);
  return { moyenne: 1000 * tri.length / total, mediane: 1000 / part(0.5), lentes5: 1000 / part(0.95), sous30: tri.filter((d) => d > 34).reduce((s, d) => s + d, 0) / total, ...window.neuromiwa.infos() };
};
const rond = (n, d = 1) => Number(n.toFixed(d));
const resumer = ({ moyenne, mediane, lentes5, sous30, rendu, triangles, finesse }) =>
  ({ rendu, triangles, finesse: rond(finesse, 2), 'i/s moyen': rond(moyenne), 'i/s médian': rond(mediane), 'i/s, 5 % les plus lentes': rond(lentes5), 'temps sous 30 i/s (%)': rond(100 * sous30) });
const chaleur = async () => { const t = /temperature: (\d+)/.exec(await adb('shell', 'dumpsys', 'battery')); return t ? Number(t[1]) / 10 : null; };
const site = (options = '') => `http://localhost:${PORT_SITE}/fr/cerveau/${options}`;
// Sauf demande, l'entrée est déjà vue : sinon on mesurerait la tête à la place du cerveau.
const regler = (onglet, reglages) => onglet.evaluer((r) => { localStorage.setItem('neuromiwa.preferences', JSON.stringify(r)); }, { entreeVue: true, ...reglages });

async function capteurs(onglet) {
  await regler(onglet, { image: 'auto' });
  await onglet.aller('about:blank'); await onglet.aller(site());
  await attendre(800);
  await attendre3D(onglet);
  await attendre(1500);
  await onglet.photo('dehors');
  await onglet.evaluer(() => { window.neuromiwa.regarder('entree'); });
  await attendre(6500);
  await onglet.photo('dedans');
  return onglet.evaluer(async () => {
    const o = [], m = [];
    const surO = (e) => { o.push([e.timeStamp, e.alpha, e.beta, e.gamma, e.absolute]); };
    const surM = (e) => { m.push([e.timeStamp, e.accelerationIncludingGravity?.x ?? null, e.acceleration?.x ?? null, e.rotationRate?.alpha ?? null]); };
    addEventListener('deviceorientation', surO); addEventListener('devicemotion', surM);
    await new Promise((r) => { setTimeout(r, 4000); });
    removeEventListener('deviceorientation', surO); removeEventListener('devicemotion', surM);
    const ecartType = (v) => { const x = v.filter((n) => n !== null); const a = x.reduce((s, n) => s + n, 0) / x.length; return Math.sqrt(x.reduce((s, n) => s + (n - a) ** 2, 0) / x.length); };
    const rythme = (l) => l.length > 1 ? 1000 * (l.length - 1) / (l.at(-1)[0] - l[0][0]) : 0;
    return {
      ecran: [innerWidth, innerHeight, devicePixelRatio], memoireGo: navigator.deviceMemory, webgpu: 'gpu' in navigator && Boolean(await navigator.gpu.requestAdapter().catch(() => null)),
      orientation: { mesures: o.length, parSeconde: rythme(o), derniere: o.at(-1)?.slice(1), tremblementDegres: o.length ? [ecartType(o.map((x) => x[2])), ecartType(o.map((x) => x[3]))] : null },
      mouvement: { mesures: m.length, parSeconde: rythme(m), gravite: m.at(-1)?.[1] ?? null, acceleration: m.at(-1)?.[2] ?? null, rotation: m.at(-1)?.[3] ?? null },
    };
  });
}

const CAS = [
  ['150k WebGL 2', 'legere', '?webgl=1&finesse=1.5'], ['300k WebGL 2', 'fine', '?webgl=1&finesse=1.5'],
  ['150k WebGPU', 'legere', '?webgpu=1&finesse=1.5'], ['300k WebGPU', 'fine', '?webgpu=1&finesse=1.5'],
  ['150k WebGL 2, finesse 1', 'legere', '?webgl=1&finesse=1'], ['300k WebGL 2, finesse 1', 'fine', '?webgl=1&finesse=1'],
];
async function matrice(onglet, secondes) {
  const lignes = [];
  for (const [nom, image, options] of CAS) {
    await regler(onglet, { image });
    await onglet.aller('about:blank'); await onglet.aller(site(options));
    try {
      await attendre(800); await attendre3D(onglet); await attendre(2500);
      const dehors = await onglet.evaluer(cadencer, secondes);
      await onglet.photo(`${nom} dehors`);
      await onglet.evaluer(() => { window.neuromiwa.regarder('entree'); });
      const vol = await onglet.evaluer(cadencer, 5.5);
      const dedans = await onglet.evaluer(cadencer, secondes);
      await onglet.photo(`${nom} dedans`);
      for (const [ou, r] of [['dehors', dehors], ['entrée', vol], ['dedans', dedans]]) { lignes.push({ cas: nom, ou, ...resumer(r) }); }
    } catch (erreur) { lignes.push({ cas: nom, ou: 'échec', erreur: erreur.message }); }
    console.table(lignes.slice(-3));
  }
  return { chaleur: await chaleur(), lignes };
}

// Le vrai réglage du site, longtemps : la moitié dehors, la moitié dans le tissu, en alternance.
async function duree(onglet, secondes) {
  await regler(onglet, { image: 'auto', inclinaison: true });
  await onglet.aller('about:blank'); await onglet.aller(site());
  await attendre(800); await attendre3D(onglet);
  const lignes = [];
  for (let t = 0, dedans = false; t < secondes; t += 30, dedans = !dedans) {
    await onglet.evaluer((v) => { window.neuromiwa.regarder(v); }, dedans ? 'entree' : 'depart');
    const ligne = { t, ou: dedans ? 'dedans' : 'dehors', ...resumer(await onglet.evaluer(cadencer, 29)), 'batterie °C': await chaleur() };
    lignes.push(ligne);
    console.log(JSON.stringify(ligne));
  }
  return { lignes };
}

// Lance l'entrée et relève la durée de chaque image, couche par couche, jusqu'au cerveau.
const cadencerEntree = async () => {
  document.querySelector('.traversee .principal').click();
  const couches = new Map();
  await new Promise((fin) => {
    const debut = performance.now();
    let avant = debut;
    const image = (t) => {
      const { phase, traversee } = document.querySelector('.visite').dataset;
      const nom = document.querySelector('.couche-nom strong')?.textContent ?? (phase === 'prete' ? 'Tête' : 'Préparation, tête immobile');
      if (!couches.has(nom)) couches.set(nom, []);
      couches.get(nom).push(t - avant); // le plus léger possible : on mesure
      avant = t;
      if (traversee && t - debut < 60_000) requestAnimationFrame(image); else fin();
    };
    requestAnimationFrame(image);
  });
  return [...couches].map(([couche, d]) => {
    const total = d.reduce((s, x) => s + x, 0);
    return { ou: couche, secondes: Math.round(total / 100) / 10, 'i/s moyen': Math.round(10_000 * d.length / total) / 10, 'pire image (ms)': Math.round(Math.max(...d)), 'temps sous 30 i/s (%)': Math.round(1000 * d.filter((x) => x > 34).reduce((s, x) => s + x, 0) / total) / 10 };
  });
};

// Une première visite complète : l'entrée, puis les ondes, puis le miroir ouvert. De quoi clore les lots 5 et 6.
async function entree(onglet, secondes) {
  await regler(onglet, { image: 'auto', entreeVue: false });
  await onglet.aller('about:blank'); await onglet.aller(site());
  for (let i = 0; i < 80 && !await onglet.evaluer(() => document.querySelector('.visite')?.dataset.moteur === 'true').catch(() => false); i += 1) await attendre(500);
  const couches = await onglet.evaluer(cadencerEntree);
  console.table(couches);
  await attendre3D(onglet);
  const ondes = resumer(await onglet.evaluer(cadencer, secondes));
  await onglet.photo('ondes');
  await onglet.evaluer(() => { location.hash = '#miroir'; });
  await attendre(2000);
  const miroir = resumer(await onglet.evaluer(cadencer, secondes));
  await onglet.photo('miroir');
  console.table([{ ou: 'ondes', ...ondes }, { ou: 'miroir ouvert', ...miroir }]);
  return { couches, ondes, miroir, chaleur: await chaleur() };
}

const [action = 'capteurs', temps] = process.argv.slice(2);
const ACTIONS = { capteurs: (o) => capteurs(o), matrice: (o) => matrice(o, Number(temps ?? 5)), duree: (o) => duree(o, Number(temps ?? 600)), entree: (o) => entree(o, Number(temps ?? 10)) };
if (!ACTIONS[action]) throw new Error(`Action inconnue : ${action}`);
const appareils = (await adb('devices')).split('\n').slice(1).filter((l) => /\tdevice$/.test(l.trim()));
if (appareils.length !== 1) throw new Error(`Il faut un seul téléphone autorisé, ${appareils.length} trouvé(s). Vérifier le débogage USB.`);
await mkdir(SORTIE, { recursive: true });
await adb('reverse', `tcp:${PORT_SITE}`, `tcp:${PORT_SITE}`);
await adb('forward', `tcp:${PORT_CHROME}`, 'localabstract:chrome_devtools_remote');
let onglet = null;
try {
  await adb('shell', 'am', 'start', '-n', 'com.android.chrome/com.google.android.apps.chrome.Main'); // Chrome doit être devant, écran déverrouillé
  await attendre(2500);
  onglet = await ouvrirOnglet(site());
  const resultat = { quand: new Date().toISOString(), modele: await adb('shell', 'getprop', 'ro.product.model'), android: await adb('shell', 'getprop', 'ro.build.version.release'), ...await ACTIONS[action](onglet) };
  await writeFile(path.join(SORTIE, `${action}.json`), `${JSON.stringify(resultat, null, 2)}\n`);
  console.log(JSON.stringify(resultat, null, 1));
} finally {
  await onglet?.fermer().catch(() => undefined);
  await adb('forward', '--remove', `tcp:${PORT_CHROME}`).catch(() => undefined);
  await adb('reverse', '--remove', `tcp:${PORT_SITE}`).catch(() => undefined);
}
