/* ============================================================================
 * ABDUCTUM — 8-bit UFO abduction arcade. Pure JS + Canvas, no dependencies.
 * Internal resolution 320x240, integer-scaled, CRT overlay in CSS.
 * ==========================================================================*/
'use strict';
(() => {

// ---------------------------------------------------------------- constants
const W = 320, H = 240;
const STEP = 1 / 60;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;
// cached sky gradient (built once; drawBackground reuses it every frame)
const SKY_GRAD = (() => {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#070a1c');
  g.addColorStop(0.55, '#0d1330');
  g.addColorStop(0.8, '#1a1440');
  g.addColorStop(1, '#241a44');
  return g;
})();

// ------------------------------------------------------------------- helpers
const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const rndi = (a, b) => Math.floor(rnd(a, b + 1));
const choice = arr => arr[Math.floor(Math.random() * arr.length)];
const lerp = (a, b, t) => a + (b - a) * t;

// ------------------------------------------------------------------- scaling
function fit() {
  const s = Math.max(1, Math.floor(Math.min(window.innerWidth / W, window.innerHeight / H) * 0.98));
  canvas.style.width = (W * s) + 'px';
  canvas.style.height = (H * s) + 'px';
}
window.addEventListener('resize', fit);
fit();

// ---------------------------------------------------------------- pixel font
// 5x7 glyphs, rows top->bottom, '1' = lit
const FONT = {
  'A': ['01110','10001','10001','11111','10001','10001','10001'],
  'B': ['11110','10001','10001','11110','10001','10001','11110'],
  'C': ['01110','10001','10000','10000','10000','10001','01110'],
  'D': ['11100','10010','10001','10001','10001','10010','11100'],
  'E': ['11111','10000','10000','11110','10000','10000','11111'],
  'F': ['11111','10000','10000','11110','10000','10000','10000'],
  'G': ['01110','10001','10000','10111','10001','10001','01111'],
  'H': ['10001','10001','10001','11111','10001','10001','10001'],
  'I': ['01110','00100','00100','00100','00100','00100','01110'],
  'J': ['00111','00010','00010','00010','00010','10010','01100'],
  'K': ['10001','10010','10100','11000','10100','10010','10001'],
  'L': ['10000','10000','10000','10000','10000','10000','11111'],
  'M': ['10001','11011','10101','10101','10001','10001','10001'],
  'N': ['10001','11001','10101','10011','10001','10001','10001'],
  'O': ['01110','10001','10001','10001','10001','10001','01110'],
  'P': ['11110','10001','10001','11110','10000','10000','10000'],
  'Q': ['01110','10001','10001','10001','10101','10010','01101'],
  'R': ['11110','10001','10001','11110','10100','10010','10001'],
  'S': ['01111','10000','10000','01110','00001','00001','11110'],
  'T': ['11111','00100','00100','00100','00100','00100','00100'],
  'U': ['10001','10001','10001','10001','10001','10001','01110'],
  'V': ['10001','10001','10001','10001','10001','01010','00100'],
  'W': ['10001','10001','10001','10101','10101','11011','10001'],
  'X': ['10001','10001','01010','00100','01010','10001','10001'],
  'Y': ['10001','10001','01010','00100','00100','00100','00100'],
  'Z': ['11111','00001','00010','00100','01000','10000','11111'],
  '0': ['01110','10001','10011','10101','11001','10001','01110'],
  '1': ['00100','01100','00100','00100','00100','00100','01110'],
  '2': ['01110','10001','00001','00110','01000','10000','11111'],
  '3': ['11111','00010','00100','00010','00001','10001','01110'],
  '4': ['00010','00110','01010','10010','11111','00010','00010'],
  '5': ['11111','10000','11110','00001','00001','10001','01110'],
  '6': ['00110','01000','10000','11110','10001','10001','01110'],
  '7': ['11111','00001','00010','00100','01000','01000','01000'],
  '8': ['01110','10001','10001','01110','10001','10001','01110'],
  '9': ['01110','10001','10001','01111','00001','00010','01100'],
  ' ': ['00000','00000','00000','00000','00000','00000','00000'],
  '.': ['00000','00000','00000','00000','00000','01100','01100'],
  ',': ['00000','00000','00000','00000','01100','00100','01000'],
  ':': ['00000','01100','01100','00000','01100','01100','00000'],
  '-': ['00000','00000','00000','01110','00000','00000','00000'],
  '_': ['00000','00000','00000','00000','00000','00000','11111'],
  '!': ['00100','00100','00100','00100','00100','00000','00100'],
  '?': ['01110','10001','00001','00110','00100','00000','00100'],
  "'": ['00100','00100','01000','00000','00000','00000','00000'],
  '/': ['00001','00010','00010','00100','01000','01000','10000'],
  '>': ['01000','00100','00010','00001','00010','00100','01000'],
  '<': ['00010','00100','01000','10000','01000','00100','00010'],
  '+': ['00000','00100','00100','11111','00100','00100','00000'],
  '(': ['00110','01000','10000','10000','10000','01000','00110'],
  ')': ['01100','00010','00001','00001','00001','00010','01100'],
  '*': ['00000','10101','01110','11111','01110','10101','00000'],
  '%': ['11001','11010','00010','00100','01000','01011','10011'],
};
const GLYPH_W = 5, GLYPH_H = 7;
function textW(str, s = 1) { return str.length * (GLYPH_W + 1) * s - s; }
function drawText(str, x, y, color = '#fff', s = 1) {
  ctx.fillStyle = color;
  str = String(str).toUpperCase();
  let cx = Math.round(x); y = Math.round(y);
  for (const ch of str) {
    const g = FONT[ch];
    if (g) {
      for (let r = 0; r < GLYPH_H; r++) {
        const row = g[r];
        for (let c = 0; c < GLYPH_W; c++) {
          if (row[c] === '1') ctx.fillRect(cx + c * s, y + r * s, s, s);
        }
      }
    }
    cx += (GLYPH_W + 1) * s;
  }
}
function drawTextC(str, cx, y, color = '#fff', s = 1) {
  drawText(str, Math.round(cx - textW(str, s) / 2), y, color, s);
}
function drawTextSh(str, x, y, color = '#fff', s = 1) {
  drawText(str, x + s, y + s, '#000', s);
  drawText(str, x, y, color, s);
}
function drawTextSC(str, cx, y, color = '#fff', s = 1) {
  drawTextSh(str, Math.round(cx - textW(str, s) / 2), y, color, s);
}

// -------------------------------------------------------------------- sprites
function makeSprite(rows, palette) {
  const h = rows.length, w = rows[0].length;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const col = palette[rows[y][x]];
    if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
  }
  return c;
}
function flipSprite(c) {
  const f = document.createElement('canvas');
  f.width = c.width; f.height = c.height;
  const g = f.getContext('2d');
  g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(c, 0, 0);
  return f;
}
function drawSprite(spr, x, y, flip = false) {
  ctx.drawImage(flip ? spr.flip : spr.img, Math.round(x - spr.img.width / 2), Math.round(y - spr.img.height / 2));
}
function sprite(rows, palette) {
  const img = makeSprite(rows, palette);
  return { img, flip: flipSprite(img), w: img.width, h: img.height };
}

const SPR = {};
SPR.ufo = sprite([
  '..........444444..........',
  '........4466666644........',
  '.......466677776664.......',
  '......46677777777664......',
  '.....4677777777777764.....',
  '..5555555555555555555555..',
  '.533353335333533353335335.',
  '..5.5.....5.....5.....5...',
], { '4': '#9fe8ff', '6': '#2fb8dd', '7': '#d9fbff', '5': '#8a93a8', '3': '#ffd23e' });

SPR.cow = sprite([
  '11..............',
  '121.............',
  '1221....11111...',
  '12221111111111..',
  '11222222222221..',
  '.1220222002221..',
  '.1222222222211..',
  '.1220222022221..',
  '.1222222222221..',
  '.1.1.1..1.1.1...',
], { '1': '#2b2b33', '2': '#e8e8f0', '0': '#2b2b33' });

SPR.goldcow = sprite([
  '4.............',
  '451............',
  '4551....2222...',
  '4551111111112..',
  '11222222222212.',
  '.1226222662221.',
  '.122222222212..',
  '.1226222622221.',
  '.1222222222221.',
  '.1.1.1..1.1.1..',
], { '1': '#8a6a10', '2': '#ffd23e', '4': '#8a6a10', '5': '#ffe98a', '6': '#8a6a10' });

SPR.sheep = sprite([
  '..2222222...',
  '.222222222..',
  '22222222221.',
  '222222222211',
  '.2222222221.',
  '..22222222..',
  '..1.1..1.1..',
], { '2': '#dcdce8', '1': '#33333d' });

SPR.chicken = sprite([
  '.22....',
  '22221..',
  '.2222..',
  '22222..',
  '.2222..',
  '.1..1..',
], { '2': '#f0f0f8', '1': '#c8a030' });

SPR.farmer = sprite([
  '..1111..',
  '.111111.',
  '..2222..',
  '..2.22..',
  '.333333.',
  '1.3333.1',
  '..3333..',
  '..3333..',
  '..4..4..',
  '..4..4..',
  '.44..44.',
], { '1': '#7a5230', '2': '#e8b88a', '3': '#b03030', '4': '#3a3a44' });

SPR.hay = sprite([
  '..3333..',
  '.322223.',
  '32322323',
  '32222223',
  '.322223.',
  '..3333..',
], { '3': '#8a6a10', '2': '#d8b040' });

SPR.truck = sprite([
  '.......1111111....',
  '.......1......1...',
  '.1111111.....111..',
  '122222211111111111',
  '122222222222222221',
  '122222222222222221',
  '111111111111111111',
  '..222......222....',
  '.22222....22222...',
  '.2.2.2....2.2.2...',
], { '1': '#4a5d3a', '2': '#181c12' });

SPR.sam = sprite([
  '......11........',
  '.....1111...22..',
  '....111111.2222.',
  '1111111111122222',
  '1111111111122222',
  '.1111111111.222.',
  '333333333333333.',
  '33.33....33.33..',
], { '1': '#5a6a4a', '2': '#333c28', '3': '#20241a' });

SPR.fork = sprite([
  '1.1.1',
  '1.1.1',
  '1.1.1',
  '.....',
  '..2..',
  '..2..',
  '..2..',
  '..2..',
  '..2..',
  '..2..',
], { '1': '#c8ccd8', '2': '#8a6a40' });

SPR.bullet = sprite(['22', '22'], { '2': '#ffdd55' });

SPR.ufoSmall = sprite([
  '..4444..',
  '.466664.',
  '55555555',
  '.5.33.5.',
], { '4': '#9fe8ff', '6': '#2fb8dd', '5': '#8a93a8', '3': '#ffd23e' });

// --------------------------------------------------------------------- audio
const AudioSys = {
  ctx: null, master: null, muted: false,
  beamNodes: null, noiseBuf: null,
  musicTimer: null, track: null, stepIdx: 0, nextTime: 0,

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    // noise buffer for percussion/explosions
    const len = this.ctx.sampleRate * 1;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.startScheduler();
  },
  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
    try { localStorage.setItem('abductum.muted', m ? '1' : '0'); } catch (e) {}
  },
  midi(n) { return 440 * Math.pow(2, (n - 69) / 12); },

  // ---- music sequencer
  setTrack(name) {
    if (this.trackName === name) return;
    this.trackName = name;
    this.track = MUSIC[name] || null;
    this.stepIdx = 0;
    this.nextTime = this.ctx ? this.ctx.currentTime + 0.05 : 0;
  },
  startScheduler() {
    if (this.musicTimer) return;
    this.musicTimer = setInterval(() => this.schedule(), 40);
  },
  schedule() {
    if (!this.ctx || !this.track || this.muted) {
      if (this.ctx) this.nextTime = this.ctx.currentTime + 0.05;
      return;
    }
    const spb = 60 / this.track.bpm / 4; // 16th note
    while (this.nextTime < this.ctx.currentTime + 0.15) {
      const i = this.stepIdx % this.track.len;
      this.playStep(this.track, i, this.nextTime, spb);
      this.stepIdx++;
      this.nextTime += spb;
    }
  },
  playStep(tr, i, t, spb) {
    const L = tr.lead[i], B = tr.bass[i], D = tr.drums[i];
    if (L) this.tone(this.midi(L), t, spb * 1.8, 'square', 0.055);
    if (B) this.tone(this.midi(B), t, spb * 1.9, 'triangle', 0.11);
    if (D === 'k') this.kick(t);
    else if (D === 's') this.snare(t);
    else if (D === 'h') this.hat(t);
  },
  tone(freq, t, dur, type, vol) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  },
  kick(t) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.1);
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + 0.14);
  },
  snare(t) {
    const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.09, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t); s.stop(t + 0.1);
  },
  hat(t) {
    const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.035, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t); s.stop(t + 0.04);
  },

  // ---- SFX
  blip(freq = 880, dur = 0.06, vol = 0.12, type = 'square', slide = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  },
  pickup(mult) {
    if (!this.ctx) return;
    const base = 660 + mult * 120;
    this.blip(base, 0.05, 0.1);
    setTimeout(() => this.blip(base * 1.25, 0.05, 0.1), 45);
    setTimeout(() => this.blip(base * 1.5, 0.08, 0.1), 90);
  },
  explode() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass';
    f.frequency.setValueAtTime(2200, t);
    f.frequency.exponentialRampToValueAtTime(120, t + 0.5);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.35, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t); s.stop(t + 0.6);
    this.blip(180, 0.4, 0.15, 'sawtooth', -140);
  },
  shoot() { this.blip(520, 0.09, 0.07, 'square', -300); },
  throwSfx() { this.blip(300, 0.12, 0.06, 'triangle', 200); },
  fanfare() {
    if (!this.ctx) return;
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.blip(f, 0.14, 0.1), i * 110));
  },
  extraLife() {
    if (!this.ctx) return;
    [784, 988, 1175, 1568].forEach((f, i) => setTimeout(() => this.blip(f, 0.1, 0.1, 'square'), i * 80));
  },
  beamOn() {
    if (!this.ctx || this.beamNodes) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 65;
    const o2 = this.ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 920;
    const lfo = this.ctx.createOscillator(); lfo.frequency.value = 7;
    const lfoG = this.ctx.createGain(); lfoG.gain.value = 0.02;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.055, t + 0.1);
    const g2 = this.ctx.createGain(); g2.gain.value = 0.008;
    lfo.connect(lfoG); lfoG.connect(g.gain);
    o.connect(g); g.connect(this.master);
    o2.connect(g2); g2.connect(this.master);
    o.start(t); o2.start(t); lfo.start(t);
    this.beamNodes = { o, o2, lfo, g };
  },
  beamOff() {
    if (!this.ctx || !this.beamNodes) return;
    const { o, o2, lfo, g } = this.beamNodes;
    const t = this.ctx.currentTime;
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    o.stop(t + 0.1); o2.stop(t + 0.1); lfo.stop(t + 0.1);
    this.beamNodes = null;
  },
};

