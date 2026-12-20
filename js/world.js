/* ABDUCTEM — world state, lazy chunk generation */
(function () {
  'use strict';
  const { mulberry32, clamp } = U;
  const { CHUNK, groundY, chunkIndex, pickZone } = TERRAIN;

  let nextId = 1;
  const uid = () => nextId++;

  // global game state (single mutable container shared by all modules)
  const G = {
    seed: 20261202,
    score: 0,
    time: 0,
    hearts: 9,
    abducts: { cow: 0, goat: 0, chicken: 0, hay: 0 },
    player: null,
    cam: { x: 0, y: 0, shake: 0 },
    animals: [],   // live refs from loaded chunks
    hays: [],
    decors: [],
    farmers: [],
    pellets: [],
    bulletsMax: 6,
    particles: [],
    popups: [],
    crows: { flock: [], active: false, warn: 0, time: 0, scattered: 0, triggeredOaks: {} },
    chunks: new Map(), // ci -> {zone, loaded, removed:Set}
    removed: new Map(), // ci -> Set of entity ids abducted (persists)
    farmerCount: 0,
    over: false,
    gameOverAt: 0,
  };
  window.G = G;

  function makeAnimal(type, x, rnd) {
    const spd = type === 'cow' ? 0.3 + rnd() * 0.3 : type === 'goat' ? 0.5 + rnd() * 0.4 : 0.45 + rnd() * 0.5;
    return {
      id: uid(), type, x, y: groundY(x), homeX: x,
      vx: 0, dir: rnd() < 0.5 ? -1 : 1,
      spd, state: 'wander', t: rnd() * 3, anim: 0, animT: 0,
      soundT: 4 + rnd() * 8, flip: false,
      lifting: false, liftP: 0, liftFrom: 0, fall: false, fallVy: 0, wob: rnd() * 6.28,
      gone: false,
    };
  }
  function makeDecor(type, x, opts) {
    return Object.assign({ id: uid(), type, x, y: groundY(x), w: 1, h: 1, seed: (x * 7) | 0 }, opts || {});
  }

  function genChunk(ci) {
    const rnd = mulberry32(((ci * 2654435761) ^ G.seed) >>> 0);
    const x0 = ci * CHUNK;
    // deterministic first-pass: zone
    const zoneR = mulberry32(((ci * 40503) ^ G.seed) >>> 0);
    const zone = pickZone(zoneR);
    const decors = [], animals = [], hays = [];
    let farmer = null;

    const inRange = (x, pad) => x > x0 + pad && x < x0 + CHUNK - pad;

    // ---------- zone structures ----------
    if (zone === 'BARNYARD') {
      const bx = x0 + 90 + rnd() * 120;
      decors.push(makeDecor('barn', bx));
      decors.push(makeDecor('silo', bx + 96));
      const hx = x0 + 320 + rnd() * 120;
      decors.push(makeDecor('house', hx, { variant: (rnd() * 4) | 0, farmerHere: true }));
      decors.push(makeDecor('tractor', x0 + 60 + rnd() * 40, { variant: (rnd() * 3) | 0 }));
      if (rnd() < 0.5) decors.push(makeDecor('mud', x0 + 40 + rnd() * 60));
      decors.push(makeDecor('lantern', bx - 46));
      decors.push(makeDecor('lantern', bx + 140));
      decors.push(makeDecor('fence', x0 + 10, { span: 2 }));
      decors.push(makeDecor('fence', x0 + 400, { span: 1 }));
      decors.push(makeDecor('mailbox', x0 + 486, { num: 100 + ((ci * 7) % 900) }));
      const nA = 2 + ((rnd() * 3) | 0);
      for (let i = 0; i < nA; i++) {
        const t = rnd(); const type = t < 0.4 ? 'cow' : t < 0.7 ? 'chicken' : 'goat';
        animals.push(makeAnimal(type, hx + 40 + rnd() * 90, rnd));
      }
      if (rnd() < 0.8) decors.push(makeDecor('hay', x0 + 200 + rnd() * 60, { heart: rnd() < 0.28 }));
    } else if (zone === 'TREELINE') {
      let tx = x0 + 30 + rnd() * 50;
      while (tx < x0 + CHUNK - 40) {
        decors.push(makeDecor('oak', tx));
        tx += 60 + rnd() * 90;
      }
      if (rnd() < 0.4) decors.push(makeDecor('bush', x0 + rnd() * CHUNK));
    } else if (zone === 'DIRT') {
      decors.push(makeDecor('fence', x0 + 20, { span: 2 }));
      if (rnd() < 0.45) decors.push(makeDecor('fenceBroken', x0 + 300, { span: 1 }));
      if (rnd() < 0.5) decors.push(makeDecor('scarecrow', x0 + 120 + rnd() * 240, { pumpkin: rnd() < 0.35 }));
      if (rnd() < 0.4) decors.push(makeDecor('rock', x0 + rnd() * CHUNK));
    } else if (zone === 'OPEN') {
      const nA = 4 + ((rnd() * 4) | 0);
      for (let i = 0; i < nA; i++) {
        const t = rnd(); const type = t < 0.4 ? 'cow' : t < 0.65 ? 'chicken' : 'goat';
        animals.push(makeAnimal(type, x0 + 40 + (i + rnd()) * ((CHUNK - 80) / nA), rnd));
      }
      if (rnd() < 0.6) decors.push(makeDecor('hay', x0 + 60 + rnd() * 380, { heart: rnd() < 0.28 }));
      if (rnd() < 0.3) decors.push(makeDecor('cropRow', x0 + 40 + rnd() * 300, { span: 2, crop: rnd() < 0.5 ? 'corn' : 'wheat' }));
    } else { // PASTURE
      const nA = (rnd() < 0.15) ? 0 : 1 + ((rnd() * 3) | 0);
      for (let i = 0; i < nA; i++) {
        const t = rnd(); const type = t < 0.45 ? 'cow' : t < 0.75 ? 'chicken' : 'goat';
        animals.push(makeAnimal(type, x0 + 50 + rnd() * (CHUNK - 100), rnd));
      }
      if (rnd() < 0.55) decors.push(makeDecor('hay', x0 + 40 + rnd() * 400, { heart: rnd() < 0.28 }));
      if (rnd() < 0.25) decors.push(makeDecor('oak', x0 + 60 + rnd() * 380));
      if (rnd() < 0.3) decors.push(makeDecor('fence', x0 + 20 + rnd() * 200, { span: 1 + ((rnd() * 2) | 0) }));
      if (rnd() < 0.2) decors.push(makeDecor('cropRow', x0 + 40 + rnd() * 300, { span: 2, crop: rnd() < 0.5 ? 'corn' : 'wheat' }));
      if (rnd() < 0.22) {
        const hx = x0 + 340 + rnd() * 100;
        decors.push(makeDecor('house', hx, { variant: (rnd() * 4) | 0, farmerHere: true }));
      }
      if (rnd() < 0.25) decors.push(makeDecor('scarecrow', x0 + 80 + rnd() * 340, { pumpkin: rnd() < 0.3 }));
      if (rnd() < 0.3) decors.push(makeDecor('bush', x0 + rnd() * CHUNK));
      if (rnd() < 0.15) decors.push(makeDecor('wheelbarrow', x0 + rnd() * CHUNK));
      if (rnd() < 0.12) decors.push(makeDecor('tractor', x0 + 40 + rnd() * 100, { variant: (rnd() * 3) | 0, stuck: true }));
    }

    // ---------- guaranteed decor every chunk ----------
    const nDecor = 6 + ((rnd() * 6) | 0);
    for (let i = 0; i < nDecor; i++) {
      const r = rnd(); const x = x0 + 10 + rnd() * (CHUNK - 20);
      if (r < 0.4) decors.push(makeDecor('tuft', x));
      else if (r < 0.65) decors.push(makeDecor('flowers', x, { variant: rnd() < 0.5 ? 0 : 1 }));
      else if (r < 0.8) decors.push(makeDecor('tuft', x));
      else decors.push(makeDecor('rock', x));
    }
    if (rnd() < 0.35) {
      const fx = x0 + rnd() * CHUNK;
      const n = 5 + ((rnd() * 5) | 0);
      for (let i = 0; i < n; i++) decors.push(makeDecor('firefly', fx + (rnd() - 0.5) * 140, { fy: 30 + rnd() * 70, ph: rnd() * 6.28, sp: 0.5 + rnd() }));
    }

    for (const d of decors) d.y = groundY(d.x);
    for (const a of animals) a.y = groundY(a.x);

    return { ci, zone, decors, animals, hays, farmer, rnd };
  }

  function ensureChunk(ci) {
    if (G.chunks.has(ci)) return G.chunks.get(ci);
    const chunk = genChunk(ci);
    G.chunks.set(ci, chunk);
    // apply persistent removals
    const rm = G.removed.get(ci);
    if (rm) {
      chunk.animals = chunk.animals.filter(a => !rm.has(a.id));
      chunk.decors = chunk.decors.filter(d => !rm.has(d.id));
    }
    for (const a of chunk.animals) { a.chunk = ci; G.animals.push(a); }
    for (const d of chunk.decors) { d.chunk = ci; G.decors.push(d); if (d.type === 'hay') G.hays.push(d); }
    // farmer spawn: house with farmerHere, deterministic per chunk
    const house = chunk.decors.find(d => d.type === 'house' && d.farmerHere);
    if (house && !chunk.farmerSpawning && !chunk.farmerDead && !(rm && rm.has('farmer:' + ci))) {
      if (G.farmerCount < 3) {
        chunk.farmerSpawning = true;
        G.farmerCount++;
        G.farmers.push(FARMER.makeFarmer(house, ci));
      }
    }
    return chunk;
  }

  function unloadFarChunks(cx) {
    for (const [ci, chunk] of G.chunks) {
      // farmer home chunks stay resident much longer so the farmer survives your detours
      const isHome = chunk.decors.some(d => d.type === 'house' && d.farmerHere) && !chunk.farmerDead;
      const keep = isHome ? 4600 : 2600;
      if (Math.abs(ci * CHUNK + CHUNK / 2 - cx) < keep) continue;
      const rm = G.removed.get(ci) || new Set();
      for (const a of chunk.animals) if (a.gone) rm.add(a.id);
      for (const d of chunk.decors) if (d.gone) rm.add(d.id);
      if (rm.size) G.removed.set(ci, rm);
      G.chunks.delete(ci);
      U.compact(G.animals, a => a.chunk !== ci || !a.gone);
      U.compact(G.decors, d => d.chunk !== ci || !d.gone);
      U.compact(G.hays, d => d.chunk !== ci || !d.gone);
      U.compact(G.farmers, f => {
        if (f.chunk === ci) {
          if (G.farmerCount > 0) G.farmerCount--;
          const existing = G.chunks.get(ci);
          if (existing) { existing.farmerDead = true; existing.farmerSpawning = false; }
          const rm2 = G.removed.get(ci) || new Set();
          for (const d of chunk.decors) if (d.gone) rm2.add(d.id);
          rm2.add('farmer:' + ci);
          G.removed.set(ci, rm2);
          return false;
        }
        return true;
      });
    }
  }

  function ensureAround(x) {
    const ci = chunkIndex(x);
    for (let i = ci - 3; i <= ci + 3; i++) ensureChunk(i);
    unloadFarChunks(x);
  }

  function removeFromWorld(ent) {
    ent.gone = true;
    const rm = G.removed.get(ent.chunk) || new Set();
    rm.add(ent.id);
    G.removed.set(ent.chunk, rm);
    G.animals = G.animals.filter(a => a !== ent);
    G.hays = G.hays.filter(h => h !== ent);
    G.decors = G.decors.filter(d => d !== ent);
  }
  window.WORLD = { ensureAround, removeFromWorld, makeAnimal, CHUNK };
})();
