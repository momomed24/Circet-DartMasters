// Le bus volant de départ : un autocar porté par quatre hélices.
import * as THREE from 'three';
import { fusionner } from './corps.js';

export const ALTITUDE = 150;
const VITESSE = 26;

export class Bus {
  constructor(scene) {
    const peinture = new THREE.MeshPhysicalMaterial({ color: 0xd8452e, metalness: .4, roughness: .3, clearcoat: 1, clearcoatRoughness: .05 });
    const blanc = new THREE.MeshPhysicalMaterial({ color: 0xf1ede2, metalness: .2, roughness: .35, clearcoat: 1 });
    const vitre = new THREE.MeshStandardMaterial({ color: 0x18222e, emissive: 0xffd9a0, emissiveIntensity: .45, roughness: .1, metalness: .5 });
    const noir = new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: .6, metalness: .5 });
    const g = this.objet = new THREE.Group(), corps = new THREE.Group();
    const p = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); corps.add(m); return m; };
    const boite = (l, h, q, mat, x, y, z) => p(new THREE.BoxGeometry(l, h, q), mat, x, y, z);
    boite(3.4, 1.4, 10, peinture, 0, 0, 0);
    boite(3.2, 1.1, 9.8, vitre, 0, 1.25, 0);
    boite(3.4, .45, 10, blanc, 0, 2, 0);
    for (let z = -4.9; z <= 5; z += 1.4) boite(3.42, 1.1, .18, peinture, 0, 1.25, z);
    boite(3.5, .25, 10.1, blanc, 0, .35, 0);
    for (const c of [-1, 1]) {
      for (const z of [-3.2, 3.2]) p(new THREE.CylinderGeometry(.75, .75, .5, 16).rotateZ(Math.PI / 2), noir, c * 1.6, -.8, z);
      for (const z of [-3.6, 3.6]) {
        boite(3, .22, .35, noir, c * 2.9, 2.2, z);
        p(new THREE.CylinderGeometry(.35, .45, .8, 12), noir, c * 4.4, 2.5, z);
      }
    }
    fusionner(corps);
    g.add(corps);
    this.helices = [];
    for (const x of [-4.4, 4.4]) for (const z of [-3.6, 3.6]) {
      const h = new THREE.Mesh(new THREE.BoxGeometry(4.6, .06, .3), noir);
      h.position.set(x, 3, z);
      g.add(h);
      this.helices.push(h);
    }
    // trajectoire rectiligne au hasard qui traverse l'île
    const a = Math.random() * Math.PI * 2, decal = (Math.random() - .5) * 140;
    this.dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
    this.depart = new THREE.Vector3(-this.dir.x * 260 + this.dir.z * decal, ALTITUDE, -this.dir.z * 260 - this.dir.x * decal);
    this.duree = 520 / VITESSE;
    this.t = 0;
    g.rotation.y = a;
    scene.add(g);
    this.maj(0);
  }
  get fini() { return this.t >= this.duree; }
  maj(dt) {
    this.t += dt;
    this.objet.position.copy(this.depart).addScaledVector(this.dir, this.t * VITESSE);
    this.objet.visible = this.t < this.duree + 5;
    this.helices.forEach((h, i) => { h.rotation.y += dt * (i % 2 ? 22 : -22); });
  }
}
