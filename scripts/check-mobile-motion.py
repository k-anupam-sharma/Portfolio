#!/usr/bin/env python3
"""Mobile browser-emulation regression; NOT a physical-device test.

Install: python3 -m pip install playwright
         python3 -m playwright install chromium webkit
Run:     python3 scripts/check-mobile-motion.py http://localhost:3000
         BASE_URL=https://example.com python3 scripts/check-mobile-motion.py --fast

Chromium uses real CDP Input.dispatchTouchEvent sequences, not DOM touch events
or wheel input. WebKit uses scrollBy because Playwright has no swipe/CDP API for
that engine. Programmatic scrollTo positions scenes and checks exact retracing;
all Chromium forward/backward motion measurements follow native touch swipes.
WebGL is deliberately unavailable, so foreground motion cannot depend on 3D.
"""

import argparse
import asyncio
import json
import os
from pathlib import Path
import shutil
import sys

from playwright.async_api import async_playwright

TARGETS = [
    ("compact poster", ".cover.story-static .scene-poster img", None),
    ("compact registration", ".cover.story-static .scene-stage", "::before"),
    ("profile photo", ".about .photo-mat", None),
    ("project foreground", ".records-project .project-window", None),
    ("award registration", ".records-award-layer", None),
    ("contact dispatch", ".contact .field-dispatch__visual", None),
]
NO_WEBGL = """(() => {
  window.__motionWebGLBlocked = [];
  const original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function(type, ...args) {
    if (/^(webgl2?|experimental-webgl)$/i.test(type)) {
      window.__motionWebGLBlocked.push(type); return null;
    }
    return original.call(this, type, ...args);
  };
  if (typeof OffscreenCanvas !== 'undefined') {
    const originalOffscreen = OffscreenCanvas.prototype.getContext;
    OffscreenCanvas.prototype.getContext = function(type, ...args) {
      if (/^(webgl2?|experimental-webgl)$/i.test(type)) {
        window.__motionWebGLBlocked.push(type); return null;
      }
      return originalOffscreen.call(this, type, ...args);
    };
  }
})();"""


def require(condition, message):
    if not condition:
        raise AssertionError(message)


def distance(a, b):
    # Translation is in CSS px; linear terms scaled to a 100px artwork span.
    return max(abs(x - y) * (100 if i < 4 else 1)
               for i, (x, y) in enumerate(zip(a["matrix"], b["matrix"])))


