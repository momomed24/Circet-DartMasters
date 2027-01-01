// Malek, le héros : visage stylisé modélisé en 3D (aucune photo utilisée).
import * as THREE from 'three';

export function teteMalek() {
  const g = new THREE.Group();
  const std = (color, roughness = .7) => new THREE.MeshStandardMaterial({ color, roughness });
  const peau = std(0xd9a583, .62), cheveux = std(0x17100c, .85), blanc = std(0xf2ede8, .35);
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

  // Cheveux : côtés courts, grande mèche ébouriffée sur le dessus
  const calotte = p(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI * .46), cheveux, 0, .02, -.022, .252, .296, .252);
  calotte.rotation.x = -.42;
  const meche = new THREE.IcosahedronGeometry(1, 1);
  let graine = 7;
  const r = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 70; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r());
    const x = Math.cos(a) * d * .17, z = Math.sin(a) * d * .17 - .015;
    const m = p(meche, cheveux, x, .25 + (1 - d) * .11 + r() * .04 + z * .18, z, .045 + r() * .03, .05 + r() * .045, .045 + r() * .03);
    m.rotation.set(r() * 2, r() * 6, -x * 3);
  }
  return g;
}

// Portrait pour le menu, rendu une seule fois avec un moteur temporaire
export function portraitMalek(taille = 256, haut = 0x14161c) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(taille, taille, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const soleil = new THREE.DirectionalLight(0xfff0dd, 2);
  soleil.position.set(1, 1.5, 2);
  scene.add(soleil, new THREE.HemisphereLight(0xdde8ff, 0x55443a, 1.3), teteMalek());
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
