import * as THREE from 'three';
import { creerTextures } from './textures.js';
import { Monde, hauteurTerrain, DEMI, TAILLE, SITES } from './monde.js';
import { Bus } from './bus.js';
import { creerCiel, creerSoleil, creerRayons, creerTempete, Particules, SOLEIL } from './effets.js';
import { Perso, ARMES, matsArmes } from './entites.js';
import { Construction, COUT } from './construction.js';
import { creerControles } from './controles.js';
import { activerSon, son } from './audio.js';
import { creerAccueil } from './accueil.js';
import { AMIS } from './amis.js';
import { SOINS, CASES } from './objets.js';
import { garer } from './vehicules.js';
import { POUVOIRS } from './pouvoirs.js';
import { progresser, gagnerXp, profil, TENUES, PIOCHES } from './profil.js';
import { reseau, MAX_JOUEURS } from './reseau.js';
import { initEcrans, majProfil } from './boutique.js';

const $ = id => document.getElementById(id);
const QUALITES = {
  bas: { dpr: 1, ombres: 512, reflet: 0, terrain: 192, arbres: 420, herbe: 2500, rayons: 8, particules: 600 },
  moyen: { dpr: 1.4, ombres: 1024, reflet: 384, terrain: 280, arbres: 750, herbe: 9000, rayons: 18, particules: 1500 },
  haut: { dpr: 2, ombres: 2048, reflet: 1024, terrain: 380, arbres: 1100, herbe: 20000, rayons: 32, particules: 3000 }
};
const NOMS = 'Lynx,Vega,Zéphyr,Onyx,Braise,Cobalt,Mistral,Quartz,Nova,Faucon,Iris,Rocco,Saphir,Torrent,Kiwi,Pixel,Orage,Sirocco,Mango,Givre,Loutre,Comète,Titan,Bambou,Ronin,Pépite,Cactus,Nimbus,Falaise,Ambre,Brume,Cyclone,Delta,Écho,Flèche,Galet,Houx,Indigo,Jade,Koala,Lave,Météore,Nacre,Opale,Puma,Roc,Silex,Tonnerre,Ursa'.split(',');
// rayon de la zone : [attente, durée de fermeture, rayon final]
const PHASES = [[70, 45, 190], [45, 40, 105], [35, 30, 55], [25, 25, 22], [20, 25, 1]];
let bus, equipe = false, envoi = 0;

const canvas = $('vue');
let renderer, scene, camera, monde, ciel, soleil, rayons, particules, construction, tempete, mats;
let joueur, persos = [], zone, partie = false, pause = false, q, sel = -1, sac, ressources, bati = null, soin = null, piece = null, sol = [];
let vehicules = [], conduite = null, pouvoir, recharger = 0, actif = 0;
let recharge = 0, dernierT = 0, secousse = 0, message = { t: 0 };
const temps = { value: 0 };
const tmp = new THREE.Vector3(), visee = new THREE.Vector3(), droite = new THREE.Vector3(), HAUT = new THREE.Vector3(0, 1, 0);

const controles = creerControles(canvas, action);

function initialiser() {
  q = QUALITES[$('qualite').value];
  renderer = new THREE.WebGLRenderer({ canvas, antialias: q.dpr > 1, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, q.dpr));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  camera = new THREE.PerspectiveCamera(68, 1, .3, 1600);
  redimensionner();
}
function redimensionner() {
  if (!renderer) return;
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', redimensionner);

const moiInfo = () => ({ nom: profil.perso, tenue: profil.tenue, pioche: profil.pioche, pret });

// tout ce qui doit être identique sur chaque appareil
function creerConfig(joueurs, nbBots, equipe) {
  const a = Math.random() * Math.PI * 2, decal = (Math.random() - .5) * 140, duree = 520 / 26;
  const bots = [];
  for (let i = 0; i < nbBots; i++) {
    const [sx, sz] = SITES[i % SITES.length];
    bots.push({ saut: 1.5 + Math.random() * (duree - 3), but: [sx + (Math.random() - .5) * 60, sz + (Math.random() - .5) * 60], pret: 8 + Math.random() * 14 });
  }
  return { joueurs, bots, equipe, bus: { a, decal } };
}

// petit panneau avec le prénom au-dessus des autres joueurs
function etiquette(texte) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const x = c.getContext('2d');
  x.font = 'bold 40px system-ui'; x.textAlign = 'center'; x.lineWidth = 8; x.strokeStyle = '#000c'; x.fillStyle = '#7dff9a';
  x.strokeText(texte, 128, 46); x.fillText(texte, 128, 46);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, fog: false, sizeAttenuation: false }));
  s.scale.set(.16, .04, 1);
  s.position.y = 2.5;
  return s;
}

function nouvellePartie(config) {
  scene = new THREE.Scene();
  const tex = creerTextures();
  ciel = creerCiel(renderer, scene);
  soleil = creerSoleil(scene, q);
  // en ligne, tout le monde doit avoir les mêmes arbres
  monde = new Monde(scene, tex, reseau.actif ? { ...q, arbres: 750 } : q);
  monde.temps = monde.temps || temps;
  mats = matsArmes(monde.mats.bois, tex);
  rayons = creerRayons(scene, q.rayons, temps);
  particules = new Particules(scene, q.particules, temps);
  construction = new Construction(scene, monde);
  tempete = creerTempete(temps);
  scene.add(tempete);

  zone = { x: 0, z: 0, r: 350, phase: 0, t: PHASES[0][0], ferme: false };
  sac = [{ type: 'soin', id: 'bandage', n: 3 }];
  ressources = 40; sel = -1; bati = null; recharge = 0; soin = null; piece = null; sol = [];
  equipe = config.equipe; envoi = 0;
  bus = new Bus(scene, config.bus);
  vehicules = garer(scene);
  conduite = null; recharger = 0; actif = 0;
  pouvoir = POUVOIRS.find(p => p.id === profil.pouvoir) || POUVOIRS[0];
  $('hud').classList.remove('auvolant', 'mort');

  persos = [];
  const pris = new Map();
  config.joueurs.forEach((j, i) => {
    const habit = TENUES.find(t => t.id === j.tenue) || TENUES[0];
    const p = new Perso(scene, mats, 0xffb800, j.nom, habit, PIOCHES.find(o => o.id === j.pioche) || PIOCHES[0]);
    const nb = (pris.get(j.nom) || 0) + 1;
    pris.set(j.nom, nb);
    if (nb > 1) p.nom = j.nom + ' ' + nb;
    p.humain = true;
    persos.push(p);
  });
  joueur = persos[reseau.actif ? reseau.moi : 0];
  // les amis qui ne sont pas joués par quelqu'un jouent aussi, puis des adversaires au hasard
  const noms = [...AMIS.map(a => a.nom).filter(x => !pris.has(x) && x !== profil.perso), ...NOMS];
  config.bots.forEach((c, i) => {
    const b = new Perso(scene, mats, new THREE.Color().setHSL(i / config.bots.length, .55, .38), noms[i]);
    b.equiper(['fusil', 'fusil', 'pompe', 'sniper'][i % 4]);
    b.saut = c.saut;
    b.but = new THREE.Vector2(...c.but);
    b.reflexion = Math.random();
    b.pret = c.pret; // le temps de s'équiper après l'atterrissage
    persos.push(b);
  });
  persos.forEach((p, i) => {
    p.id = i;
    p.distant = reseau.actif && (p.humain ? p !== joueur : !reseau.hote);
    p.bus = true; p.objet.visible = false;
    p.pos.copy(bus.objet.position);
    if (p.humain) {
      if (!p.arme) p.equiper('pioche');
      if (p !== joueur) p.objet.add(etiquette(p.nom));
    }
  });
  joueur.cap = Math.atan2(bus.dir.x, bus.dir.z);
  joueur.tangage = -.4;
  $('fil').textContent = '';
  piecesPartie = 0;
  dire('Appuie sur SAUTER quand tu veux quitter le bus', bus.duree);
  interfaceVol();
  majInventaire();
}

