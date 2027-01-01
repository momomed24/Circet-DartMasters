// Corps humain articulé et animations (marche, course, visée, saut, planeur) par cinématique inverse.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';

const CUISSE = .45, TIBIA = .44, BRAS = .29, AVANT = .28, BASSIN = .94;
const BAS = new THREE.Vector3(0, -1, 0);
const lisse = t => t * t * (3 - 2 * t);

// Regroupe les maillages d'une même matière : beaucoup moins d'appels de dessin sur mobile
export function fusionner(groupe) {
  const lots = new Map();
  for (const m of [...groupe.children]) {
    if (!m.isMesh) continue;
    m.updateMatrix();
    const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix);
    if (!lots.has(m.material)) lots.set(m.material, []);
    lots.get(m.material).push(g);
    groupe.remove(m);
  }
  for (const [mat, geos] of lots) {
    const m = new THREE.Mesh(mergeGeometries(geos), mat);
    m.castShadow = true;
    groupe.add(m);
  }
  return groupe;
}

// Volume de révolution à partir d'un profil [rayon, hauteur]
const profil = points => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 14);
const segment = (long, r0, ventre, r1) => profil([[0, -long - r1 * .7], [r1 * .8, -long - r1 * .4], [r1, -long], [ventre, -long * .35], [r0, -.02], [r0 * .75, r0 * .6], [0, r0 * .85]]);
const G = {
  cuisse: segment(CUISSE, .095, .087, .062),
  tibia: segment(TIBIA, .062, .066, .045),
  bras: segment(BRAS, .068, .056, .043),
  avant: segment(AVANT, .045, .046, .03),
  torse: profil([[0, -.04], [.14, -.02], [.13, .12], [.155, .25], [.19, .38], [.2, .45], [.15, .52], [.06, .56], [0, .57]]),
  bassin: profil([[0, -.13], [.09, -.1], [.15, -.02], [.14, .07], [0, .09]]),
  boule: new THREE.SphereGeometry(1, 14, 10),
  doigt: new THREE.CapsuleGeometry(.0085, .05, 3, 6),
  col: new THREE.TorusGeometry(.065, .018, 8, 18).rotateX(Math.PI / 2),
  cou: new THREE.CylinderGeometry(.052, .06, .14, 12)
};

