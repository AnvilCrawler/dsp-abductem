# ABDUCTEM

A retro 16-bit "abduction scroller": pilot a UFO over an endless night farm,
tractor-beam the livestock, dodge the farmer's buckshot and the crows.
Pure vanilla JS + Canvas 2D + WebAudio. Zero dependencies.

## Run

```
node server.js            # serves on 0.0.0.0:8888
```

Open `http://<host>:8888/` and click **INSERT COIN**.

## Controls

| Key | Action |
|---|---|
| WASD / Arrows | 8-way thrust (release to hover) |
| SPACE (hold) | Beam — hold still over a locked animal until the ring fills |
| SPACE (tap) | Snatch a heart hay bale (heals) |
| M | Mute |
| ESC / P | Pause |

## Scoring

| Target | Time | Points |
|---|---|---|
| Cow | 5.0 s | 10,000 |
| Goat | 3.0 s | 2,500 |
| Chicken | 2.0 s | 500 |
| Heart hay bale | instant | +500, +1 pip |

9 health pips (3 hearts × 3). Pellets and crows cost 1 pip each.

## Layout

```
index.html        landing + shell
styles.css        retro CSS (pixel font, scanlines)
server.js         zero-dep static server, 0.0.0.0:8888
js/util.js        math, RNG (mulberry32)
js/terrain.js     chunked world, heightmap h(x)
js/sprites.js     procedural pixel-art factory -> window.SP
js/audio.js       WebAudio chiptune + 21 synth SFX -> window.AU
js/world.js       zones (PASTURE/BARNYARD/DIRT/TREE LINE/OPEN), spawning
js/player.js      ship physics, beam, abduction state
js/farmer.js      SLEEP/CHASE/SHOOT/COOL AI + shout bubbles
js/animals.js     cow/goat/chicken wander + fear
js/crows.js       crow murder: trigger, murmuration, scarecrow safe zones
js/camera.js      deadzone follow + shake
js/particles.js   particles + score popups
js/render.js      multi-pass renderer (sky/parallax/ground/entities/HUD)
js/ui.js          pixel font text, hearts, landing/game-over screens
js/game.js        state machine + loop, exposes window.ABDUCTEM
tools/shot.js     headless Playwright QA harness (dev only)
```

## QA harness

Needs playwright + a chromium headless shell in `tools/`. Runs scripted
scenarios (abduction, farmer gunfire, crow murder, hay heal, game over),
asserts on `ABDUCTEM.stats()`, screenshots every state to `tools/shots/`.

```
cd tools && node shot.js
```
