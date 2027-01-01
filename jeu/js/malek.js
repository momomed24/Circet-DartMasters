// Visages stylisés modélisés en 3D (aucune photo utilisée).
import * as THREE from 'three';
import { AMIS } from './amis.js';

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
  p(boule, peau, 0, 0, 0, .24, .29, .24);                          // visage
  p(new THREE.CylinderGeometry(.1, .11, .2, 12), peau, 0, -.29, -.02); // cou
  for (const c of [-1, 1]) {
    p(boule, peau, c * .242, -.01, -.01, .035, .068, .045);        // oreilles
    p(boule, blanc, c * .088, .025, .212, .045, .025, .02);
    p(boule, iris, c * .086, .025, .229, .022, .022, .01);
    p(boule, blanc, c * .086 + .007, .032, .239, .005);            // reflet
    p(boule, cheveux, c * .095, .085, .222, .068, .016, .018).rotation.z = -c * .1; // sourcils
  }
  p(boule, peau, 0, -.025, .235, .026, .07, .03);                  // arête du nez
  p(boule, peau, 0, -.07, .243, .048, .032, .036);
  const sourire = p(new THREE.TorusGeometry(.085, .013, 8, 20, Math.PI * .6), levres, 0, -.068, .212);
  sourire.rotation.z = -Math.PI * .8;

  // Coiffures
  const calotte = (ry, ouverture = .46) => {
    const m = p(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI * ouverture), cheveux, 0, .02, -.022, .252, ry, .252);
    m.rotation.x = -.42;
  };
  let graine = 7 + def.nom.length;
  const r = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
  const touffe = new THREE.IcosahedronGeometry(1, 1);
  const masse = (n, rayon, hauteur, taille, dome) => {
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r());
      const x = Math.cos(a) * d * rayon, z = Math.sin(a) * d * rayon - .015;
      const m = p(touffe, cheveux, x, hauteur + (1 - d) * dome + r() * .04 + z * .18, z, taille + r() * .03, taille + r() * .045, taille + r() * .03);
      m.rotation.set(r() * 2, r() * 6, -x * 3);
    }
  };
  if (def.coupe === 'meche') { calotte(.296); masse(70, .17, .25, .045, .11); }
  else if (def.coupe === 'court') { calotte(.31, .48); masse(26, .14, .265, .035, .04); }
  else if (def.coupe === 'boucles') { calotte(.3, .48); masse(90, .21, .21, .04, .1); }
  else if (def.coupe === 'rase') calotte(.295, .44);
  else {
    calotte(.31, .52);
    if (def.coupe === 'long') {
      p(boule, cheveux, 0, -.12, -.13, .25, .36, .14);
      for (const c of [-1, 1]) p(boule, cheveux, c * .22, -.09, -.02, .07, .3, .11);
    } else {
      p(boule, cheveux, 0, .12, -.25, .1, .1, .09);
      p(boule, cheveux, 0, -.1, -.3, .085, .27, .08).rotation.x = .25;
    }
  }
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
  const buste = new THREE.Mesh(new THREE.CapsuleGeometry(.24, .2, 6, 24), new THREE.MeshStandardMaterial({ color: haut, roughness: .9 }));
  buste.position.y = -.62; buste.scale.set(1.25, 1, .8);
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
