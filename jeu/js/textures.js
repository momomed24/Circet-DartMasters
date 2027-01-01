// Textures procédurales : couleur, normal map, rugosité et alpha, sans aucun fichier image.
import * as THREE from 'three';

export function alea(graine) {
  return () => ((graine = (graine * 16807) % 2147483647) - 1) / 2147483646;
}

function grille(n, graine) {
  const r = alea(graine), g = new Float32Array(n * n);
  for (let i = 0; i < g.length; i++) g[i] = r();
  return g;
}
const G = grille(256, 1234);
const lisse = t => t * t * (3 - 2 * t);
export function bruit(x, y, periode = 256) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = lisse(x - xi), fy = lisse(y - yi);
  const v = (i, j) => G[(((j % periode) + periode) % periode) * 256 + (((i % periode) + periode) % periode)];
  const a = v(xi, yi) + (v(xi + 1, yi) - v(xi, yi)) * fx;
  const b = v(xi, yi + 1) + (v(xi + 1, yi + 1) - v(xi, yi + 1)) * fx;
  return a + (b - a) * fy;
}
// bruit fractal raccordable sur [0,1)
function fbm(u, v, f) {
  return bruit(u * f, v * f, f) * .55 + bruit(u * f * 2, v * f * 2, f * 2) * .3 + bruit(u * f * 4, v * f * 4, f * 4) * .15;
}

function toile(t, dessin) {
  const c = document.createElement('canvas');
  c.width = c.height = t;
  const x = c.getContext('2d'), img = x.createImageData(t, t);
  for (let j = 0; j < t; j++) for (let i = 0; i < t; i++) {
    const [r, g, b] = dessin(i / t, j / t, i, j);
    img.data.set([r, g, b, 255], (j * t + i) * 4);
  }
  x.putImageData(img, 0, 0);
  return c;
}

function texture(canvas, couleur = false) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  if (couleur) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// hauteur(u,v) -> [0,1] ; teinte(h,u,v) -> [r,g,b]
function matiere(hauteur, teinte, force, rugo = [200, 60], t = 256) {
  const H = new Float32Array(t * t);
  for (let j = 0; j < t; j++) for (let i = 0; i < t; i++) H[j * t + i] = hauteur(i / t, j / t);
  const h = (i, j) => H[((j + t) % t) * t + ((i + t) % t)];
  const map = texture(toile(t, (u, v, i, j) => teinte(h(i, j), u, v)), true);
  const normalMap = texture(toile(t, (u, v, i, j) => {
    const dx = (h(i - 1, j) - h(i + 1, j)) * force, dy = (h(i, j + 1) - h(i, j - 1)) * force;
    const l = Math.hypot(dx, dy, 1);
    return [(dx / l + 1) * 127.5, (dy / l + 1) * 127.5, (1 / l + 1) * 127.5];
  }));
  const roughnessMap = texture(toile(t, (u, v, i, j) => { const r = rugo[0] + (h(i, j) - .5) * rugo[1]; return [r, r, r]; }));
  return { map, normalMap, roughnessMap };
}

const melange = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const borne = x => Math.min(1, Math.max(0, x));

export function creerTextures() {
  const sol = matiere((u, v) => fbm(u, v, 16), h => melange([150, 150, 140], [255, 255, 245], borne((h - .25) * 2)), 3, [235, 40]);
  const bois = matiere(
    (u, v) => (u * 6 % 1 < .04 ? 0 : .5 + fbm(u, v * .25, 32) * .5),
    (h, u) => melange([70, 42, 22], [196, 142, 86], borne(h * 1.2 - .2 + (Math.floor(u * 6) % 2) * .08)), 4, [170, 80]);
  const pierre = matiere((u, v) => fbm(u, v, 8), h => melange([80, 82, 88], [190, 188, 180], borne((h - .3) * 2.2)), 7, [210, 70]);
  const brique = matiere(
    (u, v) => {
      const ligne = Math.floor(v * 8), x = (u * 4 + (ligne % 2) * .5) % 1;
      return (v * 8 % 1 < .09 || x < .045) ? 0 : .7 + fbm(u, v, 32) * .3;
    },
    h => (h === 0 ? [188, 180, 168] : melange([120, 52, 38], [196, 108, 76], borne((h - .7) * 3.5))), 3, [220, 40]);
  const metal = matiere((u, v) => fbm(u * .2, v, 64), h => melange([120, 126, 136], [200, 205, 214], h), 1, [110, 60], 128);
  const eau = matiere((u, v) => fbm(u, v, 8), () => [255, 255, 255], 5, [60, 0]);

  // Alpha mapping : feuillage et herbe découpés par une carte de transparence
  const masque = (t, dessin) => {
    const c = document.createElement('canvas');
    c.width = c.height = t;
    const x = c.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, t, t);
    x.fillStyle = x.strokeStyle = '#fff';
    dessin(x, t, alea(77));
    return texture(c);
  };
  const feuilles = masque(256, (x, t, r) => {
    for (let i = 0; i < 420; i++) {
      const a = r() * 7, d = Math.sqrt(r()) * t * .43;
      x.beginPath();
      x.ellipse(t / 2 + Math.cos(a) * d, t / 2 + Math.sin(a) * d, 12, 5.5, r() * 7, 0, 7);
      x.fill();
    }
  });
  const herbe = masque(128, (x, t, r) => {
    for (let i = 0; i < 34; i++) {
      const b = 8 + r() * (t - 16);
      x.beginPath();
      x.moveTo(b - 3.5, t); x.lineTo(b + (r() - .5) * 34, 6 + r() * 60); x.lineTo(b + 3.5, t);
      x.fill();
    }
  });
  return { sol, bois, pierre, brique, metal, eau, feuilles, herbe };
}
