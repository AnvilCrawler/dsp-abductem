/* ABDUCTEM — farmer AI: sleep / wake / chase / aim / shoot / cool */
(function () {
  'use strict';
  const { clamp, dist } = U;
  const { groundY } = TERRAIN;

  const SHOUTS = [
    'GALDURN ALIENS! TRYIN\' TO EAT MA HEIFER! EAT THIS BUCKSHOT!',
    'YER GONNA PAY FO\' THAT COW, SPACE BEEF!',
    'WHEN I WAS YOUNG, ALIENS AIN\'T HAD THE DECAH!',
    'BEEP BEEP BEEP... BANG. THERE YA GO.',
    'MY GRANNY\'S COFFEE WAS STRONGER THAN YER BEAM!',
    'STOP WINKIN\' AT THE FLOCK, YOU CHROME DUMPLIN\'!',
    'I OWE THE BANK, AND YER OWIN\' ME A COO-W!',
    'SINCE 1962 I HAVEN\' MISSIN\' A SINGLE SPACER!',
  ];
  const IDLE_LINE = 'Hm. Must be wind.';

  function makeFarmer(house, ci) {
    return {
      chunk: ci, homeX: house.x + 20, houseId: house.id,
      x: house.x + 20, y: groundY(house.x),
      state: 'sleep', t: 0, dir: -1, animT: 0, frame: 0,
      aimT: 0, coolT: 0, pelletCount: 0,
      shout: null, shoutT: 0, walkedOut: false, muzzle: 0,
    };
  }

  function shout(f, text, dur) {
    f.shout = text; f.shoutT = dur || 2.6;
    AU.sfx('farmer_shout');
  }

  function update(dt) {
    const G = window.G, p = G.player;
    if (!p) { // clean pellets even pre-play
      updatePellets(dt); return;
    }
    for (const f of G.farmers) {
      f.t += dt; f.animT += dt;
      if (f.shoutT > 0) { f.shoutT -= dt; if (f.shoutT <= 0) f.shout = null; }
      if (f.muzzle > 0) f.muzzle -= dt;
      const dToP = dist(f.x, f.y, p.x, p.y);
      const onScreen = Math.abs(f.x - G.cam.x) < 620;

      switch (f.state) {
        case 'sleep':
          // wake if abduction nearby
          if (G.lastAbduct && G.time - G.lastAbduct.t < 0.25 && Math.abs(G.lastAbduct.x - f.homeX) < 900 && !p.powerDown) {
            f.state = 'wake'; f.t = 0;
            shout(f, SHOUTS[(Math.random() * SHOUTS.length) | 0], 3);
          } else if (dToP < 340 && !p.powerDown && Math.abs(p.y - f.y) < 300) {
            f.state = 'wake'; f.t = 0;
            shout(f, 'WHAT IN THE TARNATION—', 2);
          }
          break;
        case 'wake':
          if (f.t > 0.7) { f.state = 'chase'; f.t = 0; }
          break;
        case 'chase': {
          const targetX = clamp(p.x, f.homeX - 520, f.homeX + 520);
          const dir = Math.sign(targetX - f.x) || 1;
          if (Math.abs(targetX - f.x) > 12) {
            f.x += dir * 165 * dt;
            f.dir = dir;
            if (Math.random() < dt * 1.2) FX.dust(f.x - dir * 8, groundY(f.x), 2);
          }
          if (dToP < 640 && onScreen && Math.abs(p.y - groundY(p.x)) < 380 && p.hearts > 0 && !p.powerDown) {
            f.state = 'aim'; f.aimT = 0; f.t = 0;
          } else if (f.t > 14 && dToP > 800) {
            f.state = 'cooldown'; f.coolT = 0;
          }
          f.frame = (f.animT * 7 | 0) % 2;
          break;
        }
        case 'aim':
          f.aimT += dt;
          f.dir = p.x > f.x ? 1 : -1;
          if (f.aimT >= 0.5) { fire(f); f.state = 'cooldown'; f.coolT = 0; }
          f.frame = 1;
          break;
        case 'cooldown':
          f.coolT += dt;
          if (f.coolT > 0.9) {
            if (Math.random() < 0.5 && !f.shout && dToP < 700) shout(f, SHOUTS[(Math.random() * SHOUTS.length) | 0], 2.4);
            if (dToP > 760) { f.state = 'return'; }
            else { f.state = 'aim'; f.aimT = 0; }
          }
          f.frame = 0;
          break;
        case 'return': {
          const dir = Math.sign(f.homeX - f.x) || 1;
          if (Math.abs(f.homeX - f.x) < 14) {
            f.state = 'sleep'; f.walkedOut = false; f.frame = 0;
            if (Math.random() < 0.4) shout(f, IDLE_LINE, 1.8);
          } else {
            f.x += dir * 120 * dt; f.dir = dir;
            f.frame = (f.animT * 5 | 0) % 2;
          }
          break;
        }
      }
      f.y = groundY(f.x);
    }
    updatePellets(dt);
  }

  function fire(f) {
    const G = window.G, p = G.player;
    // fairness: visible-pellet cap per farmer, and total
    const mine = G.pellets.filter(b => b.owner === f).length;
    let n = 1 + ((Math.random() * 3) | 0);
    n = Math.min(n, 2 - mine, G.bulletsMax - G.pellets.length);
    if (n <= 0) return;
    AU.sfx('gunshot');
    f.muzzle = 0.08;
    // aim with slight lead (dodgeable)
    const gy = groundY(p.x);
    const tx = p.x + p.vx * 0.16, ty = p.y + p.vy * 0.16;
    for (let i = 0; i < n; i++) {
      const dx = tx - f.x, dy = ty - (f.y - 22);
      let a = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.14;
      const spd = 620;
      G.pellets.push({ x: f.x + f.dir * 16, y: f.y - 22, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, life: 1.4, owner: f });
    }
  }

  function updatePellets(dt) {
    const G = window.G, p = G.player;
    for (const b of G.pellets) {
      b.life -= dt;
      b.vy += 60 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y > groundY(b.x)) {
        b.life = 0;
        FX.dust(b.x, groundY(b.x), 3);
      }
      if (p && !p.powerDown && b.life > 0 && Math.abs(b.x - p.x) < 26 && Math.abs(b.y - p.y) < 14) {
        b.life = 0;
        FX.sparks(b.x, b.y, '#ffe14e', 6, 80);
        PLAYER.damage(1, 'pellet');
      }
    }
    U.compact(G.pellets, b => b.life > 0);
  }

  window.FARMER = { makeFarmer, update, SHOUTS };
})();
