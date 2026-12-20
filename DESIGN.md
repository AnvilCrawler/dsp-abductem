# ABDUCTUM — Design Document

A retro 8-bit arcade game: pilot an alien UFO over a night-time farm, abduct cows,
sheep, chickens, farmers and objects with a tractor beam while dodging angry
farmers and military defenses.

## 1. Tech Stack

- **Server:** Node.js, zero dependencies (`server.js`), serves static files on
  `0.0.0.0:8888`.
- **Game:** Pure JavaScript + HTML5 Canvas. Single file `game.js` + `index.html`.
- **Aesthetic:** internal resolution **320×240** (classic 4:3), integer-scaled to
  the window, `image-rendering: pixelated`, `imageSmoothingEnabled = false`,
  CSS CRT scanline overlay + subtle vignette. All sprites are hand-authored
  pixel-string maps rendered to offscreen canvases at boot. Hand-rolled 5×7
  pixel font for all text.
- **Audio:** Procedural WebAudio — no assets. Square/triangle pulse oscillators,
  noise for percussion/explosions. Small step-sequencer chiptune engine
  (lead + bass + drums), one track per state, plus an SFX bank
  (beam hum w/ LFO, abduction pop, explosion, UI blips, wave fanfare).
  M toggles mute (persisted in localStorage).

## 2. Game States (machine)

```
BOOT -> TITLE -> PLAY <-> PAUSE
              ^        |
              |        v
              +--- GAMEOVER (initials entry) -> SCORES board -> TITLE
```

- **BOOT:** fake BIOS/ROM loading screen, memory-check style progress, then title.
- **TITLE:** big logo, attract mode (AI-driven UFO demo + scenery), "PRESS ENTER",
  blinking high-score teaser.
- **PLAY:** core loop. WAVE banner between waves.
- **PAUSE:** P/Escape, dims screen, shows PAUSED.
- **GAMEOVER:** if top-5 score → 3-letter initials entry (arcade up/down/left/right
  + enter), then persisted SCORES table (localStorage `abductum.scores.v1`).

## 3. Core Gameplay

- **UFO:** 8-way movement over the farm; constrained to upper 2/3 of screen.
  Tilt/animation frames, blinking hull lights.
- **Tractor beam:** hold SPACE (or J / Z). Trapezoid animated cyan beam from UFO
  to ground. Targets caught in the beam are lifted (heavier objects lift slower),
  spin, and score when they reach the hold. Beam drains nothing but forces
  positioning; can't fire while reloading? — no: beam is free, risk is exposure.
- **Targets (points):** chicken 50, sheep 75, cow 100, farmer 150, hay bale 25,
  GOLDEN COW 500 (rare, fast, flees). Walking/wandering AI on the ground;
  chickens & farmers flee from the beam cone.
- **Combo:** abducts within 4s chain a ×2/×3/×4 multiplier (up to ×4), shown in HUD.
- **Defenses:**
  - Farmers throw pitchforks (arcs) when you hover low near them.
  - Military jeeps/trucks drive the roads and fire upward bullets (wave ≥ 2).
  - Missile pods / SAM sites appear from wave 3, firing homing-ish missiles.
- **Death:** hit → explosion, lose a life, respawn invulnerable (blinking).
  3 lives; extra life at 10,000 and every 20,000.
- **Waves:** each wave has an abduction quota (e.g. 6 + 2·wave). Met quota →
  banner "WAVE n", defenses get faster/more numerous, new unit types unlock.
  Missions escalate indefinitely.

## 4. Scoring & Persistence

- Score per target × combo multiplier. Floating score popups.
- Top-5 high scores with 3-letter initials in localStorage.

## 5. Controls

| Action | Keys |
|---|---|
| Move | Arrows / WASD |
| Tractor beam (hold) | Space / J / Z |
| Start / confirm | Enter (or Space on menus) |
| Pause | P / Esc |
| Mute | M |

## 6. Visual Layers (parallax, back → front)

1. Night gradient sky + stars (2 speeds) + moon w/ craters.
2. Far mountains silhouette (slow scroll).
3. Tree line (medium).
4. Farm belt: barn, silo, fence, crop rows (fast scroll), road with jeeps.
5. Gameplay layer: UFO, beam, targets, projectiles, particles.
6. FX: explosions, abduction sparkles, floating text.
7. CSS overlay: scanlines + vignette + slight phosphor glow.

## 7. Milestones / Log

- [x] M0: Research & plan (this doc).
- [x] M1: Scaffold — folder, server.js (zero-dep, 0.0.0.0:8888), index.html, canvas boot.
- [x] M2: Engine — state machine BOOT→TITLE→PLAY↔PAUSE→OVER→ENTRY→SCORES, edge-triggered input (tapQ), 5×7 pixel font, sprite maps, parallax tiles.
- [x] M3: Gameplay — 8-way UFO, tractor beam hold, targets (chicken 50/sheep 75/cow 100/farmer 150/hay 25/GOLD COW 500), combo ×2–×4, defenses (pitchfork arcs, trucks wave≥2, SAM wave≥3), 3 lives + extra life at 10k/20k, wave quotas.
- [x] M4: Audio — chiptune sequencer (title/play tracks), SFX bank (beam hum w/ LFO, abduction pop, explosion, blips, fanfare), M mute persisted.
- [x] M5: Suite — boot/title/pause/game-over/initials entry/high scores (localStorage abductum.scores.v1, top-5, 3-letter).
- [x] M6: Serve + headless Playwright playtest of every state; bug fixes applied (boot auto-advance, edge-triggered input, transition guards, tapQ cleared at every state transition, ENTRY commit gate stateT>0.4, two-tap entry pipeline). Playtest now exits 0 — ALL CHECKS PASSED.
- [x] M7: Polish pass; final review — 13 state screenshots captured in ./shots/, persistence verified (4242 in table).