// boutons selon qu'on est dans le bus, en vol ou au sol
function interfaceVol() {
  const b = $('bSauter');
  b.hidden = !(joueur.bus || joueur.chute);
  b.textContent = joueur.bus ? 'SAUTER' : joueur.libre ? 'PLANEUR' : 'PIQUER';
  $('hud').classList.toggle('vol', joueur.bus || joueur.chute);
}

function sauter(p) {
  p.bus = false; p.chute = true; p.libre = true; p.vy = -6;
  p.pos.copy(bus.objet.position).y -= 3;
  p.objet.visible = true;
  if (p === joueur) {
    son('saut');
    dire('Vise où tu veux et avance avec le joystick', 4);
    interfaceVol();
  }
}

let piecesPartie = 0;
// avance un défi et annonce la récompense
function defi(id, n = 1) {
  const r = progresser(id, n);
  if (!r) return;
  piecesPartie += r.prix;
  annoncer(`✅ ${r.texte} : +${r.prix} 🪙`);
  son('butin');
}

function dire(texte, duree = 2) { $('message').textContent = texte; message.t = duree; }
function annoncer(texte) {
  const d = document.createElement('div');
  d.textContent = texte;
  $('fil').prepend(d);
  while ($('fil').children.length > 4) $('fil').lastChild.remove();
  setTimeout(() => d.remove(), 6000);
}

const objet = () => sac[sel];            // undefined = pioche
const armeEnMain = () => (objet()?.type === 'arme' ? objet().id : 'pioche');
const icone = o => (o.type === 'arme' ? ARMES[o.id].icone : SOINS[o.id].icone);
const nomObjet = o => (o.type === 'arme' ? ARMES[o.id].nom : SOINS[o.id].nom);
const quantite = o => (o.type === 'arme' ? o.balles : '×' + o.n);

function majInventaire() {
  const bouton = (contenu, actif, clic) => {
    const b = document.createElement('button');
    b.className = actif ? 'actif' : '';
    b.innerHTML = contenu;
    b.addEventListener('pointerdown', ev => { ev.preventDefault(); clic(); });
    return b;
  };
  const cases = [bouton('⛏️<small>Pioche</small>', sel < 0 && !bati, () => action('arme', 0))];
  for (let i = 0; i < CASES; i++) {
    const o = sac[i];
    cases.push(bouton(o ? `${icone(o)}<small>${quantite(o)}</small>` : '', o && i === sel && !bati, () => action('arme', i + 1)));
  }
  $('armes').replaceChildren(...cases);
  for (const b of document.querySelectorAll('.bati')) b.classList.toggle('actif', b.dataset.piece === bati);
  if (!$('sac').hidden) majSac();
}

function equiper(i) {
  sel = i; bati = null; recharge = 0;
  joueur.equiper(armeEnMain());
  majInventaire();
}

// écran d'inventaire : utiliser ou jeter chaque objet
function majSac() {
  const lignes = sac.map((o, i) => {
    const d = document.createElement('div'), s = o.type === 'soin' ? SOINS[o.id] : null;
    const detail = s ? `${s.vie ? '+' + s.vie + ' vie' : '+' + s.bouclier + ' bouclier'} (jusqu'à ${s.plafond}) • ×${o.n}` : `Dégâts ${ARMES[o.id].degats}${ARMES[o.id].plombs > 1 ? '×' + ARMES[o.id].plombs : ''} • ${o.balles}/${ARMES[o.id].chargeur} balles`;
    d.innerHTML = `<i>${icone(o)}</i><span><b>${nomObjet(o)}</b><small>${detail}</small></span><button>${s ? 'Utiliser' : 'Équiper'}</button><button>Jeter</button>`;
    const [utiliser, jeter] = d.querySelectorAll('button');
    utiliser.addEventListener('click', () => { $('sac').hidden = true; action('arme', i + 1); });
    jeter.addEventListener('click', () => {
      poserAuSol(sac.splice(i, 1)[0]);
      if (sel >= sac.length || sel === i) equiper(-1);
      else { if (sel > i) sel--; majInventaire(); }
    });
    return d;
  });
  $('contenuSac').replaceChildren(...lignes);
  $('resume').textContent = `${sac.length} / ${CASES} cases • 🪵 ${ressources} matériaux`;
}

// objets posés par terre (sac plein ou jetés)
function poserAuSol(o) {
  const couleur = o.type === 'arme' ? ARMES[o.id].couleur : SOINS[o.id].couleur;
  const m = new THREE.Mesh(new THREE.OctahedronGeometry(.32), new THREE.MeshStandardMaterial({ color: couleur, emissive: couleur, emissiveIntensity: 1.6 }));
  const a = Math.random() * 7, x = joueur.pos.x + Math.cos(a) * 1.4, z = joueur.pos.z + Math.sin(a) * 1.4;
  m.position.set(x, monde.sol(x, z, joueur.pos.y, 1) + .7, z);
  scene.add(m);
  sol.push({ o, m });
}

// range un objet dans le sac ; faux s'il n'y a pas de place
function ranger(o) {
  if (o.type === 'soin') {
    const pile = sac.find(x => x.type === 'soin' && x.id === o.id && x.n < SOINS[o.id].max);
    if (pile) {
      const ajout = Math.min(o.n, SOINS[o.id].max - pile.n);
      pile.n += ajout; o.n -= ajout;
      if (!o.n) return true;
    }
  }
  if (sac.length >= CASES) return false;
  sac.push(o);
  return true;
}

function commencerSoin(i) {
  const o = sac[i], s = SOINS[o.id], jauge = s.vie ? joueur.vie : joueur.bouclier;
  if (jauge >= s.plafond) return dire(`${s.nom} : inutile au-dessus de ${s.plafond}`);
  soin = { o, t: s.duree };
  dire(`${s.nom}…`, s.duree);
}

function finirSoin() {
  const o = soin.o, s = SOINS[o.id];
  soin = null;
  if (s.vie) joueur.vie = Math.min(s.plafond, joueur.vie + s.vie);
  else joueur.bouclier = Math.min(s.plafond, joueur.bouclier + s.bouclier);
  if (!--o.n) {
    const i = sac.indexOf(o);
    sac.splice(i, 1);
    if (sel === i) equiper(-1);
    else if (sel > i) sel--;
  }
  majInventaire();
  son('soin');
  particules.emettre(tmp.copy(joueur.pos).setY(joueur.pos.y + 1), s.couleur, 40, { vitesse: 1.5, gravite: -3, vie: 1 });
}

const objetProche = () => sol.find(x => x.m.position.distanceTo(joueur.pos) < 2.4);
function ramasser(x) {
  if (!ranger(x.o)) return dire('Sac plein : jette un objet (🎒)');
  scene.remove(x.m);
  sol.splice(sol.indexOf(x), 1);
  son('butin');
  majInventaire();
}

