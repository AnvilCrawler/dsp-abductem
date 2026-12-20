/* ABDUCTEM — terrain h(x), zones */
(function () {
  'use strict';
  const CHUNK = 512;
  // zone table
  const ZONES = [
    { id: 'PASTURE', w: 55 },
    { id: 'BARNYARD', w: 18 },
    { id: 'DIRT', w: 10 },
    { id: 'TREELINE', w: 8 },
    { id: 'OPEN', w: 9 },
  ];
  function groundY(x) {
    return 462
      + Math.sin(x * 0.0021) * 26
      + Math.sin(x * 0.0063 + 2.1) * 13
      + Math.sin(x * 0.017 + 0.7) * 5;
  }
  function chunkIndex(x) { return Math.floor(x / CHUNK); }
  function pickZone(rnd) {
    const total = ZONES.reduce((s, z) => s + z.w, 0);
    let r = rnd() * total;
    for (const z of ZONES) { r -= z.w; if (r <= 0) return z.id; }
    return 'PASTURE';
  }
  window.TERRAIN = { CHUNK, ZONES, groundY, chunkIndex, pickZone };
})();
