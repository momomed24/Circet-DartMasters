// Voitures décapotables et motos pilotables.
import * as THREE from 'three';
import { fusionner } from './corps.js';
import { SITES, hauteurTerrain } from './monde.js';

const TYPES = {
  voiture: { nom: 'Voiture', vmax: 24, accel: 13, braquage: 1.8, rayon: 1.35, siege: .95, place: [-.45, -.15] },
  moto: { nom: 'Moto', vmax: 30, accel: 18, braquage: 2.4, rayon: .65, siege: .92, place: [0, -.25] }
};
const std = (color, roughness = .6, metalness = .2) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const pneu = std(0x141414, .9, 0), chrome = std(0xd5dbe2, .18, .95), noir = std(0x22242a, .6);
const verre = new THREE.MeshPhysicalMaterial({ color: 0x8fb8d8, transparent: true, opacity: .4, roughness: .05, metalness: .3 });
const phare = new THREE.MeshStandardMaterial({ color: 0x333333, emissive: 0xfff0b0, emissiveIntensity: 2.5 });
const feu = new THREE.MeshStandardMaterial({ color: 0x330000, emissive: 0xff2020, emissiveIntensity: 2 });

function modele(type, couleur) {
  const g = new THREE.Group(), corps = new THREE.Group(), roues = [];
  const vernis = new THREE.MeshPhysicalMaterial({ color: couleur, metalness: .55, roughness: .3, clearcoat: 1, clearcoatRoughness: .04 });
  const p = (geo, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; corps.add(m); return m; };
  const boite = (l, h, q, mat, x, y, z, rx) => p(new THREE.BoxGeometry(l, h, q), mat, x, y, z, rx);
  const cyl = (r, long, mat, x, y, z, rx = 0) => p(new THREE.CylinderGeometry(r, r, long, 14), mat, x, y, z, rx);
  const roue = (r, l, x, z) => {
    const w = new THREE.Group();
    const a = new THREE.Mesh(new THREE.TorusGeometry(r - l / 2, l / 2, 10, 20).rotateY(Math.PI / 2), pneu);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(r * .5, r * .5, l * .9, 10).rotateZ(Math.PI / 2), chrome);
    const c = new THREE.Mesh(new THREE.BoxGeometry(l * .95, r * 1.2, .07), noir);
    a.castShadow = true;
    w.add(a, b, c);
    w.position.set(x, r, z);
    g.add(w);
    roues.push(w);
  };
  if (type === 'voiture') {
    boite(2, .45, 4.2, vernis, 0, .7, 0);
    boite(1.9, .22, 1.5, vernis, 0, 1.02, 1.3, .07);              // capot
    boite(1.9, .3, .9, vernis, 0, 1.05, -1.6);                    // coffre
    for (const c of [-1, 1]) {
      boite(.16, .35, 1.9, vernis, c * .93, 1.07, -.25);          // portières
      boite(.06, .55, .06, chrome, c * .88, 1.4, .58, -.45);      // montants du pare-brise
      cyl(.1, .06, phare, c * .65, .82, 2.11, Math.PI / 2);
      boite(.35, .14, .05, feu, c * .65, .85, -2.11);
      boite(.7, .18, .7, noir, c * .45, .98, -.35);               // sièges
      boite(.7, .6, .18, noir, c * .45, 1.3, -.75, -.18);
    }
    boite(1.8, .06, .06, chrome, 0, 1.64, .45);
    boite(1.76, .52, .03, verre, 0, 1.38, .58, -.45);
    boite(2.05, .18, .15, chrome, 0, .55, 2.12); boite(2.05, .18, .15, chrome, 0, .55, -2.12);
    p(new THREE.TorusGeometry(.2, .035, 8, 16), noir, -.45, 1.3, .3, -.4);
    for (const x of [-1, 1]) for (const z of [-1.4, 1.4]) roue(.46, .3, x, z);
  } else {
    roue(.46, .18, 0, .88); roue(.46, .2, 0, -.82);
    boite(.34, .38, 1, noir, 0, .62, 0);
    p(new THREE.SphereGeometry(.28, 16, 10), vernis, 0, .93, .2).scale.set(.85, .7, 1.5);
    boite(.3, .12, .75, noir, 0, .9, -.35);
    boite(.28, .16, .5, vernis, 0, .88, -.86, .2);
    for (const c of [-1, 1]) {
      cyl(.04, .82, chrome, c * .12, .85, .74, -.42);              // fourche
      cyl(.07, .9, chrome, c * .2, .42, -.55, Math.PI / 2);        // échappements
      cyl(.045, .22, noir, c * .36, 1.23, .5).rotation.z = Math.PI / 2;
    }
    boite(.72, .05, .05, chrome, 0, 1.23, .52);
    cyl(.13, .12, phare, 0, 1.08, .72, Math.PI / 2);
    boite(.2, .09, .05, feu, 0, .92, -1.12);
  }
  fusionner(corps);
  g.add(corps);
  return { g, roues, rayonRoue: .46 };
}