function action(nom, arg) {
  if (nom === 'pause') { if (partie) mettrePause(); return; }
  if (!partie || pause || joueur.mort) return;
  if (nom === 'sauter') {
    if (joueur.bus) { if (bus.t > 1) sauter(joueur); }
    else if (joueur.chute) { joueur.libre = !joueur.libre; interfaceVol(); }
    return;
  }
  if (joueur.bus || joueur.chute) return;
  if (nom === 'sortir') return sortir();
  if (nom === 'pouvoir') return utiliserPouvoir();
  if (conduite) { if (nom === 'ouvrir') sortir(); return; }
  if (nom === 'arme') {             // 0 = pioche, puis les cases du sac
    const i = arg - 1;
    if (i < 0) equiper(-1);
    else if (sac[i]?.type === 'arme') equiper(i);
    else if (sac[i]) commencerSoin(i);
  } else if (nom === 'bati') {
    bati = bati === arg ? null : arg;
    majInventaire();
  } else if (nom === 'appui' && bati) {
    if (ressources < COUT) return dire('Pas assez de matériaux : utilise la pioche');
    const p = construction.poser(bati, joueur);
    if (p) { reseau.envoyer({ t: 'bati', type: bati, p: joueur.pos.toArray(), cap: joueur.cap, tg: joueur.tangage }); ressources -= COUT; defi('constructions'); son('bati'); particules.emettre(p.mesh.position, 0x66aaff, 24, { vitesse: 3, gravite: 2 }); }
  } else if (nom === 'modifier' && piece) {
    construction.modifier(piece);
    reseau.envoyer({ t: 'modif', cle: piece.cle });
    son('bati');
  } else if (nom === 'casser' && piece) {
    construction.detruire(piece);
    reseau.envoyer({ t: 'casse', cle: piece.cle });
    piece = null;
    ressources += COUT / 2;
    son('choc');
  } else if (nom === 'sac') {
    $('sac').hidden = !$('sac').hidden;
    controles.tir = false;
    document.exitPointerLock?.();
    if (!$('sac').hidden) majSac();
  } else if (nom === 'recharge') lancerRecharge();
  else if (nom === 'ouvrir') {
    const v = !coffreProche() && !objetProche() && vehiculeProche();
    if (v) { vueCap = v.cap; monter(v); } else ouvrir();
  }
  else if (nom === 'soin') {
    // utilise le premier soin utile
    const i = sac.findIndex(o => o.type === 'soin' && (SOINS[o.id].vie ? joueur.vie : joueur.bouclier) < SOINS[o.id].plafond);
    if (i < 0) return dire('Aucun soin utile dans le sac');
    commencerSoin(i);
  }
}

const occupe = i => persos.some(p => p !== joueur && !p.mort && p.cible?.[8] === i);
const vehiculeProche = () => vehicules.find((v, i) => !occupe(i) && Math.hypot(v.pos.x - joueur.pos.x, v.pos.z - joueur.pos.z) < v.d.rayon + 1.6 && Math.abs(v.pos.y - joueur.pos.y) < 2.5);

function monter(v) {
  conduite = v; bati = null; recharge = 0; soin = null;
  construction.apercu(null);
  $('lunette').style.display = 'none';
  $('hud').classList.add('auvolant');
  dire(`${v.d.nom} : joystick pour accélérer et tourner`, 3);
  son('saut');
}

function sortir() {
  if (!conduite) return;
  const v = conduite;
  conduite = null; v.v = 0;
  joueur.descendre();
  joueur.pos.set(v.pos.x + Math.cos(v.cap) * (v.d.rayon + .6), v.pos.y + .3, v.pos.z - Math.sin(v.cap) * (v.d.rayon + .6));
  joueur.equiper(armeEnMain());
  $('hud').classList.remove('auvolant');
  majInventaire();
}

function utiliserPouvoir() {
  const p = pouvoir;
  if (recharger > 0) return dire(`${p.nom} : encore ${Math.ceil(recharger)} s`, 1);
  if (conduite) return dire('Descends d\'abord du véhicule');
  if (p.id === 'saut') { joueur.vy = 17; joueur.auSol = false; }
  else if (p.id === 'eclair') {
    for (let i = 0; i < 28; i++) {
      joueur.pos.x += Math.sin(joueur.cap) * .5; joueur.pos.z += Math.cos(joueur.cap) * .5;
      joueur.pos.y = Math.max(joueur.pos.y, hauteurTerrain(joueur.pos.x, joueur.pos.z));
      monde.collision(joueur.pos);
    }
  } else if (p.id === 'dome') joueur.bouclier = Math.min(100, joueur.bouclier + 50);
  else if (p.id === 'soin') joueur.vie = Math.min(100, joueur.vie + 50);
  recharger = p.attente; actif = p.duree;
  son('soin');
  particules.emettre(tmp.copy(joueur.pos).setY(joueur.pos.y + 1), p.couleur, 80, { vitesse: 3, vie: .9, gravite: -2, taille: .22 });
  dire(p.nom + ' !', 1.5);
}

// dégâts aux adversaires percutés
function percuter(v, dt) {
  for (const b of persos) {
    if (b === joueur || b.mort || b.bus) continue;
    b.choc = (b.choc || 0) - dt;
    if (b.choc > 0 || Math.abs(v.v) < 7 || Math.hypot(b.pos.x - v.pos.x, b.pos.z - v.pos.z) > v.d.rayon + .6 || Math.abs(b.pos.y - v.pos.y) > 2) continue;
    b.choc = 1;
    b.vy = 7; b.auSol = false;
    son('choc');
    frapper(b, Math.abs(v.v) * 2.2, joueur);
    v.v *= .75;
  }
}

function majConduite(dt) {
  const v = conduite;
  const [mx, my] = controles.direction();
  v.rouler(monde, dt, my, mx);
  joueur.asseoir(v, dt);
  percuter(v, dt);
  // la caméra se replace derrière le véhicule quand on ne glisse pas l'écran
  let ecart = Math.atan2(Math.sin(v.cap - vueCap), Math.cos(v.cap - vueCap));
  vueCap += ecart * Math.min(1, dt * 3);
  camera.fov += (74 - camera.fov) * Math.min(1, dt * 5);
  camera.updateProjectionMatrix();
  visee.set(Math.sin(vueCap) * .97, -.24, Math.cos(vueCap) * .97).normalize();
  const pivot = new THREE.Vector3(v.pos.x, v.pos.y + 2.1, v.pos.z), recul = visee.clone().negate();
  camera.position.copy(pivot).addScaledVector(recul, Math.max(1.5, monde.rayon(pivot, recul, 8).t - .3));
  camera.lookAt(tmp.copy(camera.position).add(visee));
}

function lancerRecharge() {
  const o = objet(), a = ARMES[armeEnMain()];
  if (a.chargeur && !recharge && o.balles < a.chargeur) { recharge = a.recharge; dire('Rechargement…', a.recharge); }
}

const coffreProche = () => monde.coffres.find(c => !c.ouvert && Math.hypot(c.x - joueur.pos.x, c.z - joueur.pos.z) < 2.6 && Math.abs(c.y - joueur.pos.y) < 3);
function ouvrir() {
  const c = coffreProche();
  if (!c) { const x = objetProche(); if (x) ramasser(x); return; }
  c.ouvert = true;
  scene.remove(c.objet);
  reseau.envoyer({ t: 'coffre', i: monde.coffres.indexOf(c) });
  defi('coffres');
  // chaque coffre : une arme (de préférence nouvelle) et deux soins
  const hasard = l => l[Math.floor(Math.random() * l.length)];
  const armes = Object.keys(ARMES).filter(k => k !== 'pioche');
  const nouvelles = armes.filter(k => !sac.some(o => o.id === k));
  const arme = hasard(nouvelles.length ? nouvelles : armes);
  const butin = [{ type: 'arme', id: arme, balles: ARMES[arme].chargeur }];
  for (const id of [hasard(['bandage', 'trousse']), hasard(['mini', 'potion'])]) butin.push({ type: 'soin', id, n: SOINS[id].lot });
  const noms = butin.map(o => nomObjet(o) + (o.n > 1 ? ' ×' + o.n : ''));
  let plein = false;
  for (const o of butin) if (!ranger(o)) { poserAuSol(o); plein = true; }
  ressources += 30;
  if (sel < 0) { const i = sac.findIndex(o => o.type === 'arme'); if (i >= 0) equiper(i); }
  majInventaire();
  son('butin');
  particules.emettre(tmp.set(c.x, c.y + .8, c.z), 0xffd23f, 60, { vitesse: 3, vie: 1.2, gravite: 5 });
  dire(`${noms.join(' • ')} • Matériaux +30${plein ? ' (sac plein : le reste est au sol)' : ''}`, 4);
}

