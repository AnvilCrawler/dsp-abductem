/* ABDUCTEM — headless validation harness (dev only)
   usage: node tools/shot.js  (from repo root or tools/)           */
'use strict';
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'tools', 'shots');
fs.mkdirSync(OUT, { recursive: true });
const URL = process.env.GAME_URL || 'http://127.0.0.1:8888/';
const shots = [];
const checks = [];
function check(name, ok, detail) {
  checks.push({ name, ok: !!ok, detail: detail == null ? '' : String(detail) });
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (detail != null ? '  [' + detail + ']' : ''));
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] });
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);

  // ---- landing ----
  await page.screenshot({ path: path.join(OUT, '01-landing.png') });
  shots.push('01-landing');
  const hasPlay = await page.locator('#playbtn').isVisible();
  check('landing shows play button', hasPlay);

  // ---- load flow ----
  await page.click('#playbtn');
  await page.waitForTimeout(400);
  const loadVisible = await page.locator('#loadscreen').isVisible();
  check('load screen appears', loadVisible);
  await page.waitForTimeout(1800);
  const stateAfterLoad = await page.evaluate(() => window.ABDUCTEM.state);
  check('reached title state', stateAfterLoad === 'title', stateAfterLoad);
  await page.screenshot({ path: path.join(OUT, '02-title.png') });
  shots.push('02-title');

  // ---- deterministic: newGame + fly around ----
  await page.evaluate(() => {
    window.ABDUCTEM.newGame();
    window.testInput.keys.right = true;
  });
  await page.evaluate(() => window.ABDUCTEM.stepFrames(180));
  let s = await page.evaluate(() => window.ABDUCTEM.stats());
  check('farmer spawned near origin', s.farmers >= 1, 'farmers=' + s.farmers);
  check('flying moves player +x', s.playerX > 100, 'x=' + s.playerX);
  check('game state is play', s.state === 'play', s.state);
  check('animals generated', s.animals > 0, 'n=' + s.animals);
  await page.screenshot({ path: path.join(OUT, '03-play.png') });
  shots.push('03-play');

  // ---- abduction: park over nearest animal, hold beam ----
  await page.evaluate(() => {
    const G = window.G;
    window.testInput.keys.right = false;
    // find nearest animal ahead
    let best = null, bd = 1e9;
    for (const a of G.animals) {
      if (a.lifting || a.fall || a.gone) continue;
      const d = Math.abs(a.x - G.player.x);
      if (d < bd) { bd = d; best = a; }
    }
    if (!best) return;
    G.player.x = best.x;
    G.player.y = window.TERRAIN.groundY(best.x) - 120;
    G.player.vx = 0; G.player.vy = 0;
    G.cam.x = best.x; G.cam.y = G.player.y - 40;
    window.testInput.keys.beam = true;
    window.__targetType = best.type;
  });
  // mid-abduction shot
  await page.evaluate(() => window.ABDUCTEM.stepFrames(150)); // 2.5s
  await page.screenshot({ path: path.join(OUT, '04-beam-lock.png') });
  shots.push('04-beam-lock');
  await page.evaluate(() => window.ABDUCTEM.stepFrames(240)); // +4s
  s = await page.evaluate(() => window.ABDUCTEM.stats());
  const abductions = s.abducts.cow + s.abducts.goat + s.abducts.chicken;
  check('abduction completed', abductions >= 1, JSON.stringify(s.abducts));
  check('score increased', s.score > 0, 'score=' + s.score);
  await page.screenshot({ path: path.join(OUT, '05-score-popup.png') });
  shots.push('05-score-popup');

  // ---- farmer: teleport to a farmer and get shot ----
  let fcount = 0;
  await page.evaluate(() => {
    const G = window.G;
    window.testInput.keys.beam = false;
    fcount = G.farmers.length;
    window.__fcount = fcount;
    G.farmers.forEach(f => { f.state = 'chase'; });
    // force one near player
    let f = G.farmers[0];
    if (f) {
      f.x = G.player.x + 200; f.y = window.TERRAIN.groundY(f.x);
      f.state = 'aim'; f.aimT = 0.4;
      G.cam.x = G.player.x; G.cam.y = G.player.y - 40;
      f.shout = 'GALDURN ALIENS! TRYIN TO EAT MA HEIFER!';
      f.shoutT = 5;
    }
  });
  const fc = await page.evaluate(() => window.__fcount);
  check('at least one farmer exists', fc >= 1, 'farmers=' + fc);
  let maxP = 0;
  for (let i = 0; i < 15; i++) {
    await page.evaluate(() => window.ABDUCTEM.stepFrames(6));
    const st = await page.evaluate(() => window.G.pellets.length);
    maxP = Math.max(maxP, st);
  }
  s = await page.evaluate(() => window.ABDUCTEM.stats());
  await page.screenshot({ path: path.join(OUT, '06-farmer-shoots.png') });
  shots.push('06-farmer-shoots');
  check('farmer fires pellets or shot player', maxP > 0 || s.hearts < 9, 'maxPellets=' + maxP + ' hearts=' + s.hearts);

  // ---- crow murder ----
  await page.evaluate(() => {
    const G = window.G;
    G.player.invuln = 0;
    G.hearts = 9; G.player.hearts = 9;
    // place player near an oak, away from scarecrows (else the safety zone scatters them)
    let oak = null;
    for (const d of G.decors) {
      if (d.type !== 'oak') continue;
      if (G.decors.some(s => (s.type === 'scarecrow' || s.type === 'scarecrowPumpkin') && Math.abs(s.x - d.x) < 700)) continue;
      oak = d; break;
    }
    if (!oak) {
      oak = { id: 999999, type: 'oak', x: G.player.x + 60, y: window.TERRAIN.groundY(G.player.x + 60), chunk: 0, gone: false };
      G.decors.push(oak);
    }
    G.player.x = oak.x;
    G.player.y = oak.y - 60;
    G.cam.x = oak.x; G.cam.y = G.player.y - 40;
    G.player.vx = 0; G.player.vy = 0;
    // hard-guarantee: no scarecrow safety zone near the test site
    G.decors = G.decors.filter(s => !((s.type === 'scarecrow' || s.type === 'scarecrowPumpkin') && Math.abs(s.x - oak.x) < 900));
  });
  await page.evaluate(() => window.ABDUCTEM.stepFrames(120));
  s = await page.evaluate(() => window.ABDUCTEM.stats());
  check('crow murder triggered', s.crows >= 5, 'crows=' + s.crows);
  await page.screenshot({ path: path.join(OUT, '07-crow-murder.png') });
  shots.push('07-crow-murder');


  // ---- hay heart heal ----
  await page.evaluate(() => {
    const G = window.G;
    window.CROWS.endMurder();
    G.player.hearts = 5; G.hearts = 5;
    // spawn a heart hay right under ship
    const hay = window.WORLD.makeAnimal ? null : null;
    const x = G.player.x;
    const d = { id: 999998, type: 'hay', x, y: window.TERRAIN.groundY(x), heart: true, chunk: G.player.chunkIdx || 0, gone: false };
    G.decors.push(d); G.hays.push(d);
    window.testInput.keys.beam = true;
    window.testInput.keys.tapBeam = true;
  });
  await page.evaluate(() => window.ABDUCTEM.stepFrames(5));
  s = await page.evaluate(() => window.ABDUCTEM.stats());
  check('heart hay heals + scores', s.hearts === 6 && s.abducts.hay === 1, 'hearts=' + s.hearts + ' hay=' + s.abducts.hay);
  await page.evaluate(() => { window.testInput.keys.beam = false; });

  // 7b. DIRT seam blend: park the player centered on a grass->dirt chunk boundary
  await page.evaluate(() => {
    const G = window.G;
    window.CROWS.endMurder();
    let bx = null;
    for (const [ci, ch] of G.chunks) {
      if (ch.zone === 'DIRT' && ci >= 1 && (G.chunks.get(ci - 1) || {}).zone !== 'DIRT') { bx = ci * 512; break; }
    }
    if (bx !== null) { G.player.x = bx; G.cam.x = bx; G.cam.y = G.player.y - 40; }
  });
  await page.evaluate(() => window.ABDUCTEM.stepFrames(30));
  await page.screenshot({ path: path.join(OUT, '07b-dirt-seam.png') });
  shots.push('07b-dirt-seam');

  // ---- game over ----
  await page.evaluate(() => {
    const G = window.G;
    G.player.invuln = 0;
    window.PLAYER.damage(9, 'pellet');
  });
  await page.evaluate(() => window.ABDUCTEM.stepFrames(240)); // crash + wait
  await page.waitForTimeout(1900); // real-time for the 1.4s setTimeout
  await page.evaluate(() => window.ABDUCTEM.stepFrames(10));
  s = await page.evaluate(() => window.ABDUCTEM.stats());
  check('game over reached', s.state === 'over' || s.over, 'state=' + s.state);
  await page.screenshot({ path: path.join(OUT, '08-game-over.png') });
  shots.push('08-game-over');

  // ---- pause visual ----
  await page.evaluate(() => { window.ABDUCTEM.newGame(); window.ABDUCTEM.stepFrames(60); window.ABDUCTEM.togglePause(); });
  await page.screenshot({ path: path.join(OUT, '09-pause.png') });
  shots.push('09-pause');

  const jsErrors = errors.filter(e => !/AudioContext|NotAllowedError/i.test(e));
  check('no JS errors', jsErrors.length === 0, jsErrors.slice(0, 3).join(' | '));

  const report = { url: URL, shots, checks, errors, pass: checks.every(c => c.ok) };
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
  console.log('\nREPORT: ' + (report.pass ? 'ALL PASS' : 'FAILURES') + ' — ' + path.join(OUT, 'report.json'));
  await browser.close();
  process.exit(report.pass ? 0 : 1);
})().catch(e => { console.error('HARNESS ERROR', e); process.exit(2); });
