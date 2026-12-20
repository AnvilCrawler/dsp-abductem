/* ABDUCTEM — renderer: sky, parallax, terrain, entities, beam, HUD, overlays */
(function () {
  'use strict';
  const { W, H, TAU, clamp, lerp } = U;
  const { CHUNK, groundY, chunkIndex } = TERRAIN;
  let canvas, ctx, SP, ANCH;
  let treeline = null;
  let skyGrad, glowMoon, glowHay, glowLantern, glowLift;
  const shakeR = () => Math.random();

  function init(cv) {
    canvas = cv; ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    SP = window.SP; ANCH = window.ANCHORS;
    treeline = makeTreeline();
    skyGrad = ctx.createLinearGradient(0, 0, 0, H);
    skyGrad.addColorStop(0, '#050510');
    skyGrad.addColorStop(0.55, '#0a0e2a');
    skyGrad.addColorStop(1, '#131a44');
    glowMoon = makeGlow(220, 'rgba(240,240,210,0.8)', 'glowMoon');
    glowHay = makeGlow(68, 'rgba(255,110,150,0.9)', 'glowHay');
    glowLantern = makeGlow(92, 'rgba(255,190,90,0.85)', 'glowLantern');
    glowLift = makeGlow(60, 'rgba(160,255,110,0.9)', 'glowLift');
    ANCH.glowMoon = [110, 110]; ANCH.glowHay = [34, 34];
    ANCH.glowLantern = [46, 46]; ANCH.glowLift = [30, 30];
  }

  function makeTreeline() {
    const c = document.createElement('canvas');
    c.width = 1200; c.height = 90;
    const g = c.getContext('2d');
    g.fillStyle = '#0c1226';
    const rnd = U.mulberry32(4242);
    for (let x = 0; x < 1200; x += 14) {
      const hgt = 28 + rnd() * 52;
      g.beginPath();
      g.moveTo(x - 8, 90);
      g.lineTo(x + 7, 90 - hgt);
      g.lineTo(x + 22, 90);
      g.fill();
    }
    return c;
  }

  function makeGlow(size, color, name) {
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    gr.addColorStop(0, color);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, size, size);
    c._name = name;
    return c;
  }

  // star layers (world-space tiled)
  const starLayers = [0, 1, 2].map(L => {
    const rnd = U.mulberry32(919 + L * 77);
    const n = 60 + L * 40;
    return { f: 0.1 + L * 0.1, size: 1 + (L === 2 ? 1 : 0), pts: Array.from({ length: n }, () => ({ x: rnd() * 2000, y: rnd() * 340, ph: rnd() * 6.28, sp: 0.5 + rnd() * 2 })) };
  });
  let shoot = null, shootT = 3 + Math.random() * 6;

  function draw(g) {
    const G = window.G;
    const cam = G.cam;
    const [shx, shy] = CAM.shakeOffset(shakeR);
    const T = G.time;

    // ---------- sky ----------
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, H);

    // stars (parallax tiled)
    for (const L of starLayers) {
      const ox = -(cam.x * L.f) % 2000, oy = -(cam.y * L.f * 0.4);
      for (const s of L.pts) {
        let x = (s.x + ox) % 2000; if (x < 0) x += 2000;
        if (x > W + 4) continue;
        const y = s.y + oy * 0.2 + 20;
        if (y < 0 || y > 380) continue;
        const a = 0.25 + 0.75 * Math.abs(Math.sin(T * s.sp + s.ph));
        ctx.fillStyle = `rgba(215,225,255,${a.toFixed(2)})`;
        ctx.fillRect(x | 0, y | 0, L.size, L.size);
      }
    }
    // shooting star
    shootT -= 1 / 60;
    if (!shoot && shootT <= 0) { shoot = { x: Math.random() * W, y: Math.random() * 120, vx: -420 - Math.random() * 260, vy: 130, life: 0.8 }; shootT = 5 + Math.random() * 9; }
    if (shoot) {
      shoot.life -= 1 / 60; shoot.x += shoot.vx / 60; shoot.y += shoot.vy / 60;
      if (shoot.life <= 0) shoot = null;
      else {
        ctx.strokeStyle = `rgba(255,255,255,${clamp(shoot.life * 1.6, 0, 1)})`;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(shoot.x, shoot.y); ctx.lineTo(shoot.x - shoot.vx * 0.09, shoot.y - shoot.vy * 0.09); ctx.stroke();
      }
    }

    // ---------- moon ----------
    const moonX = W - 150 - cam.x * 0.04, moonY = 86 - cam.y * 0.04;
    blit(ctx, glowMoon, moonX, moonY, 1, false, 0.25);
    blit(ctx, SP.moon, moonX, moonY, 2, 0, 0.95);

    // ---------- distant treeline parallax ----------
    if (treeline) {
      const f = 0.5;
      const yBase = 320 - cam.y * 0.3;
      let ox = -((cam.x * f) % 1200); if (ox > 0) ox -= 1200;
      for (let x = ox; x < W; x += 1200) ctx.drawImage(treeline, Math.round(x), Math.round(yBase - 90));
    }

    ctx.save();
    ctx.translate(Math.round(shx), Math.round(shy));

    // ---------- terrain ----------
    const ci0 = chunkIndex(cam.x - W / 2) - 1, ci1 = chunkIndex(cam.x + W / 2) + 1;
    const sxOf = wx => Math.round(wx - cam.x + W / 2);
    const syOf = wy => Math.round(wy - cam.y + H / 2);

    // per-column fill via 4px samples, colored by chunk zone
    const step = 4;
    const xs = [], ys = [];
    for (let sx = -step; sx <= W + step; sx += step) {
      const wx = cam.x - W / 2 + sx;
      xs.push(sx); ys.push(syOf(groundY(wx)));
    }
    for (let i = 0; i < xs.length - 1; i++) {
      const wx = cam.x - W / 2 + xs[i];
      const zone = (G.chunks.get(chunkIndex(wx)) || {}).zone;
      ctx.fillStyle = zone === 'DIRT' ? '#4a3a24' : '#16351f';
      ctx.fillRect(xs[i], ys[i], step + 1, H - ys[i]);
      // top edge band
      ctx.fillStyle = zone === 'DIRT' ? '#6b5334' : '#1f4d29';
      ctx.fillRect(xs[i], ys[i], step + 1, 5);
      ctx.fillStyle = zone === 'DIRT' ? '#7d6240' : '#2c6b38';
      ctx.fillRect(xs[i], ys[i], step + 1, 2);
      // moonlit rim
      ctx.fillStyle = 'rgba(150,220,160,0.25)';
      ctx.fillRect(xs[i], ys[i], step + 1, 1);
    }
    // dirt path stripes on DIRT chunks
    for (let ci = ci0; ci <= ci1; ci++) {
      const ch = G.chunks.get(ci);
      if (!ch || ch.zone !== 'DIRT') continue;
      ctx.fillStyle = 'rgba(120,95,60,0.5)';
      for (let x = Math.max(0, sxOf(ci * CHUNK)); x < Math.min(W, sxOf(ci * CHUNK + CHUNK)); x += 16) {
        const wx = cam.x - W / 2 + x;
        const gy = syOf(groundY(wx));
        ctx.fillRect(x, gy + 8, 8, 3);
      }
    }
    // dithered blend where a DIRT seam meets grass (kills the hard vertical edge)
    for (let ci = ci0; ci <= ci1; ci++) {
      const a = G.chunks.get(ci), b = G.chunks.get(ci + 1);
      if (!a || !b || a.zone === b.zone) continue;
      if ((a.zone === 'DIRT') !== (b.zone === 'DIRT')) {
        const bx = sxOf((ci + 1) * CHUNK);
        const dirtLeft = a.zone === 'DIRT';
        for (let k = 0; k < 24; k += 4) {
          for (let j = 0; j < 24; j += 4) {
            if (((k + j) >> 2) % 2 !== 0) continue;
            const wxL = cam.x - W / 2 + bx - k, wxR = cam.x - W / 2 + bx + j;
            const gyL = syOf(groundY(wxL)), gyR = syOf(groundY(wxR));
            ctx.fillStyle = dirtLeft ? '#2c6b38' : '#7d6240';   // right side's top color bleeding left
            ctx.fillRect(bx - k - 4, gyL + 2, 4, 4);
            ctx.fillStyle = dirtLeft ? '#6b5334' : '#1f4d29';   // left side's band color bleeding right
            ctx.fillRect(bx + j, gyR + 2, 4, 4);
          }
        }
      }
    }

    // ---------- collect drawables ----------
    const items = [];
    for (const d of G.decors) {
      const sx = sxOf(d.x);
      if (sx < -220 || sx > W + 220) continue;
      items.push({ y: d.y, d });
    }
    for (const a of G.animals) {
      if (a.gone) continue;
      const sx = sxOf(a.x);
      if (sx < -140 || sx > W + 140) continue;
      items.push({ y: a.y, a });
    }
    for (const f of G.farmers) {
      const sx = sxOf(f.x);
      if (sx < -140 || sx > W + 140) continue;
      items.push({ y: f.y, f });
    }
    items.sort((p, q) => p.y - q.y);

    for (const it of items) {
      if (it.d) drawDecor(it.d, sxOf, syOf);
      else if (it.a) drawAnimal(it.a, sxOf, syOf);
      else drawFarmer(it.f, sxOf, syOf);
    }

    // ---------- beam ----------
    const p = G.player;
    if (p && p.beamOn && !p.powerDown) drawBeam(p, sxOf, syOf, T);

    // ---------- pellets ----------
    for (const b of G.pellets) {
      const sx = sxOf(b.x), sy = syOf(b.y);
      ctx.fillStyle = 'rgba(255,225,120,0.4)';
      ctx.fillRect(sx - b.vx * 0.014 - 1, sy - b.vy * 0.014 - 1, 3, 3);
      ctx.fillStyle = '#ffe14e';
      ctx.fillRect(sx - 2, sy - 2, 4, 4);
    }

    // player ----------
    if (p) drawPlayer(p, sxOf, syOf, T);

    // ---------- crows ----------
    for (const c of G.crows.flock) {
      const sx = sxOf(c.x), sy = syOf(c.y);
      const fr = (c.flapT | 0) % 3;
      blitFlip(ctx, SP.crow[fr], sx, sy, 2, false, 1);
    }

    // ---------- particles ----------
    for (const pt of G.particles) {
      const a = 1 - pt.t / pt.life;
      if (pt.kind === 'ring') {
        ctx.strokeStyle = `rgba(255,225,78,${a})`;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(sxOf(pt.x), syOf(pt.y), (1 - a) * 70 + 6, 0, TAU); ctx.stroke();
      } else {
        ctx.globalAlpha = a;
        ctx.fillStyle = pt.color;
        const s = Math.max(1, Math.round(pt.size * a));
        ctx.fillRect(Math.round(sxOf(pt.x)), Math.round(syOf(pt.y)), s, s);
        ctx.globalAlpha = 1;
      }
    }

    // ---------- popups ----------
    for (const po of G.popups) {
      const blink = po.flash && (po.t * 12 | 0) % 2 === 0 && po.t < 0.8;
      const a = po.t > po.life - 0.4 ? (po.life - po.t) / 0.4 : 1;
      if (blink) continue;
      ctx.globalAlpha = clamp(a, 0, 1);
      UI.drawText(ctx, po.text, sxOf(po.x), syOf(po.y) - 10, Math.round(po.size / 7), po.color, 'center');
      ctx.globalAlpha = 1;
    }

    ctx.restore(); // shake

    // ---------- HUD ----------
    drawHUD(T);
  }

  /* ================= helpers ================= */
  function blit(g, img, cx, cy, scale, flip, alpha) {
    if (!img) return;
    const a = ANCH[img._name] || [img.width / 2, img.height];
    const w = img.width * scale, h = img.height * scale;
    g.save();
    if (alpha != null) g.globalAlpha = alpha;
    g.translate(Math.round(cx), Math.round(cy));
    if (flip) g.scale(-1, 1);
    g.drawImage(img, -a[0] * scale, -a[1] * scale, w, h);
    g.restore();
  }
  function blitFlip(g, img, cx, cy, scale, flip, alpha) { blit(g, img, cx, cy, scale, flip, alpha); }

  function sprFor(name, obj) {
    let s = SP[name];
    if (Array.isArray(s)) {
      const v = (obj && obj.variant) | 0;
      s = s[v % s.length];
    }
    return s;
  }

  function drawDecor(d, sxOf, syOf) {
    const sx = sxOf(d.x), sy = syOf(d.y);
    const G = window.G;
    switch (d.type) {
      case 'tuft': blit(ctx, SP.tuft, sx, sy, 2, false, 0.9); break;
      case 'flowers': blit(ctx, sprFor('flowers', d), sx, sy, 2); break;
      case 'rock': blit(ctx, SP.rock, sx, sy, 2); break;
      case 'bush': blit(ctx, SP.bush, sx, sy, 2); break;
      case 'fence': case 'fenceBroken': {
        const sp = SP[d.type];
        const span = d.span || 1;
        for (let i = 0; i < span; i++) blit(ctx, sp, sx + i * 80, sy, 2);
        break;
      }
      case 'hay': {
        const bob = d.heart ? Math.sin(G.time * 3 + d.x) * 1.5 : 0;
        blit(ctx, d.heart ? SP.hayHeart : SP.hay, sx, sy + bob, 2);
        if (d.heart) blit(ctx, glowHay, sx, sy - 14, 1, false, 0.25 + 0.15 * Math.sin(G.time * 5));
        break;
      }
      case 'scarecrow': blit(ctx, d.pumpkin ? SP.scarecrowPumpkin : SP.scarecrow, sx, sy, 2); break;
      case 'oak': blit(ctx, SP.oak, sx, sy, 2); break;
      case 'barn': blit(ctx, SP.barn, sx, sy, 2); break;
      case 'silo': blit(ctx, SP.silo, sx, sy, 2); break;
      case 'house': blit(ctx, sprFor('house', d), sx, sy, 2); break;
      case 'tractor': blit(ctx, sprFor('tractor', d), sx, sy, 2); break;
      case 'mailbox': {
        blit(ctx, SP.mailbox, sx, sy, 2);
        UI.drawText(ctx, String(d.num || 101), sx, sy - 26, 1, '#cfd6ea', 'center');
        break;
      }
      case 'lantern': {
        blit(ctx, glowLantern, sx, sy - 12, 1, false, 0.3 + 0.08 * Math.sin(G.time * 7 + d.x));
        blit(ctx, SP.lantern, sx, sy, 2);
        break;
      }
      case 'cropRow': {
        const sp = d.crop === 'wheat' ? SP.wheatRow : SP.cropRow;
        const span = d.span || 2;
        for (let i = 0; i < span; i++) blit(ctx, sp, sx + i * 24, sy, 2);
        break;
      }
      case 'wheelbarrow': blit(ctx, SP.wheelbarrow, sx, sy, 2); break;
      case 'mud': blit(ctx, SP.mud, sx, sy, 2); break;
      case 'firefly': {
        const fy = sy - d.fy - Math.sin(G.time * d.sp + d.ph) * 12;
        const fx = sx + Math.cos(G.time * d.sp * 0.7 + d.ph) * 18;
        const a = 0.3 + 0.7 * Math.abs(Math.sin(G.time * 2.4 + d.ph));
        ctx.fillStyle = `rgba(200,255,110,${a.toFixed(2)})`;
        ctx.fillRect(fx | 0, fy | 0, 2, 2);
        break;
      }
    }
  }

  function drawAnimal(a, sxOf, syOf) {
    const sx = sxOf(a.x), sy = syOf(a.y);
    const spr = SP[a.type];
    const frame = spr[Math.min(a.anim, spr.length - 1)];
    let flip = a.flip;
    ctx.save();
    if (a.lifting) {
      ctx.globalAlpha = 0.95;
      const wob = Math.sin(a.wob) * 0.15;
      ctx.translate(sx, sy);
      ctx.rotate(wob);
      ctx.translate(-sx, -sy);
      blit(ctx, glowLift, sx, sy, 1, false, 0.3);
      ctx.globalAlpha = 1;
    }
    blit(ctx, frame, sx, sy, 2, flip);
    ctx.restore();
  }

  function drawFarmer(f, sxOf, syOf) {
    if (f.state === 'sleep') return;
    const sx = sxOf(f.x), sy = syOf(f.y);
    const frame = f.frame === 1 ? SP.farmer[1] : SP.farmer[0];
    blit(ctx, frame, sx, sy, 2, f.dir < 0);
    if (f.muzzle > 0) {
      ctx.fillStyle = '#fff8c0';
      ctx.beginPath(); ctx.arc(sx + f.dir * 38, sy - 44, 6, 0, TAU); ctx.fill();
    }
    if (f.shout) drawBubble(f, sx, sy);
  }

  function drawBubble(f, sx, sy) {
    const text = f.shout;
    // wrap into lines of <= 26 chars
    const words = text.split(' ');
    const lines = [];
    let cur = '';
    for (const w2 of words) {
      if ((cur + ' ' + w2).trim().length > 26) { lines.push(cur.trim()); cur = w2; }
      else cur += ' ' + w2;
    }
    if (cur.trim()) lines.push(cur.trim());
    const s1 = 2, lh = 18;
    const bw = Math.max(...lines.map(l => UI.textWidth(l, s1))) + 16;
    const bh = lines.length * lh + 10;
    const bx = clamp(sx, bw / 2 + 6, W - bw / 2 - 6);
    const by = sy - 40 - bh;
    ctx.fillStyle = '#f4f0e6';
    ctx.fillRect(bx - bw / 2, by, bw, bh);
    ctx.strokeStyle = '#0e1028';
    ctx.lineWidth = 3;
    ctx.strokeRect(bx - bw / 2, by, bw, bh);
    // tail
    ctx.fillStyle = '#f4f0e6';
    ctx.beginPath();
    ctx.moveTo(sx - 6, by + bh); ctx.lineTo(sx + 10, by + bh); ctx.lineTo(sx + 2, by + bh + 10);
    ctx.closePath(); ctx.fill();
    for (let i = 0; i < lines.length; i++) UI.drawText(ctx, lines[i], bx, by + 7 + i * lh, s1, '#0e1028', 'center');
  }

  function drawBeam(p, sxOf, syOf, T) {
    const b = PLAYER.beamBase(p);
    const px = sxOf(p.x), py = syOf(p.y) + 10;
    const gy = syOf(b.gy);
    if (gy <= py) return;
    const flick = 0.75 + 0.25 * Math.sin(T * 30);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const gr = ctx.createLinearGradient(0, py, 0, gy);
    gr.addColorStop(0, `rgba(140,255,120,${0.35 * flick})`);
    gr.addColorStop(1, `rgba(140,255,120,${0.12 * flick})`);
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.moveTo(px - b.halfTop, py);
    ctx.lineTo(px + b.halfTop, py);
    ctx.lineTo(px + b.halfBot, gy);
    ctx.lineTo(px - b.halfBot, gy);
    ctx.closePath();
    ctx.fill();
    // rising dashes
    ctx.strokeStyle = `rgba(200,255,170,${0.35 * flick})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const t2 = ((T * 0.9 + i / 5) % 1);
      const yy = lerp(gy, py, t2);
      const half = lerp(b.halfBot, b.halfTop, t2) * 0.7;
      ctx.beginPath();
      ctx.moveTo(px - half, yy); ctx.lineTo(px + half, yy);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPlayer(p, sxOf, syOf, T) {
    const sx = sxOf(p.x), sy = syOf(p.y) + Math.sin(p.bob) * 2;
    const hit = p.invuln > 0 && (T * 14 | 0) % 2 === 0;
    ctx.save();
    if (p.spin) { ctx.translate(sx, sy); ctx.rotate(Math.sin(p.spin) * 0.5); ctx.translate(-sx, -sy); }
    if (p.blink > 0 && (T * 20 | 0) % 2 === 0) blit(ctx, SP.ufoHit, sx, sy, 2);
    else if (hit) blit(ctx, SP.ufoHit, sx, sy, 2, false, 0.6);
    else blit(ctx, SP.ufo, sx, sy, 2);
    ctx.restore();

    // lock reticle + progress ring
    if (p.lockTarget && !p.powerDown) {
      const a = p.lockTarget;
      const ax = sxOf(a.x), ay = syOf(a.y) - 8;
      const pulse = 1 + Math.sin(T * 8) * 0.1;
      blit(ctx, SP.reticle, ax, ay, 2 * pulse, false, 0.9);
      if (p.abductT > 0.05) {
        const need = { cow: 5, goat: 3, chicken: 2 }[a.type];
        const pr = clamp(p.abductT / need, 0, 1);
        ctx.strokeStyle = '#0e1028'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(ax, ay, 22, -Math.PI / 2, -Math.PI / 2 + TAU * pr); ctx.stroke();
        ctx.strokeStyle = '#ffe14e'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(ax, ay, 22, -Math.PI / 2, -Math.PI / 2 + TAU * pr); ctx.stroke();
      }
    }
  }

  /* ---------------- HUD ---------------- */
  function drawHUD(T) {
    const G = window.G, p = G.player;
    if (!p) return;
    // hearts (3 hearts x 3 pips)
    const hp = p.hearts;
    for (let he = 0; he < 3; he++) {
      const x0 = 16 + he * 34;
      // heart outline big
      const seg = Math.max(0, Math.min(3, hp - he * 3));
      drawHeart(x0, 14, seg);
    }
    // score 7-seg style top-right
    const scoreStr = String(G.score).padStart(7, '0');
    UI.drawText(ctx, scoreStr, W - 16, 12, 3, '#ffe14e', 'right');
    UI.drawText(ctx, 'SCORE', W - 16, 38, 1, '#8890a8', 'right');
    // mute
    UI.drawText(ctx, AU.isMuted() ? 'MUTE' : 'SND', W - 16, 52, 1, '#525a74', 'right');
    // murder warning
    if (G.crows.warn > 0 && (T * 6 | 0) % 2 === 0) {
      UI.drawText(ctx, '! MURDER INCOMING !', W / 2, 60, 3, '#ff5470', 'center');
    }
    // control hint first seconds
    if (G.time < 7 && G.state === 'play' && p.hearts > 0 && !p.powerDown) {
      ctx.globalAlpha = clamp(7 - G.time, 0, 1);
      UI.drawText(ctx, 'WASD/ARROWS: FLY   HOLD SPACE: BEAM   STILL + LOCK = ABDUCT', W / 2, H - 26, 1, '#8fa0c8', 'center');
      ctx.globalAlpha = 1;
    }
  }
  function drawHeart(x0, y0, seg) {
    // 12x11 heart built of 3 vertical-ish segments
    const pix = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x0 + x * 2, y0 + y * 2, w * 2, h * 2); };
    const on = '#ff5470', off = '#3a2030', edge = '#0e1028';
    // shape mask rows (width 11)
    const mask = [
      '0110110',
      '1111111',
      '1111111',
      '1111111',
      '0111110',
      '0011100',
      '0001000',
    ];
    for (let r = 0; r < mask.length; r++) {
      for (let c = 0; c < 7; c++) {
        if (mask[r][c] !== '1') continue;
        const segOf = c < 2 ? 0 : c < 5 ? 1 : 2;
        let col = seg > segOf ? on : off;
        if ((r === 0 && c === 0) || (r === 0 && c === 6) || (c === 3 && r === 6)) col = edge;
        pix(c, r, 1, 1, col);
      }
    }
  }

  /* ---------------- overlays ---------------- */
  function drawTitle(T) {
    ctx.fillStyle = 'rgba(5,5,16,0.55)';
    ctx.fillRect(0, 0, W, H);
    const bounce = Math.sin(T * 2) * 6;
    UI.drawText(ctx, 'ABDUCTEM', W / 2, 130 + bounce, 8, '#ffe14e', 'center');
    UI.drawText(ctx, 'ABDUCTEM', W / 2 - 3, 127 + bounce, 8, '#ff5470', 'center');
    UI.drawText(ctx, 'COW-SNATCHING SAUCER SIMULATOR', W / 2, 200, 2, '#8fd8ff', 'center');
    if ((T * 1.6 | 0) % 2 === 0)
      UI.drawText(ctx, 'WASD TO FLY  -  SPACE TO ABDUCT', W / 2, 300, 2, '#f4f0e6', 'center');
    UI.drawText(ctx, 'PRESS ANY KEY OR CLICK', W / 2, 340, 2, '#8890a8', 'center');
  }
  function drawPause(T) {
    ctx.fillStyle = 'rgba(5,5,16,0.6)';
    ctx.fillRect(0, 0, W, H);
    UI.drawText(ctx, 'PAUSED', W / 2, 220, 5, '#ffe14e', 'center');
    UI.drawText(ctx, 'P OR ESC TO RESUME', W / 2, 290, 2, '#f4f0e6', 'center');
  }
  function drawOver(T, hi) {
    const G = window.G;
    ctx.fillStyle = 'rgba(5,5,16,0.75)';
    ctx.fillRect(0, 0, W, H);
    UI.drawText(ctx, 'GAME OVER', W / 2, 60, 4, '#ff5470', 'center');
    UI.drawText(ctx, 'SCORE ' + G.score, W / 2, 120, 3, '#ffe14e', 'center');
    const m = Math.floor(G.gameOverAt / 60), s = Math.floor(G.gameOverAt % 60);
    UI.drawText(ctx, 'YOU ABDUCTED FOR ' + m + ':' + String(s).padStart(2, '0'), W / 2, 160, 2, '#8fd8ff', 'center');
    const tot = G.abducts.cow * 10000 + G.abducts.goat * 2500 + G.abducts.chicken * 500;
    UI.drawText(ctx, 'COWS ' + G.abducts.cow + '  GOATS ' + G.abducts.goat + '  CHICKENS ' + G.abducts.chicken + '  HAY ' + G.abducts.hay, W / 2, 190, 2, '#f4f0e6', 'center');
    const arr = (hi || UI.getHi()).slice(0, 8);
    UI.drawText(ctx, 'HIGH SCORES', W / 2, 236, 2, '#ffe14e', 'center');
    arr.forEach((h, i) => {
      const isNew = h.s === G.score && i === arr.findIndex(x => x.s === G.score);
      UI.drawText(ctx, (i + 1) + '. ' + String(h.s).padStart(7, '0') + '  ' + h.n + (isNew ? '  NEW!' : ''), W / 2, 266 + i * 24, 2, isNew ? '#7dff8a' : '#cfd6ea', 'center');
    });
    if ((T * 1.6 | 0) % 2 === 0)
      UI.drawText(ctx, 'PRESS ENTER TO PLAY AGAIN', W / 2, 480, 2, '#f4f0e6', 'center');
  }

  window.RENDER = { init, draw, drawTitle, drawPause, drawOver };
})();
