/* ABDUCTEM — game shell: state machine, loop, input wiring */
(function () {
  'use strict';
  const { W, H } = U;

  let canvas, ctx, raf = 0, lastT = 0, acc = 0;
  const DT = 1 / 60;

  const AU = window.AU = window.makeAudio();

  function freshState() {
    const G = window.G;
    G.score = 0; G.time = 0; G.hearts = 9;
    G.abducts = { cow: 0, goat: 0, chicken: 0, hay: 0 };
    G.animals = []; G.hays = []; G.decors = []; G.farmers = []; G.pellets = [];
    G.particles = []; G.popups = [];
    G.crows = { flock: [], active: false, warn: 0, time: 0, scattered: 0, triggeredOaks: {} };
    G.chunks = new Map(); G.removed = new Map();
    G.farmerCount = 0;
    G.over = false; G.gameOverAt = 0; G.lastAbduct = null;
    G.player = PLAYER.makePlayer();
    G.cam = { x: 0, y: 180, shake: 0 };
    G.state = 'title';
    return G;
  }

  function step(dt) {
    const G = window.G;
    G.time += dt;
    WORLD.ensureAround(G.player.x);
    CAM.update(dt);
    PLAYER.update(dt);
    PLAYER.updateAbduction(dt);
    ANIMALS.update(dt);
    FARMER.update(dt);
    CROWS.update(dt);
    FX.update(dt);
  }

  function tick(dt) {
    const G = window.G;
    if (G.state === 'play') step(dt);
    else if (G.state === 'title' || G.state === 'over' || G.state === 'boot') { G.time += dt; FX.update(dt); }
  }

  function frame(ts) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (ts - lastT) / 1000 || DT);
    lastT = ts;
    const G = window.G;
    acc += dt;
    let n = 0;
    while (acc >= DT && n < 4) { tick(DT); acc -= DT; n++; }
    RENDER.draw(G);
    if (G.state === 'title') RENDER.drawTitle(G.time);
    else if (G.state === 'pause') RENDER.drawPause(G.time);
    else if (G.state === 'over') RENDER.drawOver(G.time, G._hi);
  }

  /* ---------------- transitions ---------------- */
  function beginTitle() {
    const G = window.G;
    G.state = 'title';
    AU.playMusic('title');
    startInput();
  }
  function toPlay() {
    const G = window.G;
    if (G.state === 'play') return;
    freshState();
    G.state = 'play';
    G.time = 0;
    AU.playMusic('farmside');
  }
  function newGame() {
    freshState();
    window.G.state = 'play';
    window.G.time = 0;
  }
  function onGameOverHi(hi) {
    const G = window.G;
    if (G.state !== 'over' && G.state !== 'play') return; // restarted already
    G._hi = hi;
    G.state = 'over';
  }
  function togglePause() {
    const G = window.G;
    if (G.state === 'play') G.state = 'pause';
    else if (G.state === 'pause') G.state = 'play';
  }

  /* ---------------- input ---------------- */
  const K = window.testInput.keys;
  let started = false;
  function firstGesture() {
    if (started) return;
    started = true;
    AU.initAudio();
  }
  function activityPress(code) {
    const G = window.G;
    if (G.state === 'title') toPlay();
    else if (G.state === 'over' && (code === 'Enter' || code === 'click')) toPlay();
  }

  function keyMap(e, down) {
    switch (e.code) {
      case 'KeyA': case 'ArrowLeft': K.left = down; break;
      case 'KeyD': case 'ArrowRight': K.right = down; break;
      case 'KeyW': case 'ArrowUp': K.up = down; break;
      case 'KeyS': case 'ArrowDown': K.down = down; break;
      case 'Space':
        if (down && !K.beam) K.tapBeam = true;
        K.beam = down; break;
      case 'KeyM':
        if (down) { AU.toggleMute(); } break;
      case 'KeyP': case 'Escape':
        if (down) togglePause(); break;
      case 'Enter':
        if (down && window.G.state === 'over') activityPress('Enter');
        return false;
    }
    return true;
  }
  let inputOn = false;
  function startInput() {
    if (inputOn) return;
    inputOn = true;
    window.addEventListener('keydown', (e) => {
      firstGesture();
      if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
      if (!keyMap(e, true)) return;
      activityPress(e.code);
    });
    window.addEventListener('keyup', (e) => keyMap(e, false));
    canvas.addEventListener('mousedown', () => { firstGesture(); activityPress('click'); });
  }

  /* ---------------- boot ---------------- */
  function boot(cv) {
    canvas = cv; ctx = cv.getContext('2d');
    window.SP = window.makeSprites();
    RENDER.init(cv);
    freshState();
    window.G.state = 'boot';
    // world visible behind title
    WORLD.ensureAround(0);
    lastT = performance.now();
    raf = requestAnimationFrame(frame);
    UI.initLanding();
  }

  // deterministic frame stepping for tests
  function stepFrames(n) {
    const G = window.G;
    const wasState = G.state;
    for (let i = 0; i < n; i++) {
      if (G.state === 'boot') G.state = 'title';
      tick(DT);
    }
    RENDER.draw(G);
    if (G.state === 'title') RENDER.drawTitle(G.time);
    else if (G.state === 'over') RENDER.drawOver(G.time, G._hi);
    return G.state;
  }

  window.ABDUCTEM = {
    boot, newGame, beginTitle, toPlay, stepFrames, stats,
    get state() { return window.G.state; },
    togglePause,
    onGameOverHi,
  };
  function stats() {
    const G = window.G;
    return {
      state: G.state, score: G.score, hearts: G.player ? G.player.hearts : 0,
      time: Math.round(G.time * 10) / 10,
      abducts: Object.assign({}, G.abducts),
      animals: G.animals.length, farmers: G.farmers.length, pellets: G.pellets.length,
      crows: G.crows.flock.length, particles: G.particles.length,
      playerX: Math.round(G.player ? G.player.x : 0), playerY: Math.round(G.player ? G.player.y : 0),
      over: G.over,
    };
  }
})();
