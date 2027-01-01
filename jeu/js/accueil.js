// Salon d'accueil : la famille debout sur la scène, les joueurs présents au premier rang.
import * as THREE from 'three';
import { Perso } from './entites.js';
import { AMIS } from './amis.js';
import { TENUES, PIOCHES } from './profil.js';

export function creerAccueil(canvas) {
  const rd = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  rd.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  rd.toneMapping = THREE.ACESFilmicToneMapping;
  rd.shadowMap.enabled = true;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 2, .1, 60);
  const soleil = new THREE.DirectionalLight(0xfff0dc, 2.4);
  soleil.position.set(3, 7, 6);
  soleil.castShadow = true;
  Object.assign(soleil.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 });
  const arriere = new THREE.DirectionalLight(0x6aa8ff, 2);
  arriere.position.set(-4, 3, -5);
  scene.add(soleil, arriere, new THREE.HemisphereLight(0xcfe0ff, 0x3a2f5a, 1.5));
  const mats = { bois: new THREE.MeshStandardMaterial({ color: 0x8a5a32 }), metal: new THREE.MeshStandardMaterial({ color: 0xaab2bd, metalness: .6, roughness: .35 }) };
  const monde = { collision() {}, sol: () => 0 };
  const groupe = new THREE.Group();
  scene.add(groupe);
  let persos = [], largeur = 4, cle = '';

  function panneau(texte, pret) {
    const c = document.createElement('canvas');
    c.width = 320; c.height = 120;
    const x = c.getContext('2d');
    x.textAlign = 'center'; x.lineWidth = 9; x.strokeStyle = '#000c';
    x.font = 'bold 44px system-ui'; x.fillStyle = '#fff';
    x.strokeText(texte, 160, 48); x.fillText(texte, 160, 48);
    if (pret !== null) {
      x.font = 'bold 36px system-ui'; x.fillStyle = pret ? '#52ff8a' : '#ffb347';
      const t = pret ? '✔ PRÊT' : 'choisit…';
      x.strokeText(t, 160, 100); x.fillText(t, 160, 100);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false }));
    s.scale.set(1.05, .39, 1);
    return s;
  }

  function ajouter(info, x, z, devant, pret) {
    const habit = TENUES.find(t => t.id === info.tenue) || TENUES[0];
    const p = new Perso(groupe, mats, 0, info.nom, habit, PIOCHES.find(o => o.id === info.pioche) || PIOCHES[0]);
    p.equiper('pioche');
    p.chute = false; p.auSol = true;
    p.pos.set(x, 0, z);
    p.objet.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
    const socle = new THREE.Mesh(new THREE.CylinderGeometry(.46, .52, .1, 28),
      new THREE.MeshStandardMaterial({ color: devant ? 0x3457a8 : 0x24356a, emissive: pret ? 0x1fae55 : 0x000000, roughness: .35, metalness: .5 }));
    socle.position.set(x, -.06, z);
    socle.receiveShadow = true;
    groupe.add(socle);
    if (devant) {
      const s = panneau(info.nom, pret);
      s.position.set(x, 1.95 * p.taille + .42, z);
      groupe.add(s);
    }
    persos.push(p);
  }

  return {
    // joueurs : [{ nom, tenue, pioche, pret }] au premier rang ; les autres de la famille derrière
    maj(joueurs, enLigne) {
      const nouvelle = JSON.stringify([joueurs, enLigne]);
      if (nouvelle === cle) return;
      cle = nouvelle;
      groupe.clear();
      persos = [];
      const n = joueurs.length, pas = 1.15;
      joueurs.forEach((j, i) => ajouter(j, (i - (n - 1) / 2) * pas, 1, true, enLigne ? !!j.pret : j.pret || null));
      const autres = AMIS.filter(a => !joueurs.some(j => j.nom === a.nom));
      const cote = Math.ceil(autres.length / 2);
      autres.forEach((a, i) => {
        const droite = i >= cote, k = droite ? i - cote : i;
        const bord = n * pas / 2 + .25;
        ajouter({ nom: a.nom }, (droite ? 1 : -1) * (bord + k * .72), -.7 - k * .22, false, false);
      });
      largeur = Math.max(5.6, n * pas + 3.4);
    },
    image(dt) {
      const l = canvas.clientWidth, h = canvas.clientHeight;
      if (!l || !h) return;
      if (canvas.width !== Math.floor(l * rd.getPixelRatio()) || canvas.height !== Math.floor(h * rd.getPixelRatio())) {
        rd.setSize(l, h, false);
        camera.aspect = l / h;
        camera.updateProjectionMatrix();
      }
      const t = Math.tan(camera.fov * Math.PI / 360);
      const recul = Math.max(3.4 / (2 * t), largeur / (2 * t * camera.aspect));
      camera.position.set(0, 1.9, recul + 1);
      camera.lookAt(0, 1.05, 0);
      for (const p of persos) {
        p.bouger(monde, dt, 0, 0);
        p.objet.rotation.y = -p.pos.x * .09;
      }
      rd.render(scene, camera);
    }
  };
}
