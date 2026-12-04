import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/ink-underlines.css', import.meta.url), 'utf8');

test('highlighted headings use a tapered, curved SVG swoosh instead of a straight rule', () => {
  assert.match(css, /viewBox='0 0 300 32'/);
  assert.match(css, /M2 5\.2C2 2\.2 6\.5 1 18 1/);
  assert.match(css, /281 29\.5-95-17\.9-191-22\.1-281-21\.7/);
  assert.match(css, /background-size: 100% 100%/);
  assert.match(css, /height: \.34em/);
  assert.doesNotMatch(css, /background-size: calc\(100% - var\(--amp/);
});

test('the brush stroke reveals with existing scroll progress without affecting layout', () => {
  assert.match(css, /clip-path: inset\(0 calc\(\(1 - var\(--ink-draw, 0\)\) \* 100%\) 0 0\)/);
  assert.match(css, /var\(--local, 0\)/);
  assert.match(css, /var\(--compact-progress, 0\)/);
  assert.match(css, /position: absolute/);
  assert.match(css, /pointer-events: none/);
  assert.match(css, /body\.flow-on:not\(\.nomotion\)/);
  assert.doesNotMatch(css, /body\.nomotion[^\{]*\{[^}]*clip-path/);
});
