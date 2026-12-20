/* ABDUCTEM — camera follow + parallax + shake */
(function () {
  'use strict';
  const { W, H, clamp, lerp } = U;

  function update(dt) {
    const G = window.G, p = G.player, c = G.cam;
    const dz = 140;
    const dx = p.x - c.x, dy = (p.y - 40) - c.y;
    const tx = c.x + clamp(dx, -dz, dz) + (dx > dz ? dx - dz : dx < -dz ? dx + dz : 0);
    const ty = c.y + clamp(dy, -100, 100) + (dy > 100 ? (dy - 100) * 0.5 : dy < -100 ? (dy + 100) * 0.5 : 0);
    const ease = 1 - Math.exp(-3.2 * dt);
    c.x = lerp(c.x, tx, ease);
    c.y = lerp(c.y, clamp(ty, -80, 330), ease); // 330 keeps the ground line + hill life on screen
    c.shake = Math.max(0, c.shake - dt * 22);
  }
  function shake(amount) { G.cam.shake = Math.min(14, G.cam.shake + amount); }
  function sx(worldX) { return worldX - G.cam.x + W / 2; }
  function sy(worldY) { return worldY - G.cam.y + H / 2; }
  function shakeOffset(rnd) {
    const s = G.cam.shake;
    if (s <= 0) return [0, 0];
    return [(rnd() - 0.5) * s * 2, (rnd() - 0.5) * s * 2];
  }
  window.CAM = { update, shake, sx, sy, shakeOffset };
})();
