import * as THREE from 'three';
import { creerTextures } from './textures.js';
import { Monde, hauteurTerrain, DEMI, TAILLE, SITES } from './monde.js';
import { Bus } from './bus.js';
import { creerCiel, creerSoleil, creerRayons, creerTempete, Particules, SOLEIL } from './effets.js';
import { Perso, ARMES, matsArmes } from './entites.js';
import { Construction, COUT } from './construction.js';
import { creerControles } from './controles.js';
import { activerSon, son } from './audio.js';
import { portraitAmi } from './malek.js';
import { AMIS, ami } from './amis.js';
import { SOINS, CASES } from './objets.js';
import { progresser, gagnerXp, profil, tenue } from './profil.js';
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
let bus;

const canvas = $('vue');
let renderer, scene, camera, monde, ciel, soleil, rayons, particules, construction, tempete, mats;
let joueur, persos = [], zone, partie = false, pause = false, q, sel = -1, sac, ressources, bati = null, soin = null, piece = null, sol = [];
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

function nouvellePartie() {
  scene = new THREE.Scene();
  const tex = creerTextures();
  ciel = creerCiel(renderer, scene);
  soleil = creerSoleil(scene, q);
  monde = new Monde(scene, tex, q);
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

  joueur = new Perso(scene, mats, 0xffb800, profil.perso);
  bus = new Bus(scene);
  joueur.cap = Math.atan2(bus.dir.x, bus.dir.z);
  joueur.tangage = -.4;
  joueur.equiper('pioche');
  joueur.bus = true; joueur.pos.copy(bus.objet.position); joueur.objet.visible = false;
  persos = [joueur];
  const n = +$('nbBots').value;
  // les amis non choisis jouent aussi, puis des adversaires au hasard
  const noms = [...AMIS.map(a => a.nom).filter(x => x !== profil.perso), ...NOMS];
  for (let i = 0; i < n; i++) {
    const b = new Perso(scene, mats, new THREE.Color().setHSL(i / n, .55, .38), noms[i]);
    b.equiper(['fusil', 'fusil', 'pompe', 'sniper'][i % 4]);
    b.bus = true; b.objet.visible = false;
    b.pos.copy(bus.objet.position);
    b.saut = 1.5 + Math.random() * (bus.duree - 3);
    const [sx, sz] = SITES[i % SITES.length];
    b.but = new THREE.Vector2(sx + (Math.random() - .5) * 60, sz + (Math.random() - .5) * 60);
    b.reflexion = Math.random();
    b.pret = 8 + Math.random() * 14; // le temps de s'équiper après l'atterrissage
    persos.push(b);
  }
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
    if (p) { ressources -= COUT; defi('constructions'); son('bati'); particules.emettre(p.mesh.position, 0x66aaff, 24, { vitesse: 3, gravite: 2 }); }
  } else if (nom === 'modifier' && piece) {
    construction.modifier(piece);
    son('bati');
  } else if (nom === 'casser' && piece) {
    construction.detruire(piece);
    piece = null;
    ressources += COUT / 2;
    son('choc');
  } else if (nom === 'sac') {
    $('sac').hidden = !$('sac').hidden;
    controles.tir = false;
    document.exitPointerLock?.();
    if (!$('sac').hidden) majSac();
  } else if (nom === 'recharge') lancerRecharge();
  else if (nom === 'ouvrir') ouvrir();
  else if (nom === 'soin') {
    // utilise le premier soin utile
    const i = sac.findIndex(o => o.type === 'soin' && (SOINS[o.id].vie ? joueur.vie : joueur.bouclier) < SOINS[o.id].plafond);
    if (i < 0) return dire('Aucun soin utile dans le sac');
    commencerSoin(i);
  }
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
    tmp.set(p.pos.x, p.pos.y + h * p.taille, p.pos.z).sub(o);
    const t = tmp.dot(d);
    if (t > 0 && tmp.lengthSq() - t * t < r * r && (!mieux || t < mieux.t)) mieux = { t, tete };
  }
  return mieux;
}

function frapper(cible, degats, auteur) {
  if (cible.mort) return;
  cible.blesser(degats);
  cible.agresseur = auteur;
  if (cible === joueur) { $('degats').style.opacity = .8; secousse = .15; }
  if (cible.mort) eliminer(cible, auteur);
}

