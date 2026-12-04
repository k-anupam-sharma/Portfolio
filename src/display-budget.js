// Use capabilities rather than phone models or user-agent strings. CSS pixels
// determine composition; physical pixels only affect the cost of the 3D canvas.
export function canvasPixelRatio(width, height, dpr, coarse) {
  const budget = coarse ? 640_000 : 1_600_000;
  const area = Math.max(1, width * height);
  return Math.min(Math.max(1, dpr || 1), coarse ? 1.4 : 1.75, Math.sqrt(budget / area));
}

export function autoModelAllowed({connection, deviceMemory} = {}) {
  return !connection?.saveData && !['2g', 'slow-2g'].includes(connection?.effectiveType)
    && !(Number.isFinite(deviceMemory) && deviceMemory > 0 && deviceMemory <= 2);
}

export function depthAmplitude(width, height, coarse) {
  // Gentle on narrow or shallow layouts, with no abrupt jump at a breakpoint.
  const factor = Math.max(0, Math.min(1, (width - 400) / 700, (height - 420) / 460));
  return Math.min(coarse ? .80 : 1, .48 + .52 * factor);
}