// Distance d'impact d'un rayon sur un personnage (corps et tête)
function toucher(o, d, p) {
  let mieux = null;
  for (const [h, r, tete] of [[1.69, .2, true], [1.2, .4, false], [.55, .34, false]]) {
    // assis, le corps est plus bas
    const assise = p.assis ? p.siege - .94 * p.taille : 0;
    tmp.set(p.pos.x, p.pos.y + h * p.taille + assise, p.pos.z).sub(o);
    const t = tmp.dot(d);
    if (t > 0 && tmp.lengthSq() - t * t < r * r && (!mieux || t < mieux.t)) mieux = { t, tete };
  }
  return mieux;
}

function frapper(cible, degats, auteur) {
  if (cible.mort) return;
  if (equipe && cible.humain && auteur?.humain) return;   // pas de tirs entre nous
  if (cible.distant) {                                     // c'est son appareil qui applique les dégâts
    const m = { t: 'hit', c: cible.id, d: degats, a: auteur?.id ?? -1 };
    if (reseau.hote) reseau.envoyerA(cible.id, m); else reseau.envoyer(m);
    return;
  }
  cible.blesser(degats);
  cible.agresseur = auteur;
  if (cible === joueur) { $('degats').style.opacity = .8; secousse = .15; }
  if (cible.mort) eliminer(cible, auteur);
}

function eliminer(p, auteur, recu = false) {
  if (p.parti) return;
  p.parti = true; p.mort = true; p.vie = 0;
  if (reseau.actif && !recu) reseau.envoyer({ t: 'mort', id: p.id, a: auteur?.id ?? -1 });
  particules.emettre(tmp.copy(p.pos).setY(p.pos.y + 1), 0x55ccff, 70, { vitesse: 2.5, vie: 1.4, gravite: -2 });
  scene.remove(p.objet);
  if (auteur) {
    auteur.elims++;
    annoncer(`${auteur.nom} ➤ ${p.nom}`);
    if (auteur === joueur) { defi('elims'); ressources += 30; dire('Élimination !'); }
  } else annoncer(`${p.nom} a été emporté`);
  const vivants = persos.filter(x => !x.mort);
  if (p === joueur) {
    joueur.place = vivants.length + 1;
    if (!reseau.actif) return finir(false, joueur.place);
    // en ligne on reste pour regarder les autres
    if (conduite) { conduite.v = 0; conduite = null; }
    construction.apercu(null);
    $('lunette').style.display = 'none';
    $('hud').classList.add('mort');
    $('sac').hidden = true;
    dire('Éliminé ! Tu regardes les autres.', 6);
  } else if (!reseau.actif && vivants.length === 1 && !joueur.mort) finir(true, 1);
  if (reseau.actif && reseau.hote) verifierFin();
}

// l'hôte décide de la fin de la partie en ligne
function verifierFin() {
  if (!partie) return;
  const vivants = persos.filter(x => !x.mort), humains = vivants.filter(x => x.humain);
  const fini = !humains.length || (equipe ? vivants.length === humains.length : vivants.length === 1);
  if (!fini) return;
  const gagnants = equipe && humains.length ? persos.filter(x => x.humain).map(x => x.id) : vivants.map(x => x.id);
  reseau.envoyer({ t: 'fin', g: gagnants });
  terminer(gagnants);
}
function terminer(gagnants) {
  if (!partie) return;
  reseau.enPartie = false;
  const victoire = gagnants.includes(joueur.id);
  finir(victoire, victoire ? 1 : joueur.place || 2);
}

// ---- échanges réseau
const arrondi = v => Math.round(v * 100) / 100;
function paquet(p) {
  const moi = p === joueur;
  const drapeaux = (p.bus ? 1 : 0) | (p.chute ? 2 : 0) | (p.libre ? 4 : 0) | (p.auSol ? 8 : 0) | (p.fantome ? 16 : 0);
  const veh = moi ? vehicules.indexOf(conduite) : p.assis ? p.cible?.[8] ?? -1 : -1;
  return [p.id, arrondi(p.pos.x), arrondi(p.pos.y), arrondi(p.pos.z), arrondi(p.cap), arrondi(p.tangage), drapeaux, p.arme, veh, Math.ceil(p.vie), Math.ceil(p.bouclier)];
}
const etatVehicule = i => { const v = vehicules[i]; return [i, arrondi(v.pos.x), arrondi(v.pos.y), arrondi(v.pos.z), arrondi(v.cap), arrondi(v.v)]; };
function placerVehicule([i, x, y, z, cap, vitesse]) {
  const v = vehicules[i];
  if (v === conduite) return;
  v.pos.set(x, y, z); v.cap = cap; v.v = vitesse;
  v.placer(.066);
}

function synchroniser(dt) {
  if ((envoi -= dt) > 0) return;
  envoi = .075;
  if (!reseau.hote) {
    if (!joueur.mort) reseau.envoyer({ t: 'moi', p: paquet(joueur), v: conduite ? etatVehicule(vehicules.indexOf(conduite)) : 0 });
    return;
  }
  const conduits = new Set(persos.filter(p => !p.mort).map(p => (p === joueur ? vehicules.indexOf(conduite) : p.cible?.[8] ?? -1)).filter(i => i >= 0));
  reseau.envoyer({
    t: 'monde', j: persos.filter(p => !p.mort).map(paquet), bus: arrondi(bus.t),
    z: [zone.x, zone.z, zone.r, zone.phase, zone.t, zone.ferme], v: [...conduits].map(etatVehicule)
  });
}

const pieceDe = cle => construction?.pieces.get(cle);
reseau.surMessage = (m, de) => {
  if (m.t === 'compte') return reseau.surCompte(m.n);
  if (!partie || !scene) return;
  // l'hôte retransmet aux autres ce qu'un joueur a fait
  if (reseau.hote && ['tir', 'coffre', 'bati', 'modif', 'casse', 'abime', 'arbre', 'mort'].includes(m.t)) reseau.envoyer(m, de);
  if (m.t === 'moi') {
    const p = persos[de];
    if (p && !p.mort) { p.recevoir(m.p); if (m.v) placerVehicule(m.v); }
  } else if (m.t === 'monde') {
    for (const d of m.j) { const p = persos[d[0]]; if (p !== joueur && !p.mort) p.recevoir(d); }
    for (const v of m.v) placerVehicule(v);
    if (Math.abs(bus.t - m.bus) > .3) bus.t = m.bus;
    const [x, z, r, phase, t, ferme] = m.z;
    if (ferme && !zone.ferme) dire('La tempête se referme !', 3);
    Object.assign(zone, { x, z, r, phase, t, ferme });
  } else if (m.t === 'hit') {
    const p = persos[m.c];
    if (!p) return;
    if (reseau.hote && p.distant) reseau.envoyerA(p.id, m);
    else if (!p.distant) frapper(p, m.d, persos[m.a]);
  } else if (m.t === 'mort') {
    const p = persos[m.id];
    if (p) eliminer(p, persos[m.a], true);
  } else if (m.t === 'tir') {
    const p = persos[m.s];
    if (p && !p.mort) tirer(p, new THREE.Vector3(...m.o), new THREE.Vector3(...m.d), m.w, 1, true);
  } else if (m.t === 'coffre') {
    const c = monde.coffres[m.i];
    if (c && !c.ouvert) { c.ouvert = true; scene.remove(c.objet); }
  } else if (m.t === 'bati') construction.poser(m.type, { pos: new THREE.Vector3(...m.p), cap: m.cap, tangage: m.tg });
  else if (m.t === 'modif') { if (pieceDe(m.cle)) construction.modifier(pieceDe(m.cle)); }
  else if (m.t === 'casse') { if (pieceDe(m.cle)) construction.detruire(pieceDe(m.cle)); }
  else if (m.t === 'abime') { if (pieceDe(m.cle)) construction.abimer(pieceDe(m.cle), m.d); }
  else if (m.t === 'arbre') {
    const c = monde.parId[m.i];
    if (c && !c.retire && (c.pv -= m.d) <= 0) monde.retirerCylindre(c);
  } else if (m.t === 'fin') terminer(m.g);
};
reseau.surQuitte = i => {
  const p = persos[i];
  if (partie && p && !p.mort) eliminer(p, null);
};