export class Vehicule {
  constructor(scene, type, couleur, x, z, cap) {
    this.type = type; this.d = TYPES[type];
    const m = modele(type, couleur);
    this.objet = m.g; this.roues = m.roues;
    this.objet.rotation.order = 'YXZ';
    this.pos = new THREE.Vector3(x, hauteurTerrain(x, z), z);
    this.cap = cap; this.v = 0; this.vy = 0;
    scene.add(this.objet);
    this.placer(0);
  }

  // gaz et volant entre -1 et 1
  rouler(monde, dt, gaz, volant) {
    const d = this.d;
    if (gaz) this.v += gaz * d.accel * (gaz * this.v < 0 ? 2.2 : 1) * dt;
    else this.v *= Math.pow(.45, dt);
    this.v = THREE.MathUtils.clamp(this.v, -d.vmax * .35, d.vmax);
    this.cap -= volant * d.braquage * dt * THREE.MathUtils.clamp(this.v / 7, -1, 1);
    const ax = this.pos.x, az = this.pos.z;
    this.pos.x += Math.sin(this.cap) * this.v * dt;
    this.pos.z += Math.cos(this.cap) * this.v * dt;
    const vx = this.pos.x, vz = this.pos.z;
    monde.collision(this.pos, d.rayon);
    if (Math.hypot(this.pos.x - vx, this.pos.z - vz) > .02) this.v *= .55;         // choc
    if (hauteurTerrain(this.pos.x, this.pos.z) < .1 || Math.abs(this.pos.x) > 315 || Math.abs(this.pos.z) > 315) {
      this.pos.x = ax; this.pos.z = az; this.v = 0;                                  // pas dans l'eau
    }
    const sol = monde.sol(this.pos.x, this.pos.z, this.pos.y, .8);
    this.vy -= 22 * dt;
    this.pos.y += this.vy * dt;
    if (this.pos.y <= sol + .15) { this.pos.y = sol; this.vy = 0; }
    this.placer(dt, volant);
  }

  placer(dt, volant = 0) {
    const s = Math.sin(this.cap), c = Math.cos(this.cap), h = (a, b) => hauteurTerrain(this.pos.x + s * a + c * b, this.pos.z + c * a - s * b);
    this.objet.position.copy(this.pos);
    this.objet.rotation.y = this.cap;
    this.objet.rotation.x = THREE.MathUtils.clamp(Math.atan2(h(-1.4, 0) - h(1.4, 0), 2.8), -.4, .4);
    this.objet.rotation.z = this.type === 'moto'
      ? volant * Math.min(1, Math.abs(this.v) / 14) * .42                           // la moto penche
      : THREE.MathUtils.clamp(Math.atan2(h(0, 1) - h(0, -1), 2), -.3, .3);
    for (const r of this.roues) r.rotation.x += this.v * dt / .46;
  }

  // position du conducteur
  assise(out) {
    const [x, z] = this.d.place, s = Math.sin(this.cap), c = Math.cos(this.cap);
    return out.set(this.pos.x + x * c + z * s, this.pos.y, this.pos.z - x * s + z * c);
  }
}

// une voiture et une moto par lieu, garées au bord
export function garer(scene) {
  const couleurs = [0xd6232f, 0x1769d1, 0xf2b90f, 0x14a06a, 0x7b2fbe, 0xf06a1a, 0x111418, 0xe8e8e8];
  const liste = [];
  SITES.forEach(([x, z], i) => {
    liste.push(new Vehicule(scene, 'voiture', couleurs[i % 8], x + 2.5, z - 2, Math.PI / 2));
    liste.push(new Vehicule(scene, 'moto', couleurs[(i + 3) % 8], x - 3.5, z + 2.5, -Math.PI / 2));
  });
  return liste;
}
