// Écrans du profil : niveau, défis et boutique avec aperçus 3D.
import * as THREE from 'three';
import { profil, TENUES, PIOCHES, DEFIS, xpRequis, etatDefi, choisir, possede, sauver } from './profil.js';
import { Perso, modeleArme, matsPioche } from './entites.js';
import { son, activerSon } from './audio.js';
import { AMIS } from './amis.js';
import { POUVOIRS } from './pouvoirs.js';

const $ = id => document.getElementById(id);
const apercus = new Map();

// toutes les vignettes sont rendues une fois avec un moteur temporaire
function creerApercus() {
  if (apercus.get('pour') === profil.perso) return;
  apercus.set('pour', profil.perso);
  const rd = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  rd.setSize(200, 240, false);
  rd.toneMapping = THREE.ACESFilmicToneMapping;
  const prendre = (objet, camera, cle) => {
    const scene = new THREE.Scene(), l = new THREE.DirectionalLight(0xfff2e0, 2.4);
    l.position.set(2, 3, 4);
    scene.add(l, new THREE.HemisphereLight(0xdde8ff, 0x554a40, 1.8), objet);
    rd.render(scene, camera);
    apercus.set(cle, rd.domElement.toDataURL());
  };
  const cam = new THREE.PerspectiveCamera(30, 200 / 240, .1, 20);
  const monde = { collision() {}, sol: () => 0 };
  // les personnages, dans leurs propres vêtements
  for (const a of AMIS) {
    const p = new Perso(new THREE.Group(), {}, 0, a.nom, TENUES[0]);
    p.chute = false; p.auSol = true;
    p.bouger(monde, .05, 0, 0);
    p.objet.rotation.y = .3;
    cam.position.set(0, 1.05, 3.5); cam.lookAt(0, .92, 0);
    prendre(p.objet, cam, 'perso:' + a.nom);
  }
  for (const t of TENUES) {
    const p = new Perso(new THREE.Group(), {}, t.detail, profil.perso, t);
    p.chute = false; p.auSol = true;
    p.bouger(monde, .05, 0, 0);
    p.objet.rotation.y = .35;
    cam.position.set(0, 1.15, 3.7); cam.lookAt(0, 1, 0);
    prendre(p.objet, cam, 'tenue:' + t.id);
  }
  const bois = new THREE.MeshStandardMaterial({ color: 0x9a6b42 }), metal = new THREE.MeshStandardMaterial({ color: 0xaab0ba, metalness: .6, roughness: .35 });
  for (const p of PIOCHES) {
    const g = modeleArme('pioche', { bois, metal, pioche: matsPioche(p) });
    g.rotation.set(-1.1, .3, 0, 'YXZ');
    g.position.y = -.35;
    const tour = new THREE.Group();
    tour.add(g);
    tour.rotation.y = 1.2;
    cam.position.set(0, 0, 2.6); cam.lookAt(0, 0, 0);
    prendre(tour, cam, 'pioche:' + p.id);
  }
  rd.dispose();
  rd.forceContextLoss();
}

function carte(type, objet) {
  const b = document.createElement('button');
  const equipe = profil[type] === objet.id, a = possede(type, objet);
  b.className = 'objet' + (equipe ? ' equipe' : '');
  const etat = equipe ? '✔ Équipé' : a ? 'Équiper' : `🪙 ${objet.prix}`;
  const image = type === 'pouvoir' ? `<i>${objet.icone}</i>` : `<img src="${apercus.get(type + ':' + objet.id)}" alt="">`;
  b.innerHTML = `${image}<b>${objet.nom}</b>${objet.texte ? `<small>${objet.texte}</small>` : ''}<span>${etat}</span>`;
  b.addEventListener('click', () => {
    activerSon();
    if (choisir(type, objet)) { son('butin'); if (type === 'perso') { $('choixPerso').value = objet.id; rafraichir(); creerApercus(); } majBoutique(); majProfil(); }
    else $('avis').textContent = `Il te manque ${objet.prix - profil.pieces} pièces : réussis des défis !`;
  });
  return b;
}

export function majBoutique() {
  $('avis').textContent = '';
  $('solde').textContent = profil.pieces;
  $('persos').replaceChildren(...AMIS.map(a => carte('perso', { id: a.nom, nom: a.nom, prix: 0 })));
  $('pouvoirs').replaceChildren(...POUVOIRS.map(p => carte('pouvoir', p)));
  $('tenues').replaceChildren(...TENUES.map(t => carte('tenue', t)));
  $('pioches').replaceChildren(...PIOCHES.map(p => carte('pioche', p)));
}

export function majDefis() {
  $('listeDefis').replaceChildren(...DEFIS.map(d => {
    const e = etatDefi(d), li = document.createElement('li');
    li.innerHTML = `<div><b>${d.texte(e.but)}</b><progress max="${e.but}" value="${e.fait}"></progress><small>${e.fait} / ${e.but}</small></div><span>🪙 ${e.prix}</span>`;
    return li;
  }));
}

export function majProfil() {
  $('niveau').textContent = profil.niveau;
  $('xp').max = xpRequis(profil.niveau);
  $('xp').value = profil.xp;
  $('texteXp').textContent = `${profil.xp} / ${xpRequis(profil.niveau)} XP`;
  $('pieces').textContent = profil.pieces;
}

let rafraichir = () => {};
export function initEcrans(changement) {
  rafraichir = changement;
  const ouvrir = id => { $('menu').hidden = true; $(id).hidden = false; };
  $('ouvrirBoutique').addEventListener('click', () => { creerApercus(); majBoutique(); ouvrir('boutique'); });
  $('ouvrirDefis').addEventListener('click', () => { majDefis(); ouvrir('defis'); });
  for (const b of document.querySelectorAll('.retour'))
    b.addEventListener('click', () => { b.closest('.ecran').hidden = true; $('menu').hidden = false; changement(); });
  const liste = $('choixPerso');
  liste.replaceChildren(...AMIS.map(a => new Option(`${a.nom} (${a.fille ? 'fille' : 'garçon'})`, a.nom)));
  liste.value = profil.perso;
  liste.addEventListener('change', () => { profil.perso = liste.value; sauver(); changement(); });
  majProfil();
}
