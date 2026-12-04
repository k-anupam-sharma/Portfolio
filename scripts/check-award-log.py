#!/usr/bin/env python3
"""Check true browser geometry, not just the presence of position:sticky.
Run: python3 scripts/check-award-log.py [url] [chromium|webkit]
Requires Python Playwright; optionally uses the system Chromium installation.
"""
import shutil
import sys
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3000/'
ENGINE = sys.argv[2] if len(sys.argv) > 2 else 'chromium'

MEASURE = '''() => {
  const layout = document.querySelector('.records-award-layout'),
    card = layout.querySelector('aside'), rows = [...layout.querySelectorAll('.records-award')],
    r = card.getBoundingClientRect(), b = layout.getBoundingClientRect();
  return { start: b.top + scrollY, end: b.bottom + scrollY, top: r.top, height: r.height,
    inset: parseFloat(getComputedStyle(card).top), row: rows[4].getBoundingClientRect().top,
    last: rows[8].getBoundingClientRect().bottom, bottom: r.bottom,
    next: document.querySelector('.records-distinction-heading').getBoundingClientRect().top,
    panelLeft: r.left, panelRight: r.right, ledgerRight: layout.querySelector('.records-award-ledger').getBoundingClientRect().right, viewport: innerWidth, y: scrollY };
}'''


def check(page):
    page.goto(URL, wait_until='domcontentloaded')
    page.locator('body.flow-on').wait_for()
    page.evaluate('document.fonts.ready')
    page.wait_for_timeout(200)

    def at(y):
        page.evaluate('y=>window.scrollTo(0, y)', y)
        page.evaluate('()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))')
        return page.evaluate(MEASURE)

    # Sample a visible word, not its potentially much taller enclosing section.
    # A row's rule is a pseudo-element; the heading stroke is a background.
    for selector, rule in [('#about h2 em',False), ('#work h2 em',False),
                           ('#wins h2 em',False), ('.records-award:nth-child(4)',True)]:
        ink = page.locator(selector).first
        y = ink.evaluate('e=>scrollY + e.getBoundingClientRect().top - innerHeight*.84')
        values = []
        for point in [y, y+150, y]:
            at(point)
            page.wait_for_timeout(150)
            values.append(ink.evaluate("(e,rule)=>rule ? getComputedStyle(e,'::after').transform : getComputedStyle(e).backgroundSize", rule))
        assert values[0] != values[1] and values[0] == values[2], (selector,values)

    before = page.evaluate(MEASURE)
    pin_start = before['start'] - before['inset']
    release = before['end'] - before['height'] - before['inset']
    span = release - pin_start
    assert span > 200, before
    points = [pin_start + span * n for n in (.1, .48, .9)]
    first, middle, last = [at(y) for y in points]
    for frame in [first, middle, last]:
        assert abs(frame['top'] - before['inset']) < 2, frame
        assert frame['panelLeft'] >= 0 and max(frame['panelRight'], frame['ledgerRight']) <= frame['viewport'] + 1, frame
    assert first['row'] - last['row'] > span * .7, (first,last)
    after = at(release + 115)
    # A tall tablet reaches the document end before the requested 115px.
    distance_past_boundary = after['y'] - release
    assert distance_past_boundary > 10, after
    assert abs(after['top'] - (before['inset'] - distance_past_boundary)) < 2, after
    assert abs(after['bottom'] - after['last']) < 2, after
    assert after['next'] >= after['bottom'], after
    reverse = at(points[1])
    assert abs(reverse['top'] - middle['top']) < 2 and abs(reverse['row']-middle['row']) < 2, reverse
    page.locator('nav [data-motion-choice]').select_option('off')
    a, b = at(points[0]), at(points[1])
    assert a['top'] - b['top'] > 60, (a,b)
    assert page.locator('.records-award').count() == 9
    print(f"PASS {before['viewport']}×{page.viewport_size['height']}: pin, scroll, release, reverse, Off", flush=True)


with sync_playwright() as pw:
    options = {}
    if ENGINE == 'chromium' and shutil.which('chromium'):
        options = {'executable_path': shutil.which('chromium'), 'args': ['--disable-webgl', '--no-sandbox']}
    browser = getattr(pw, ENGINE).launch(**options)
    for w, h in [(1536, 864), (1560, 687), (1280, 640), (844, 390), (768, 1024), (390, 844), (320, 568)]:
        context = browser.new_context(viewport={'width':w, 'height':h}, is_mobile=w<900, has_touch=w<900, reduced_motion='no-preference')
        page = context.new_page()
        try:
            check(page)
        finally:
            context.close()
    browser.close()
