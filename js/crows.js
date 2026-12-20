/* ABDUCTEM — crow murder: oak trigger, murmur chase, scarecrow safety */
(function () {
  'use strict';
  const { TAU, clamp, angLerp, dist } = U;
  const { groundY } = TERRAIN;

  function update(dt) {
    const G = window.G, p = G.player, C = G.crows;

    if (!C.active && p && !p.powerDown) {
      // trigger near oak crowns
      for (const d of G.decors) {
        if (d.type !== 'oak' || C.triggeredOaks[d.id]) continue;
        const crownX = d.x, crownY = d.y - 52;
        if (dist(p.x, p.y, crownX, crownY) < 220) {
          C.triggeredOaks[d.id] = 1;
          startMurder(d);
          break;
        }
      }
    }

    if (!C.active) return;
    C.time += dt;
    if (C.warn > 0) C.warn -= dt;

    // safe zone: on-screen scarecrow near the flock scatters the crows
    let safe = null;
    for (const d of G.decors) {
      if (d.type !== 'scarecrow' && d.type !== 'scarecrowPumpkin') continue;
      const sxp = d.x - G.cam.x, syp = d.y - 30 - G.cam.y;
      if (Math.abs(sxp) < 460 && Math.abs(syp) < 300 && dist(p.x, p.y, d.x, d.y) < 560) { safe = d; break; }
    }
    if (safe) scatter(safe);

    // escalation
    const esc = 1 + Math.floor(C.time / 25) * 0.1;
    const baseSpd = 150 * esc;

    for (const crow of C.flock) {
      crow.t += dt;
      if (crow.state === 'scatter') {
        crow.x += crow.svx * dt; crow.y += crow.svy * dt;
        continue;
      }

      // orbit slot around player
      const wantA = crow.slot + C.time * 0.6;
      const rr = crow.rad;
      const tx = p.x + Math.cos(wantA) * rr;
      const ty = Math.min(p.y + Math.sin(wantA) * rr * 0.6 + Math.sin(crow.t * crow.bob + crow.phase) * 14, groundY(tx) - 16);
      let a = Math.atan2(ty - crow.y, tx - crow.x);
      crow.a = angLerp(crow.a, a, clamp(dt * crow.turn, 0, 1));
      crow.x += Math.cos(crow.a) * crow.spd * esc * dt;
      crow.y += Math.sin(crow.a) * crow.spd * esc * dt;
      crow.flapT += dt * (8 + crow.spd / 40);
      // hit player
      crow.hitCd = Math.max(0, crow.hitCd - dt);
      if (crow.hitCd <= 0 && dist(crow.x, crow.y, p.x, p.y) < 20) {
        crow.hitCd = 1.2;
        PLAYER.damage(1, 'crow');
        FX.sparks(p.x, p.y, '#38304e', 6, 90);
      }
      // caws occasionally
      crow.cawT -= dt;
      if (crow.cawT <= 0) { crow.cawT = 2 + Math.random() * 4; AU.sfx('crow_caw'); }
    }
    U.compact(C.flock, c => c.state !== 'scatter' || (c.y > -80 && Math.abs(c.x - p.x) < 1400));
    if (C.flock.length === 0) endMurder();
  }

  function startMurder(oak) {
    const G = window.G, p = G.player;
    const n = 5 + ((Math.random() * 3) | 0);
    AU.sfx('crow_caw');
    setTimeout(() => window.AU && AU.sfx('crow_caw'), 250);
    for (let i = 0; i < n; i++) {
      G.crows.flock.push({
        x: oak.x + (Math.random() - 0.5) * 50, y: oak.y - 52 + (Math.random() - 0.5) * 30,
        a: Math.random() * TAU, spd: 130 + Math.random() * 60,
        slot: (i / n) * TAU, rad: 70 + Math.random() * 60,
        bob: 1 + Math.random(), phase: Math.random() * 6.28,
        turn: 1.6 + Math.random() * 1.2, flapT: Math.random() * 10, hitCd: 0.8, cawT: 1 + Math.random() * 3,
        state: 'murmur', t: Math.random() * 10,
      });
    }
    G.crows.active = true;
    G.crows.time = 0;
    G.crows.warn = 2.5;
    AU.playMusic('murder');
  }

  function scatter(safe) {
    const G = window.G, C = G.crows;
    if (C.scattered) return;
    C.scattered = 1;
    AU.sfx('scarecrow_puff');
    FX.poof(safe.x, safe.y - 40);
    for (const c of C.flock) {
      c.state = 'scatter';
      const a = Math.atan2(c.y - safe.y, c.x - safe.x);
      c.svx = Math.cos(a) * (260 + Math.random() * 100);
      c.svy = -180 - Math.random() * 140;
    }
    setTimeout(() => { if (window.G) endMurder(); }, 1200);
  }

  function endMurder() {
    const G = window.G;
    if (!G.crows.active) return;
    G.crows.active = false;
    G.crows.flock = [];
    G.crows.time = 0;
    G.crows.scattered = 0;
    if (G.player && !G.player.powerDown) AU.playMusic('farmside');
  }

  window.CROWS = { update, endMurder };
})();
