// Personnages (joueur et bots), armes.
import * as THREE from 'three';
import { profil, tenue, pioche } from './profil.js';
import { teteAmi } from './malek.js';
import { ami } from './amis.js';
import { creerCorps, animer, fusionner } from './corps.js';
import { matieresHaut } from './vetements.js';

export const ARMES = {
  pistolet: { nom: 'Pistolet', icone: '🔫', degats: 24, cadence: .3, portee: 70, disp: .014, plombs: 1, chargeur: 12, recharge: 1.2, couleur: 0x9aa4b5 },
  rafale: { nom: 'Mitraillette', icone: '⚡', degats: 12, cadence: .08, portee: 55, disp: .035, plombs: 1, chargeur: 35, recharge: 2, auto: true, couleur: 0x22c55e },
  pioche: { nom: 'Pioche', icone: '⛏️', degats: 20, cadence: .45, portee: 3.2, disp: 0, plombs: 1, chargeur: 0 },
  fusil: { nom: 'Fusil', icone: '🏹', degats: 17, cadence: .14, portee: 120, disp: .018, plombs: 1, chargeur: 30, recharge: 1.7, auto: true, couleur: 0x2266ff },
  pompe: { nom: 'Pompe', icone: '💥', degats: 13, cadence: .9, portee: 30, disp: .07, plombs: 8, chargeur: 5, recharge: 2.2, couleur: 0xff6a00 },
  sniper: { nom: 'Précision', icone: '🎯', degats: 90, cadence: 1.4, portee: 260, disp: .001, plombs: 1, chargeur: 1, recharge: 2, zoom: 4, couleur: 0xb040ff }
};

const G = {
  boule: new THREE.SphereGeometry(1, 16, 12),
  calotte: new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI * .5),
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
    p(G.manche, mats.pioche?.manche || mats.bois, 0, 0, .35);
    p(G.fer, mats.pioche?.fer || mats.metal, 0, 0, .78);
  } else {
    p(G.canon, mats.vernis[id], 0, 0, .35).scale.z = id === 'sniper' ? 1.5 : 1;
    p(G.crosse, mats.metal, 0, -.1, -.05);
    p(G.lueur, mats.neon[id], 0, .09, .35);
  }
  return g;
}

export function matsPioche(p) {
  if (!p.fer) return null;
  return {
    manche: new THREE.MeshStandardMaterial({ color: p.manche, roughness: .7 }),
    fer: new THREE.MeshPhysicalMaterial({ color: p.fer, metalness: .7, roughness: .22, clearcoat: 1, emissive: p.lueur ? p.fer : 0, emissiveIntensity: p.lueur || 0 })
  };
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

// Tête des adversaires
function teteBot(peau, cheveux) {
  const g = new THREE.Group();
  const yeux = new THREE.MeshStandardMaterial({ color: 0x1c120c, roughness: .2 });
  const p = (geo, mat, x, y, z, sx, sy = sx, sz = sx) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); g.add(m); return m; };
  p(G.boule, peau, 0, 0, 0, .23, .28, .24);
  p(G.boule, peau, 0, -.05, .23, .035, .055, .04);
  for (const c of [-1, 1]) {
    p(G.boule, yeux, c * .085, .03, .22, .026);
    p(G.boule, peau, c * .23, 0, 0, .03, .065, .045);
  }
  p(G.calotte, cheveux, 0, .03, -.025, .25, .29, .265).rotation.x = -.3;
  return g;
}

