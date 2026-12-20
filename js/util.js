/* ABDUCTEM — shared utils */
(function () {
  'use strict';
  const W = 960, H = 540;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const sign = Math.sign;
  const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
  function angLerp(a, b, t) { // shortest-arc ease
    let d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI;
    return a + d * t;
  }
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function compact(arr, keep) {
    let w = 0;
    for (let i = 0; i < arr.length; i++) {
      const e = arr[i];
      if (keep(e)) arr[w++] = e;
    }
    arr.length = w;
  }
  window.U = { W, H, TAU, clamp, lerp, sign, dist, angLerp, mulberry32, compact };
})();
