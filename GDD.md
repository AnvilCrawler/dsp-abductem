# ABDUCTEM — Game Design Document

**Working title:** ABDUCTEM (working dir `dsp-abductem`).
**Genre:** Retro 16-bit top-down/side hybrid "abduction scroller" — free 2D
movement, NOT scroll-locked.
**Engine:** Pure vanilla JS + Canvas 2D + WebAudio (no framework deps).
Node-only static file server.
**Target:** Web, published on `0.0.0.0:8888`.
**Audience:** Tens of thousands of YouTube viewers of a model-review video.
Tone = hilarious, charming, high-energy retro.

## 1. PILLAR GOALS
1. **Silly & fun:** funny farmer lines, wobbling cows, crows, goofy SFX, big colorful 16-bit palette at night.
2. **Skill:** precise 8-way vector flight, beam anchoring, risk/reward of staying still while farmer fires.
3. **Flow:** endless world, no levels — pure high score. World extends in all four directions; content spawns dynamically ahead of the player.
4. **Polish:** landing page, load screen, high scores (localStorage), HUD, particles, parallax starfield, moonlight, screen shake, flashing score popups.

## 2. WORLD & CAMERA
- Top-down ground plane. Ground height `h(x)` from layered sine waves (rolling hills) — animals/farmer stand ON the hill line.
- World extends to ±∞ (lazy chunked generation, 512px chunks, kept map of generated items).
- Camera: smooth follow w/ soft deadzone (~±140px), eased Y (sky vs ground).
- Parallax: 3 star layers + moon (0.1–0.3), distant treeline silhouettes (0.5), ground (1.0).

## 3. ZONES (per 512px chunk)
| Zone | Ground | Entities | Share |
|---|---|---|---|
| PASTURE | rolling grass | animals, hay, fences, scarecrow, sparse oak | ~55% |
| BARNYARD | grass + dirt | barn, silo, house, tractor, fence, animals | ~18% |
| DIRT TRAIL | dirt path | no animals; road, fences, maybe scarecrow | ~10% |
| TREE LINE | forest edge | oak trees (crow trigger), no animals, NO farmer | ~8% |
| OPEN FIELD | big open | many animals, no barn clutter | ~9% |

Guarantees: decor everywhere; oaks only in TREE LINE (+ sparse PASTURE); farmer
never in TREE LINE / DIRT TRAIL; some chunks animal-free. DIRT↔grass seams are
dither-blended, never hard walls.

## 4. ENTITIES
### Player (UFO)
8-way normalized accel ~900 px/s², drag ~2.2/s, vmax ~460 px/s; y clamped
60..560; drift-to-stop hover. Beam = trapezoid from belly (±8px) to ±42px at
groundY; hovering (speed < threshold) arms it; target-in-base ⇒ reticle lock.

### Abduction
HOLD SPACE while locked → progress ring. Cow 5.0s/10k, Goat 3.0s/2.5k,
Chicken 2.0s/500. Release or move (>30px/s) → cancel: drop anim, dust puff,
silly vocal. Heart hay bales (~28%): SPACE TAP → instant lift, +1 pip, +500.
Non-heart hay: beam passes through. Complete → spiral into ship, blink, gold
"+10000" popup.

### Farmer
SLEEP (in house; wakes on abduction within ~900px of home) → CHASE (runs the
hills toward player ground pos) → SHOOT (0.5s aim, 1–3 pellet spread, 0.9s
cd) → COOL (shout line, reposition). ≤3 farmers. Pellet 620px/s, gravity
60px/s², 1.4s lifetime; hit = −1 pip, shake, clank, 0.35s invuln.
Fairness: won't shoot beyond 640px, ≤2 visible pellets, aim leads slightly.
Shout lines (comic bubbles): "GALDURN ALIENS! TRYIN' TO EAT MA HEIFER! EAT
THIS BUCKSHOT!" / "YER GONNA PAY FO' THAT COW, SPACE BEEF!" / "WHEN I WAS
YOUNG, ALIENS AIN'T HAD THE DECAH!" / "BEEP BEEP BEEP... BANG. THERE YA GO." /
"MY GRANNY'S COFFEE WAS STRONGER THAN YER BEAM!" / "STOP WINKIN' AT THE FLOCK,
YOU CHROME DUMPLIN'!" / "I OWE THE BANK, AND YER OWIN' ME A COO-W!" / "SINCE
1962 I HAVEN' MISSIN' A SINGLE SPACER!" / (idle) "Hm. Must be wind."