// casques, chapeaux, cape et masque des tenues
function accessoire(corps, t, k) {
  const g = new THREE.Group();
  g.scale.setScalar(.6 * k);
  corps.cou.add(g);
  const std = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: .45, ...extra });
  const m = (geo, mat, x, y, z, parent = g) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  const dome = (r, angle) => new THREE.SphereGeometry(r, 24, 14, 0, Math.PI * 2, 0, angle);
  if (t.accessoire === 'casque') {            // astronaute : bulle transparente
    m(new THREE.SphereGeometry(.44, 28, 20), new THREE.MeshPhysicalMaterial({ color: 0xbfe4ff, transparent: true, opacity: .22, roughness: .02, metalness: .4, clearcoat: 1, depthWrite: false }), 0, .02, 0).castShadow = false;
    m(new THREE.TorusGeometry(.27, .055, 10, 28), std(0xdfe4ea, { metalness: .7 }), 0, -.34, 0).rotation.x = Math.PI / 2;
    m(new THREE.BoxGeometry(.34, .42, .18), std(0xdfe4ea), 0, .3, -.21, corps.buste);
  } else if (t.accessoire === 'heaume') {     // chevalier
    const acier = std(0xaeb6c2, { metalness: .9, roughness: .3 });
    m(dome(.31, Math.PI * .42), acier, 0, .06, -.01);
    m(new THREE.CylinderGeometry(.31, .3, .22, 24, 1, true, Math.PI * .35, Math.PI * 1.3), std(0xaeb6c2, { metalness: .9, side: THREE.DoubleSide }), 0, -.02, -.01);
    m(new THREE.BoxGeometry(.06, .24, .42), std(0xc4202c), 0, .39, -.05);
  } else if (t.accessoire === 'chapeau') {    // pirate
    const feutre = std(0x161313, { roughness: .85 });
    m(new THREE.CylinderGeometry(.43, .43, .035, 28), feutre, 0, .23, -.02);
    m(dome(.27, Math.PI * .5), feutre, 0, .23, -.02);
    m(new THREE.TorusGeometry(.27, .025, 8, 28), std(0xd8a520, { metalness: .8 }), 0, .26, -.02).rotation.x = Math.PI / 2;
  } else if (t.accessoire === 'masque') {     // ninja
    const toile = std(t.haut, { roughness: .9, side: THREE.DoubleSide });
    m(new THREE.CylinderGeometry(.25, .18, .2, 24, 1, true), toile, 0, -.15, .012);
    m(new THREE.TorusGeometry(.245, .03, 8, 28), std(t.detail), 0, .15, -.005).rotation.x = Math.PI / 2 - .25;
  }
  if (t.cape) {
    const forme = new THREE.PlaneGeometry(.5, .95, 1, 6), p = forme.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const bas = .5 - p.getY(i) / .95;
      p.setX(i, p.getX(i) * (.8 + bas * .6));
      p.setZ(i, -bas * bas * .22);
    }
    forme.computeVertexNormals();
    m(forme, std(t.cape, { side: THREE.DoubleSide, roughness: .6 }), 0, .02, -.16, corps.buste);
  }
}

export class Perso {
  constructor(scene, mats, couleur, nom, habit, outil) {
    this.nom = nom;
    this.mats = mats;
    this.pos = new THREE.Vector3();
    this.vy = 0; this.cap = 0; this.tangage = 0;
    this.vie = 100; this.bouclier = 0; this.mort = false;
    this.auSol = false; this.chute = true; this.libre = false; this.bus = false;
    this.attente = 0; this.elims = 0;

    const def = ami(nom);
    const heros = !!habit || nom === profil.perso;
    // le joueur porte la tenue choisie ; « Classique » garde les vêtements du personnage
    const choisie = heros ? habit || tenue() : null;
    const t = choisie && choisie.id !== 'classique' ? choisie : def;
    if (heros) this.mats = { ...mats, pioche: matsPioche(outil || pioche()) };
    if (t) couleur = t.detail;
    const std = (color, roughness = .8) => new THREE.MeshStandardMaterial({ color, roughness });
    const hasard = liste => liste[Math.floor(Math.random() * liste.length)];
    const peau = std(def ? def.peau : hasard([0xf0c6a0, 0xd9a583, 0xa9714b, 0x6e4630]), .62);
    const materiaux = {
      peau,
      haut: std(t ? t.haut : couleur, .85),
      pantalon: std(t ? t.pantalon : hasard([0x2b3042, 0x4a4436, 0x3d4a3a, 0x222222])),
      chaussure: std(t ? t.chaussure : 0x2a211c, .5),
      detail: std(t ? t.detail : 0x111111, .6)
    };
    if (t?.lumineux) { materiaux.detail.emissive.set(t.detail); materiaux.detail.emissiveIntensity = 2.5; }
    if (t?.metal) { materiaux.haut.metalness = t.metal; materiaux.haut.roughness = .28; }
    if (t && t === def) Object.assign(materiaux, matieresHaut(def, peau));
    const tete = def ? teteAmi(def) : teteBot(peau, std(hasard([0x17100c, 0x4a2c16, 0x8a5a2b, 0xc9a45c]), .9));
    tete.scale.setScalar(.6 * (def?.tete || 1));
    this.taille = def?.taille || 1;
    fusionner(tete);
    this.corps = creerCorps(materiaux, tete);
    const g = this.objet = this.corps.racine;
    g.scale.setScalar(this.taille);
    if (def?.fille) { g.scale.x *= .93; g.scale.z *= .93; }
    this.main = this.corps.prise;
    if (choisie?.accessoire) accessoire(this.corps, choisie, tete.scale.x / .6);
    this.aile = new THREE.Mesh(G.aile, new THREE.MeshPhysicalMaterial({ color: couleur, side: THREE.DoubleSide, clearcoat: 1, roughness: .25 }));
    this.aile.position.y = 2.75;
    this.aile.castShadow = true;
    g.add(this.aile);
    scene.add(g);
  }