// midi note charts ---------------------------------------------------------
const R = 0;
const MUSIC = {
  title: {
    bpm: 92, len: 32,
    lead:  [69,R,R,R, 72,R,R,R, 76,R,R,74,R, 72,R,R,R,
            67,R,R,R, 71,R,R,R, 74,R,R,72,R, 69,R,R,R],
    bass:  [45,R,R,R, R,R,R,R, 41,R,R,R, R,R,R,R,
            43,R,R,R, R,R,R,R, 40,R,R,R, R,R,R,R],
    drums: 'h...h...h...h...h...h...h...h...',
  },
  play: {
    bpm: 138, len: 32,
    lead:  [69,R,72,R, 76,R,72,R, 67,R,71,R, 74,R,71,R,
            65,R,69,R, 72,R,69,R, 64,R,67,R, 71,R,74,76],
    bass:  [33,R,33,R, 45,R,33,R, 31,R,31,R, 43,R,31,R,
            29,R,29,R, 41,R,29,R, 28,R,28,R, 40,R,52,R],
    drums: 'k.h.s.h.k.h.s.h.k.h.s.h.k.h.shsh',
  },
};

// --------------------------------------------------------------------- input
const keys = {};
const pressedMap = {};
window.addEventListener('keydown', e => {
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' ','Space'].includes(e.key) ||
      ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.code)) e.preventDefault();
  AudioSys.ensure();
  if (!e.repeat) { pressedMap[e.code] = true; queueTap(e.code); }
  keys[e.code] = true;
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
window.addEventListener('focus', () => { tapQ.clear(); });
window.addEventListener('mousedown', () => { tapQ.clear(); });
const wasPressed = (...codes) => tapHit(...codes);
function clearPressed() { for (const k in pressedMap) delete pressedMap[k]; }

