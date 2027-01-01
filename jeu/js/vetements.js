// Motifs des vêtements, dessinés par le code. Le devant du buste est au milieu de l'image.
import * as THREE from 'three';

const hex = c => '#' + c.toString(16).padStart(6, '0');
const cache = new Map();

export function tissu(motif, fond, detail) {
  const cle = [motif, fond, detail].join();
  if (cache.has(cle)) return cache.get(cle);
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  const rect = (couleur, ...r) => { x.fillStyle = couleur; x.fillRect(...r); };
  rect(hex(fond), 0, 0, 256, 256);
  if (motif === 'carreaux') {
    x.globalAlpha = .62;
    for (let i = 0; i < 256; i += 48) { rect('#3d4048', i, 0, 24, 256); rect('#3d4048', 0, i, 256, 24); }
    x.globalAlpha = 1;
  } else if (motif === 'epaules') {
    rect(hex(detail), 0, 38, 256, 26);
    rect('#ffffff', 142, 118, 26, 9);
    rect('#cfd3dc', 127, 40, 3, 100);
  } else if (motif === 'coeur') {
    x.fillStyle = hex(detail);
    x.beginPath(); x.moveTo(128, 160);
    x.bezierCurveTo(80, 128, 92, 86, 128, 112); x.bezierCurveTo(164, 86, 176, 128, 128, 160); x.fill();
  } else if (motif === 'carte') {
    x.strokeStyle = hex(detail); x.lineWidth = 2;
    for (let i = 0; i < 5; i++) { x.beginPath(); x.ellipse(128, 138, 10 + i * 8, 7 + i * 5, -.3, 0, 7); x.stroke(); }
    x.fillStyle = hex(detail); x.font = 'bold 11px sans-serif'; x.textAlign = 'center'; x.fillText('AVENTURE', 128, 98);
  } else if (motif === 'camion') {
    rect('#c92f26', 98, 108, 62, 30); rect('#ffffff', 104, 113, 16, 10); rect('#e8e8e8', 112, 100, 48, 5);
    rect('#3f9ed0', 104, 148, 50, 16); rect('#3f9ed0', 114, 140, 24, 10);
    x.fillStyle = '#1a1a1a';
    for (const [a, b] of [[111, 139], [146, 139], [114, 165], [143, 165]]) { x.beginPath(); x.arc(a, b, 6, 0, 7); x.fill(); }
  } else if (motif === 'artiste') {
    x.fillStyle = hex(detail); x.textAlign = 'center';
    x.font = 'italic bold 30px cursive'; x.fillText('Little', 128, 112);
    x.font = 'bold 23px sans-serif'; x.fillText('ARTIST', 128, 142);
    rect(hex(detail), 0, 232, 256, 7);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  cache.set(cle, t);
  return t;
}

// matières du haut d'un personnage : buste, bras, avant-bras
export function matieresHaut(def, peau) {
  const std = extra => new THREE.MeshStandardMaterial({ roughness: .85, ...extra });
  const haut = def.motif ? std({ map: tissu(def.motif, def.haut, def.detail) }) : std({ color: def.haut });
  if (def.brillant) { haut.metalness = .65; haut.roughness = .38; }
  let manche = haut;
  if (def.manches === 'carreaux') manche = std({ map: tissu('carreaux', 0xe9e9e9, 0) });
  else if (def.motif) manche = std({ color: def.haut });
  return { haut, manche, avant: def.manches ? manche : peau };
}