// Tir depuis l'origine o dans la direction d
function tirer(perso, o, d, id, precision, visuel = false) {
  // le tireur prévient les autres appareils
  if (reseau.actif && !visuel) reseau.envoyer({ t: 'tir', s: perso.id, o: o.toArray().map(arrondi), d: d.toArray().map(v => Math.round(v * 1000) / 1000), w: id });
  const a = ARMES[id], depart = tmp.set(perso.pos.x, perso.pos.y + 1.3 * perso.taille, perso.pos.z).addScaledVector(d, .9).clone();
  const vol = perso === joueur ? 1 : Math.max(0, 1 - perso.pos.distanceTo(joueur.pos) / 90) * .7;
  son(id === 'pioche' ? 'choc' : 'tir', vol);
  if (id !== 'pioche') particules.emettre(depart, 0xffb347, 5, { vitesse: 1.2, vie: .09, taille: .35, gravite: 0 });
  let touche = false;
  for (let k = 0; k < a.plombs; k++) {
    const dir = d.clone();
    const s = a.disp * precision;
    dir.x += (Math.random() - .5) * s * 2; dir.y += (Math.random() - .5) * s * 2; dir.z += (Math.random() - .5) * s * 2;
    dir.normalize();
    const mur = monde.rayon(o, dir, a.portee);
    let cible = null, best = mur.t;
    for (const p of persos) {
      if (p === perso || p.mort || p.bus) continue;
      const h = toucher(o, dir, p);
      if (h && h.t < best) { best = h.t; cible = { p, tete: h.tete }; }
    }
    const impact = o.clone().addScaledVector(dir, best);
    if (id !== 'pioche' && (k < 3)) {
      const long = impact.distanceTo(depart);
      particules.emettre(depart, 0xffe9a0, 1, { vitesse: 0, vie: Math.min(.18, long / 300), taille: .22, gravite: 0, dir: impact.clone().sub(depart).multiplyScalar(300 / (long || 1)) });
    }
    if (cible) {
      touche = true;
      particules.emettre(impact, cible.p.bouclier > 0 ? 0x44bbff : 0xff5544, cible.tete ? 16 : 7, { vie: .4 });
      if (!visuel) frapper(cible.p, a.degats * (cible.tete && id !== 'pioche' ? 1.8 : 1), perso);
    } else if (best < a.portee && !visuel) {
      const obj = mur.objet;
      particules.emettre(impact, obj?.type === 'bois' ? 0xc08850 : 0xbbbbbb, 5, { vitesse: 2.5, vie: .35, taille: .12 });
      if (obj?.piece) { reseau.envoyer({ t: 'abime', cle: obj.piece.cle, d: a.degats }); construction.abimer(obj.piece, a.degats); }
      else if (obj?.type) {
        obj.pv -= a.degats;
        reseau.envoyer({ t: 'arbre', i: obj.id, d: a.degats });
        if (perso === joueur && id === 'pioche') {
          const gain = obj.type === 'bois' ? 12 : 10;
          ressources += gain;
          defi('materiaux', gain);
        }
        if (obj.pv <= 0) {
          monde.retirerCylindre(obj);
          particules.emettre(impact, obj.type === 'bois' ? 0x77aa44 : 0x999999, 60, { vitesse: 5, vie: 1 });
        }
      }
    }
  }
  if (touche && perso === joueur) {
    son('touche');
    $('viseur').classList.add('touche');
    setTimeout(() => $('viseur').classList.remove('touche'), 110);
  }
}

// dans le bus : caméra libre autour de lui
let vueCap = 0;
function majDansBus() {
  joueur.pos.copy(bus.objet.position);
  visee.set(Math.sin(joueur.cap) * Math.cos(joueur.tangage), Math.sin(joueur.tangage), Math.cos(joueur.cap) * Math.cos(joueur.tangage));
  camera.fov = 68; camera.updateProjectionMatrix();
  camera.position.copy(bus.objet.position).addScaledVector(visee, -22).add(tmp.set(0, 4, 0));
  camera.lookAt(tmp.copy(bus.objet.position).addScaledVector(visee, 12));
  joueur.objet.visible = false;
  if (controles.saut) { controles.saut = false; action('sauter'); }
  if (bus.fini) sauter(joueur);
}

// après son élimination en ligne : caméra derrière un joueur encore debout
function majSpectateur() {
  const c = persos.find(p => p.humain && !p.mort) || persos.find(p => !p.mort);
  controles.regardX = controles.regardY = 0;
  if (!c) return;
  joueur.pos.copy(c.pos);
  camera.position.set(c.pos.x - Math.sin(c.cap) * 7, c.pos.y + 4, c.pos.z - Math.cos(c.cap) * 7);
  camera.lookAt(tmp.set(c.pos.x, c.pos.y + 1.4, c.pos.z));
}

