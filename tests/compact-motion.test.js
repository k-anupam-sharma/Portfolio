import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCoverStory, getCoverMotionMode, sampleCompactMotion } from '../src/cover-story.js';

function fixture(t, options = {}) {
  let story;
  t.after(() => story?.destroy());
  const state = { width: 390, viewport: 667, candidateHeight: 900, rootTop: 0,
    calm: false, gentle: false, flowOn: true, requests: 0, poses: [], reads: 0, layouts: 0, ...options };
  const element = () => ({ inert: false, attributes: {},
    setAttribute(name, value) { this.attributes[name] = value; },
    classList: { toggle() {} } });
  const groups = [element(), element(), element()];
  const properties = new Map();
  const classes = new Set(['story-static']);
  const grid = { getBoundingClientRect: () => ({ width: state.width - 44 }) };
  const candidate = { querySelector: () => grid, querySelectorAll: () => [],
    getBoundingClientRect: () => ({ height: state.candidateHeight }) };
  const pin = { cloneNode: () => candidate };
  const label = { textContent: '' };
  const art = { getBoundingClientRect() { state.reads++; return { top: state.rootTop + 500, height: 350 }; } };
  const root = { dataset: {}, style: { setProperty: (name, value) => properties.set(name, value) },
    classList: { toggle(name, on) { on ? classes.add(name) : classes.delete(name); } },
    contains: () => false,
    getBoundingClientRect() { state.reads++; return { top: state.rootTop, bottom: state.rootTop + 1800 }; },
    querySelector(selector) { return { '.cover-pin': pin, '.cover-copy': groups[0], '.cover-grid': grid,
      '.score-label': label, '.scene-stage': art }[selector] ?? null; },
    querySelectorAll(selector) { return selector === '.chapter-copy' ? groups.slice(1) : []; } };
  const globals = { document: { querySelector: () => root, activeElement: null,
    documentElement: { get clientWidth() { return state.width; } },
    body: { append() {}, classList: { contains: () => state.flowOn } },
    createElement: () => ({ style: { setProperty() {} }, setAttribute() {}, append() {}, remove() {} }),
    addEventListener() {}, removeEventListener() {}, dispatchEvent() { state.layouts++; } },
    window: { get innerWidth() { return state.width; }, get innerHeight() { return state.viewport; } },
    CustomEvent: class { constructor(type) { this.type = type; } },
    ResizeObserver: undefined, MutationObserver: undefined };
  for (const [key, value] of Object.entries(globals)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    t.after(() => old ? Object.defineProperty(globalThis, key, old) : delete globalThis[key]);
  }
  story = createCoverStory({ isCalm: () => state.calm, isGentle: () => state.gentle,
    requestModel: () => state.requests++, pose: p => state.poses.push(p) });
  const update = top => story.update({ top, height: 1800, pinned: 1800, viewport: state.viewport });
  return { state, story, root, groups, properties, classes, update };
}

test('fallback art scrubs monotonically through its own visible interval at any viewport', () => {
  for (const viewport of [320, 390, 667, 844, 1024, 1440]) {
    const args = { height: 2400, viewport, artTop: 500, artHeight: 350 };
    const start = sampleCompactMotion({ ...args, top: viewport - 500 });
    const middle = sampleCompactMotion({ ...args, top: (viewport - 350) / 2 - 500 });
    const end = sampleCompactMotion({ ...args, top: -850 });
    assert.equal(start.artProgress, 0);
    assert.equal(middle.artProgress, .5);
    assert.equal(end.artProgress, 1);
  }
});

test('compact sampling clamps overscroll and rejects invalid measurements', () => {
  assert.deepEqual(sampleCompactMotion({ top: 900, height: 1000, viewport: 400 }), { progress: 0, artProgress: 0 });
  assert.deepEqual(sampleCompactMotion({ top: -2000, height: 1000, viewport: 400 }), { progress: 1, artProgress: 1 });
  for (const viewport of [0, NaN, Infinity]) {
    assert.deepEqual(sampleCompactMotion({ top: 0, height: 1000, viewport }), { progress: 0, artProgress: 0 });
  }
});

test('calm is genuinely off only when flow-on is absent', () => {
  assert.equal(getCoverMotionMode({ enabled: false, calm: true, flowOn: false }), 'off');
  assert.equal(getCoverMotionMode({ enabled: false, calm: true, flowOn: true }), 'compact');
  assert.equal(getCoverMotionMode({ enabled: true, calm: false, flowOn: true }), 'pinned');
});

