// Construction de murs, sols et rampes sur une grille.
import * as THREE from 'three';

export const COUT = 10;
const C = 4, H = 3.5;

export class Construction {
  constructor(scene, monde) {
    this.scene = scene; this.monde = monde;
    this.pieces = new Map();
    this.fantomeMat = new THREE.MeshStandardMaterial({ color: 0x2b8cff, emissive: 0x2b8cff, emissiveIntensity: .8, transparent: true, opacity: .35, depthWrite: false });
    this.fantome = new THREE.Mesh(undefined, this.fantomeMat);
    this.fantome.visible = false;
    scene.add(this.fantome);
    this.geo = {
      murX: new THREE.BoxGeometry(C, H, .25),
      murZ: new THREE.BoxGeometry(.25, H, C),
      sol: new THREE.BoxGeometry(C, .25, C),
      rampe: new THREE.BoxGeometry(C, .22, Math.hypot(C, H)).rotateX(-Math.atan2(H, C))
    };
  }

  // Emplacement de la pièce devant le personnage
  emplacement(type, perso) {
    const sx = Math.abs(Math.sin(perso.cap)) > Math.abs(Math.cos(perso.cap));
    const dx = sx ? Math.sign(Math.sin(perso.cap)) : 0, dz = sx ? 0 : Math.sign(Math.cos(perso.cap));
    const cx = Math.floor(perso.pos.x / C) * C + C / 2, cz = Math.floor(perso.pos.z / C) * C + C / 2;
    const y = Math.round(perso.pos.y / .5) * .5;
    let e;
    if (type === 'mur') e = { x: cx + dx * C / 2, y: y + H / 2, z: cz + dz * C / 2, geo: dx ? 'murZ' : 'murX' };
    else if (type === 'sol') e = { x: cx + dx * C, y: y + (perso.tangage > .35 ? H : 0), z: cz + dz * C, geo: 'sol' };
    else e = { x: cx + dx * C, y: y + H / 2, z: cz + dz * C, geo: 'rampe', rot: Math.atan2(dx, dz), base: y, dx, dz };
    e.type = type;
    e.cle = [type, e.geo, e.x, Math.round(e.y), e.z].join();
    return e;
  }

  apercu(type, perso) {
    this.fantome.visible = !!type;
    if (!type) return;
    const e = this.emplacement(type, perso);
    this.fantome.geometry = this.geo[e.geo];
    this.fantome.position.set(e.x, e.y, e.z);
    this.fantome.rotation.y = e.rot || 0;
  }

  poser(type, perso) {
    const e = this.emplacement(type, perso);
    if (this.pieces.has(e.cle)) return null;
    const piece = { e, type, pv: 120, cle: e.cle, variante: 0, mesh: new THREE.Group(), boites: [] };
    piece.mesh.position.set(e.x, e.y, e.z);
    piece.mesh.rotation.y = e.rot || 0;
    this.scene.add(piece.mesh);
    this.batir(piece);
    this.pieces.set(e.cle, piece);
    return piece;
  }

  // (re)construit la forme et les collisions selon la variante
  batir(piece) {
    this.liberer(piece);
    const { e, type, variante } = piece;
    const bloc = (geo, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geo, this.monde.mats.bois);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      piece.mesh.add(m);
    };
    if (type === 'rampe') {
      bloc(this.geo.rampe);
      piece.rampe = { x: e.x, z: e.z, y: e.base, dx: e.dx, dz: e.dz, piece };
      this.monde.rampes.push(piece.rampe);
      return;
    }
    // chaque panneau : [décalage le long du mur, en hauteur, largeur, hauteur]
    let panneaux;
    if (type === 'mur') panneaux = [
      [[0, 0, C, H]],                                                                    // plein
      [[0, -1.2, C, 1.1], [0, 1.2, C, 1.1], [-1.4, 0, 1.2, 1.3], [1.4, 0, 1.2, 1.3]],   // fenêtre
      [[-1.35, 0, 1.3, H], [1.35, 0, 1.3, H], [0, 1.25, 1.4, 1]],                        // porte
      [[0, -1.2, C, 1.1]]                                                                // muret
    ][variante];
    const selonX = e.geo !== 'murZ';
    const liste = type === 'mur'
      ? panneaux.map(([u, v, l, h]) => selonX ? [u, v, 0, l, h, .25] : [0, v, u, .25, h, l])
      : variante === 0 ? [[0, 0, 0, C, .25, C]]
        : [[-1.4, 0, 0, 1.2, .25, C], [1.4, 0, 0, 1.2, .25, C], [0, 0, -1.4, 1.6, .25, 1.2], [0, 0, 1.4, 1.6, .25, 1.2]]; // trappe
    for (const [x, y, z, l, h, p] of liste) {
      bloc(new THREE.BoxGeometry(l, h, p), x, y, z);
      const cx = e.x + x, cy = e.y + y, cz = e.z + z;
      const boite = { min: { x: cx - l / 2, y: cy - h / 2, z: cz - p / 2 }, max: { x: cx + l / 2, y: cy + h / 2, z: cz + p / 2 }, piece };
      piece.boites.push(boite);
      this.monde.ajouterBoite(boite);
    }
  }

  liberer(piece) {
    for (const b of piece.boites) this.monde.retirerBoite(b);
    piece.boites = [];
    if (piece.rampe) this.monde.rampes.splice(this.monde.rampes.indexOf(piece.rampe), 1);
    piece.rampe = null;
    piece.mesh.clear();
  }

  modifier(piece) {
    if (piece.type === 'rampe') {   // tourne la rampe d'un quart de tour
      const e = piece.e, a = e.rot + Math.PI / 2;
      piece.e = { ...e, rot: a, dx: Math.round(Math.sin(a)), dz: Math.round(Math.cos(a)) };
      piece.mesh.rotation.y = a;
    } else piece.variante = (piece.variante + 1) % (piece.type === 'mur' ? 4 : 2);
    this.batir(piece);
  }

  detruire(piece) {
    this.liberer(piece);
    this.scene.remove(piece.mesh);
    this.pieces.delete(piece.cle);
  }

  // pièce posée par le joueur, la plus proche de son viseur
  visee(oeil, dir, position) {
    let mieux = null, score = .75;
    const v = new THREE.Vector3();
    for (const p of this.pieces.values()) {
      if (Math.hypot(p.e.x - position.x, p.e.z - position.z) > 6.5 || Math.abs(p.e.y - position.y) > 6) continue;
      const s = v.set(p.e.x, p.e.y, p.e.z).sub(oeil).normalize().dot(dir);
      if (s > score) { score = s; mieux = p; }
    }
    return mieux;
  }

  abimer(piece, d) {
    piece.pv -= d;
    if (piece.pv > 0) return false;
    this.detruire(piece);
    return true;
  }
}
