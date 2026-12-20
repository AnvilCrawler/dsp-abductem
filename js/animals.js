/* ABDUCTEM — animal AI (cow/goat/chicken) */
(function () {
  'use strict';
  const { clamp, dist } = U;
  const { groundY } = TERRAIN;

  const SOUNDS = { cow: 'cow_idle', goat: 'goat_idle', chicken: 'chicken_idle' };

  function update(dt) {
    const G = window.G, p = G.player;
    for (const a of G.animals) {
      if (a.lifting || a.fall || a.gone) continue;
      a.t -= dt;
      a.soundT -= dt;
      a.animT += dt;
      const near = Math.abs(a.x - G.cam.x) < 640;

      // chicken fear: farmer or pellets near
      if (a.type === 'chicken') {
        let scared = false, fx = a.x, bestD = 1e9;
        for (const f of G.farmers) if (f.state !== 'sleep') {
          const d = Math.abs(f.x - a.x);
          if (d < 200) scared = true;
          if (d < bestD) { bestD = d; fx = f.x; }
        }
        for (const b of G.pellets) if (Math.abs(b.x - a.x) < 120 && Math.abs(b.y - a.y) < 120) scared = true;
        if (scared && a.state !== 'flee') { a.state = 'flee'; a.t = 1 + Math.random(); a.dir = a.x < fx ? -1 : 1; }
      }

      if (a.t <= 0) {
        const r = Math.random();
        if (a.state === 'flee') { a.state = 'wander'; a.t = 1 + Math.random() * 3; }
        else if (r < 0.45) { a.state = 'wander'; a.t = 1.2 + Math.random() * 2.6; a.dir = Math.random() < 0.5 ? -1 : 1; }
        else if (r < 0.8) { a.state = 'idle'; a.t = 1 + Math.random() * 3; }
        else { a.state = 'munch'; a.t = 1.5 + Math.random() * 2; }
      }

      if (a.state === 'wander' || a.state === 'flee') {
        const spdMul = a.state === 'flee' ? 3.2 : 1;
        const spd = a.spd * 60 * spdMul * dt * 0.35;
        a.x += a.dir * spd;
        // stay near home chunk
        if (Math.abs(a.x - a.homeX) > 230) a.dir = Math.sign(a.homeX - a.x);
        a.flip = a.dir < 0;
        a.anim = (a.animT * (a.state === 'flee' ? 12 : 4) | 0) % 2;
      } else {
        a.anim = a.state === 'munch' ? 2 : 0;
      }

      a.y = groundY(a.x);

      // idle sounds (only when roughly on screen)
      if (near && a.soundT <= 0) {
        a.soundT = (a.type === 'chicken' ? 5 : 6) + Math.random() * 8;
        if (Math.random() < 0.75) AU.sfx(SOUNDS[a.type]);
      }
    }
  }

  window.ANIMALS = { update };
})();