class Regression:
    def __init__(self, page, engine, fast):
        self.page = page
        self.engine = engine
        self.fast = fast
        self.cdp = None
        self.passes = 0

    def passed(self, message):
        self.passes += 1
        print(f"  PASS {message}", flush=True)

    async def settle(self):
        # Wait through layout/refit and then until scrolling stops (including
        # touch momentum). Fast changes timings, not coverage/assertions.
        await self.page.wait_for_timeout(140 if self.fast else 240)
        last = None
        stable = 0
        for _ in range(45):
            y = await self.page.evaluate("scrollY")
            stable = stable + 1 if last is not None and abs(y - last) < .1 else 0
            if stable >= 3:
                break
            last = y
            await self.page.wait_for_timeout(35)
        require(stable >= 3, "Scroll did not settle; cannot compare poses reliably")
        await self.page.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")

    async def ready(self):
        await self.page.locator("[data-motion-choice]").first.wait_for(state="visible")
        await self.page.evaluate("() => document.fonts.ready")
        await self.settle()
        options = await self.page.locator("[data-motion-choice] option").evaluate_all(
            "els => els.map(el => el.value)")
        require(set(options) == {"auto", "full", "gentle", "off"},
                f"Unexpected motion options: {options}")
        require(await self.page.evaluate("matchMedia('(pointer: coarse)').matches"),
                "Context is not emulating a coarse-pointer mobile browser")

    async def mode(self, effective, choice=None):
        await self.page.wait_for_function(
            "expected => document.body.dataset.motionMode === expected", arg=effective)
        await self.settle()
        state = await self.page.evaluate("""() => ({
          mode: document.body.dataset.motionMode,
          flow: document.body.classList.contains('flow-on'),
          choices: [...document.querySelectorAll('[data-motion-choice]')].map(e=>e.value)
        })""")
        require(state["flow"] == (effective != "off"), f"Wrong .flow-on for {state}")
        if choice is not None:
            require(all(value == choice for value in state["choices"]), f"Wrong selected choice: {state}")

    async def choose(self, choice, effective=None):
        await self.page.locator("[data-motion-choice]").first.select_option(choice)
        await self.mode(effective or choice, choice)

    async def snapshot(self, target):
        name, selector, pseudo = target
        result = await self.page.evaluate("""({selector, pseudo}) => {
          const el = document.querySelector(selector);
          if (!el) return null;
          const style = getComputedStyle(el, pseudo);
          const m = new DOMMatrixReadOnly(style.transform === 'none' ? undefined : style.transform);
          const r = el.getBoundingClientRect();
          return {matrix: [m.a,m.b,m.c,m.d,m.e,m.f], transform: style.transform,
            y: scrollY, visible: r.bottom > 0 && r.top < innerHeight && r.width > 0 && r.height > 0,
            display: style.display, content: style.content};
        }""", {"selector": selector, "pseudo": pseudo})
        require(result is not None, f"Missing {name}: {selector}")
        require(result["display"] != "none", f"Hidden target: {name}")
        if pseudo and await self.page.evaluate("document.body.classList.contains('flow-on')"):
            require(result["content"] not in ("none", "normal"), f"Missing pseudo artwork: {name}")
        return result

    async def seek(self, y):
        await self.page.evaluate("y => window.scrollTo({top:y, behavior:'instant'})", y)
        await self.settle()

    async def position(self, target):
        name, selector, _ = target
        require(await self.page.locator(selector).count() > 0, f"Missing {name}: {selector}")
        y = await self.page.locator(selector).first.evaluate("""el => {
          // Use stable wrapper geometry, not the animated child's own rect.
          const anchor = el.closest('[data-flow]') || el;
          const r = anchor.getBoundingClientRect();
          const limit = document.documentElement.scrollHeight - innerHeight;
          return Math.max(0, Math.min(limit - innerHeight * .55,
            r.top + scrollY + Math.min(r.height * .35, innerHeight * .25) - innerHeight * .65));
        }""")
        await self.seek(y)
        initial = await self.snapshot(target)
        # Decorative contact artwork may deliberately overhang its section;
        # use its own position if the stable ancestor positioned it offscreen.
        if not initial["visible"]:
            y = await self.page.locator(selector).first.evaluate(
                "el => el.getBoundingClientRect().top + scrollY - innerHeight * .55")
            await self.seek(y)
            initial = await self.snapshot(target)
        require(initial["visible"], f"{name} is not in the viewport at baseline")
        return initial

    async def pan_path(self):
        # Sample the entire path against computed touch-action on every
        # ancestor. Prefer side gutters, never a control or model interaction.
        result = await self.page.evaluate("""() => {
          const start = innerHeight * .81, end = innerHeight * .39;
          for (const x of [8, innerWidth-8, 18, innerWidth-18, innerWidth*.48]) {
            let safe = true;
            for (let i=0; i<=12; i++) {
              const el = document.elementFromPoint(x, end+(start-end)*i/12);
              if (!el || el.closest('a,button,input,select,textarea,[contenteditable],canvas,.model-host,.masthead')) {safe=false;break;}
              for (let n=el; n; n=n.parentElement) {
                const action = getComputedStyle(n).touchAction;
                if (!(action === 'auto' || action === 'manipulation' || action.includes('pan-y'))) {safe=false;break;}
              }
              if (!safe) break;
            }
            if (safe) return {x,start,end};
          }
          return null;
        }""")
        require(result is not None, "No native vertical-pan touch path found (check touch-action/overlays)")
        return result

    async def swipe(self, forward=True):
        if self.engine == "webkit":
            await self.page.evaluate("forward => window.scrollBy({top: innerHeight*.42*(forward?1:-1), behavior:'instant'})", forward)
        else:
            path = await self.pan_path()
            start, end = (path["start"], path["end"]) if forward else (path["end"], path["start"])
            point = lambda y: {"x": path["x"], "y": y, "id": 1, "radiusX": 3, "radiusY": 3, "force": 1}
            await self.cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [point(start)]})
            try:
                steps = 12 if self.fast else 18
                for i in range(1, steps + 1):
                    await self.cdp.send("Input.dispatchTouchEvent", {
                        "type": "touchMove", "touchPoints": [point(start+(end-start)*i/steps)]})
                    await self.page.wait_for_timeout(22)
                # Hold at the endpoint to limit inertia and improve retracing.
                await self.page.wait_for_timeout(110)
            finally:
                await self.cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        await self.settle()

    async def motion(self, target, active=True):
        a = await self.position(target)
        await self.swipe(True)
        b = await self.snapshot(target)
        require(b["y"] - a["y"] > 35, f"{target[0]}: native/simulated forward pan did not scroll ({a['y']} -> {b['y']})")
        delta = distance(a, b)
        require(delta > .15 if active else delta < .12,
                f"{target[0]}: {'static foreground' if active else 'Off still moves'}; transform delta={delta:.4f}, {a['transform']} -> {b['transform']}")
        await self.swipe(False)
        c = await self.snapshot(target)
        require(b["y"] - c["y"] > 35, f"{target[0]}: reverse pan did not scroll")
        if active:
            # The translational component must reverse, not keep time-playing.
            ab = [b["matrix"][i]-a["matrix"][i] for i in (4, 5)]
            bc = [c["matrix"][i]-b["matrix"][i] for i in (4, 5)]
            require(sum(x*y for x,y in zip(ab,bc)) < 0,
                    f"{target[0]}: foreground did not reverse with scroll")
        else:
            require(distance(a, c) < .12, f"{target[0]}: reverse pan animated Off")
        await self.seek(a["y"])
        retraced = await self.snapshot(target)
        require(abs(retraced["y"]-a["y"]) < 1, f"{target[0]}: baseline scroll position not restored")
        require(distance(a, retraced) < .3, f"{target[0]}: non-deterministic retrace ({distance(a,retraced):.4f})")
        self.passed(f"{target[0]} {'moves/reverses/retraces' if active else 'stays still in Off'} (delta {delta:.2f})")

    async def suite(self, reduced=False):
        await self.ready()
        await self.mode("gentle" if reduced else "full", "auto")
        self.passed(f"fresh Auto -> {'Gentle with OS reduce' if reduced else 'Full without OS reduce'}")
        await self.choose("full")
        require(await self.page.locator(".cover.story-static").count() == 1,
                "Mobile cover is not compact; this viewport must exercise compact fallback")
        await self.page.wait_for_function("document.querySelector('.cover').dataset.coverMotion === 'compact'")
        for target in TARGETS:
            await self.motion(target)
        self.passed("Full override works even under OS reduce" if reduced else "Full foreground without WebGL")
        await self.choose("gentle")
        await self.motion(TARGETS[0])
        await self.motion(TARGETS[2])
        self.passed("Gentle preserves visible foreground motion")
        await self.choose("off")
        for target in TARGETS:
            await self.motion(target, active=False)
        await self.page.reload(wait_until="domcontentloaded")
        await self.ready()
        await self.mode("off", "off")
        await self.motion(TARGETS[2], active=False)
        self.passed("Off remembered across reload")
        await self.choose("full")
        await self.motion(TARGETS[2])
        await self.page.reload(wait_until="domcontentloaded")
        await self.ready()
        await self.mode("full", "full")
        await self.motion(TARGETS[0])
        self.passed("Restoring Full resumes motion and survives reload")
        await self.choose("auto", "gentle" if reduced else "full")
        if reduced:
            await self.motion(TARGETS[2])
            await self.page.emulate_media(reduced_motion="no-preference")
            await self.mode("full", "auto")
            await self.page.emulate_media(reduced_motion="reduce")
            await self.mode("gentle", "auto")
            self.passed("Auto follows OS changes without becoming Off")
        require(await self.page.evaluate("Array.isArray(window.__motionWebGLBlocked)"), "WebGL guard was not installed")
        live_canvases = await self.page.locator(".model-host canvas, #model-host canvas").count()
        require(live_canvases == 0, f"Unexpected live 3D canvas: {live_canvases}")
        self.passed("No live WebGL canvas; WebGL contexts deliberately unavailable")


