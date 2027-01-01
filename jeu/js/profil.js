// Progression : expérience, niveaux, défis, pièces et objets. Sauvegardée sur l'appareil.
export const TENUES = [
  { id: 'classique', nom: 'Classique', prix: 0, haut: 0x16181f, pantalon: 0x27344f, chaussure: 0xe8e8e8, detail: 0xffb800 },
  { id: 'foret', nom: 'Ranger', prix: 150, haut: 0x3f5f2e, pantalon: 0x4a4130, chaussure: 0x2e2116, detail: 0xc9a227 },
  { id: 'ocean', nom: 'Océan', prix: 250, haut: 0x1673b9, pantalon: 0x14304d, chaussure: 0xffffff, detail: 0x39e0d0 },
  { id: 'flamme', nom: 'Flamme', prix: 400, haut: 0xc9261c, pantalon: 0x1b1b1f, chaussure: 0xff7a1a, detail: 0xff9d00, lumineux: true },
  { id: 'neon', nom: 'Néon', prix: 650, haut: 0x23103f, pantalon: 0x120a24, chaussure: 0x39ff9c, detail: 0x39ff9c, lumineux: true },
  { id: 'or', nom: 'Champion d\'or', prix: 1200, haut: 0xd9a520, pantalon: 0x22201c, chaussure: 0xf6d365, detail: 0xffffff, metal: .85 },
  { id: 'ninja', nom: 'Ninja', prix: 350, haut: 0x14141a, pantalon: 0x14141a, chaussure: 0x0c0c0c, detail: 0xc4202c, accessoire: 'masque' },
  { id: 'pirate', nom: 'Pirate', prix: 450, haut: 0x7a1f24, pantalon: 0x2a1f18, chaussure: 0x140f0c, detail: 0xd8a520, accessoire: 'chapeau' },
  { id: 'chevalier', nom: 'Chevalier', prix: 700, haut: 0x9aa4b2, pantalon: 0x555c68, chaussure: 0x6a7078, detail: 0xc4202c, metal: .85, accessoire: 'heaume', cape: 0x9c1c28 },
  { id: 'espace', nom: 'Astronaute', prix: 900, haut: 0xeef1f5, pantalon: 0xdfe3ea, chaussure: 0x9aa4b2, detail: 0x2f7de0, accessoire: 'casque' },
  { id: 'heros', nom: 'Super héros', prix: 1000, haut: 0x1f4fc4, pantalon: 0x1a2f78, chaussure: 0xc4202c, detail: 0xffd23f, cape: 0xd3202f }
];
export const PIOCHES = [
  { id: 'base', nom: 'Pioche', prix: 0 },
  { id: 'rouge', nom: 'Rubis', prix: 120, manche: 0x222222, fer: 0xd61f3a },
  { id: 'cristal', nom: 'Cristal', prix: 300, manche: 0xdfe8f5, fer: 0x58d8ff, lueur: 1.4 },
  { id: 'lave', nom: 'Lave', prix: 500, manche: 0x2a1a12, fer: 0xff5a00, lueur: 2.5 },
  { id: 'or', nom: 'Pioche d\'or', prix: 900, manche: 0x5a3a12, fer: 0xffcf3f }
];
// à chaque réussite, le défi revient en plus difficile et mieux payé
export const DEFIS = [
  { id: 'parties', texte: n => `Jouer ${n} partie(s)`, base: 1, prix: 40 },
  { id: 'coffres', texte: n => `Ouvrir ${n} coffres`, base: 3, prix: 50 },
  { id: 'materiaux', texte: n => `Récolter ${n} matériaux`, base: 60, prix: 50 },
  { id: 'constructions', texte: n => `Construire ${n} pièces`, base: 5, prix: 50 },
  { id: 'elims', texte: n => `Éliminer ${n} adversaires`, base: 3, prix: 80 },
  { id: 'top10', texte: n => `Finir ${n} fois dans les 10 premiers`, base: 1, prix: 100 },
  { id: 'victoires', texte: n => `Gagner ${n} partie(s)`, base: 1, prix: 200 }
];
const CLE = 'dernier-cercle-profil';
const neuf = () => ({ niveau: 1, xp: 0, pieces: 0, defis: {}, objets: ['classique', 'base'], tenue: 'classique', pioche: 'base', perso: 'Malek', pouvoir: 'saut' });

export let profil = neuf();
try { profil = { ...neuf(), ...JSON.parse(localStorage.getItem(CLE) || '{}') }; } catch { /* stockage indisponible */ }
if (profil.perso === 'Reyen') profil.perso = 'Rayen';
export function sauver() {
  try { localStorage.setItem(CLE, JSON.stringify(profil)); } catch { /* stockage indisponible */ }
}

export const xpRequis = niveau => 400 + (niveau - 1) * 150;
export function gagnerXp(n) {
  profil.xp += n;
  let monte = 0;
  while (profil.xp >= xpRequis(profil.niveau)) { profil.xp -= xpRequis(profil.niveau); profil.niveau++; monte++; }
  sauver();
  return monte;
}

export function etatDefi(d) {
  const e = profil.defis[d.id] || { palier: 0, fait: 0 };
  return { ...e, but: d.base * (e.palier + 1), prix: d.prix + e.palier * 20 };
}
// retourne le défi réussi (avec sa récompense) ou null
export function progresser(id, n = 1) {
  const d = DEFIS.find(x => x.id === id), e = etatDefi(d);
  let fait = e.fait + n, palier = e.palier, reussi = null;
  if (fait >= e.but) {
    profil.pieces += e.prix;
    reussi = { texte: d.texte(e.but), prix: e.prix };
    fait = 0; palier++;
  }
  profil.defis[id] = { palier, fait };
  sauver();
  return reussi;
}

export const tenue = () => TENUES.find(t => t.id === profil.tenue) || TENUES[0];
export const pioche = () => PIOCHES.find(p => p.id === profil.pioche) || PIOCHES[0];

// achète si besoin, puis équipe ; faux si pas assez de pièces
export function choisir(type, objet) {
  const cle = objet.id;
  if (!profil.objets.includes(type + ':' + cle) && objet.prix) {
    if (profil.pieces < objet.prix) return false;
    profil.pieces -= objet.prix;
    profil.objets.push(type + ':' + cle);
  }
  profil[type] = cle;
  sauver();
  return true;
}
export const possede = (type, objet) => !objet.prix || profil.objets.includes(type + ':' + objet.id);