// Edge-triggered input: taps registered between frames are consumed by the
// next update exactly once (fixes lost presses / double-consumption).
const tapQ = new Set();
function queueTap(c) { if (c) tapQ.add(c); }
function tapHit(...codes) {
  for (const c of codes) {
    if (tapQ.has(c)) { tapQ.delete(c); return true; }
  }
  return false;
}
window.addEventListener('keydown', e => queueTap(e.code));
window.addEventListener('load', () => { for (const c in pressedMap) delete pressedMap[c]; tapQ.clear(); });

// Debug/QA hook: lets automated playtests inspect and force states.
// Harmless in normal play.
window.__abductum = {
  get state() { return Object.keys(STATE)[state]; },
  get stateT() { return stateT; },
  get game() { return game; },
  keys, pressedMap,
  press(c) { pressedMap[c] = true; keys[c] = true; queueTap(c); },
  release(c) { keys[c] = false; },
  clearInput() { tapQ.clear(); for (const k in keys) keys[k] = false; for (const k in pressedMap) delete pressedMap[k]; },
  get bootInfo() { return { bootIdx, bootT, bootLen: BOOT_TEXT.length, done: bootIdx >= BOOT_TEXT.length, stateT }; },
  goTitleNow() { goTitle(); },
  forceState(name) {
    if (name === 'PLAY') startGame();
    else if (name === 'TITLE') goTitle();
    else if (name === 'BOOT') { state = STATE.BOOT; stateT = 0; bootIdx = 0; bootT = 0; }
    else if (name === 'PAUSE' && state === STATE.PLAY) { state = STATE.PAUSE; stateT = 0; }
    else if (name === 'SCORES') { state = STATE.SCORES; stateT = 0; }
    else if (name === 'ENTRY') { entryIdx = 0; entryName = ['A', 'A', 'A']; tapQ.clear(); for (const k in keys) keys[k] = false; state = STATE.ENTRY; stateT = 0; }
    else if (name === 'PAUSE' && state !== STATE.PLAY) { state = STATE.PAUSE; stateT = 0; }
    else if (name === 'OVER') { state = STATE.OVER; stateT = 0; }
  },
  kill() { game.ufo.inv = 0; killUfo(); },
  addScore(n) { game.score += n; },
};

// ------------------------------------------------------------------ highscore
const HS_KEY = 'abductum.scores.v1';
function loadScores() {
  try {
    const s = JSON.parse(localStorage.getItem(HS_KEY));
    if (Array.isArray(s)) return s.filter(x => x && typeof x.score === 'number' && typeof x.name === 'string').slice(0, 5);
  } catch (e) {}
  return [];
}
function saveScores(list) {
  try { localStorage.setItem(HS_KEY, JSON.stringify(list.slice(0, 5))); } catch (e) {}
}
function qualifies(score) {
  if (score <= 0) return false;
  const s = loadScores();
  return s.length < 5 || score > s[s.length - 1].score;
}