async def run(args):
    count = 0
    async with async_playwright() as pw:
        for engine in args.engines:
            launcher = getattr(pw, engine)
            launch_options = {"headless": not args.headed}
            if engine == "chromium":
                executable = args.chromium_executable
                if not executable and not Path(launcher.executable_path).exists():
                    executable = shutil.which("chromium") or shutil.which("google-chrome")
                if executable:
                    launch_options["executable_path"] = executable
                launch_options["args"] = ["--no-sandbox"]
            browser = await launcher.launch(**launch_options)
            try:
                for reduced in (False, True):
                    label = "CDP native touch swipes" if engine == "chromium" else "simulated scrollBy (not touch gestures)"
                    print(f"\n{engine}: mobile emulation 320x568, {label}, OS reduce={reduced}", flush=True)
                    context = await browser.new_context(
                        viewport={"width": 320, "height": 568}, device_scale_factor=3,
                        is_mobile=True, has_touch=True,
                        reduced_motion="reduce" if reduced else "no-preference")
                    await context.add_init_script(NO_WEBGL)
                    page = await context.new_page()
                    errors = []
                    page.on("pageerror", lambda error: errors.append(str(error)))
                    test = Regression(page, engine, args.fast)
                    if engine == "chromium":
                        test.cdp = await context.new_cdp_session(page)
                    try:
                        await page.goto(args.base_url, wait_until="domcontentloaded", timeout=args.timeout * 1000)
                        page.set_default_timeout(args.timeout * 1000)
                        await test.suite(reduced)
                        require(not errors, f"Uncaught page errors: {json.dumps(errors)}")
                        count += test.passes
                    except Exception:
                        state = await page.evaluate("() => ({url:location.href,y:scrollY,mode:document.body?.dataset.motionMode,classes:document.body?.className,cover:document.querySelector('.cover')?.dataset})")
                        print(f"  FAILURE state: {json.dumps(state)}", file=sys.stderr)
                        raise
                    finally:
                        await context.close()
            finally:
                await browser.close()
    print(f"\nPASS: {count} checks. Browser emulation only; no physical phone testing.", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("base_url", nargs="?", default=os.getenv("BASE_URL", "http://localhost:3000"))
    parser.add_argument("--engines", nargs="+", choices=("chromium", "webkit"), default=["chromium", "webkit"])
    parser.add_argument("--fast", action="store_true", help="Shorter gesture/settle waits; no checks skipped")
    parser.add_argument("--headed", action="store_true", help="Show browser (requires a display)")
    parser.add_argument("--chromium-executable", default=os.getenv("CHROMIUM_EXECUTABLE"), help="Optional system Chromium path")
    parser.add_argument("--timeout", type=int, default=20, help="Navigation/assertion timeout in seconds")
    args = parser.parse_args()
    try:
        asyncio.run(run(args))
    except Exception as exc:
        print(f"FAIL: {type(exc).__name__}: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