test('non-fitting cover has visible poster motion, readable copy and no auto-WebGL request', t => {
  const { story, root, groups, state, properties, update } = fixture(t);
  story.enable();
  assert.equal(story.enabled, false);
  update(0);
  const x = properties.get('--compact-art-x');
  const measured = state.reads;
  update(-400);
  assert.equal(root.dataset.coverMotion, 'compact');
  assert.notEqual(properties.get('--compact-art-x'), x);
  assert.ok(Number(properties.get('--compact-progress')) > 0);
  assert.ok(story.progress > 0);
  assert.equal(state.poses.at(-1), story.progress);
  assert.equal(state.requests, 0);
  assert.equal(state.reads, measured, 'scroll updates perform no geometry reads');
  for (const group of groups) {
    assert.equal(group.inert, false);
    assert.equal(group.attributes['aria-hidden'], 'false');
  }
});

test('fitting composition retains pinned choreography and its automatic model request', t => {
  const { story, root, state, groups } = fixture(t, { width: 1440, viewport: 900, candidateHeight: 500 });
  story.enable();
  assert.equal(story.enabled, true);
  story.update({ top: -150, height: 1800, pinned: 900, viewport: 900 });
  assert.equal(root.dataset.coverMotion, 'pinned');
  assert.equal(state.requests, 1);
  assert.equal(groups[0].inert, false);
  assert.equal(groups[1].inert, true);
  assert.equal(story.progress, 150 / 900);
});

test('gentle mode disables pinning even offscreen and restores full motion on return', t => {
  const { story, state, update, root } = fixture(t, { width: 1440, viewport: 900, candidateHeight: 500 });
  story.enable();
  assert.equal(story.enabled, true);
  state.rootTop = -3000;
  state.gentle = true;
  story.enable();
  assert.equal(story.enabled, false);
  update(-400);
  assert.equal(root.dataset.coverMotion, 'compact');
  state.gentle = false;
  story.enable();
  assert.equal(story.enabled, true);
});

test('an external keyboard cannot defer a changed motion preference', t => {
  const { story, state } = fixture(t, { width: 1440, viewport: 900, candidateHeight: 500 });
  story.enable();
  globalThis.document.activeElement = { matches: () => true };
  state.viewport = 700;
  state.gentle = true;
  story.enable();
  assert.equal(story.enabled, false);
});

test('explicit off resets compact art pose and keeps every copy group accessible', t => {
  const { story, state, update, root, properties, groups } = fixture(t);
  story.enable();
  update(-400);
  state.calm = true;
  state.flowOn = false;
  story.enable();
  update(-400);
  assert.equal(root.dataset.coverMotion, 'off');
  assert.equal(story.progress, 0);
  assert.equal(state.poses.at(-1), 0);
  assert.equal(properties.get('--compact-art-x'), '0px');
  assert.equal(properties.get('--compact-art-scale'), '1');
  assert.equal(state.requests, 0);
  groups.forEach(group => assert.equal(group.inert, false));
});

test('calm controller with flow-on still permits smaller compact accents', t => {
  const { story, update, root, properties } = fixture(t, { calm: true, gentle: true });
  story.enable();
  update(-400);
  assert.equal(root.dataset.coverMotion, 'compact');
  assert.notEqual(properties.get('--compact-art-x'), '0px');
});

test('missing ResizeObserver and MutationObserver do not prevent startup or cleanup', t => {
  const { story } = fixture(t);
  assert.doesNotThrow(() => story.enable());
  assert.doesNotThrow(() => story.destroy());
});

test('compact stylesheet is flow-scoped, strength-scaled and never changes pin/probe geometry', () => {
  const css = readFileSync(new URL('../src/compact-motion.css', import.meta.url), 'utf8');
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, '').split('}').filter(rule => rule.trim());
  for (const rule of rules) {
    const selectors = rule.split('{')[0].trim().split(',');
    selectors.forEach(selector => assert.ok(selector.trim().startsWith('.flow-on .story-static'), selector));
  }
  assert.match(css, /\.scene-poster img\s*\{/);
  assert.match(css, /var\(--motion-strength, 1\)/);
  assert.match(css, /\.scene-stage::before/);
  assert.doesNotMatch(css, /position:\s*(?:sticky|fixed)|story-fit-probe|@media|animation:/);
});
