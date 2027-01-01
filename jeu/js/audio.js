// Sons synthétisés (aucun fichier audio).
let ctx, bruitBlanc;
export function activerSon() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    bruitBlanc = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = bruitBlanc.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  ctx.resume();
}
export function son(type, volume = 1) {
  if (!ctx || volume < .02) return;
  const t = ctx.currentTime, g = ctx.createGain();
  g.connect(ctx.destination);
  const env = (v, duree) => { g.gain.setValueAtTime(v * volume, t); g.gain.exponentialRampToValueAtTime(.001, t + duree); };
  if (type === 'tir' || type === 'choc') {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    s.buffer = bruitBlanc;
    f.type = 'lowpass'; f.frequency.value = type === 'tir' ? 2200 : 600;
    s.connect(f).connect(g);
    env(.25, .16); s.start(t, Math.random() * .5, .18);
  } else {
    const [f0, f1, duree] = { touche: [900, 500, .08], butin: [440, 1320, .35], saut: [180, 320, .12], soin: [300, 700, .5], bati: [220, 110, .1] }[type];
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + duree);
    o.connect(g); env(.18, duree); o.start(t); o.stop(t + duree);
  }
}