// ---------------------------------------------------------------- background
const BG = {
  stars: [],
  farTile: null, treeTile: null, farmTile: null,
  x1: 0, x2: 0, x3: 0,
};
(function buildBG() {
  for (let i = 0; i < 70; i++) {
    BG.stars.push({ x: rnd(W), y: rnd(150), p: rnd(Math.PI * 2), s: Math.random() < 0.2 ? 2 : 1 });
  }
  // far mountains tile (640 wide)
  const far = document.createElement('canvas'); far.width = 640; far.height = 90;
  {
    const g = far.getContext('2d');
    g.fillStyle = '#141a33';
    for (let x = 0; x < 640; x++) {
      const h = 34 + Math.sin(x * 0.02) * 16 + Math.sin(x * 0.043 + 2) * 10 + Math.sin(x * 0.011 + 5) * 8;
      g.fillRect(x, 90 - h, 1, h);
    }
    g.fillStyle = '#1d2547';
    for (let x = 0; x < 640; x++) {
      const h = 20 + Math.sin(x * 0.03 + 9) * 9 + Math.sin(x * 0.07) * 5;
      g.fillRect(x, 90 - h, 1, h);
    }
  }
  BG.farTile = far;

  // tree line tile
  const tree = document.createElement('canvas'); tree.width = 640; tree.height = 34;
  {
    const g = tree.getContext('2d');
    for (let x = 0; x < 640; x += 3) {
      const h = 12 + Math.sin(x * 0.05) * 6 + Math.sin(x * 0.13 + 1) * 4 + rnd(0, 4);
      g.fillStyle = '#0e2417';
      g.fillRect(x, 34 - h, 3, h);
      g.fillStyle = '#123222';
      g.fillRect(x, 34 - h, 1, h);
    }
  }
  BG.treeTile = tree;

  // farm tile: fields, fences, barn, silo, road
  const farm = document.createElement('canvas'); farm.width = 640; farm.height = 62;
  {
    const g = farm.getContext('2d');
    // grass base
    g.fillStyle = '#173a20'; g.fillRect(0, 0, 640, 46);
    // crop rows
    for (let x = 0; x < 640; x += 8) {
      g.fillStyle = '#1e4a28';
      g.fillRect(x, 6, 4, 36);
    }
    // road
    g.fillStyle = '#3a3a42'; g.fillRect(0, 46, 640, 10);
    g.fillStyle = '#2c2c33'; g.fillRect(0, 46, 640, 1); g.fillRect(0, 55, 640, 1);
    g.fillStyle = '#c8c860';
    for (let x = 4; x < 640; x += 24) g.fillRect(x, 50, 8, 1);
    // bottom dirt
    g.fillStyle = '#241a10'; g.fillRect(0, 56, 640, 6);

    // barn
    const barn = (bx) => {
      g.fillStyle = '#7a2626'; g.fillRect(bx, 8, 40, 26);
      g.fillStyle = '#5c1c1c';
      g.fillRect(bx - 2, 6, 44, 4); g.fillRect(bx + 4, 2, 32, 4); g.fillRect(bx + 12, 0, 16, 2);
      g.fillStyle = '#3a1010'; g.fillRect(bx + 14, 18, 12, 16);
      g.fillStyle = '#e8d8a0'; g.fillRect(bx + 19, 22, 2, 12);
      g.fillRect(bx + 6, 12, 5, 5); g.fillRect(bx + 29, 12, 5, 5);
    };
    // silo
    const silo = (sx) => {
      g.fillStyle = '#9aa2b8'; g.fillRect(sx, 4, 12, 30);
      g.fillStyle = '#6c7386'; g.fillRect(sx + 9, 4, 3, 30);
      g.fillStyle = '#c0c8d8'; g.fillRect(sx, 0, 12, 4);
      g.fillStyle = '#565d70';
      for (let y = 8; y < 32; y += 5) g.fillRect(sx + 1, y, 8, 1);
    };
    // fence
    const fence = (fx, len) => {
      g.fillStyle = '#6a5232';
      for (let x = fx; x < fx + len; x += 10) g.fillRect(x, 14, 2, 12);
      g.fillRect(fx, 17, len, 1); g.fillRect(fx, 22, len, 1);
    };
    barn(40); silo(96); fence(130, 70); barn(250); silo(310);
    fence(340, 60); barn(450); silo(506); fence(540, 80);
  }
  BG.farmTile = farm;
})();

