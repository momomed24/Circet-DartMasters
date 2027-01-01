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
    const mesh = new THREE.Mesh(this.geo[e.geo], this.monde.mats.bois);
    mesh.position.set(e.x, e.y, e.z);
    mesh.rotation.y = e.rot || 0;
    mesh.castShadow = mesh.receiveShadow = true;
    this.scene.add(mesh);
    const piece = { mesh, pv: 120, cle: e.cle };
    if (type === 'rampe') {
      piece.rampe = { x: e.x, z: e.z, y: e.base, dx: e.dx, dz: e.dz };
      this.monde.rampes.push(piece.rampe);
    } else {
      const [l, h, p] = e.geo === 'murX' ? [C, H, .25] : e.geo === 'murZ' ? [.25, H, C] : [C, .25, C];
      piece.boite = { min: { x: e.x - l / 2, y: e.y - h / 2, z: e.z - p / 2 }, max: { x: e.x + l / 2, y: e.y + h / 2, z: e.z + p / 2 }, piece };
      this.monde.boites.push(piece.boite);
    }
    this.pieces.set(e.cle, piece);
    return piece;
  }

  abimer(piece, d) {
    piece.pv -= d;
    if (piece.pv > 0) return false;
    this.scene.remove(piece.mesh);
    this.monde.boites.splice(this.monde.boites.indexOf(piece.boite), 1);
    this.pieces.delete(piece.cle);
    return true;
  }
}
