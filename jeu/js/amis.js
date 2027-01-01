// Les personnages jouables. Les avatars sont inventés (sauf la coiffure et le haut de Malek).
export const AMIS = [
  { nom: 'Malek', coupe: 'meche', peau: 0xd9a583, cheveux: 0x17100c, haut: 0x16181f, pantalon: 0x27344f, chaussure: 0xe8e8e8, detail: 0xffb800 },
  { nom: 'Jennah', fille: true, coupe: 'long', peau: 0xd6a07c, cheveux: 0x2a1710, haut: 0x8e3fb0, pantalon: 0x2d3a55, chaussure: 0xf4f4f4, detail: 0xff8fc7 },
  { nom: 'Reyen', coupe: 'court', peau: 0xc78f66, cheveux: 0x120c08, haut: 0x1f6fd1, pantalon: 0x23262e, chaussure: 0x2b2b2b, detail: 0xffffff },
  { nom: 'Jassim', coupe: 'boucles', peau: 0xb98058, cheveux: 0x1b110a, haut: 0x2f8f4e, pantalon: 0x3b3428, chaussure: 0xe8e8e8, detail: 0xffd23f },
  { nom: 'Sajeed', coupe: 'rase', peau: 0x9a6744, cheveux: 0x0e0a08, haut: 0xc0392b, pantalon: 0x1d2433, chaussure: 0xffffff, detail: 0x222222 },
  { nom: 'Hilal', coupe: 'meche', peau: 0xe0b08c, cheveux: 0x4a2c16, haut: 0xe07b1a, pantalon: 0x2b3042, chaussure: 0x3a2a1c, detail: 0x14213d },
  { nom: 'Mjido', coupe: 'boucles', peau: 0xc89470, cheveux: 0x2b190e, haut: 0x0f9a9a, pantalon: 0x222222, chaussure: 0xf0f0f0, detail: 0xffffff },
  { nom: 'Mohammed', coupe: 'court', peau: 0xd29b75, cheveux: 0x1a120c, haut: 0x5b6472, pantalon: 0x1c2740, chaussure: 0x111111, detail: 0x3ad0ff },
  { nom: 'Sandy', fille: true, coupe: 'queue', peau: 0xedbd99, cheveux: 0x8a5a2b, haut: 0xd6336c, pantalon: 0x30323d, chaussure: 0xffffff, detail: 0xffe066 }
];
export const ami = nom => AMIS.find(a => a.nom === nom);