function drawBackground(dt) {
  BG.x1 = (BG.x1 + 3 * dt) % 640;
  BG.x2 = (BG.x2 + 7 * dt) % 640;
  BG.x3 = (BG.x3 + 14 * dt) % 640;

  // sky gradient (cached once at boot — never changes)
  ctx.fillStyle = SKY_GRAD;
  ctx.fillRect(0, 0, W, H);

  // stars
  const t = performance.now() / 1000;
  for (const s of BG.stars) {
    const tw = Math.sin(t * 2 + s.p);
    if (tw > -0.4) {
      ctx.fillStyle = tw > 0.7 ? '#ffffff' : '#8899cc';
      ctx.fillRect(s.x | 0, s.y | 0, s.s, s.s);
    }
  }

  // moon
  ctx.fillStyle = '#e8e4c8';
  ctx.beginPath(); ctx.arc(268, 38, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c8c4a8';
  ctx.beginPath(); ctx.arc(262, 33, 4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(273, 44, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(270, 30, 2, 0, Math.PI * 2); ctx.fill();

  // parallax layers
  const drawTile = (tile, off, y) => {
    const x = -(off | 0);
    ctx.drawImage(tile, x, y);
    ctx.drawImage(tile, x + 640, y);
  };
  drawTile(BG.farTile, BG.x1, 118);
  drawTile(BG.treeTile, BG.x2, 152);
  drawTile(BG.farmTile, BG.x3, 178);
}

// ------------------------------------------------------------- game state
const STATE = { BOOT: 0, TITLE: 1, PLAY: 2, PAUSE: 3, OVER: 4, ENTRY: 5, SCORES: 6 };
let state = STATE.BOOT;
let stateT = 0;

const game = {
  score: 0, lives: 3, wave: 1, combo: 0, comboT: 0, mult: 1,
  nextExtra: 10000,
  abducts: 0, quota: 6, bannerT: 0,
  ufo: null, targets: [], enemies: [], projs: [], parts: [], pops: [],
  spawnT: 0, truckT: 3, samT: 8,
  shakeT: 0, deadT: 0,
};

const BOOT_TEXT = [
  'ABDUCTUM',
  'v1.0 // (c) 198X',
  'INSERT COIN',
  'PRESS ENTER',
];
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
let bootIdx = 0, bootT = 0;
let entryIdx = 0;
let entryName = ['A', 'A', 'A'];

const attract = { ufo: { x: 160, y: 60, vx: 30, vy: 12 }, cow: { x: 120, y: 200, held: false }, holding: null };
function initAttract() { attract.ufo.x = 160; attract.ufo.y = 60; attract.ufo.vx = 30; attract.ufo.vy = 12; attract.cow.x = 120; attract.cow.y = 200; attract.cow.held = false; attract.holding = null; }

function drawTitle() {
  ctx.fillStyle = '#05060f'; ctx.fillRect(0, 0, W, H);
  drawTextSC('ABDUCTUM', 160, 40, '#59f2ff', 3);
  drawTextSC('AN 8-BIT ARCADE', 160, 76, '#b8fbff', 1);
  drawUfo(attract.ufo, performance.now() / 1000, true);
  if (attract.holding) drawSprite(SPR.cow, attract.cow.x, attract.cow.y, Math.sin(performance.now() / 1000 * 3) > 0);
  drawTextSC('PRESS ENTER TO PLAY', 160, 150, '#ffd23e', 1);
  drawTextSC('HI SCORE', 160, 170, '#8899cc', 1);
  const hs = loadScores();
  if (hs.length) drawText(String(hs[0].score).padStart(6, '0'), 160, 186, '#ffffff', 1);
}

function beamGeom(ufo) {
  const topY = ufo.y + 5, botY = 239;
  return { topY, botY, halfAt: y => 3 + 14 * clamp((y - topY) / (botY - topY), 0, 1) };
}
function inBeam(x, y, ufo) {
  const g = beamGeom(ufo);
  if (y < g.topY - 2 || y > g.botY + 8) return false;
  return Math.abs(x - ufo.x) <= g.halfAt(y) + 2;
}

const TARGET_TYPES = [
  { spr: 'chicken', pts: 50,  w: 3, speed: 1.6, lift: 55, name: 'CHICKEN' },
  { spr: 'sheep',   pts: 75,  w: 3, speed: 1.0, lift: 42, name: 'SHEEP' },
  { spr: 'cow',     pts: 100, w: 3, speed: 0.8, lift: 32, name: 'COW' },
  { spr: 'farmer',  pts: 150, w: 2, speed: 1.1, lift: 38, name: 'FARMER' },
  { spr: 'hay',     pts: 25,  w: 2, speed: 0,   lift: 45, name: 'HAY' },
];
function pickTargetType() {
  let total = 0; for (const t of TARGET_TYPES) total += t.w;
  let r = rnd(total);
  for (const t of TARGET_TYPES) { r -= t.w; if (r <= 0) return t; }
  return TARGET_TYPES[0];
}
function spawnTarget() {
  const cfg = waveCfg(game.wave);
  const golden = Math.random() < 0.06;
  const type = golden ? { spr: 'goldcow', pts: 500, w: 1, speed: 2.6, lift: 30, name: 'GOLD COW' } : pickTargetType();
  const dir = Math.random() < 0.5 ? 1 : -1;
  game.targets.push({
    type, golden,
    x: dir > 0 ? -10 : W + 10,
    y: rndi(192, 232),
    dir,
    speed: cfg.targetSpeed * type.speed * rnd(0.8, 1.2) * (golden ? 1.8 : 1),
    held: false, lift: type.lift,
    panicT: 0, throwT: rnd(1, 4),
    wob: rnd(Math.PI * 2),
  });
}

function updateBoot(dt) {
  stateT += dt;
  if (bootIdx < BOOT_TEXT.length) { bootT += dt; if (bootT > 0.35) { bootIdx++; bootT = 0; } }
  if (bootIdx >= BOOT_TEXT.length) { if (wasPressed('Enter', 'Space')) { tapQ.clear(); state = STATE.TITLE; stateT = 0; AudioSys.setTrack('title'); } }
  if (stateT > 4.0 && bootIdx >= BOOT_TEXT.length) { tapQ.clear(); state = STATE.TITLE; stateT = 0; AudioSys.setTrack('title'); }
}

function updateTitle(dt) {
  stateT += dt;
  const a = attract;
  a.ufo.x += a.ufo.vx * dt; a.ufo.y += a.ufo.vy * dt;
  if (a.ufo.x < 20 || a.ufo.x > W - 20) a.ufo.vx *= -1;
  if (a.ufo.y < 30 || a.ufo.y > 90) a.ufo.vy *= -1;
  const beamOn = Math.sin(stateT * 3) > -0.2;
  if (beamOn) { AudioSys.beamOn(); } else { AudioSys.beamOff(); }
  if (beamOn && !a.holding && inBeam(a.cow.x, a.cow.y, a.ufo) && a.cow.y < a.ufo.y + 4) { a.holding = a.cow; a.cow.held = true; AudioSys.blip(660, 0.05, 0.1); }
  if (a.holding) { a.cow.y -= 40 * dt; if (a.cow.y < a.ufo.y + 4) { a.cow.held = false; a.holding = null; AudioSys.blip(880, 0.06, 0.1); } }
  if (stateT > 1.5) { if (wasPressed('Enter', 'Space')) { tapQ.clear(); startGame(); } }
}

function updatePause(dt) {
  stateT += dt;
  if (wasPressed('KeyP')) { tapQ.clear(); state = STATE.PLAY; stateT = 0; }
  if (wasPressed('KeyM')) { AudioSys.toggleMute(); }
}

function update(dt) {
  switch (state) {
    case STATE.BOOT: updateBoot(dt); break;
    case STATE.TITLE: updateTitle(dt); break;
    case STATE.PLAY: updatePlay(dt); break;
    case STATE.PAUSE: updatePause(dt); break;
    case STATE.OVER: updateOver(dt); break;
    case STATE.ENTRY: updateEntry(); break;
    case STATE.SCORES: updateScores(); break;
  }
  stateT += dt;
}

let waveCfgCache = null, waveCfgWave = -1;
function waveCfg(w) {
  if (waveCfgWave !== w) { waveCfgWave = w; waveCfgCache = {
    quota: 4 + 2 * w,
    truckInterval: Math.max(2.2, 7 - 0.5 * w),
    truckSpeed: 26 + 5 * w,
    sam: w >= 3,
    samInterval: Math.max(6, 13 - w),
    maxSam: Math.min(1 + Math.floor(w / 3), 2),
    throwEvery: Math.max(2.5, 6.5 - 0.35 * w),
    bulletSpeed: 68 + 5 * w,
    targetSpeed: 11 + 1.6 * w,
    maxTargets: Math.min(6 + Math.floor(w / 2), 10),
  };
  }
  return waveCfgCache;
}

function startGame() {
  game.score = 0; game.lives = 3; game.wave = 1;
  game.combo = 0; game.comboT = 0; game.mult = 1;
  game.nextExtra = 10000;
  game.targets = []; game.enemies = []; game.projs = []; game.parts = []; game.pops = [];
  game.spawnT = 0; game.truckT = 3; game.samT = 6; game.shakeT = 0; game.deadT = 0;
  applyWave(1);
  game.ufo = { x: 160, y: 60, vx: 0, vy: 0, inv: 2, beam: false, tilt: 0 };
  tapQ.clear();
  state = STATE.PLAY; stateT = 0;
  AudioSys.setTrack('play');
  AudioSys.blip(440, 0.1, 0.1); setTimeout(() => AudioSys.blip(660, 0.12, 0.1), 100);
}

function applyWave(w) {
  const cfg = waveCfg(w);
  game.quota = cfg.quota;
  game.abducts = 0;
  game.bannerT = 2.2;
}

function goTitle() {
  tapQ.clear();
  state = STATE.TITLE; stateT = 0;
  AudioSys.setTrack('title');
  AudioSys.beamOff();
  initAttract();
}

function collectTarget(tg) {
  game.score += tg.type.pts * game.mult;
  game.abducts++;
  game.combo++;
  game.comboT = 2;
  if (game.combo >= 3) game.mult = Math.min(game.mult + 1, 4);
  if (game.score >= game.nextExtra) { game.lives++; game.nextExtra += 20000; AudioSys.extraLife(); }
  game.targets.splice(game.targets.indexOf(tg), 1);
  if (game.abducts >= game.quota) { game.wave++; applyWave(game.wave); game.projs = []; }
  AudioSys.pickup(game.mult);
  game.pops.push({ text: '+' + tg.type.pts, x: tg.x, y: tg.y - 10, color: '#ffd23e', t: 0, life: 1.2 });
}

function killUfo() {
  if (game.ufo.inv > 0 || game.deadT > 0) return;
  game.deadT = 1.5;
  game.lives--;
  game.shakeT = 0.6;
  AudioSys.explode();
  game.ufo.beam = false;
  AudioSys.beamOff();
  if (game.lives <= 0) { state = STATE.OVER; stateT = 0; }
}

function updatePlay(dt) {
  stateT += dt;
  const ufo = game.ufo;
  if (keys['ArrowUp']) ufo.vy = -40; else if (keys['ArrowDown']) ufo.vy = 40; else ufo.vy = 0;
  if (keys['ArrowLeft']) ufo.vx = -60; else if (keys['ArrowRight']) ufo.vx = 60; else ufo.vx = 0;
  ufo.x += ufo.vx * dt; ufo.y += ufo.vy * dt;
  if (ufo.x < 12 || ufo.x > W - 12) ufo.vx = 0;
  if (ufo.y < 20 || ufo.y > 120) ufo.vy = 0;
  ufo.beam = keys['Space'] || keys['Enter'];
  if (ufo.beam) AudioSys.beamOn(); else AudioSys.beamOff();
  if (ufo.inv > 0) ufo.inv -= dt;
  if (game.deadT > 0) game.deadT -= dt;
  if (game.shakeT > 0) game.shakeT -= dt;
  if (game.comboT > 0) { game.comboT -= dt; if (game.comboT <= 0) game.combo = 0; }
  if (game.bannerT > 0) game.bannerT -= dt;
  game.spawnT -= dt;
  if (game.spawnT <= 0) { game.spawnT = rnd(1.5, 3); spawnTarget(); }
  game.truckT -= dt;
  if (game.truckT <= 0 && game.wave >= 2) { game.truckT = waveCfg(game.wave).truckInterval; game.enemies.push({ kind: 'truck', x: Math.random() < 0.5 ? -20 : W + 20, y: 180, dir: Math.random() < 0.5 ? 1 : -1, speed: waveCfg(game.wave).truckSpeed }); }
  if (waveCfg(game.wave).sam) { game.samT -= dt; if (game.samT <= 0 && game.enemies.filter(e => e.kind === 'sam').length < waveCfg(game.wave).maxSam) { game.samT = waveCfg(game.wave).samInterval; game.enemies.push({ kind: 'sam', x: rnd(40, 280), y: 176, dir: 1, speed: 0 }); } }
  for (let i = game.targets.length - 1; i >= 0; i--) {
    const tg = game.targets[i];
    if (tg.held) { tg.y -= tg.lift * dt; tg.wob += dt * 3; if (tg.y < ufo.y + 4) collectTarget(tg); continue; }
    tg.x += tg.dir * tg.speed * dt;
    if (tg.x < -10 || tg.x > W + 10) { game.targets.splice(i, 1); continue; }
    tg.throwT -= dt;
    if (tg.throwT <= 0 && tg.type.speed > 0) { tg.throwT = waveCfg(game.wave).throwEvery; game.projs.push({ kind: 'fork', x: tg.x, y: tg.y - 6, vx: tg.dir * 40, vy: -60, speed: waveCfg(game.wave).bulletSpeed }); AudioSys.throwSfx(); }
  }
  for (let i = game.enemies.length - 1; i >= 0; i--) {
    const e = game.enemies[i];
    e.x += e.dir * e.speed * dt;
    if (e.x < -20 || e.x > W + 20) { game.enemies.splice(i, 1); continue; }
    if (e.kind === 'sam') { e.throwT -= dt; if (e.throwT <= 0) { e.throwT = waveCfg(game.wave).samInterval; game.projs.push({ kind: 'missile', x: e.x, y: e.y, vx: Math.sign(ufo.x - e.x) * waveCfg(game.wave).bulletSpeed, vy: -40, speed: waveCfg(game.wave).bulletSpeed }); AudioSys.shoot(); } }
  }
  for (let i = game.projs.length - 1; i >= 0; i--) {
    const p = game.projs[i];
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.y < 0 || p.y > H) { game.projs.splice(i, 1); continue; }
    if (game.ufo.beam && (p.kind === 'bullet' || p.kind === 'fork') && inBeam(p.x, p.y, game.ufo)) { game.projs.splice(i, 1); continue; }
    if (game.ufo.inv <= 0 && game.deadT <= 0 && Math.abs(p.x - game.ufo.x) < 12 && Math.abs(p.y - game.ufo.y) < 10) { killUfo(); game.projs.splice(i, 1); continue; }
  }
  for (let i = game.parts.length - 1; i >= 0; i--) { const p = game.parts[i]; p.t += dt; if (p.t > p.life) game.parts.splice(i, 1); }
  for (let i = game.pops.length - 1; i >= 0; i--) { const p = game.pops[i]; p.t += dt; if (p.t > p.life) game.pops.splice(i, 1); }
  if (wasPressed('KeyP')) { tapQ.clear(); state = STATE.PAUSE; stateT = 0; }
}

function updateOver(dt) {
  if (stateT < 1.0) return;
  if (qualifies(game.score)) {
    if (wasPressed('Enter', 'Space')) {
      entryIdx = 0; entryName = ['A', 'A', 'A'];
      tapQ.clear();
      state = STATE.ENTRY; stateT = 0;
      AudioSys.blip(660, 0.07, 0.1);
    }
  } else if (wasPressed('Enter', 'Space') || stateT > 6) {
    tapQ.clear();
    state = STATE.SCORES; stateT = 0;
    AudioSys.blip(660, 0.07, 0.1);
  }
}

function updateEntry() {
  if (wasPressed('ArrowLeft', 'KeyA')) { entryIdx = (entryIdx + 2) % 3; AudioSys.blip(500, 0.04, 0.08); }
  if (wasPressed('ArrowRight', 'KeyD')) { entryIdx = (entryIdx + 1) % 3; AudioSys.blip(500, 0.04, 0.08); }
  if (wasPressed('ArrowUp', 'KeyW')) {
    entryName[entryIdx] = LETTERS[(LETTERS.indexOf(entryName[entryIdx]) + 1) % LETTERS.length];
    AudioSys.blip(700, 0.04, 0.08);
  }
  if (wasPressed('ArrowDown', 'KeyS')) {
    entryName[entryIdx] = LETTERS[(LETTERS.indexOf(entryName[entryIdx]) + LETTERS.length - 1) % LETTERS.length];
    AudioSys.blip(700, 0.04, 0.08);
  }
  if (wasPressed('Enter', 'Space')) {
    if (entryIdx < 2) { entryIdx++; AudioSys.blip(600, 0.05, 0.09); }
    else if (stateT > 0.4) {
      // commit score
      const scores = loadScores();
      scores.push({ name: entryName.join(''), score: game.score });
      scores.sort((a, b) => b.score - a.score);
      saveScores(scores);
      tapQ.clear();
      state = STATE.SCORES; stateT = 0;
      AudioSys.fanfare();
    }
  }
}

function updateScores() {
  if (wasPressed('Enter', 'Space') || stateT > 10) {
    tapQ.clear();
    for (const k in keys) keys[k] = false;
    goTitle();
  }
}

// ---------------------------------------------------------------- rendering
function drawUfo(ufo, t, attractMode = false) {
  if (!attractMode && ufo.inv > 0 && Math.floor(t * 12) % 2 === 0 && game.deadT <= 0) return;
  const spr = SPR.ufo;
  const x = Math.round(ufo.x), y = Math.round(ufo.y);
  ctx.drawImage(spr.img, x - 12, y - 4);
  // blinking hull lights
  const phase = Math.floor(t * 6) % 3;
  const lights = [-8, -3, 2, 7];
  lights.forEach((lx, i) => {
    if (i === phase) {
      ctx.fillStyle = '#fff6c0';
      ctx.fillRect(x + lx, y + 2, 2, 1);
    }
  });
  // engine glow
  ctx.fillStyle = 'rgba(89,242,255,0.25)';
  ctx.fillRect(x - 6, y + 4, 12, 1);
}

function drawBeam(ufo, t) {
  const g = beamGeom(ufo);
  const flick = 0.30 + 0.10 * Math.sin(t * 26);
  const x = Math.round(ufo.x);
  // outer cone
  ctx.globalAlpha = flick;
  ctx.fillStyle = '#59f2ff';
  ctx.beginPath();
  ctx.moveTo(x - 3, g.topY);
  ctx.lineTo(x + 3, g.topY);
  ctx.lineTo(x + 17, g.botY);
  ctx.lineTo(x - 17, g.botY);
  ctx.closePath();
  ctx.fill();
  // inner core
  ctx.globalAlpha = flick + 0.15;
  ctx.fillStyle = '#d9fbff';
  ctx.beginPath();
  ctx.moveTo(x - 1, g.topY);
  ctx.lineTo(x + 1, g.topY);
  ctx.lineTo(x + 7, g.botY);
  ctx.lineTo(x - 7, g.botY);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  // descending rings
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  const span = g.botY - g.topY;
  const off = (t * 60) % 10;
  for (let d = off; d < span; d += 10) {
    const yy = g.topY + d;
    const hw = g.halfAt(yy) - 1;
    ctx.fillRect(Math.round(x - hw), Math.round(yy), Math.round(hw * 2), 1);
  }
}

function drawHUD() {
  // top bar
  ctx.fillStyle = 'rgba(4,6,18,0.72)';
  ctx.fillRect(0, 0, W, 13);
  drawText('SCORE ' + String(game.score).padStart(6, '0'), 4, 3, '#ffffff', 1);
  const hs = loadScores();
  const hi = hs.length ? hs[0].score : 0;
  drawText('HI ' + String(Math.max(hi, game.score)).padStart(6, '0'), 118, 3, '#8899cc', 1);
  drawText('WAVE ' + game.wave, 208, 3, '#ffd23e', 1);
  // lives
  for (let i = 0; i < Math.min(game.lives, 4); i++) {
    ctx.drawImage(SPR.ufoSmall.img, 264 + i * 10, 3);
  }
  if (game.lives > 4) drawText('+' + (game.lives - 4), 304, 3, '#8a93a8', 1);
  // combo
  if (game.mult > 1) {
    drawTextSC('X' + game.mult, 160, 18, '#ff9933', 2);
  }
  // quota progress
  const qw = 60, qx = W - qw - 4;
  ctx.fillStyle = '#223'; ctx.fillRect(qx, 15, qw, 3);
  ctx.fillStyle = '#59f2ff'; ctx.fillRect(qx, 15, Math.round(qw * clamp(game.abducts / game.quota, 0, 1)), 3);

  // wave banner
  if (game.bannerT > 0) {
    const a = clamp(game.bannerT, 0, 1);
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(4,6,18,0.65)';
    ctx.fillRect(0, 96, W, 40);
    drawTextSC('WAVE ' + game.wave, 160, 102, '#ffd23e', 3);
    drawTextSC('ABDUCT ' + game.quota + ' TARGETS', 160, 124, '#b8fbff', 1);
    ctx.globalAlpha = 1;
  }
}

function renderPlay() {
  const t = performance.now() / 1000;
  ctx.save();
  if (game.shakeT > 0) {
    ctx.translate(Math.round(rnd(-2, 2)), Math.round(rnd(-2, 2)));
  }
  drawBackground(0);

  // targets (ground)
  for (const tg of game.targets) {
    drawSprite(SPR[tg.type.spr], tg.x, tg.y, tg.dir < 0);
    if (tg.golden && Math.floor(t * 8) % 2 === 0) {
      ctx.fillStyle = '#fff';
      ctx.fillRect(Math.round(tg.x + 6), Math.round(tg.y - 8), 1, 1);
    }
  }
  // enemies
  for (const e of game.enemies) {
    if (e.kind === 'truck') drawSprite(SPR.truck, e.x, e.y, e.dir < 0);
    else drawSprite(SPR.sam, e.x, e.y, false);
  }
  // beam behind UFO
  if (game.ufo.beam && game.deadT <= 0) drawBeam(game.ufo, t);
  // held targets drawn above beam
  for (const tg of game.targets) {
    if (tg.held) drawSprite(SPR[tg.type.spr], tg.x, tg.y, Math.sin(tg.wob) > 0);
  }
  // projectiles
  for (const p of game.projs) {
    if (p.kind === 'bullet') {
      ctx.fillStyle = '#ffdd55';
      ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 2, 3);
      ctx.fillStyle = '#fff';
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
    } else if (p.kind === 'fork') {
      const ang = Math.atan2(p.vy, p.vx);
      ctx.save();
      ctx.translate(Math.round(p.x), Math.round(p.y));
      ctx.rotate(ang + Math.PI / 2);
      ctx.drawImage(SPR.fork.img, -2, -5);
      ctx.restore();
    } else if (p.kind === 'missile') {
      ctx.fillStyle = '#d8d8e0';
      ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 3, 2, 5);
      ctx.fillStyle = '#ff5533';
      ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) + 2, 2, 2);
    }
  }
  // UFO
  if (game.deadT <= 0) drawUfo(game.ufo, t);
  // particles
  for (const p of game.parts) {
    ctx.fillStyle = p.c;
    const s = p.t < p.life * 0.5 ? 2 : 1;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), s, s);
  }
  // popups
  for (const p of game.pops) {
    ctx.globalAlpha = clamp(1.4 - p.t, 0, 1);
    drawTextSC(p.text, p.x, p.y, p.color, 1);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  drawHUD();
}

