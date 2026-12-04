import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Re-measuring a sticky node while pinned reports its current viewport top,
// not its original document position. Measure the normal-flow grid instead.
test('the sticky awards scorecard inherits progress from a stable grid', () => {
  const html = readFileSync(new URL('../sections/wins.html', import.meta.url), 'utf8');
  const grid = html.match(/<div\b[^>]*class="records-award-layout"[^>]*>/)?.[0];
  const card = html.match(/<aside\b[^>]*class="records-podium-panel"[^>]*>/)?.[0];
  assert.ok(grid && card, 'include the award layout and scorecard');
  assert.match(grid, /\bdata-flow\b/);
  assert.doesNotMatch(card, /\bdata-flow\b/);
});