function eliminer(p, auteur) {
  particules.emettre(tmp.copy(p.pos).setY(p.pos.y + 1), 0x55ccff, 70, { vitesse: 2.5, vie: 1.4, gravite: -2 });
  if (p !== joueur) scene.remove(p.objet);
  if (auteur) {
    auteur.elims++;
    annoncer(`${auteur.nom} ➤ ${p.nom}`);
    if (auteur === joueur) { defi('elims'); ressources += 30; dire('Élimination !'); }
  } else annoncer(`${p.nom} a été emporté`);
  const vivants = persos.filter(x => !x.mort);
  if (p === joueur) finir(false, vivants.length + 1);
  else if (vivants.length === 1 && !joueur.mort) finir(true, 1);
}

// Tir depuis l'origine o dans la direction d
function tirer(perso, o, d, id, precision) {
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
      frapper(cible.p, a.degats * (cible.tete && id !== 'pioche' ? 1.8 : 1), perso);
    } else if (best < a.portee) {
      const obj = mur.objet;
      particules.emettre(impact, obj?.type === 'bois' ? 0xc08850 : 0xbbbbbb, 5, { vitesse: 2.5, vie: .35, taille: .12 });
      if (obj?.piece) construction.abimer(obj.piece, a.degats);
      else if (obj?.type) {
        obj.pv -= a.degats;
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

function majJoueur(dt) {
  const sensi = controles.sensibilite() * (camera.fov / 68);
  joueur.cap -= controles.regardX * sensi;
  joueur.tangage = THREE.MathUtils.clamp(joueur.tangage - controles.regardY * sensi, -1.2, 1.1);
  controles.regardX = controles.regardY = 0;
  if (joueur.bus) return majDansBus();

  const [mx, my] = controles.direction();
  const vit = joueur.chute ? (joueur.libre ? 24 : 18) : controles.viser ? 4 : 8;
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
  joueur.objet.visible = !(zoom > 2);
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
  const c = b.cible && !b.cible.mort ? b.cible : null;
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
  if (bus.fini) zone.t -= dt;
  if (ph) {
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
    if (p.mort || p.bus || p.chute || Math.hypot(p.pos.x - zone.x, p.pos.z - zone.z) <= zone.r) continue;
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
  carte.fillStyle = '#ffd23f';
  for (const c of monde.coffres) if (!c.ouvert) carte.fillRect(u(c.x) - 1, u(c.z) - 1, 2.5, 2.5);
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
  $('bAction').hidden = !coffreProche() && !objetProche();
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
  for (const p of persos) if (p !== joueur && !p.mort && partie) majBot(p, dt);
}

function boucle(t) {
  requestAnimationFrame(boucle);
  const dt = Math.min(.05, (t - dernierT) / 1000 || 0);
  dernierT = t;
  if (pause || !scene) return;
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
  for (const p of persos) if (p !== joueur) p.objet.visible = !p.bus && !p.mort && p.pos.distanceToSquared(camera.position) < (p.chute ? 180 : 110) ** 2;
  monde.visibilite(camera.position);
  majHUD(dt);
  renderer.render(scene, camera);
}

function mettrePause() {
  pause = true;
  controles.tir = false;
  document.exitPointerLock?.();
  $('menu').hidden = false;
  $('reprendre').hidden = false;
  $('jouer').textContent = 'RECOMMENCER';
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
  $('jouer').textContent = 'REJOUER';
  $('hud').hidden = true;
  $('menu').hidden = false;
  $('reprendre').hidden = true;
}

$('jouer').addEventListener('click', () => {
  activerSon();
  if (matchMedia('(pointer: coarse)').matches) {
    document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
  }
  // la qualité graphique demande un nouveau moteur de rendu
  if (renderer && q !== QUALITES[$('qualite').value]) { sessionStorage.setItem('qualite', $('qualite').value); location.reload(); return; }
  if (!renderer) initialiser();
  $('menu').hidden = true;
  $('hud').hidden = false;
  partie = true; pause = false;
  controles.viser = false;
  $('bViser').classList.remove('actif');
  nouvellePartie();
  dessinerFond();
});
$('reprendre').addEventListener('click', () => { pause = false; $('menu').hidden = true; });
document.addEventListener('visibilitychange', () => { if (document.hidden && partie && !pause) mettrePause(); });
const memo = sessionStorage.getItem('qualite');
if (memo) $('qualite').value = memo;
requestAnimationFrame(boucle);
const majPortrait = () => {
  const a = ami(profil.perso), t = tenue();
  $('portrait').src = portraitAmi(a, t.id === 'classique' ? a.haut : t.haut);
  $('nomPerso').textContent = a.nom.toUpperCase();
};
$('fermerSac').addEventListener('click', () => { $('sac').hidden = true; });
majPortrait();
initEcrans(majPortrait);
// accès pour les tests automatiques
window.jeu = { get etat() { return { partie, joueur, persos, monde, zone, sac, sel, construction, piece, ressources, renderer, bus }; }, avancer, action };
