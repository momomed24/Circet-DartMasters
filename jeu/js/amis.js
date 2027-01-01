// Les personnages jouables : avatars dessinés d'après leur apparence générale (aucune photo dans le jeu).
export const AMIS = [
  { nom: 'Malek', taille: .95, tete: 1.03, coupe: 'meche', frange: true, peau: 0xd4a07f, cheveux: 0x120c09, haut: 0x141a38, pantalon: 0x22262f, chaussure: 0xe8e8e8, detail: 0xd8343c, motif: 'epaules', manches: true },
  { nom: 'Jennah', fille: true, taille: .82, tete: 1.12, coupe: 'attache', dents: true, anneaux: true, peau: 0xcd9470, cheveux: 0x22140d, haut: 0x585b7d, pantalon: 0x3a4566, chaussure: 0xf4f4f4, detail: 0xe7a3b8, motif: 'coeur', manches: true },
  { nom: 'Mjido', taille: 1.02, coupe: 'chignon', meches: true, sourcils: 1.5, barbe: 0x3d3734, peau: 0xbd8560, cheveux: 0x0f0b09, haut: 0xf2f2f0, pantalon: 0xb3a78f, chaussure: 0x3a3a3a, detail: 0xdddddd },
  { nom: 'Mohammed', taille: 1.04, coupe: 'chignon', sourcils: 1.8, barbe: 0x15100d, barbeLongue: true, peau: 0xb9825c, cheveux: 0x14100e, haut: 0x16171b, pantalon: 0x2a2d36, chaussure: 0x202020, detail: 0x555555 },
  { nom: 'Sandy', fille: true, taille: .96, coupe: 'carre', lunettes: true, dents: true, anneaux: true, peau: 0xe6b491, cheveux: 0xb2926a, haut: 0xc8b98e, brillant: true, pantalon: 0x23242b, chaussure: 0x8a6a45, detail: 0xe8c25a },
  { nom: 'Rayen', taille: .76, tete: 1.18, coupe: 'court', frange: true, sourcils: 1.6, peau: 0xc48d68, cheveux: 0x1c120c, haut: 0xe4dbc6, pantalon: 0x8f8470, chaussure: 0x333333, detail: 0x6a4a3a, motif: 'carte', manches: 'carreaux' },
  { nom: 'Jassim', taille: .72, tete: 1.2, coupe: 'court', frange: true, peau: 0xcc9571, cheveux: 0x2d1b10, haut: 0xe9e9e9, pantalon: 0x34415c, chaussure: 0xe8e8e8, detail: 0x4a4d55, motif: 'carreaux', manches: 'carreaux' },
  { nom: 'Sajeed', taille: .72, tete: 1.2, coupe: 'meche', frange: true, peau: 0xbd8661, cheveux: 0x15100c, haut: 0xbfc0c4, pantalon: 0x2d3346, chaussure: 0xf0f0f0, detail: 0x17181c, motif: 'camion', manches: 'carreaux' },
  { nom: 'Hilal', taille: .58, tete: 1.38, coupe: 'bebe', yeux: 1.3, peau: 0xd3a181, cheveux: 0x3a2415, haut: 0x171a2c, pantalon: 0xc79a2c, chaussure: 0xf6f6f6, detail: 0xd9b23a, motif: 'artiste', manches: true }
];
export const ami = nom => AMIS.find(a => a.nom === nom);
