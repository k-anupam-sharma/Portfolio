import test from 'node:test';
import assert from 'node:assert/strict';
import { getCoverFit } from '../src/cover-story.js';

const fit = (width, height, contentHeight, overrides = {}) => getCoverFit({
  viewportWidth: width, viewportHeight: height, contentHeight,
  availableWidth: width - 44, contentWidth: width - 44, ...overrides,
});

// Heights represent measured candidate compositions, not device heuristics.
for (const [name, width, height, contentHeight] of [
  ['small standard phone', 375, 667, 625],
  ['standard phone', 390, 844, 650],
  ['large phone', 430, 932, 685],
  ['midsize portrait tablet', 768, 1024, 520],
  ['tablet at breakpoint edge', 681, 900, 560],
  ['midsize wide tablet', 900, 700, 620],
  ['compact laptop', 1280, 720, 580],
  ['standard laptop', 1440, 900, 675],
  ['tall display', 1920, 1200, 800],
]) {
  test(`${name} pins when its actual composition fits`, () => {
    const result = fit(width, height, contentHeight);
    assert.equal(result.enabled, true);
    assert.equal(result.reason, 'fits');
    assert.equal(result.spareHeight, height - contentHeight);
  });
}

test('short landscape remains static even when compact content could fit', () => {
  for (const [width, height] of [[844, 390], [1024, 480], [667, 375]]) {
    assert.equal(fit(width, height, 300).reason, 'short-viewport');
  }
});

test('viewport dimensions alone do not decide fit: enlarged copy is static', () => {
  for (const [width, height, normal, enlarged] of [
    [375, 667, 625, 790], [768, 1024, 520, 1100], [1440, 900, 675, 960],
  ]) {
    assert.equal(fit(width, height, normal).enabled, true);
    const result = fit(width, height, enlarged);
    assert.equal(result.enabled, false);
    assert.equal(result.reason, 'content-height');
  }
});

test('horizontal font overflow fails even if vertical content fits', () => {
  assert.equal(fit(390, 844, 650, { contentWidth: 390 }).reason, 'content-width');
  assert.equal(fit(1440, 900, 650, { contentWidth: 1500 }).reason, 'content-width');
});

test('fractional-pixel rounding is tolerated but real overflow is not', () => {
  assert.equal(fit(390, 844, 650, { contentWidth: 347 }).enabled, true);
  assert.equal(fit(390, 844, 650, { contentWidth: 348 }).enabled, false);
});

test('pinch zoom or keyboard-reduced usable height falls back safely', () => {
  assert.equal(fit(390, 420, 650).enabled, false);
  assert.equal(fit(1440, 640, 675).reason, 'content-height');
});

test('reduced motion always keeps all copy static', () => {
  const result = fit(1440, 900, 500, { reducedMotion: true, previousEnabled: true });
  assert.equal(result.reason, 'reduced-motion');
  assert.equal(result.enabled, false);
});

test('entry/exit hysteresis does not oscillate on the same content', () => {
  assert.equal(fit(390, 844, 830).enabled, false);
  assert.equal(fit(390, 844, 830, { previousEnabled: true }).enabled, true);
  let previousEnabled = true;
  for (const contentHeight of [840, 841, 840, 839, 840]) {
    previousEnabled = fit(390, 844, contentHeight, { previousEnabled }).enabled;
  }
  assert.equal(previousEnabled, false);
  assert.equal(fit(390, 844, 828).enabled, true);
});

test('invalid measurements are conservative instead of silently pinning', () => {
  for (const invalid of [0, -1, NaN, Infinity, undefined]) {
    assert.equal(fit(390, 844, invalid).reason, 'unmeasured');
    assert.equal(fit(390, 844, 650, { contentWidth: invalid }).enabled, false);
  }
  assert.equal(fit(260, 844, 650).reason, 'short-viewport');
});

test('fit never depends on the static layout height or previous scroll progress', () => {
  const measurements = { viewportWidth: 768, viewportHeight: 1024,
    contentHeight: 550, contentWidth: 680, availableWidth: 680 };
  assert.deepEqual(getCoverFit(measurements), getCoverFit({ ...measurements, previousEnabled: true }));
});
