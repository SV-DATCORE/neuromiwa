// L'onde de l'entrée : elle naît dans le cerveau, traverse le miroir et devient un signal dans le réseau. Calculs, puis dessin.
export interface Reseau {
  readonly taille: readonly [number, number];
  readonly boite: readonly [number, number, number, number];
  readonly points: readonly (readonly [number, number])[];
  readonly liens: readonly (readonly [number, number])[];
}
export interface Onde { readonly x: number; readonly y: number; readonly rayon: number; readonly force: number }
export interface Cadrage { readonly echelle: number; readonly x: number; readonly y: number }

const PERIODE_S = 7;
const TRAVERSEE_S = 5.2;
const VIE_S = 6.4;
const DEVANT = 14; // points d'image, devant le front
const DERRIERE = 55;
const SEUIL = 0.05;
const NIVEAUX = [0.3, 0.6, 1] as const;

const borner = (v: number): number => Math.min(1, Math.max(0, v));

// Une seule onde à la fois, une toutes les sept secondes : aucun endroit de l'image ne clignote.
export function ondeA(secondes: number, [x0, y0, x1, y1]: Reseau['boite']): Onde {
  const age = secondes % PERIODE_S;
  return { x: x0 + (x1 - x0) * 0.1, y: y0 + (y1 - y0) * 0.45, rayon: age / TRAVERSEE_S * (x1 - x0), force: borner(age * 1.6) * borner(VIE_S - age) };
}
export function eclat({ x, y, rayon, force }: Onde, [px, py]: readonly [number, number]): number {
  const ecart = Math.hypot(px - x, py - y) - rayon;
  return force * (ecart > 0 ? borner(1 - ecart / DEVANT) : Math.exp(ecart / DERRIERE));
}
// Le même cadrage que « background: center / cover ».
export function cadrer(largeur: number, hauteur: number, [l, h]: Reseau['taille']): Cadrage {
  const echelle = Math.max(largeur / l, hauteur / h);
  return { echelle, x: (largeur - l * echelle) / 2, y: (hauteur - h * echelle) / 2 };
}

// Rend un dessinateur qui garde son calque de travail d'une image à l'autre.
export function creerDessin(toile: HTMLCanvasElement, silhouette: CanvasImageSource, reseau: Reseau): (secondes: number, part: number) => void {
  const [l, h] = reseau.taille;
  const calque = Object.assign(document.createElement('canvas'), { width: l / 2, height: h / 2 });
  const [d, c] = [toile.getContext('2d'), calque.getContext('2d')];
  if (!d || !c) return () => undefined; // sans dessin 2D, l'image fixe suffit
  const surLaChair = (onde: Onde): void => {
    c.setTransform(0.5, 0, 0, 0.5, 0, 0);
    c.globalCompositeOperation = 'copy';
    const lueur = c.createRadialGradient(onde.x, onde.y, Math.max(0, onde.rayon - 90), onde.x, onde.y, onde.rayon + 10);
    [[0, 0], [0.62, 0.42], [0.9, 0.95], [1, 0]].forEach(([place = 0, a = 0]) => { lueur.addColorStop(place, `rgba(${a > 0.5 ? '110,215,255' : '40,140,255'},${a * onde.force})`); });
    c.fillStyle = lueur;
    c.fillRect(0, 0, l, h);
    c.globalCompositeOperation = 'destination-in';
    c.drawImage(silhouette, 0, 0, l, h);
    d.drawImage(calque, 0, 0, l, h);
  };
  const dansLeReseau = (onde: Onde): void => {
    const forces = reseau.points.map((p) => eclat(onde, p));
    NIVEAUX.forEach((haut, n) => {
      const bas = n ? NIVEAUX[n - 1] ?? 0 : SEUIL;
      d.beginPath();
      for (const [a, b] of reseau.liens) {
        const f = ((forces[a] ?? 0) + (forces[b] ?? 0)) / 2;
        const [p, q] = [reseau.points[a], reseau.points[b]];
        if (!p || !q || f <= bas || f > haut) continue;
        d.moveTo(p[0], p[1]);
        d.lineTo(q[0], q[1]);
      }
      d.lineWidth = 1 + haut;
      d.strokeStyle = `rgba(150,226,255,${haut * 0.9})`;
      d.stroke();
    });
    reseau.points.forEach(([x, y], i) => {
      const f = forces[i] ?? 0;
      if (f <= SEUIL) return;
      d.beginPath();
      d.fillStyle = `rgba(200,241,255,${Math.min(1, f + 0.15)})`;
      d.arc(x, y, 2 + 3 * f, 0, 2 * Math.PI);
      d.fill();
    });
  };
  return (secondes, part) => {
    const { width, height } = toile;
    const { echelle, x, y } = cadrer(width, height, reseau.taille);
    const onde = ondeA(secondes, reseau.boite);
    d.setTransform(1, 0, 0, 1, 0, 0);
    d.clearRect(0, 0, width, height);
    for (const [debut, large, dessiner] of [[0, width * part, surLaChair], [width * part, width * (1 - part), dansLeReseau]] as const) {
      d.save();
      d.beginPath();
      d.rect(debut, 0, large, height);
      d.clip();
      d.setTransform(echelle, 0, 0, echelle, x, y);
      dessiner(onde);
      d.restore();
    }
  };
}
