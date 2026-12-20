#!/usr/bin/env python3
"""ABDUCTUM automated playtest. Screenshots in ./shots/."""
import os, sys
from playwright.sync_api import sync_playwright

URL = "http://127.0.0.1:8888/"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "shots")
os.makedirs(OUT, exist_ok=True)

def shoot(page, name):
    page.locator("#game").screenshot(path=os.path.join(OUT, name + ".png"))

def state(page):
    return page.evaluate("window.__abductum ? window.__abductum.state : 'NO_HOOK'")

def st(page):
    return page.evaluate("[window.__abductum.state, +window.__abductum.stateT.toFixed(2)]")

def fresh(page):
    """Clear any queued taps and held keys so nothing leaks across states."""
    page.evaluate("window.__abductum.clearInput && window.__abductum.clearInput()")
    page.keyboard.up("Space")

def tap(page, code, wait=120):
    """Synthetic arcade-style tap through the debug hook."""
    page.evaluate(f"window.__abductum.press('{code}')")
    page.wait_for_timeout(wait)
    page.evaluate(f"window.__abductum.release('{code}')")
    page.wait_for_timeout(60)

def wait_state(page, want, timeout=8000):
    """Wait until state == want; returns True/False."""
    import time
    t0 = time.time()
    while time.time() - t0 < timeout / 1000:
        if state(page) == want:
            return True
        page.wait_for_timeout(100)
    return False

def expect(page, failures, want, ctxname):
    if state(page) != want:
        failures.append(f"{ctxname}: expected {want}, got {state(page)} {st(page)}")
        return False
    return True

