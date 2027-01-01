// Grille spatiale : on ne teste que les obstacles proches, même sur une grande carte.
const C = 8, VIDE = [];
const cle = (i, j) => (i + 512) * 1024 + (j + 512);

export class Grille {
  constructor() { this.cases = new Map(); this.places = new Map(); }
  ajouter(o, x0, x1, z0, z1) {
    const liste = [];
    for (let i = Math.floor((x0 - 2) / C); i <= Math.floor((x1 + 2) / C); i++)
      for (let j = Math.floor((z0 - 2) / C); j <= Math.floor((z1 + 2) / C); j++) {
        const k = cle(i, j);
        if (!this.cases.has(k)) this.cases.set(k, []);
        this.cases.get(k).push(o);
        liste.push(k);
      }
    this.places.set(o, liste);
  }
  retirer(o) {
    for (const k of this.places.get(o) || VIDE) {
      const l = this.cases.get(k);
      l.splice(l.indexOf(o), 1);
    }
    this.places.delete(o);
  }
  autour(x, z) { return this.cases.get(cle(Math.floor(x / C), Math.floor(z / C))) || VIDE; }
  leLong(o, d, max) {
    const res = new Set(), plat = Math.hypot(d.x, d.z), pas = plat > 1e-3 ? 3 / plat : max;
    for (let t = 0; t < max + pas; t += pas) {
      const u = Math.min(t, max);
      for (const x of this.autour(o.x + d.x * u, o.z + d.z * u)) res.add(x);
    }
    return res;
  }
}