function majJoueur(dt) {
  if (joueur.mort) return majSpectateur();
  const sensi = controles.sensibilite() * (camera.fov / 68);
  joueur.cap -= controles.regardX * sensi;
  joueur.tangage = THREE.MathUtils.clamp(joueur.tangage - controles.regardY * sensi, -1.2, 1.1);
  if (conduite) vueCap -= controles.regardX * sensi;
  controles.regardX = controles.regardY = 0;
  recharger = Math.max(0, recharger - dt);
  actif = Math.max(0, actif - dt);
  joueur.fantome = pouvoir.id === 'fantome' && actif > 0;
  if (joueur.bus) return majDansBus();
  if (conduite) { controles.saut = false; return majConduite(dt); }

  const [mx, my] = controles.direction();
  const vit = joueur.chute ? (joueur.libre ? 24 : 18) : controles.viser ? 4 : pouvoir.id === 'turbo' && actif > 0 ? 15 : 8;
  const sin = Math.sin(joueur.cap), cos = Math.cos(joueur.cap);
  if (controles.saut && joueur.chute) action('sauter');
  else if (controles.saut && joueur.auSol) { joueur.vy = 8.5; joueur.auSol = false; son('saut'); }
  controles.saut = false;
  const enVol = joueur.chute;
  // le planeur s'ouvre tout seul près du sol
  if (joueur.libre && joueur.pos.y - Math.max(0, hauteurTerrain(joueur.pos.x, joueur.pos.z)) < 40) { joueur.libre = false; son('saut'); interfaceVol(); }
  joueur.bouger(monde, dt, (sin * my - cos * mx) * vit, (cos * my + sin * mx) * vit);
  if (enVol && !joueur.chute) { interfaceVol(); dire('Ouvre les coffres dorés pour t\'armer', 5); }
  if (joueur.mort) return eliminer(joueur, null);

  // caméra à l'épaule
  const id = armeEnMain(), a = ARMES[id], o2 = objet();
  const zoom = controles.viser && a.zoom ? a.zoom : controles.viser ? 1.5 : 1;
  const fov = 68 / zoom;
  camera.fov += (fov - camera.fov) * Math.min(1, dt * 12);
  camera.updateProjectionMatrix();
  visee.set(sin * Math.cos(joueur.tangage), Math.sin(joueur.tangage), cos * Math.cos(joueur.tangage));
  droite.crossVectors(visee, HAUT).normalize();
  const pivot = new THREE.Vector3(joueur.pos.x, joueur.pos.y + 1.9 * joueur.taille, joueur.pos.z).addScaledVector(droite, controles.viser ? .55 : .75);
  const recul = visee.clone().negate().setY(-visee.y + .08).normalize();
  const voulu = joueur.chute ? 8 : controles.viser ? 2.2 : 4.6;
  const libre = Math.max(.3, monde.rayon(pivot, recul, voulu).t - .25);
  camera.position.copy(pivot).addScaledVector(recul, libre);
  camera.lookAt(tmp.copy(camera.position).add(visee));
  if (secousse > 0) { secousse -= dt; camera.position.x += (Math.random() - .5) * secousse; camera.position.y += (Math.random() - .5) * secousse; }
  joueur.objet.visible = !(zoom > 2) && !(pouvoir.id === 'fantome' && actif > 0 && Math.sin(temps.value * 30) > -.6);
  $('lunette').style.display = zoom > 2 ? 'block' : 'none';

  joueur.attente -= dt;
  if (recharge > 0 && (recharge -= dt) <= 0) { recharge = 0; o2.balles = a.chargeur; majInventaire(); }
  // tirer ou changer d'objet interrompt le soin
  if (soin && (controles.tir || joueur.chute)) { soin = null; dire('Soin interrompu'); }
  else if (soin && (soin.t -= dt) <= 0) finirSoin();
  if (controles.tir && !bati && !joueur.chute && joueur.attente <= 0 && !recharge) {
    if (a.chargeur && !o2.balles) lancerRecharge();
    else {
      joueur.attente = a.cadence;
      // on part du plan du joueur pour ne pas toucher ce qui est derrière lui
      const o = camera.position.clone().addScaledVector(visee, libre);
      if (id === 'pioche') o.set(joueur.pos.x, joueur.pos.y + 1.2 * joueur.taille, joueur.pos.z);
      tirer(joueur, o, visee.clone(), id, controles.viser ? .35 : 1);
      if (a.chargeur) { o2.balles--; majInventaire(); }
      if (!a.auto && a.chargeur) controles.tir = false;
    }
  }
  construction.apercu(bati, joueur);
  piece = construction.visee(camera.position, visee, joueur.pos);
}

function majBot(b, dt) {
  if (b.bus) {
    b.pos.copy(bus.objet.position);
    if (bus.t >= b.saut) sauter(b);
    return;
  }
  if (b.chute) {
    const dx = b.but.x - b.pos.x, dz = b.but.y - b.pos.z, d = Math.hypot(dx, dz);
    if (b.libre && b.pos.y - Math.max(0, hauteurTerrain(b.pos.x, b.pos.z)) < 40) b.libre = false;
    const v = d > 2 ? (b.libre ? 22 : 16) : 0;
    b.cap = Math.atan2(dx, dz);
    b.bouger(monde, dt, dx / (d || 1) * v, dz / (d || 1) * v);
    return;
  }
  b.reflexion -= dt;
  b.pret -= dt;
  b.attente -= dt;
  const dist = (x, z) => Math.hypot(x - b.pos.x, z - b.pos.z);
  if (b.reflexion <= 0) {
    b.reflexion = .5 + Math.random() * .5;
    b.cible = null;
    let mieux = b.arme === 'sniper' ? 70 : 45;
    for (const p of persos) {
      if (b.pret > 0) break;
      if (p.fantome) continue;
      if (p === b || p.mort || p.chute || p.bus) continue;
      const d = p.pos.distanceTo(b.pos) * (p === b.agresseur ? .5 : 1);
      if (d >= mieux) continue;
      const o = new THREE.Vector3(b.pos.x, b.pos.y + 1.6 * b.taille, b.pos.z);
      const dir = new THREE.Vector3(p.pos.x, p.pos.y + 1.2 * p.taille, p.pos.z).sub(o);
      const l = dir.length();
      if (monde.rayon(o, dir.normalize(), l).t >= l - .6) { mieux = d; b.cible = p; }
    }
    const horsZone = dist(zone.x, zone.z) > zone.r * .85;
    if (horsZone || dist(b.but.x, b.but.y) < 3 || Math.random() < .08) {
      const a = Math.random() * 7, r = Math.random() * Math.min(zone.r * .6, 80);
      const cx = horsZone ? zone.x : b.pos.x, cz = horsZone ? zone.z : b.pos.z;
      b.but.set(cx + Math.cos(a) * r, cz + Math.sin(a) * r);
    }
    b.cote = Math.random() < .5 ? -1 : 1;
  }
  let vx = 0, vz = 0;
  const cache = b.cible?.fantome;
  const c = b.cible && !b.cible.mort && !cache ? b.cible : null;
  if (c) {
    b.cap = Math.atan2(c.pos.x - b.pos.x, c.pos.z - b.pos.z);
    const d = dist(c.pos.x, c.pos.z);
    b.tangage = Math.atan2(c.pos.y - b.pos.y - .3, d);
    const avance = d > (b.arme === 'pompe' ? 8 : 25) ? 1 : 0;
    vx = (Math.sin(b.cap) * avance + Math.cos(b.cap) * b.cote * .6) * 4;
    vz = (Math.cos(b.cap) * avance - Math.sin(b.cap) * b.cote * .6) * 4;
    const a = ARMES[b.arme];
    if (b.attente <= 0 && d < a.portee && !b.chute) {
      b.attente = a.cadence * (b.arme === 'fusil' ? 3.5 : 2) + Math.random() * .4;
      const o = new THREE.Vector3(b.pos.x, b.pos.y + 1.6 * b.taille, b.pos.z);
      const dir = new THREE.Vector3(c.pos.x, c.pos.y + 1.15 * c.taille, c.pos.z).sub(o).normalize();
      // imprécision volontaire pour rester battable
      const err = b.arme === 'sniper' ? .035 : .05;
      dir.x += (Math.random() - .5) * err; dir.y += (Math.random() - .5) * err; dir.z += (Math.random() - .5) * err;
      tirer(b, o, dir.normalize(), b.arme, 1);
    }
  } else {
    b.tangage = 0;
    const d = dist(b.but.x, b.but.y);
    if (d > 2 && !b.chute) {
      vx = (b.but.x - b.pos.x) / d * 5; vz = (b.but.y - b.pos.z) / d * 5;
      b.cap = Math.atan2(vx, vz);
    }
  }
  const ax = b.pos.x, az = b.pos.z;
  b.bouger(monde, dt, vx, vz);
  // coincé contre un obstacle : saut
  if (b.auSol && (vx || vz) && Math.hypot(b.pos.x - ax, b.pos.z - az) < dt * 1.2) { b.vy = 8.5; b.auSol = false; b.cote *= -1; }
  // évite de marcher dans l'eau
  if (b.pos.y < 0) b.but.set(zone.x * .5, zone.z * .5);
  if (b.mort) eliminer(b, null);
}