def main():
    failures = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 960, "height": 720})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)

        # ---- BOOT (real DOM keys used here to validate the key pipeline)
        page.goto(URL)
        page.wait_for_timeout(300)
        fresh(page)
        page.wait_for_timeout(1200)
        expect(page, failures, "BOOT", "initial state")
        shoot(page, "01_boot")

        # natural boot completion: wait for TITLE
        if not wait_state(page, "TITLE", 9000):
            failures.append(f"BOOT did not auto-advance; {st(page)}")
            shoot(page, "01b_boot_stuck")
        else:
            print("BOOT auto-advanced OK")
        page.wait_for_timeout(400)
        shoot(page, "02_title")

        # ---- TITLE -> PLAY with a REAL Enter keypress (pipeline check)
        fresh(page)
        page.wait_for_timeout(700)
        page.keyboard.press("Enter")
        page.wait_for_timeout(200)
        if state(page) != "PLAY":
            failures.append(f"real Enter failed TITLE->PLAY (got {state(page)}); retrying synthetic")
            tap(page, "Enter")
        if not expect(page, failures, "PLAY", "title->play"):
            shoot(page, "02b_title_stuck")
        page.wait_for_timeout(600)
        shoot(page, "03_play_banner")

        # ---- gameplay: real held arrows + space (movement/beam check)
        page.wait_for_timeout(2200)  # let banner fade & targets spawn
        page.keyboard.down("ArrowLeft")
        page.wait_for_timeout(500)
        page.keyboard.up("ArrowLeft")
        page.keyboard.down("Space")
        page.wait_for_timeout(1200)
        shoot(page, "04_play_beam")
        page.keyboard.up("Space")
        if state(page) != "PLAY":
            failures.append(f"game left PLAY during input test (state={state(page)})")
        else:
            ufo = page.evaluate("({x: Math.round(window.__abductum.game.ufo.x), y: Math.round(window.__abductum.game.ufo.y)})")
            print("ufo pos after input:", ufo)
            if ufo["x"] >= 160:
                failures.append(f"ArrowLeft did not move UFO (x={ufo['x']})")

        # abduct something deterministically: park UFO over a target with beam on
        page.evaluate("""() => {
            const a = window.__abductum, g = a.game;
            if (g.ufo) { g.ufo.x = 160; g.ufo.y = 60; }
            g.targets.length = 0;
            g.spawnT = 0;
        }""")
        # wait for a target to spawn, then park the UFO over it
        page.wait_for_timeout(1500)
        page.evaluate("""() => {
            const g = window.__abductum.game;
            if (g.targets.length && g.ufo) {
                const t = g.targets[0];
                g.ufo.x = t.x; g.ufo.y = 60;
            }
        }""")
        page.keyboard.down("Space")
        page.wait_for_timeout(2500)
        page.keyboard.up("Space")
        score = page.evaluate("window.__abductum.game.score")
        print("score after beam session:", score)
        shoot(page, "05_play_abduct")

        # ---- PAUSE / resume (real P key)
        page.keyboard.press("p")
        page.wait_for_timeout(200)
        expect(page, failures, "PAUSE", "pause")
        shoot(page, "06_pause")
        page.keyboard.press("p")
        page.wait_for_timeout(200)
        expect(page, failures, "PLAY", "resume")

        # ---- initials entry: REAL key pipeline (same as TITLE->PLAY)
        fresh(page)
        page.evaluate("window.__abductum.addScore(4242)")
        page.evaluate("window.__abductum.forceState('ENTRY')")
        page.wait_for_timeout(700)
        shoot(page, "07_entry")
        page.keyboard.press("ArrowDown")
        page.wait_for_timeout(120)
        page.keyboard.press("ArrowRight")
        page.wait_for_timeout(120)
        page.keyboard.press("ArrowUp")
        page.wait_for_timeout(120)
        page.keyboard.press("ArrowUp")
        page.wait_for_timeout(120)
        shoot(page, "08_entry_edited")
        for _ in range(2):
            page.keyboard.press("Enter")
            page.wait_for_timeout(150)
        if not expect(page, failures, "SCORES", "entry->scores"):
            shoot(page, "08b_entry_stuck")
        shoot(page, "09_scores")

        stored = page.evaluate("localStorage.getItem('abductum.scores.v1')")
        print("stored scores:", stored)
        if not stored:
            failures.append("scores table missing in localStorage")
        elif "4242" not in stored:
            failures.append(f"4242 not in persisted table ({stored})")

        # SCORES -> TITLE with a REAL keypress (same pipeline as TITLE->PLAY)
        fresh(page)
        page.keyboard.press("Enter")
        page.wait_for_timeout(250)
        if state(page) != "TITLE":
            failures.append(f"real Enter failed SCORES->TITLE (got {state(page)}); retrying synthetic")
            fresh(page)
            tap(page, "Enter")
        if not expect(page, failures, "TITLE", "scores->title"):
            shoot(page, "09b_scores_stuck")
        fresh(page)

        # ---- GAME OVER path
        page.evaluate("window.__abductum.forceState('PLAY')")
        page.wait_for_timeout(300)
        for i in range(3):
            page.evaluate("window.__abductum.game.lives = 1; window.__abductum.kill()")
            fresh(page)
            page.wait_for_timeout(1900)
        expect(page, failures, "OVER", "deaths->gameover")
        page.wait_for_timeout(1200)
        shoot(page, "10_gameover")
        fresh(page)
        tap(page, "Enter")
        page.wait_for_timeout(200)
        print("after gameover enter:", st(page))
        if state(page) == "OVER":
            tap(page, "Enter")  # second press past 1s gate if needed
            page.wait_for_timeout(200)
        shoot(page, "11_after_over")

        # ---- attract mode soak
        if state(page) == "TITLE":
            page.wait_for_timeout(5000)
            shoot(page, "12_attract")

        # ---- persistence across reload
        page.reload()
        page.wait_for_timeout(600)
        page.evaluate("window.__abductum.forceState('SCORES')")
        page.wait_for_timeout(150)
        shoot(page, "13_scores_persisted")

        if errors:
            print("PAGE ERRORS:")
            for e in errors[:10]:
                print("  !!", e)
            failures.append(f"{len(errors)} page errors")

        browser.close()

    print("\n==== RESULT ====")
    if failures:
        for f in failures:
            print("FAIL:", f)
        sys.exit(1)
    print("ALL CHECKS PASSED")

if __name__ == "__main__":
    main()