function maillage(parent, geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true;
  parent.add(m);
  return m;
}
function os(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

// materiaux : { haut, pantalon, peau, chaussure, detail }
export function creerCorps(m, tete) {
  const racine = new THREE.Group();
  const hanches = os(racine, 0, BASSIN, 0);
  maillage(hanches, G.bassin, m.pantalon, 0, 0, 0, 1, 1, .72);
  const buste = os(hanches, 0, .04, 0);
  // retourné pour que le milieu du motif soit devant
  maillage(buste, G.torse, m.haut, 0, 0, 0, 1, 1, .66).rotation.y = Math.PI;
  maillage(buste, G.col, m.detail, 0, .55, .005);
  maillage(buste, G.cou, m.peau, 0, .6, 0);
  for (const c of [-1, 1]) maillage(buste, G.boule, m.manche || m.haut, c * .185, .44, 0, .085, .08, .075);
  const cou = os(buste, 0, .755, .01);
  cou.add(tete);

  const membres = [-1, 1].map(c => {
    const cuisse = os(hanches, c * .095, -.03, 0), tibia = os(cuisse, 0, -CUISSE, 0), pied = os(tibia, 0, -TIBIA, 0);
    maillage(cuisse, G.cuisse, m.pantalon);
    maillage(tibia, G.boule, m.pantalon, 0, 0, 0, .064);
    maillage(tibia, G.tibia, m.pantalon);
    maillage(pied, G.boule, m.chaussure, 0, -.025, .055, .068, .055, .14);
    maillage(pied, G.boule, m.detail, 0, -.062, .055, .072, .022, .145);
    const epaule = os(buste, c * .225, .44, 0), coude = os(epaule, 0, -BRAS, 0), main = os(coude, 0, -AVANT, 0);
    maillage(epaule, G.bras, m.manche || m.haut);
    maillage(coude, G.boule, m.manche || m.haut, 0, 0, 0, .045);
    maillage(coude, G.avant, m.avant || m.peau);
    maillage(main, G.boule, m.peau, 0, -.038, 0, .027, .045, .042);
    for (let i = 0; i < 4; i++) maillage(main, G.doigt, m.peau, -c * .006, -.095 + Math.abs(i - 1.5) * .006, -.029 + i * .019).rotation.z = -c * .18;
    maillage(main, G.doigt, m.peau, -c * .02, -.048, .045).rotation.x = -.6;
    [cuisse, tibia, pied, epaule, coude, main].forEach(fusionner);
    return { c, cuisse, tibia, pied, epaule, coude };
  });
  [hanches, buste].forEach(fusionner);
  const prise = os(buste, -.11, .25, .24); // là où l'arme est tenue
  return { racine, hanches, buste, cou, membres, prise, phase: 0, t: Math.random() * 9, allure: 0, dz: 1, dx: 0 };
}

// Oriente deux segments pour que leur extrémité atteigne la cible (repère du parent)
const dir = new THREE.Vector3(), axe = new THREE.Vector3(), coudeV = new THREE.Vector3(), tmp = new THREE.Vector3(), inv = new THREE.Quaternion();
function atteindre(haut, bas, a, b, cible, pole) {
  dir.subVectors(cible, haut.position);
  const d = THREE.MathUtils.clamp(dir.length(), Math.abs(a - b) + .02, a + b - .001);
  dir.normalize();
  const cos = (a * a + d * d - b * b) / (2 * a * d);
  axe.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize();
  coudeV.copy(dir).multiplyScalar(cos * a).addScaledVector(axe, Math.sqrt(1 - cos * cos) * a);
  haut.quaternion.setFromUnitVectors(BAS, tmp.copy(coudeV).normalize());
  tmp.copy(dir).multiplyScalar(d).sub(coudeV).normalize().applyQuaternion(inv.copy(haut.quaternion).invert());
  bas.quaternion.setFromUnitVectors(BAS, tmp);
}

const cible = new THREE.Vector3(), pole = new THREE.Vector3();
// vit : vitesse au sol ; avant/cote : direction du déplacement vue par le personnage
export function animer(k, dt, { vit, avant, cote, auSol, chute, libre, arme, coup, tangage, assis }) {
  k.t += dt;
  const doux = Math.min(1, dt * 10);
  k.allure += ((auSol ? vit : 0) - k.allure) * doux;
  if (vit > .3) { k.dz += (avant - k.dz) * doux; k.dx += (cote - k.dx) * doux; }
  const v = k.allure, bouge = Math.min(1, v / 1.2), course = THREE.MathUtils.clamp((v - 2.5) / 4, 0, 1);
  const foulee = .55 + .5 * course, appui = .62 - .27 * course;
  if (auSol && v > .1) k.phase = (k.phase + dt * appui * v / foulee) % 1;

  if (assis) {   // au volant ou au guidon
    k.hanches.position.y = BASSIN; k.hanches.rotation.z = 0;
    k.buste.rotation.set(assis === 'moto' ? .42 : -.08, 0, 0);
    k.cou.rotation.set(assis === 'moto' ? -.38 : .05, 0, 0);
    k.membres.forEach(m => {
      const ecart = assis === 'moto' ? .2 : .13;
      atteindre(m.cuisse, m.tibia, CUISSE, TIBIA, cible.set(m.c * ecart, assis === 'moto' ? -.52 : -.42, assis === 'moto' ? .38 : .62), pole.set(m.c * .15, .6, 1));
      m.pied.quaternion.copy(m.cuisse.quaternion).multiply(m.tibia.quaternion).invert();
      atteindre(m.epaule, m.coude, BRAS, AVANT, cible.set(m.c * (assis === 'moto' ? .3 : .16), assis === 'moto' ? .2 : .26, assis === 'moto' ? .45 : .4), pole.set(m.c, -.6, -.7));
    });
    return;
  }
  const onde = Math.sin(k.phase * Math.PI * 4);
  const souffle = Math.sin(k.t * 1.8) * .006 * (1 - bouge);
  k.hanches.position.y = BASSIN - .025 - .045 * course + onde * (.018 + .022 * course) * bouge + souffle;
  k.hanches.rotation.z = Math.sin(k.phase * Math.PI * 2) * .035 * bouge;
  const balance = Math.cos(k.phase * Math.PI * 2);
  k.buste.rotation.set(.04 + course * .18 * Math.max(0, k.dz) - tangage * .22, balance * .1 * bouge, -k.hanches.rotation.z);
  k.cou.rotation.set(-tangage * .45 - course * .12, -k.buste.rotation.y, 0);

  k.membres.forEach((m, i) => {
    let z = .02 * m.c, y = .075, x = m.c * .105, angle = 0;
    if (chute) { y = .22 + i * .14 + Math.sin(k.t * 3 + i * 2) * .04; z = -.12 + i * .2; angle = .4; }
    else if (!auSol) { y = .3 + i * .15; z = .2 - i * .35; angle = .25; }
    else if (bouge > .01) {
      const p = (k.phase + i * .5) % 1;
      let s, leve = 0;
      if (p < appui) s = .5 - p / appui;                       // pied posé : il recule avec le sol
      else {                                                    // pied en l'air : il revient devant
        const u = (p - appui) / (1 - appui);
        s = lisse(u) - .5;
        leve = Math.sin(u * Math.PI);
        angle = (u < .5 ? .7 : -.25) * leve * bouge;
      }
      z += s * foulee * k.dz * bouge;
      x += s * foulee * k.dx * bouge * .55;
      y += leve * (.1 + .28 * course) * bouge;
    }
    cible.set(x, y - k.hanches.position.y, z);
    atteindre(m.cuisse, m.tibia, CUISSE, TIBIA, cible, pole.set(m.c * .08, 0, 1));
    // le pied reste à plat
    m.pied.quaternion.copy(m.cuisse.quaternion).multiply(m.tibia.quaternion).invert();
    m.pied.rotateX(angle);
  });

  const longue = arme !== 'pioche';
  if (longue) {
    k.prise.position.set(-.1, .27 + onde * .008 * bouge + souffle, .23);
    k.prise.rotation.set(-tangage * .8 - course * .05, .06, 0);
  } else {
    k.prise.position.set(-.27, .02 + coup * .55, .12 + Math.sin(coup * Math.PI) * .25 - balance * .16 * bouge * (1 - coup));
    k.prise.rotation.set(coup > 0 ? -1.5 + (1 - coup) * 2.2 : -.35, 0, 0);
  }
  k.prise.updateMatrix();
  k.membres.forEach(m => {
    const droit = m.c < 0;
    if (libre) cible.set(m.c * .62, .52, .22);
    else if (chute) cible.set(m.c * .3, .78, .06);
    else if (droit) cible.set(0, -.06, 0).applyMatrix4(k.prise.matrix);
    else if (longue) cible.set(0, -.05, .34).applyMatrix4(k.prise.matrix);
    else cible.set(.27, -.09 + Math.abs(balance) * .12 * course, .03 + balance * (.16 + .2 * course) * bouge);
    atteindre(m.epaule, m.coude, BRAS, AVANT, cible, pole.set(m.c, -.6, -.7));
  });
}