  // place le personnage sur son siège
  asseoir(v, dt) {
    v.assise(this.pos);
    this.assis = v.type; this.siege = v.d.siege; this.auSol = true; this.chute = false; this.libre = false; this.vy = 0;
    this.cap = v.cap; this.tangage = 0;
    animer(this.corps, dt, { vit: 0, avant: 1, cote: 0, auSol: true, assis: v.type, tangage: 0 });
    this.main.visible = false; this.aile.visible = false;
    this.objet.position.copy(this.pos);
    this.objet.position.y += v.d.siege - .94 * this.taille;
    this.objet.rotation.set(0, v.cap, 0);
  }
  descendre() { this.assis = null; this.main.visible = true; }

  equiper(id) {
    this.arme = id;
    this.main.clear();
    const arme = modeleArme(id, this.mats);
    if (id === 'pioche') arme.scale.setScalar(.65);
    this.main.add(arme);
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
    const ax = this.pos.x, az = this.pos.z;
    this.pos.x += dx * dt; this.pos.z += dz * dt;
    const limite = 315;
    this.pos.x = THREE.MathUtils.clamp(this.pos.x, -limite, limite);
    this.pos.z = THREE.MathUtils.clamp(this.pos.z, -limite, limite);
    monde.collision(this.pos);
    this.vy -= 22 * dt;
    if (this.chute) this.vy = Math.max(this.vy, this.libre ? -28 : -7);
    this.pos.y += this.vy * dt;
    const sol = Math.max(monde.sol(this.pos.x, this.pos.z, this.pos.y - Math.min(0, this.vy * dt)), -.9);
    if (this.pos.y <= sol + (this.auSol && this.vy <= 0 ? .4 : 0)) {
      if (this.vy < -26) this.blesser((-this.vy - 26) * 5, true);
      this.pos.y = sol; this.vy = 0; this.auSol = true; this.chute = false; this.libre = false;
    } else this.auSol = false;

    this.dessiner(dt, ax, az);
  }

  dessiner(dt, ax, az) {
    // l'animation suit le déplacement réel : pas de jambes qui pédalent contre un mur
    const vx = (this.pos.x - ax) / (dt || 1), vz = (this.pos.z - az) / (dt || 1), v = Math.hypot(vx, vz);
    const sin = Math.sin(this.cap), cos = Math.cos(this.cap);
    animer(this.corps, dt, {
      vit: v / this.taille, auSol: this.auSol, chute: this.chute, libre: this.libre, arme: this.arme, tangage: this.tangage,
      avant: v ? (vx * sin + vz * cos) / v : 1, cote: v ? (vx * cos - vz * sin) / v : 0,
      coup: this.arme === 'pioche' ? THREE.MathUtils.clamp(this.attente / .45, 0, 1) : 0
    });
    this.aile.visible = this.chute && !this.libre;
    this.objet.position.copy(this.pos);
    this.objet.rotation.y = this.cap;
    this.objet.rotation.x = this.libre ? 1.15 : 0; // en chute libre, à plat ventre
  }

  // position reçue du réseau
  recevoir(d) {
    const premiere = !this.cible;
    this.cible = d;
    if (premiere) { this.pos.set(d[1], d[2], d[3]); this.cap = d[4]; }
  }

  // personnage piloté par un autre appareil : on glisse vers sa dernière position
  pantin(dt, vehicules) {
    const d = this.cible;
    if (!d) return;
    const [, x, y, z, cap, tangage, drapeaux, arme, veh, vie, bouclier] = d;
    this.vie = vie; this.bouclier = bouclier;
    this.bus = !!(drapeaux & 1); this.fantome = !!(drapeaux & 16);
    if (arme !== this.arme) this.equiper(arme);
    this.attente -= dt;
    if (veh >= 0) { this.asseoir(vehicules[veh], dt); return; }
    if (this.assis) this.descendre();
    this.chute = !!(drapeaux & 2); this.libre = !!(drapeaux & 4); this.auSol = !!(drapeaux & 8);
    const ax = this.pos.x, az = this.pos.z, k = Math.min(1, dt * 12);
    if (Math.hypot(x - ax, z - az) > 20) this.pos.set(x, y, z);
    else this.pos.set(ax + (x - ax) * k, this.pos.y + (y - this.pos.y) * k, az + (z - az) * k);
    this.cap += Math.atan2(Math.sin(cap - this.cap), Math.cos(cap - this.cap)) * k;
    this.tangage = tangage;
    this.dessiner(dt, ax, az);
  }
}