function majZone(dt) {
  const ph = PHASES[zone.phase];
  const mene = !reseau.actif || reseau.hote;   // l'hôte fait avancer la tempête
  if (bus.fini && mene) zone.t -= dt;
  if (ph && mene) {
    if (!zone.ferme && zone.t <= 0) {
      zone.ferme = true; zone.t = ph[1];
      zone.de = { x: zone.x, z: zone.z, r: zone.r };
      const a = Math.random() * 7, d = Math.random() * Math.max(0, Math.min(zone.r, DEMI * .7) - ph[2]) * .5;
      zone.vers = { x: zone.x + Math.cos(a) * d, z: zone.z + Math.sin(a) * d, r: ph[2] };
      dire('La tempête se referme !', 3);
    } else if (zone.ferme) {
      const k = 1 - Math.max(0, zone.t) / ph[1];
      for (const c of ['x', 'z', 'r']) zone[c] = zone.de[c] + (zone.vers[c] - zone.de[c]) * k;
      if (zone.t <= 0) {
        zone.ferme = false; zone.phase++;
        zone.t = PHASES[zone.phase]?.[0] ?? 0;
      }
    }
  }
  tempete.position.x = zone.x; tempete.position.z = zone.z;
  tempete.scale.set(zone.r, 1, zone.r);
  const degats = (1 + zone.phase * 2) * dt;
  for (const p of persos) {
    if (p.mort || p.distant || p.bus || p.chute || Math.hypot(p.pos.x - zone.x, p.pos.z - zone.z) <= zone.r) continue;
    p.blesser(degats, true);
    if (p.mort) eliminer(p, null);
  }
}

const K = 360;
const carte = $('carte').getContext('2d');
$('carte').addEventListener('pointerdown', ev => { ev.preventDefault(); $('carte').classList.toggle('grande'); });
let fond;
function dessinerFond() {
  fond = document.createElement('canvas');
  fond.width = fond.height = K;
  const c = fond.getContext('2d');
  for (let i = 0; i < K; i += 2) for (let j = 0; j < K; j += 2) {
    const h = hauteurTerrain((i / K - .5) * TAILLE, (j / K - .5) * TAILLE);
    c.fillStyle = h < 0 ? '#1d5d7d' : h < 1 ? '#d8c48a' : h > 30 ? '#e8eef2' : h > 21 ? '#8a857c' : `hsl(95 38% ${26 + h * 1.4}%)`;
    c.fillRect(i, j, 2, 2);
  }
  c.font = 'bold 11px system-ui'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = '#000b'; c.fillStyle = '#fff';
  for (const [x, z, nom] of SITES) {
    const u = (x / TAILLE + .5) * K, v = (z / TAILLE + .5) * K;
    c.strokeText(nom, u, v); c.fillText(nom, u, v);
  }
}
function majHUD(dt) {
  const u = x => (x / TAILLE + .5) * K;
  carte.drawImage(fond, 0, 0);
  carte.strokeStyle = '#c070ff'; carte.lineWidth = 2.5;
  carte.beginPath(); carte.arc(u(zone.x), u(zone.z), zone.r / TAILLE * K, 0, 7); carte.stroke();
  if (!bus.fini) {
    carte.setLineDash([8, 6]); carte.strokeStyle = '#fff'; carte.beginPath();
    carte.moveTo(u(bus.depart.x), u(bus.depart.z));
    carte.lineTo(u(bus.depart.x + bus.dir.x * 520), u(bus.depart.z + bus.dir.z * 520));
    carte.stroke(); carte.setLineDash([]);
    carte.fillStyle = '#ff5a3c'; carte.fillRect(u(bus.objet.position.x) - 6, u(bus.objet.position.z) - 6, 12, 12);
  }
  carte.fillStyle = '#5ad1ff';
  for (const v of vehicules) carte.fillRect(u(v.pos.x) - 2.5, u(v.pos.z) - 2.5, 5, 5);
  carte.fillStyle = '#ffd23f';
  for (const c of monde.coffres) if (!c.ouvert) carte.fillRect(u(c.x) - 1, u(c.z) - 1, 2.5, 2.5);
  carte.fillStyle = '#3dff70';
  for (const p of persos) if (p.humain && p !== joueur && !p.mort) { carte.beginPath(); carte.arc(u(p.pos.x), u(p.pos.z), 6, 0, 7); carte.fill(); }
  carte.save();
  carte.translate(u(joueur.pos.x), u(joueur.pos.z));
  carte.rotate(Math.PI - joueur.cap);
  carte.fillStyle = '#fff';
  carte.beginPath(); carte.moveTo(0, -11); carte.lineTo(8, 8); carte.lineTo(-8, 8); carte.fill();
  carte.restore();

  $('vivants').textContent = persos.filter(p => !p.mort).length;
  $('elims').textContent = joueur.elims;
  $('zone').textContent = PHASES[zone.phase] ? Math.ceil(Math.max(0, zone.t)) + ' s' : 'final';
  $('vie').style.width = joueur.vie + '%'; $('tVie').textContent = Math.ceil(joueur.vie);
  $('bouclier').style.width = joueur.bouclier + '%'; $('tBouclier').textContent = Math.ceil(joueur.bouclier);
  $('ressources').textContent = `🪵 ${ressources}`;
  $('bAction').hidden = !!conduite || joueur.chute || joueur.bus || (!coffreProche() && !objetProche() && !vehiculeProche());
  $('bSortir').hidden = !conduite;
  const bp = $('bPouvoir');
  bp.textContent = recharger > 0 ? Math.ceil(recharger) : pouvoir.icone;
  bp.classList.toggle('actif', actif > 0);
  $('bModifier').hidden = $('bCasser').hidden = !piece || joueur.chute || joueur.bus;
  for (const x of sol) x.m.rotation.y += dt * 2;
  $('degats').style.opacity = Math.max(0, $('degats').style.opacity - dt * 2);
  if (message.t > 0 && (message.t -= dt) <= 0) $('message').textContent = '';
}

function avancer(dt) {
  temps.value += dt;
  bus.maj(dt);
  majZone(dt);
  if (partie) majJoueur(dt);
  for (const p of persos) {
    if (p === joueur || p.mort || !partie) continue;
    if (p.distant) p.pantin(dt, vehicules); else majBot(p, dt);
  }
  if (reseau.actif && partie) synchroniser(dt);
}

function boucle(t) {
  requestAnimationFrame(boucle);
  const dt = Math.min(.05, (t - dernierT) / 1000 || 0);
  dernierT = t;
  if (!$('menu').hidden) { accueil.image(dt); return; }
  if ((pause && !reseau.actif) || !scene) return;
  if (partie) avancer(dt); else temps.value += dt;
  monde.temps.value = temps.value;
  particules.maj();
  ciel.position.copy(camera.position);
  // les ombres et les rayons de lumière suivent le joueur
  soleil.target.position.copy(joueur.pos);
  soleil.position.copy(joueur.pos).addScaledVector(SOLEIL, 100);
  rayons.position.set(Math.round(joueur.pos.x / 20) * 20, Math.max(0, hauteurTerrain(joueur.pos.x, joueur.pos.z)), Math.round(joueur.pos.z / 20) * 20);
  if (Math.random() < dt * 25) {
    tmp.set(joueur.pos.x + (Math.random() - .5) * 30, joueur.pos.y + Math.random() * 5, joueur.pos.z + (Math.random() - .5) * 30);
    particules.emettre(tmp, 0xffdf90, 1, { vitesse: .35, vie: 3.5, taille: .07, gravite: 0 });
  }
  for (const p of persos) if (p !== joueur) p.objet.visible = !p.bus && !p.mort && !(p.fantome && !p.humain) && p.pos.distanceToSquared(camera.position) < (p.humain ? 500 : p.chute ? 180 : 110) ** 2;
  monde.visibilite(camera.position);
  for (const v of vehicules) v.objet.visible = v.pos.distanceToSquared(camera.position) < 190 ** 2;
  majHUD(dt);
  renderer.render(scene, camera);
}

