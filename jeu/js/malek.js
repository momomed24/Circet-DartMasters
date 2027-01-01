// Visages stylisés modélisés en 3D (aucune photo utilisée).
import * as THREE from 'three';
import { AMIS } from './amis.js';
import { matieresHaut } from './vetements.js';

export function teteAmi(def = AMIS[0]) {
  const g = new THREE.Group();
  const std = (color, roughness = .7) => new THREE.MeshStandardMaterial({ color, roughness });
  const peau = std(def.peau, .62), cheveux = std(def.cheveux, .85), blanc = std(0xf2ede8, .35);
  const iris = std(0x24120a, .15), levres = std(0xa85f5c, .5);
  const boule = new THREE.SphereGeometry(1, 24, 18);
  const p = (geo, mat, x, y, z, sx = 1, sy = sx, sz = sx) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true;
    g.add(m);
    return m;
  };
  // visage sculpté : mâchoire, menton et orbites, selon l'âge
  const enfant = (def.taille || 1) < .9, homme = !def.fille && !enfant;
  const crane = new THREE.SphereGeometry(1, 48, 36), pc = crane.attributes.position, teintes = new Float32Array(pc.count * 3);
  const base = new THREE.Color(def.peau), rose = new THREE.Color(0xc4605a), c3 = new THREE.Color();
  const pres = (x, y, cx, cy, l) => Math.exp(-((Math.abs(x) - cx) ** 2 + (y - cy) ** 2) / (l * l));
  for (let i = 0; i < pc.count; i++) {
    let x = pc.getX(i), y = pc.getY(i), z = pc.getZ(i);
    const bas = Math.max(0, -y), devant = Math.max(0, z);
    x *= (1 - bas * bas * (enfant ? .16 : homme ? .17 : .27)) * (1 - .04 * devant);
    if (z > 0) {
      z -= .055 * pres(x, y, .37, .1, .17);                       // orbites
      z += .03 * pres(x, y, .45, -.2, .22);                       // pommettes
      z += (enfant ? .02 : .07) * pres(x, y, 0, -.82, .24);       // menton
    }
    pc.setXYZ(i, x, y * (enfant && y < 0 ? .93 : 1), z);
    c3.copy(base);
    if (devant > .4) c3.lerp(rose, (enfant || def.fille ? .34 : .18) * pres(x, y, .52, -.22, .2));
    c3.toArray(teintes, i * 3);
  }
  crane.setAttribute('color', new THREE.BufferAttribute(teintes, 3));
  crane.computeVertexNormals();
  p(crane, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 }), 0, 0, 0, .24, .29, .24);
  p(new THREE.CylinderGeometry(.1, .11, .2, 12), peau, 0, -.29, -.02); // cou
  const oeil = def.yeux || 1, sourcil = def.sourcils || 1;
  for (const c of [-1, 1]) {
    p(boule, peau, c * .242, -.01, -.01, .035, .068, .045);        // oreilles
    p(boule, blanc, c * .087, .025, .208, .043 * oeil, .024 * oeil, .02);
    p(new THREE.TorusGeometry(.043 * oeil, .0065, 6, 14, Math.PI), peau, c * .087, .027, .226).scale.y = .62;   // paupières
    p(new THREE.TorusGeometry(.043 * oeil, .0035, 6, 14, Math.PI), cheveux, c * .087, .029, .231).scale.y = .6; // cils
    p(new THREE.TorusGeometry(.04 * oeil, .0045, 6, 14, Math.PI), peau, c * .087, .022, .224).scale.set(1, -.5, 1);
    p(new THREE.TorusGeometry(.028, .008, 6, 12), peau, c * .252, -.01, -.005).rotation.y = Math.PI / 2;        // pavillon
    p(boule, peau, c * .03, -.078, .237, .022, .019, .022);                                                      // narines
    p(boule, std(0x5a2c22), c * .022, -.094, .243, .009, .005, .008);
    p(boule, iris, c * .086, .025, .229, .022 * oeil, .022 * oeil, .012);
    p(boule, blanc, c * .086 + .007, .033, .243, .005);            // reflet
    p(boule, cheveux, c * .095, .082 + .012 * oeil, .222, .068, .012 * sourcil, .018).rotation.z = -c * (def.barbe ? .17 : .08);
    if (def.anneaux) p(new THREE.TorusGeometry(.022, .005, 6, 14), std(0xe8c25a, .25), c * .265, -.085, -.01).rotation.y = Math.PI / 2;
  }
  if (def.barbe) {
    const poil = std(def.barbe, .95);
    const zone = (phi, long, theta, ecart = 1.035) =>
      p(new THREE.SphereGeometry(1, 20, 10, phi, long, theta, Math.PI - theta), poil, 0, 0, 0, .24 * ecart, .29 * ecart, .24 * ecart);
    zone(0, Math.PI, Math.PI * .7);
    for (const debut of [0, Math.PI * .78]) zone(debut, Math.PI * .22, Math.PI * .52, 1.025);
    for (const c of [-1, 1]) p(boule, poil, c * .045, -.112, .228, .058, .022, .025).rotation.z = -c * .25;
    if (def.barbeLongue) p(boule, poil, 0, -.255, .12, .13, .075, .1);
  }
  if (def.dents) p(boule, blanc, 0, -.143, .214, .05, .015, .016);
  if (def.lunettes) {
    const monture = std(0x101010, .3), barre = (x, y, l, h, z = .262, q = .012) => p(new THREE.BoxGeometry(l, h, q), monture, x, y, z);
    for (const c of [-1, 1]) {
      for (const dy of [.062, -.058]) barre(c * .095, .02 + dy, .15, .016);
      for (const dx of [-.07, .07]) barre(c * .095 + dx, .022, .016, .13);
      barre(c * .21, .05, .08, .012);
      barre(c * .25, .05, .012, .012, .14, .25);
    }
    barre(0, .06, .04, .012);
  }
  p(boule, peau, 0, -.025, .235, .026, .07, .03);                  // arête du nez
  p(boule, peau, 0, -.07, .243, .048, .032, .036);
  // lèvres : supérieure fine en arc de Cupidon, inférieure pleine
  for (const c of [-1, 1]) p(boule, levres, c * .026, -.128, .222, .038, .011, .014).rotation.z = -c * .12;
  p(boule, levres, 0, def.dents ? -.158 : -.149, .217, .05, .016, .016);
  for (const c of [-1, 1]) p(boule, std(0x8a4a44), c * .064, -.133, .211, .012, .007, .008);

  // Coiffures
  const calotte = (ry, ouverture = .46) => {
    const m = p(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI * ouverture), cheveux, 0, .02, -.022, .252, ry, .252);
    m.rotation.x = -.42;
  };
  let graine = 7 + def.nom.length;
  const r = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
  const touffe = new THREE.IcosahedronGeometry(1, 0);
  // des centaines de fines mèches plutôt que des boules
  const masse = (n, rayon, hauteur, taille, dome) => {
    for (let i = 0; i < n * 4; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r());
      const x = Math.cos(a) * d * rayon, z = Math.sin(a) * d * rayon - .015;
      const m = p(touffe, cheveux, x, hauteur + (1 - d) * dome + r() * .045 + z * .18, z, taille * .32, taille * (1 + r() * .7), taille * .32);
      m.rotation.set(.5 + r() * 1.1, r() * 1.4 - .7, -x * 4 + r() - .5);
    }
  };
  if (def.coupe === 'meche') { calotte(.296); masse(70, .17, .25, .045, .11); }
  else if (def.coupe === 'court') {   // cheveux courts et lisses
    calotte(.315, .47);
    p(boule, cheveux, 0, .215, .02, .215, .1, .2);
  }
  else if (def.coupe === 'bebe') { calotte(.3, .44); masse(16, .12, .262, .03, .03); }
  else if (def.coupe === 'chignon') {
    calotte(.302, .43);
    p(boule, cheveux, 0, .13, -.27, .105, .095, .095);
    if (def.meches) for (let i = 0; i < 9; i++)
      p(boule, cheveux, -.23 - r() * .07, .08 - i * .028, -.07 - r() * .08, .03, .07, .035).rotation.z = (r() - .5) * 1.4;
  } else if (def.coupe === 'carre') {
    calotte(.315, .45);
    for (const c of [-1, 1]) p(boule, cheveux, c * .225, -.05, -.02, .075, .24, .15);
    p(boule, cheveux, 0, -.04, -.14, .255, .26, .14);
    p(boule, cheveux, -.07, .21, .15, .16, .07, .09).rotation.z = .35;   // mèche sur le côté
  } else {  // attaché, avec deux mèches devant
    calotte(.31, .5);
    p(boule, cheveux, 0, .02, -.27, .095, .1, .09);
    p(boule, cheveux, 0, -.19, -.28, .075, .22, .07).rotation.x = .2;
    for (const c of [-1, 1]) {
      p(boule, cheveux, c * .11, .195, .155, .13, .055, .08).rotation.z = -c * .5;
      p(boule, cheveux, c * .232, .02, .07, .028, .17, .045).rotation.z = c * .06;
    }
  }
  if (def.frange) for (let i = -5; i <= 5; i++)
    p(boule, cheveux, i * .033, .2 - Math.abs(i) * .004 + r() * .008, .182 - i * i * .0034, .024, def.coupe === 'court' ? .052 : .04, .022).rotation.z = i * .03 + (r() - .5) * .25;
  return g;
}

// Portrait pour le menu, rendu une seule fois avec un moteur temporaire
export function portraitAmi(def, haut = def.haut, taille = 256) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(taille, taille, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const soleil = new THREE.DirectionalLight(0xfff0dd, 2);
  soleil.position.set(1, 1.5, 2);
  scene.add(soleil, new THREE.HemisphereLight(0xdde8ff, 0x55443a, 1.3), teteAmi(def));
  const buste = new THREE.Mesh(new THREE.CapsuleGeometry(.24, .2, 6, 24), haut === def.haut ? matieresHaut(def, null).haut : new THREE.MeshStandardMaterial({ color: haut, roughness: .9 }));
  buste.position.y = -.62; buste.scale.set(1.25, 1, .8);
  buste.rotation.y = Math.PI;
  scene.add(buste);
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 10);
  camera.position.set(0, .02, 2);
  camera.lookAt(0, -.02, 0);
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL();
  renderer.dispose();
  renderer.forceContextLoss();
  return url;
}