function renderPause() {
  renderPlay();
  ctx.fillStyle = 'rgba(4,6,18,0.6)';
  ctx.fillRect(0, 0, W, H);
  drawTextSC('PAUSED', 160, 100, '#ffffff', 3);
  drawTextSC('PRESS P TO RESUME', 160, 132, '#8899cc', 1);
  drawTextSC('M: SOUND ' + (AudioSys.muted ? 'OFF' : 'ON'), 160, 146, '#556688', 1);
}

function renderOver() {
  renderPlay();
  ctx.fillStyle = 'rgba(4,6,18,0.72)';
  ctx.fillRect(0, 0, W, H);
  drawTextSC('GAME OVER', 160, 84, '#ff5533', 3);
  drawTextSC('SCORE ' + String(game.score).padStart(6, '0'), 160, 116, '#ffffff', 2);
  if (stateT > 1.0) {
    if (qualifies(game.score)) {
      if (Math.sin(stateT * 5) > -0.3)
        drawTextSC('NEW HIGH SCORE! PRESS ENTER', 160, 148, '#ffd23e', 1);
    } else {
      drawTextSC('PRESS ENTER', 160, 148, '#8899cc', 1);
    }
  }
}

function renderEntry() {
  ctx.fillStyle = '#05060f';
  ctx.fillRect(0, 0, W, H);
  drawTextSC('NEW HIGH SCORE!', 160, 56, '#ffd23e', 2);
  drawTextSC(String(game.score).padStart(6, '0'), 160, 82, '#ffffff', 2);
  // slots
  for (let i = 0; i < 3; i++) {
    const x = 120 + i * 32;
    ctx.fillStyle = i === entryIdx ? '#59f2ff' : '#223';
    ctx.fillRect(x - 4, 110, 24, 30);
    ctx.fillStyle = '#05060f';
    ctx.fillRect(x - 3, 111, 22, 28);
    drawText(entryName[i], x + 2, 118, i === entryIdx ? '#ffffff' : '#8899cc', 2);
  }
  drawTextSC('UP/DOWN: LETTER   LEFT/RIGHT: MOVE', 160, 156, '#8899cc', 1);
  drawTextSC('ENTER: CONFIRM', 160, 170, '#556688', 1);
}

