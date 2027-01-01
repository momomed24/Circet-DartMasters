// Jeu en ligne de pair à pair : l'appareil qui crée la partie (l'hôte) relaie les messages.
// Le service public PeerJS ne sert qu'à mettre les appareils en relation.
const PREFIXE = 'dernier-cercle-';
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const MAX_JOUEURS = 9;

export const reseau = {
  actif: false, hote: false, code: '', moi: 0, enPartie: false,
  pairs: [],            // chez l'hôte : { conn, info, index }
  surSalon() {}, surDepart() {}, surMessage() {}, surQuitte() {}, surFerme() {},
  info: null, peer: null, lien: null,

  creer(info) {
    const alea = crypto.getRandomValues(new Uint8Array(6));
    const code = [...alea].map(v => ALPHABET[v % ALPHABET.length]).join('');
    return this.ouvrir(PREFIXE + code).then(() => {
      Object.assign(this, { actif: true, hote: true, code, info, moi: 0, pairs: [] });
      this.peer.on('connection', conn => this.accueillir(conn));
      this.veiller();
      this.annoncerSalon();
      return code;
    });
  },

  rejoindre(code, info) {
    code = code.trim().toUpperCase();
    return this.ouvrir().then(() => new Promise((ok, echec) => {
      const conn = this.peer.connect(PREFIXE + code, { reliable: true, serialization: 'json' });
      const trop = setTimeout(() => echec(new Error('Aucune réponse. Vérifie le code.')), 15000);
      this.peer.on('error', () => { clearTimeout(trop); echec(new Error('Partie introuvable. Vérifie le code.')); });
      conn.on('open', () => {
        clearTimeout(trop);
        Object.assign(this, { actif: true, hote: false, code, info, lien: conn });
        conn.send({ t: 'salut', info });
        this.vu = Date.now();
        this.veiller();
        ok();
      });
      conn.on('data', m => {
        this.vu = Date.now();
        if (m.t === 'ping') return;
        if (m.t === 'salon') this.surSalon(m.liste, m.equipe);
        else if (m.t === 'go') { this.moi = m.moi; this.enPartie = true; this.surDepart(m.config); }
        else if (m.t === 'refus') this.surFerme(m.raison);
        else this.surMessage(m, 0);
      });
      conn.on('close', () => this.surFerme('L\'hôte a quitté la partie.'));
    }));
  },

  ouvrir(id) {
    return charger().then(() => new Promise((ok, echec) => {
      this.peer?.destroy();
      this.peer = new window.Peer(id, window.PEER_OPTIONS || {});
      const trop = setTimeout(() => echec(new Error('Service en ligne injoignable.')), 15000);
      this.peer.on('open', () => { clearTimeout(trop); ok(); });
      this.peer.on('error', e => { clearTimeout(trop); echec(new Error('Connexion impossible (' + e.type + ').')); });
    }));
  },

  accueillir(conn) {
    conn.on('data', m => {
      let pair = this.pairs.find(p => p.conn === conn);
      if (pair) pair.vu = Date.now();
      if (m.t === 'ping') return;
      if (m.t === 'salut') {
        if (pair) return;
        if (this.enPartie || this.pairs.length >= MAX_JOUEURS - 1) {
          conn.send({ t: 'refus', raison: this.enPartie ? 'La partie a déjà commencé.' : 'La partie est complète.' });
          return;
        }
        this.pairs.push({ conn, info: m.info, index: -1, vu: Date.now() });
        this.annoncerSalon();
      } else if (m.t === 'info') {
        if (pair) { pair.info = m.info; this.annoncerSalon(); }
      } else if (pair) this.surMessage(m, pair.index, pair);
    });
    conn.on('close', () => this.retirer(conn));
  },

  retirer(conn) {
    const i = this.pairs.findIndex(p => p.conn === conn);
    if (i < 0) return;
    const [pair] = this.pairs.splice(i, 1);
    conn.close();
    if (this.enPartie) this.surQuitte(pair.index);
    else this.annoncerSalon();
  },

  // signe de vie : un appareil éteint ou hors réseau est retiré au bout de 20 s
  veiller() {
    clearInterval(this.veille);
    this.veille = setInterval(() => {
      if (!this.actif) return;
      const limite = Date.now() - 20000;
      if (this.hote) {
        for (const p of [...this.pairs]) { if (p.vu < limite) this.retirer(p.conn); else p.conn.send({ t: 'ping' }); }
      } else if (this.vu < limite) {
        clearInterval(this.veille);
        this.surFerme('La connexion avec l\'hôte est perdue.');
      } else this.lien?.send({ t: 'ping' });
    }, 3000);
  },

  equipe: true,
  liste() { return [this.info, ...this.pairs.map(p => p.info)]; },
  annoncerSalon() {
    const liste = this.liste();
    for (const p of this.pairs) p.conn.send({ t: 'salon', liste, equipe: this.equipe });
    this.surSalon(liste, this.equipe);
  },

  // choix de personnage ou confirmation « prêt »
  majInfo(info) {
    this.info = info;
    if (!this.actif) return;
    if (this.hote) this.annoncerSalon();
    else this.lien?.send({ t: 'info', info });
  },

  lancer(config) {
    this.enPartie = true;
    this.pairs.forEach((p, i) => { p.index = i + 1; p.conn.send({ t: 'go', config, moi: i + 1 }); });
  },

  // client : vers l'hôte ; hôte : vers tous (sauf « sauf »)
  envoyer(m, sauf) {
    if (!this.actif) return;
    if (!this.hote) this.lien?.send(m);
    else for (const p of this.pairs) if (p.index !== sauf && p.index > 0) p.conn.send(m);
  },
  envoyerA(index, m) { this.pairs.find(p => p.index === index)?.conn.send(m); }
};

function charger() {
  if (window.Peer) return Promise.resolve();
  return new Promise((ok, echec) => {
    const s = document.createElement('script');
    s.src = new URL('../vendor/peerjs.min.js', import.meta.url).href;
    s.onload = ok;
    s.onerror = () => echec(new Error('Module en ligne introuvable.'));
    document.head.append(s);
  });
}
