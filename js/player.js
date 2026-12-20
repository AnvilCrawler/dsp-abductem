/* ABDUCTEM — UFO player: 8-way flight, tractor beam, abduction */
(function () {
  'use strict';
  const { W, H, clamp } = U;
  const { groundY } = TERRAIN;

  const ACCEL = 900, DRAG = 2.2, VMAX = 460;
  const DUR = { cow: 5.0, goat: 3.0, chicken: 2.0 };
  const PTS = { cow: 10000, goat: 2500, chicken: 500, hay: 500 };

  const keys = { left: false, right: false, up: false, down: false, beam: false, tapBeam: false };
  window.testInput = { keys };

  function makePlayer() {
    return {
      x: 0, y: 260, vx: 0, vy: 0, w: 44, h: 26,
      hearts: 9, invuln: 0, blink: 0, powerDown: false, crashVy: 0, spin: 0, crashed: false,
      beamOn: false, lockTarget: null, abductT: 0, holdSfxT: 0, wooshT: 0,
      bob: Math.random() * 6.283,
    };
  }

  function beamBase(p) {
    // beam lands on terrain; base half-width scales with reach
    const gy = groundY(p.x);
    const reach = clamp(gy - p.y, 0, 400);
    const halfTop = 8 * 2, halfBot = 42 * 2 * clamp(0.35 + reach / 260, 0.35, 1);
    return { gy, halfTop, halfBot };
  }
  function inBeam(p, x) {
    if (!p.beamOn) return false;
    const b = beamBase(p);
    return Math.abs(x - p.x) < b.halfBot * 0.62 && Math.abs(groundY(x) - b.gy) < 140;
  }

  function still(p) { return Math.abs(p.vx) < 30 && Math.abs(p.vy) < 30; }

  function update(dt) {
    const G = window.G, p = G.player;
    if (!p) return;

    if (p.powerDown) { // game over crash
      p.crashVy += 700 * dt;
      p.y = Math.min(groundY(p.x) - 8, p.y + p.crashVy * dt);
      p.spin += dt * 9;
      p.x += p.vx * 0.2 * dt;
      p.vx *= 0.98;
      if (p.y >= groundY(p.x) - 9 && !p.crashed) {
        p.crashed = true;
        FX.explosion(p.x, p.y);
        AU.sfx('explosion');
        CAM.shake(12);
        G.over = true; G.gameOverAt = G.time;
        UI.onGameOver();
      }
      return;
    }

    // ----- movement -----
    let ax = 0, ay = 0;
    if (keys.left) ax -= 1;
    if (keys.right) ax += 1;
    if (keys.up) ay -= 1;
    if (keys.down) ay += 1;
    if (ax && ay) { ax *= 0.7071; ay *= 0.7071; }
    p.vx += ax * ACCEL * dt;
    p.vy += ay * ACCEL * dt;
    const dragK = Math.exp(-DRAG * dt);
    if (!ax) p.vx *= dragK;
    if (!ay) p.vy *= dragK;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > VMAX) { p.vx = p.vx / sp * VMAX; p.vy = p.vy / sp * VMAX; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.y = clamp(p.y, 60, 560);
    p.bob += dt * 2.4;
    if (p.invuln > 0) p.invuln -= dt;
    if (p.blink > 0) p.blink -= dt;

    // movement woosh
    p.wooshT -= dt;
    if (sp > 220 && p.wooshT <= 0) { AU.sfx('movement_woosh', clamp(sp / VMAX, 0, 1)); p.wooshT = 0.5; }

    // ----- beam -----
    const wantBeam = keys.beam;
    if (wantBeam && !p.beamOn) { p.beamOn = true; AU.sfx('beam_on'); }
    if (!wantBeam && p.beamOn) { p.beamOn = false; AU.sfx('beam_off'); }

    // find lock target: nearest abductable animal in beam
    let target = null, bestD = 1e9;
    if (p.beamOn) {
      for (const a of G.animals) {
        if (a.lifting || a.fall || a.gone) continue;
        if (inBeam(p, a.x)) {
          const d = Math.abs(a.x - p.x);
          if (d < bestD) { bestD = d; target = a; }
        }
      }
    }
    // heart hay tap
    if (keys.tapBeam) {
      keys.tapBeam = false;
      let tapped = null;
      for (const hy of G.hays) {
        if (hy.heart && !hy.gone && p.beamOn && inBeam(p, hy.x)) { tapped = hy; break; }
      }
      if (tapped) {
        WORLD.removeFromWorld(tapped);
        G.score += PTS.hay;
        G.abducts.hay++;
        heal(1);
        FX.sparkle(tapped.x, tapped.y - 14);
        FX.popup(tapped.x, tapped.y - 40, '+500 ♥', '#ff8ab0', 14);
        AU.sfx('hay_heal');
      }
    }

    // ----- abduction progress -----
    const liveTarget = G.animals.find(a => a.lifting);
    if (p.beamOn && wantBeam && still(p) && target && !liveTarget) {
      p.lockTarget = target;
      p.abductT += dt;
      p.holdSfxT -= dt;
      if (p.holdSfxT <= 0) { AU.sfx('beam_hold'); p.holdSfxT = 0.3; }
      if (Math.random() < dt * 14) FX.beamDust(target.x + (Math.random() - 0.5) * 40, target.y);
      const need = DUR[target.type];
      if (p.abductT >= need) beginLift(target);
    } else if (!liveTarget) {
      if (p.lockTarget && (p.abductT > 0.2) && (!wantBeam || !still(p) || !target)) {
        // was trying, lost it
      }
      p.lockTarget = target || null;
      p.abductT = Math.max(0, p.abductT - dt * 2.5);
    }
    // releasing beam or moving while lifting -> drop
    for (const a of G.animals) {
      if (!a.lifting) continue;
      if (!p.beamOn || !still(p)) dropAnimal(a);
    }
  }

  function beginLift(a) {
    const G = window.G, p = G.player;
    a.lifting = true; a.liftP = 0; a.liftFrom = a.y; a.liftX0 = a.x;
    p.lockTarget = null; p.abductT = 0;
    AU.sfx(a.type + '_abduct');
  }
  function dropAnimal(a) {
    a.lifting = false;
    a.fall = true; a.fallVy = -40;
    AU.sfx(a.type === 'cow' ? 'cow_idle' : a.type === 'goat' ? 'goat_idle' : 'chicken_idle');
  }

  // called by game loop: animate lifting/falling animals
  function updateAbduction(dt) {
    const G = window.G, p = G.player;
    for (const a of [...G.animals]) {
      if (a.lifting) {
        a.liftP = Math.min(1, a.liftP + dt / 0.7);
        const gy = groundY(a.x);
        a.y = U.lerp(a.liftFrom, p.y + 6, a.liftP * a.liftP * (3 - 2 * a.liftP));
        a.wob += dt * 10;
        a.x = a.liftX0 + Math.sin(a.wob) * 10 * (1 - a.liftP);
        if (a.liftP >= 1) completeAbduct(a);
      } else if (a.fall) {
        a.fallVy += 900 * dt;
        a.y += a.fallVy * dt;
        const gy = groundY(a.x);
        if (a.y >= gy) {
          a.y = gy; a.fall = false; a.fallVy = 0;
          FX.dust(a.x, a.y, 10);
          CAM.shake(2);
        }
      }
    }
  }

  function completeAbduct(a) {
    const G = window.G;
    WORLD.removeFromWorld(a);
    G.score += PTS[a.type];
    G.abducts[a.type]++;
    FX.popup(a.x, a.y - 30, '+' + PTS[a.type], '#ffe14e', 20, 1.6);
    FX.sparks(a.x, a.y, '#b8ff70', 14, 90);
    AU.sfx('points');
    G.player.blink = 0.35;
    CAM.shake(3);
    // farmer wake call handled in farmer.js via abduction events
    G.lastAbduct = { x: a.x, y: a.y, type: a.type, t: G.time };
  }

  function damage(n, cause) {
    const G = window.G, p = G.player;
    if (!p || p.invuln > 0 || p.powerDown) return;
    p.hearts = Math.max(0, p.hearts - n);
    G.hearts = p.hearts;
    p.invuln = cause === 'crow' ? 0.5 : 0.35;
    p.blink = 0.35;
    CAM.shake(cause === 'crow' ? 3 : 5);
    if (p.hearts <= 0) {
      p.powerDown = true; p.crashVy = -80; p.beamOn = false;
      AU.playMusic('none');
      AU.sfx('game_over');
    } else {
      AU.sfx(cause === 'crow' ? 'crow_caw' : 'ship_hit');
    }
  }
  function heal(n) {
    const G = window.G, p = G.player;
    p.hearts = Math.min(9, p.hearts + n);
    G.hearts = p.hearts;
  }

  window.PLAYER = { makePlayer, update, updateAbduction, beamBase, inBeam, damage, heal, still, PTS };
})();