function renderScores() {
  ctx.fillStyle = '#05060f';
  ctx.fillRect(0, 0, W, H);
  drawTextSC('TOP 5 ABDUCTORS', 160, 40, '#59f2ff', 2);
  const hs = loadScores();
  if (!hs.length) drawTextSC('NO RECORDS YET', 160, 100, '#8899cc', 1);
  hs.forEach((h, i) => {
    const y = 76 + i * 16;
    const isNew = h.score === game.score;
    drawText(`${i + 1}.`, 70, y, '#ffd23e', 1);
    drawText(h.name, 88, y, isNew ? '#ffd23e' : '#ffffff', 1);
    drawText(String(h.score).padStart(6, '0'), 160, y, isNew ? '#ffd23e' : '#ffffff', 1);
  });
  if (Math.sin(stateT * 4) > -0.3)
    drawTextSC('PRESS ENTER', 160, 176, '#556688', 1);
}

function renderBoot() {
  ctx.fillStyle = '#02030a';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < bootIdx; i++) {
    drawText(BOOT_TEXT[i], 24, 28 + i * 14, i === 0 ? '#59f2ff' : '#33ff66', 1);
  }
  if (bootIdx >= BOOT_TEXT.length) {
    const p = clamp((stateT - 3.2) / 1.0, 0, 1);
    ctx.fillStyle = '#123'; ctx.fillRect(24, 190, 200, 8);
    ctx.fillStyle = '#33ff66'; ctx.fillRect(25, 191, Math.round(198 * p), 6);
    if (p >= 1 && Math.sin(stateT * 6) > 0) drawTextSC('PRESS ENTER', 160, 210, '#ffffff', 1);
  }
}

function render() {
  switch (state) {
    case STATE.BOOT: renderBoot(); break;
    case STATE.TITLE: drawBackground(1 / 60); drawTitle(); break;
    case STATE.PLAY: renderPlay(); break;
    case STATE.PAUSE: renderPause(); break;
    case STATE.OVER: renderOver(); break;
    case STATE.ENTRY: renderEntry(); break;
    case STATE.SCORES: renderScores(); break;
  }
}

// ---------------------------------------------------------------- main loop
let last = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  acc += Math.min((now - last) / 1000, 0.1);
  last = now;
  while (acc >= STEP) { update(STEP); acc -= STEP; }
  render();
}
requestAnimationFrame(frame);

// restore mute pref
try { AudioSys.muted = localStorage.getItem('abductum.muted') === '1'; } catch (e) {}

})();