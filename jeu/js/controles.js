// Commandes tactiles (multi-doigts) et clavier/souris.
export function creerControles(canvas, surAction) {
  const e = { x: 0, y: 0, regardX: 0, regardY: 0, tir: false, viser: false, saut: false };
  const $ = id => document.getElementById(id);
  const joy = $('joystick'), manche = joy.firstElementChild, touches = new Set();
  let idJoy = null, tactile = false;
  const regards = new Map(); // doigts qui orientent la caméra

  const deplacerJoy = ev => {
    const r = joy.getBoundingClientRect(), m = r.width / 2;
    let x = (ev.clientX - r.left - m) / m, y = (ev.clientY - r.top - m) / m;
    const d = Math.hypot(x, y);
    if (d > 1) { x /= d; y /= d; }
    e.x = x; e.y = -y;
    manche.style.transform = `translate(${x * m * .75}px,${y * m * .75}px)`;
  };
  joy.style.pointerEvents = 'auto';
  joy.addEventListener('pointerdown', ev => { idJoy = ev.pointerId; joy.setPointerCapture(idJoy); deplacerJoy(ev); });
  joy.addEventListener('pointermove', ev => { if (ev.pointerId === idJoy) deplacerJoy(ev); });
  const finJoy = ev => { if (ev.pointerId !== idJoy) return; idJoy = null; e.x = e.y = 0; manche.style.transform = ''; };
  joy.addEventListener('pointerup', finJoy);
  joy.addEventListener('pointercancel', finJoy);

  const suivre = (el, surDebut, surFin) => {
    el.addEventListener('pointerdown', ev => {
      ev.preventDefault();
      el.setPointerCapture(ev.pointerId);
      regards.set(ev.pointerId, [ev.clientX, ev.clientY]);
      surDebut?.(ev);
    });
    el.addEventListener('pointermove', ev => {
      const p = regards.get(ev.pointerId);
      if (!p) return;
      e.regardX += ev.clientX - p[0]; e.regardY += ev.clientY - p[1];
      regards.set(ev.pointerId, [ev.clientX, ev.clientY]);
    });
    const fin = ev => { regards.delete(ev.pointerId); surFin?.(ev); };
    el.addEventListener('pointerup', fin);
    el.addEventListener('pointercancel', fin);
  };
  // glisser sur le bouton de tir oriente aussi la visée
  for (const id of ['bTir', 'bTir2']) suivre($(id), () => { e.tir = true; surAction('appui'); }, () => { e.tir = false; });
  suivre(canvas, ev => {
    if (ev.pointerType !== 'mouse') { tactile = true; return; }
    if (!document.pointerLockElement) canvas.requestPointerLock?.()?.catch?.(() => {});
    if (ev.button === 2) e.viser = true; else { e.tir = true; surAction('appui'); }
  }, ev => { if (ev.pointerType === 'mouse') { if (ev.button === 2) e.viser = false; else e.tir = false; } });
  document.addEventListener('mousemove', ev => {
    if (document.pointerLockElement && !regards.size) { e.regardX += ev.movementX; e.regardY += ev.movementY; }
  });
  document.addEventListener('contextmenu', ev => ev.preventDefault());

  const bouton = (id, fn) => $(id).addEventListener('pointerdown', ev => { ev.preventDefault(); fn(); });
  bouton('bSaut', () => { e.saut = true; });
  bouton('bViser', () => { e.viser = !e.viser; $('bViser').classList.toggle('actif', e.viser); });
  bouton('bRecharge', () => surAction('recharge'));
  bouton('bAction', () => surAction('ouvrir'));
  bouton('bSoin', () => surAction('soin'));
  bouton('bPause', () => surAction('pause'));
  bouton('bSauter', () => surAction('sauter'));
  bouton('bSac', () => surAction('sac'));
  bouton('bModifier', () => surAction('modifier'));
  bouton('bCasser', () => surAction('casser'));
  bouton('bPouvoir', () => surAction('pouvoir'));
  bouton('bSortir', () => surAction('sortir'));
  for (const b of document.querySelectorAll('.bati')) b.addEventListener('pointerdown', ev => { ev.preventDefault(); surAction('bati', b.dataset.piece); });

  addEventListener('keydown', ev => {
    touches.add(ev.code);
    if (ev.repeat) return;
    if (ev.code === 'Tab') ev.preventDefault();
    if (ev.code === 'Space') { e.saut = true; ev.preventDefault(); }
    const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'].indexOf(ev.code);
    if (n >= 0) surAction('arme', n);
    const a = { KeyR: ['recharge'], KeyE: ['ouvrir'], KeyH: ['soin'], KeyC: ['bati', 'mur'], KeyV: ['bati', 'sol'], KeyB: ['bati', 'rampe'], Escape: ['pause'], KeyF: ['modifier'], KeyX: ['casser'], Tab: ['sac'], KeyG: ['pouvoir'] }[ev.code];
    if (a) surAction(...a);
  });
  addEventListener('keyup', ev => touches.delete(ev.code));
  addEventListener('blur', () => { touches.clear(); e.tir = false; });

  e.direction = () => {
    // event.code suit la position physique : KeyW = Z sur un clavier AZERTY
    const k = c => touches.has(c) ? 1 : 0;
    const x = e.x + k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft');
    const y = e.y + k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown');
    const d = Math.max(1, Math.hypot(x, y));
    return [x / d, y / d];
  };
  e.sensibilite = () => (tactile ? .0062 : .0024);
  return e;
}