### Crows (murder)
Trigger: player within 220px of an oak → caw, 5–7 crows burst from the crown,
MURDER music. Orbit player at 70–130px with sine bob, capped turn rate
(escapable); touch = −1 pip + 0.5s per-crow cooldown. Safe zones: a scarecrow
near screen center + within 560px scatters them once (poof, never re-scatters
per murder). >25s on the murder: +10% speed per 25s step.

### Animals
Cow (slow meander, munch anim, moos 6–14s), goat (quicker, bleats, headbutts),
chicken (pecks, panics near farmer/pellets). All ride the hill line, flip on
turn, 2-frame walk + idle.

### Decor
Barns + silos, houses w/ chimney smoke, tractors (incl. stuck-in-mud), fences
(some broken), round hay bales (heart variant glows), scarecrows (pumpkin-hat
variant), oaks, crop rows, flowers, rocks, mailbox, lanterns w/ warm glow,
fireflies, mud puddles, full moon w/ craters + halo, star twinkle, shooting
stars.

## 5. HEALTH
3 hearts × 3 pips = 9. Pellet −1, crow −1, heart hay +1. At 0: power-down,
spin, drop, explosion → game over ("abducted for M:SS" + high scores).

## 6. SCORING & META
Flashing gold "+N" popups w/ SFX. localStorage `abductem.hi` top-10, top-8
shown on landing/game over. HUD: hearts left, 7-seg score right, lock reticle,
"MURDER INCOMING!" flash, mute icon.

## 7. CONTROLS
WASD/arrows fly · SPACE hold beam · SPACE tap heart hay · M mute · ESC/P pause.

## 8. AUDIO (all synthesized, no downloads)
Music: triangle lead (pentatonic farm jingle), square arp, lowpassed saw bass,
noise hat, triangle kick + sine sub. Tracks: Title / Farmside / Murder
(faster, minor), crossfaded on state. ~105 BPM.
SFX: gunshot, cow/goat/chicken idle+abduct, human_cursing, beam on/off/hold,
movement_woosh (velocity-linked), hay_heal, crow_caw, ship_hit, points,
game_over, ui_click, scarecrow_puff, farmer_shout, explosion. Master gain +
mute; AudioContext resumes on first gesture.

## 9. STRUCTURE
See README.md for the file map. Contracts: `window.SP` sprite canvases
(deterministic), `window.AU = {initAudio, playMusic, sfx, toggleMute, isMuted}`,
`window.ABDUCTEM = {newGame, state, stats, stepFrames}` for tooling.

## 10. LOAD / TITLE FLOW
Landing (starfield canvas, big logo, top-3 hi-scores, controls, INSERT COIN) →
fake 1.2s load bar w/ silly tips ("Tip: The farmer is legally required to yell
at you.") → title sting → press any key → PLAY.

## 11. VALIDATION
`node --check` every file; headless Playwright harness (`tools/shot.js`) drives
each scenario, asserts on `ABDUCTEM.stats()`, screenshots all states; screenshots
reviewed by vision model and iterated.

---

## PROGRESS LOG
- 2026-12-02 — Engine complete: all 14 js/ modules + index.html + styles.css + server.js (bind 0.0.0.0:8888, live). Procedural sprites (SP) and full WebAudio engine (AU: 3 tracks, 21 SFX, mute) verified headless — zero page errors.
- 2026-12-02 — QA harness `tools/shot.js` (Playwright, chromium headless shell): 12 scripted checks ALL PASS — boot, title, animal generation, beam abduction (chicken +500 popup), farmer gunfire (pellet cap 2, damage), crow murder trigger (5–7 birds), heart-hay heal, game over, no JS errors.
- 2026-12-02 — Vision-model art review: scene judged "cohesive retro, not broken". Fixes shipped from review: dither-blended DIRT/grass seams (was hard vertical wall); camera Y clamp widened (ground band was clipping off-screen); crow flocking bug (scatter returned early every frame → frozen flock) rewritten; scatter now fires once per murder with proper cleanup.
- 2026-12-02 — Balance knobs: farmer fair range 640px / 2-pellet cap; crow touch cooldown 0.5s + orbit below ship; beam lock reticle; combo-free scoring per GDD.
