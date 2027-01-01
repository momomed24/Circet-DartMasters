// Personnages (joueur et bots), armes.
import * as THREE from 'three';
import { teteMalek } from './malek.js';

export const ARMES = {
  pioche: { nom: 'Pioche', icone: '⛏️', degats: 20, cadence: .45, portee: 3.2, disp: 0, plombs: 1, chargeur: 0 },
  fusil: { nom: 'Fusil', icone: '🔫', degats: 17, cadence: .14, portee: 120, disp: .018, plombs: 1, chargeur: 30, recharge: 1.7, auto: true, couleur: 0x2266ff },
  pompe: { nom: 'Pompe', icone: '💥', degats: 13, cadence: .9, portee: 30, disp: .07, plombs: 8, chargeur: 5, recharge: 2.2, couleur: 0xff6a00 },
  sniper: { nom: 'Précision', icone: '🎯', degats: 90, cadence: 1.4, portee: 260, disp: .001, plombs: 1, chargeur: 1, recharge: 2, zoom: 4, couleur: 0xb040ff }
};

const G = {
  torse: new THREE.CapsuleGeometry(.34, .45, 4, 12),
  tete: new THREE.SphereGeometry(.26, 18, 14),
  membre: new THREE.CapsuleGeometry(.12, .55, 3, 8).translate(0, -.38, 0),
  visiere: new THREE.BoxGeometry(.34, .1, .08),
  canon: new THREE.BoxGeometry(.11, .16, .9),
  crosse: new THREE.BoxGeometry(.1, .24, .28),
  lueur: new THREE.BoxGeometry(.13, .03, .5),
  manche: new THREE.BoxGeometry(.07, .07, .9),
  fer: new THREE.BoxGeometry(.08, .6, .1),
  aile: new THREE.ConeGeometry(2.2, .7, 4, 1, true)
};

export function modeleArme(id, mats) {
  const g = new THREE.Group();
  const p = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  if (id === 'pioche') {
    p(G.manche, mats.bois, 0, 0, .35);
    p(G.fer, mats.metal, 0, 0, .78);
  } else {
    p(G.canon, mats.vernis[id], 0, 0, .35).scale.z = id === 'sniper' ? 1.5 : 1;
    p(G.crosse, mats.metal, 0, -.1, -.05);
    p(G.lueur, mats.neon[id], 0, .09, .35);
  }
  return g;
}

export function matsArmes(bois, tex) {
  const vernis = {}, neon = {};
  for (const [id, a] of Object.entries(ARMES)) {
    if (!a.couleur) continue;
    vernis[id] = new THREE.MeshPhysicalMaterial({ color: a.couleur, metalness: .8, roughness: .3, clearcoat: 1, clearcoatRoughness: .05, normalMap: tex.metal.normalMap });
    neon[id] = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: a.couleur, emissiveIntensity: 4 });
  }
  const metal = new THREE.MeshStandardMaterial({ map: tex.metal.map, normalMap: tex.metal.normalMap, roughnessMap: tex.metal.roughnessMap, metalness: .9 });
  return { vernis, neon, metal, bois };
}

export class Perso {
  constructor(scene, mats, couleur, nom) {
    this.nom = nom;
    this.mats = mats;
    this.pos = new THREE.Vector3();
    this.vy = 0; this.cap = 0; this.tangage = 0;
    this.vie = 100; this.bouclier = 0; this.mort = false;
    this.auSol = false; this.chute = true;
    this.attente = 0; this.marche = 0; this.elims = 0;

    const armure = new THREE.MeshPhysicalMaterial({ color: couleur, roughness: .42, metalness: .25, clearcoat: .7, clearcoatRoughness: .15 });
    const tissu = new THREE.MeshStandardMaterial({ color: 0x2b3042, roughness: .9 });
    const peau = new THREE.MeshStandardMaterial({ color: 0xe0ac82, roughness: .65 });
    const visiere = new THREE.MeshStandardMaterial({ color: 0x001018, emissive: 0x33e0ff, emissiveIntensity: 2.5 });
    const g = this.objet = new THREE.Group();
    const p = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
    const heros = nom === 'Malek';
    p(G.torse, heros ? tissu : armure, 0, 1.15, 0);
    if (heros) {
      tissu.color.set(0x14161c);
      const tete = teteMalek();
      tete.position.y = 1.8;
      g.add(tete);
      p(G.lueur, new THREE.MeshStandardMaterial({ color: 0, emissive: couleur, emissiveIntensity: 2 }), 0, 1.2, -.34).scale.set(2.2, 4, .4);
    } else {
      p(G.tete, peau, 0, 1.78, 0);
      p(G.tete, armure, 0, 1.86, -.04).scale.set(1.1, .8, 1.1);
      p(G.visiere, visiere, 0, 1.8, .23);
    }
    this.jambes = [-.18, .18].map(x => p(G.membre, tissu, x, .8, 0));
    this.bras = [-.45, .45].map(x => p(G.membre, armure, x, 1.42, 0));
    this.main = new THREE.Group();
    this.main.position.set(-.34, 1.18, .25);
    g.add(this.main);
    this.aile = p(G.aile, new THREE.MeshPhysicalMaterial({ color: couleur, side: THREE.DoubleSide, clearcoat: 1, roughness: .25 }), 0, 2.9, 0);
    scene.add(g);
  }

  equiper(id) {
    this.arme = id;
    this.main.clear();
    this.main.add(modeleArme(id, this.mats));
  }

  blesser(d, tempete = false) {
    if (!tempete && this.bouclier > 0) {
      const a = Math.min(this.bouclier, d);
      this.bouclier -= a; d -= a;
    }
    this.vie -= d;
    if (this.vie <= 0) { this.vie = 0; this.mort = true; }
  }

  // dx, dz : vitesse horizontale voulue
  bouger(monde, dt, dx, dz) {
    this.pos.x += dx * dt; this.pos.z += dz * dt;
    const limite = 158;
    this.pos.x = THREE.MathUtils.clamp(this.pos.x, -limite, limite);
    this.pos.z = THREE.MathUtils.clamp(this.pos.z, -limite, limite);
    monde.collision(this.pos);
    this.vy -= 22 * dt;
    if (this.chute) this.vy = Math.max(this.vy, -11);
    this.pos.y += this.vy * dt;
    const sol = Math.max(monde.sol(this.pos.x, this.pos.z, this.pos.y - Math.min(0, this.vy * dt)), -.9);
    if (this.pos.y <= sol + (this.auSol && this.vy <= 0 ? .4 : 0)) {
      if (this.vy < -26) this.blesser((-this.vy - 26) * 5, true);
      this.pos.y = sol; this.vy = 0; this.auSol = true; this.chute = false;
    } else this.auSol = false;

    const v = Math.hypot(dx, dz);
    this.marche += dt * v * 1.8;
    const balance = this.auSol ? Math.sin(this.marche) * Math.min(v / 6, 1) * .9 : .5;
    this.jambes[0].rotation.x = balance; this.jambes[1].rotation.x = -balance;
    const coup = this.arme === 'pioche' ? Math.max(0, this.attente) * 3 : 0;
    this.bras[0].rotation.x = -1.25 + this.tangage * -.6 + coup;
    this.bras[1].rotation.x = this.chute ? -2.9 : -1.1 + this.tangage * -.6;
    this.main.rotation.x = -this.tangage + coup;
    this.aile.visible = this.chute;
    this.objet.position.copy(this.pos);
    this.objet.rotation.y = this.cap;
  }
}