function mettrePause() {
  pause = true;
  controles.tir = false;
  document.exitPointerLock?.();
  $('pause').hidden = false;
}

function finir(victoire, place) {
  partie = false;
  controles.tir = false;
  $('sac').hidden = true;
  document.exitPointerLock?.();
  defi('parties');
  if (place <= 10) defi('top10');
  if (victoire) defi('victoires');
  // l'expérience vient surtout des victoires, avec un petit bonus par élimination
  const xp = (victoire ? 500 : 0) + joueur.elims * 30;
  const monte = gagnerXp(xp);
  $('resultat').textContent = (victoire ? '🏆 VICTOIRE !' : `Éliminé — ${place}ᵉ place.`) + ` Éliminations : ${joueur.elims} • +${xp} XP • +${piecesPartie} 🪙` + (monte ? ` • NIVEAU ${profil.niveau} !` : '');
  majProfil();
  $('hud').hidden = true;
  $('pause').hidden = true;
  $('menu').hidden = false;
  // retour au salon : chacun devra confirmer à nouveau
  pret = false;
  if (reseau.actif && reseau.hote) for (const p of reseau.pairs) p.info.pret = false;
  reseau.majInfo(moiInfo());
  majSalon();
}

function pleinEcran() {
  if (matchMedia('(pointer: coarse)').matches) {
    document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
  }
}

function demarrer(config) {
  if (!renderer) initialiser();
  annulerCompte();
  for (const id of ['menu', 'pause', 'boutique', 'defis', 'sac']) $(id).hidden = true;
  $('hud').hidden = false;
  partie = true; pause = false;
  controles.viser = false;
  $('bViser').classList.remove('actif');
  nouvellePartie(config);
  dessinerFond();
}

// ---- salon : choisir, confirmer, démarrer
let pret = false, compte = null, liste = [];
const accueil = creerAccueil($('salonVue'));
const etatReseau = t => { $('etatReseau').textContent = t; };

function majSalon() {
  const enLigne = reseau.actif;
  const joueurs = enLigne && liste.length ? liste : [{ ...moiInfo(), pret }];
  accueil.maj(joueurs, enLigne);
  $('jouer').textContent = pret ? '✔ PRÊT !' : 'PRÊT ?';
  $('jouer').classList.toggle('pret', pret);
  $('entree').hidden = enLigne;
  $('salon').hidden = !enLigne;
  $('ligneEquipe').hidden = !(enLigne && reseau.hote);
  $('nbBots').disabled = enLigne && !reseau.hote;
  const prets = joueurs.filter(j => j.pret).length;
  $('attente').textContent = !enLigne ? 'Choisis, puis confirme'
    : joueurs.length < 2 ? 'En attente de la famille…' : `${prets} / ${joueurs.length} prêts`;
  if (enLigne) {
    $('code').textContent = reseau.code;
    $('presents').textContent = `${joueurs.length} / ${MAX_JOUEURS} connectés`;
  }
}

function afficherCompte(n) {
  $('compte').hidden = !n;
  $('compte').textContent = n || '';
}
function annulerCompte() {
  if (compte) { clearInterval(compte); compte = null; if (reseau.actif && reseau.hote) reseau.envoyer({ t: 'compte', n: 0 }); }
  afficherCompte(0);
}

// 3, 2, 1 puis la partie démarre (en ligne, c'est l'hôte qui compte)
function lancerCompte() {
  if (compte) return;
  let n = 3;
  const pas = () => {
    afficherCompte(n);
    if (reseau.actif) reseau.envoyer({ t: 'compte', n });
    son('bati');
  };
  pas();
  compte = setInterval(() => {
    if (--n > 0) return pas();
    annulerCompte();
    if (!reseau.actif) return demarrer(creerConfig([moiInfo()], +$('nbBots').value, false));
    const config = creerConfig(reseau.liste(), +$('nbBots').value, reseau.equipe);
    reseau.lancer(config);
    demarrer(config);
  }, 900);
}

$('jouer').addEventListener('click', () => {
  activerSon();
  pleinEcran();
  // la qualité graphique demande un nouveau moteur de rendu
  if (!reseau.actif && renderer && q !== QUALITES[$('qualite').value]) { sessionStorage.setItem('qualite', $('qualite').value); location.reload(); return; }
  pret = !pret;
  if (reseau.actif) reseau.majInfo(moiInfo());
  else if (pret) lancerCompte();
  else annulerCompte();
  majSalon();
});

// changer de choix annule la confirmation
function choixModifie() {
  const avant = JSON.stringify(reseau.info && { ...reseau.info, pret: 0 });
  if (reseau.actif && avant === JSON.stringify({ ...moiInfo(), pret: 0 })) return majSalon();
  pret = false;
  if (reseau.actif) reseau.majInfo(moiInfo()); else annulerCompte();
  majSalon();
}

function connecter(promesse) {
  activerSon();
  pleinEcran();
  pret = false;
  etatReseau('Connexion…');
  $('creer').disabled = $('rejoindre').disabled = true;
  promesse.then(() => { etatReseau(''); majSalon(); }).catch(e => { etatReseau(e.message); $('creer').disabled = $('rejoindre').disabled = false; });
}
$('creer').addEventListener('click', () => { annulerCompte(); connecter(reseau.creer(moiInfo())); });
$('rejoindre').addEventListener('click', () => {
  if ($('codeSaisi').value.trim().length < 6) return etatReseau('Le code fait 6 caractères.');
  annulerCompte();
  connecter(reseau.rejoindre($('codeSaisi').value, moiInfo()));
});
$('quitterSalon').addEventListener('click', () => location.reload());
$('quitter').addEventListener('click', () => location.reload());
$('equipe').addEventListener('change', () => { reseau.equipe = $('equipe').value === '1'; reseau.annoncerSalon(); });

reseau.surSalon = (presents, ensemble) => {
  liste = presents;
  if (reseau.hote) {
    const tousPrets = liste.length >= 2 && liste.every(j => j.pret);
    if (tousPrets && !reseau.enPartie) lancerCompte(); else annulerCompte();
  } else if (!partie) etatReseau(ensemble ? 'Mode : tous ensemble' : 'Mode : chacun pour soi');
  if (!partie) majSalon();
};
reseau.surCompte = afficherCompte;
reseau.surDepart = demarrer;
reseau.surFerme = raison => {
  if (reseau.fermee) return;
  reseau.fermee = true; reseau.actif = false; partie = false; liste = []; pret = false;
  $('hud').hidden = true; $('pause').hidden = true; $('menu').hidden = false;
  afficherCompte(0);
  majSalon();
  etatReseau(raison + ' Recharge la page pour recommencer.');
  $('creer').disabled = $('rejoindre').disabled = true;
};
$('reprendre').addEventListener('click', () => { pause = false; $('pause').hidden = true; });
document.addEventListener('visibilitychange', () => { if (document.hidden && partie && !pause && !reseau.actif) mettrePause(); });
const memo = sessionStorage.getItem('qualite');
if (memo) $('qualite').value = memo;
requestAnimationFrame(boucle);
$('fermerSac').addEventListener('click', () => { $('sac').hidden = true; });
initEcrans(choixModifie);
majSalon();
// accès pour les tests automatiques
window.jeu = { get etat() { return { partie, joueur, persos, monde, zone, vehicules, conduite, sac, sel, construction, piece, ressources, renderer, bus }; }, avancer, action };
