/* ABDUCTEM — DOM flow (landing/load/pause/over), high scores, pixel font */
(function () {
  'use strict';

  /* ---------- 5x7 pixel font ---------- */
  const F = {
    ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
    'A': ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
    'B': ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
    'C': ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
    'D': ['11100', '10010', '10001', '10001', '10001', '10010', '11100'],
    'E': ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
    'F': ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
    'G': ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
    'H': ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
    'I': ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
    'J': ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
    'K': ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
    'L': ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
    'M': ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
    'N': ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
    'O': ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
    'P': ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
    'Q': ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
    'R': ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
    'S': ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
    'T': ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
    'U': ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
    'V': ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
    'W': ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
    'X': ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
    'Y': ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
    'Z': ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
    '0': ['01110', '10011', '10101', '10101', '10101', '11001', '01110'],
    '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
    '3': ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
    '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
    '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
    '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
    '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
    '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
    '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
    '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
    '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
    '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
    ',': ['00000', '00000', '00000', '00000', '01100', '00100', '01000'],
    ':': ['00000', '01100', '01100', '00000', '01100', '01100', '00000'],
    '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
    '?': ['01110', '10001', '00001', '00010', '00100', '00000', '00100'],
    '\'': ['00100', '00100', '00000', '00000', '00000', '00000', '00000'],
    '♥': ['00000', '01010', '11111', '11111', '01110', '00100', '00000'],
    '%': ['10001', '10010', '00100', '01000', '10001', '00000', '00000'],
    '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
    '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
    ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'],
  };
  function textWidth(s, s1) { return s.length * 6 * s1 - s1; }
  function drawText(g, s, x, y, s1, color, align) {
    s = String(s).toUpperCase();
    if (align === 'center') x -= textWidth(s, s1) / 2;
    else if (align === 'right') x -= textWidth(s, s1);
    x = Math.round(x); y = Math.round(y);
    g.fillStyle = color;
    for (let ci = 0; ci < s.length; ci++) {
      const ch = F[s[ci]] || F['.'];
      const cx = x + ci * 6 * s1;
      for (let r = 0; r < 7; r++) {
        const row = ch[r];
        let c = 0;
        while (c < 5) {
          if (row[c] === '1') {
            let len = 1;
            while (c + len < 5 && row[c + len] === '1') len++;
            g.fillRect(cx + c * s1, y + r * s1, len * s1, s1);
            c += len;
          } else c++;
        }
      }
    }
  }

  /* ---------- high scores ---------- */
  const HI_KEY = 'abductem.hi';
  function getHi() {
    try { return JSON.parse(localStorage.getItem(HI_KEY)) || []; } catch (e) { return []; }
  }
  function saveHi(score, secs) {
    const arr = getHi();
    arr.push({ n: 'HI', s: score, t: secs });
    arr.sort((a, b) => b.s - a.s);
    try { localStorage.setItem(HI_KEY, JSON.stringify(arr.slice(0, 10))); } catch (e) { }
    return arr.slice(0, 10);
  }

  /* ---------- DOM flow ---------- */
  const $ = id => document.getElementById(id);
  let bootDone = false;
  function showScreen(name) {
    for (const id of ['landing', 'loadscreen']) {
      const el = $(id);
      if (el) el.style.display = (id === name) ? 'flex' : 'none';
    }
  }

  function fillHi(elId, max) {
    const el = $(elId);
    if (!el) return;
    const arr = getHi().slice(0, max || 3);
    el.innerHTML = arr.length
      ? arr.map((h, i) => `<div class="hiline"><span>${i + 1}.</span><span>${String(h.s).padStart(7, '0')}</span><span>${h.n}</span></div>`).join('')
      : '<div class="hiline dim"><span>— — — NO RECORDS — — —</span></div>';
  }

  let tips = [
    'TIP: THE FARMER IS LEGALLY REQUIRED TO YELL AT YOU.',
    'TIP: SCARECROWS ARE CROW-PROOF. THE CROWS TOOK IT PERSONALLY.',
    'TIP: HAY BALES WITH HEARTS PATCH UP YOUR SAUCER.',
    'TIP: COWS TASTE LIKE CHICKEN. CHICKENS DO NOT AGREE.',
    'TIP: HOVER STILL OR THE COW DROPS. GRAVITY REMAINS EMPLOYED.',
    'TIP: THAT GOAT IS UP TO SOMETHING. IT ALWAYS IS.',
  ];

  function startLoad() {
    if (bootDone) return;
    bootDone = true;
    AU.initAudio();
    AU.sfx('ui_click');
    showScreen('loadscreen');
    const bar = $('loadbar'), pct = $('loadpct'), tip = $('loadtip'), what = $('loadwhat');
    const things = ['LOADING BARN 1 OF 1', 'OILING THE TRACTOR', 'FEEDING THE PIXELS', 'WAKING THE FARMER', 'COUNTING COWS', 'ALIGNING MOON'];
    let p = 0;
    const iv = setInterval(() => {
      p = Math.min(100, p + 7 + Math.random() * 10);
      bar.style.width = p + '%';
      pct.textContent = Math.floor(p) + '%';
      what.textContent = things[(p / 100 * things.length) | 0] || 'ALMOST THERE';
      if (Math.random() < 0.3) tip.textContent = tips[(Math.random() * tips.length) | 0];
      if (p >= 100) {
        clearInterval(iv);
        setTimeout(() => { showScreen(''); window.ABDUCTEM.beginTitle(); }, 300);
      }
    }, 90);
    tip.textContent = tips[(Math.random() * tips.length) | 0];
  }

  function initLanding() {
    fillHi('hiscores', 3);
    const btn = $('playbtn');
    if (btn) btn.addEventListener('click', () => { startLoad(); });
    const mute = $('mutebtn');
    if (mute) mute.addEventListener('click', (e) => {
      e.stopPropagation();
      AU.initAudio();
      AU.toggleMute();
      mute.textContent = AU.isMuted() ? '♪ OFF' : '♪ ON';
    });
    // landing starfield canvas
    const c = $('bgstars');
    if (c) {
      const g = c.getContext('2d');
      let stars = [];
      function resize() {
        c.width = c.offsetWidth; c.height = c.offsetHeight;
        stars = Array.from({ length: 140 }, () => ({ x: Math.random() * c.width, y: Math.random() * c.height, s: Math.random() * 2 + 0.5, ph: Math.random() * 6.28 }));
      }
      resize();
      window.addEventListener('resize', resize);
      (function loop(t) {
        if (bootDone) return; // stop once entered
        g.clearRect(0, 0, c.width, c.height);
        for (const s of stars) {
          const a = 0.3 + 0.7 * Math.abs(Math.sin(t / 1200 + s.ph));
          g.fillStyle = `rgba(220,230,255,${a})`;
          g.fillRect(s.x, s.y, s.s, s.s);
        }
        requestAnimationFrame(loop);
      })(0);
    }
  }

  function onGameOver() {
    const G = window.G;
    const hi = saveHi(G.score, Math.floor(G.time));
    setTimeout(() => { if (window.G && window.G.over && window.G.state !== 'over') window.ABDUCTEM.onGameOverHi(hi); }, 1400);
  }

  window.UI = { initLanding, startLoad, onGameOver, getHi, saveHi, drawText, textWidth, fillHi };
})();
