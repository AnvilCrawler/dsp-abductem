/* ABDUCTEM — particles, popups, dust, sparks */
(function () {
  'use strict';
  const G = () => window.G;

  function spawn(p) { G().particles.push(Object.assign({ t: 0, life: 0.6, size: 2, grav: 0, kind: 'dot' }, p)); }

  function dot(x, y, color, vx, vy, life, size, grav) {
    spawn({ kind: 'dot', x, y, color, vx: vx || 0, vy: vy || 0, life: life || 0.6, size: size || 2, grav: grav || 0 });
  }
  function dust(x, y, n) {
    for (let i = 0; i < (n || 8); i++)
      dot(x + (Math.random() - 0.5) * 24, y + (Math.random() - 0.5) * 6,
        Math.random() < 0.5 ? '#cbb98a' : '#a89468', (Math.random() - 0.5) * 40, -20 - Math.random() * 30, 0.5 + Math.random() * 0.4, 2 + Math.random() * 2, 30);
  }
  function sparks(x, y, color, n, spd) {
    for (let i = 0; i < (n || 10); i++) {
      const a = Math.random() * 6.283, s = (spd || 120) * (0.4 + Math.random() * 0.8);
      dot(x, y, color, Math.cos(a) * s, Math.sin(a) * s, 0.35 + Math.random() * 0.3, 2, 60);
    }
  }
  function explosion(x, y) {
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * 6.283, s = 60 + Math.random() * 220;
      const col = ['#ffe14e', '#ff8c2e', '#ff5470', '#c8ccd8'][i % 4];
      dot(x, y, col, Math.cos(a) * s, Math.sin(a) * s - 40, 0.5 + Math.random() * 0.7, 2 + Math.random() * 3, 160);
    }
    spawn({ kind: 'ring', x, y, life: 0.5, color: '#ffe14e' });
  }
  function poof(x, y) {
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * 6.283;
      dot(x, y, '#e8e0c0', Math.cos(a) * 50, Math.sin(a) * 50 - 20, 0.4 + Math.random() * 0.3, 2 + Math.random() * 2, 10);
    }
  }
  function sparkle(x, y) {
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * 6.283;
      dot(x, y, Math.random() < 0.5 ? '#ff8ab0' : '#ffe14e', Math.cos(a) * 40, Math.sin(a) * 40 - 40, 0.6, 2, -20);
    }
  }
  function beamDust(x, y) {
    dot(x, y, '#b8ff70', (Math.random() - 0.5) * 30, -40 - Math.random() * 30, 0.5, 2, -10);
  }

  function popup(x, y, text, color, size, life) {
    G().popups.push({ x, y, text, color: color || '#ffe14e', size: size || 18, t: 0, life: life || 1.4, flash: true });
  }

  function update(dt) {
    const g = G();
    for (const p of g.particles) {
      p.t += dt;
      p.x += (p.vx || 0) * dt;
      p.y += (p.vy || 0) * dt;
      p.vy = (p.vy || 0) + (p.grav || 0) * dt;
    }
    U.compact(g.particles, p => p.t < p.life);
    for (const p of g.popups) { p.t += dt; p.y -= 34 * dt; }
    U.compact(g.popups, p => p.t < p.life);
  }

  window.FX = { dot, dust, sparks, explosion, poof, sparkle, beamDust, popup, update, spawn };
})();
