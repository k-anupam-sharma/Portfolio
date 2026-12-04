const clamp = n => Math.min(1, Math.max(0, n));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// A layout fallback is not a motion preference. Gentle motion may keep a calm
// controller while flow-on explicitly permits its decorative scroll layers.
export function getCoverMotionMode({ enabled, calm, flowOn }) {
  return calm && !flowOn ? 'off' : enabled ? 'pinned' : 'compact';
}

// Inputs are cached document-clock geometry, never a second scroll observer.
// Art traverses its own visible interval rather than finishing after it has
// already left the screen on a long, enlarged-text cover.
export function sampleCompactMotion({ top, height, viewport, artTop = 0, artHeight = height }) {
  if (![top, height, viewport, artTop, artHeight].every(Number.isFinite) ||
      height <= 0 || viewport <= 0 || artHeight <= 0) return { progress: 0, artProgress: 0 };
  return {
    progress: clamp(-top / Math.max(1, height - viewport, viewport * .5)),
    artProgress: clamp((viewport - top - artTop) / Math.max(1, viewport + artHeight)),
  };
}

/**
 * All dimensions are CSS pixels. contentHeight is the natural height of the
 * candidate pinned composition, not the height of the current/static cover.
 * A small entry margin avoids flapping at fractional-pixel fit boundaries.
 */
export function getCoverFit({ viewportWidth, viewportHeight, contentHeight, contentWidth,
  availableWidth = viewportWidth, reducedMotion = false, previousEnabled = false }) {
  const dimensions = [viewportWidth, viewportHeight, contentHeight, contentWidth, availableWidth];
  if (dimensions.some(value => !Number.isFinite(value) || value <= 0)) {
    return { enabled: false, reason: 'unmeasured', spareHeight: 0 };
  }
  const spareHeight = viewportHeight - contentHeight;
  const result = reason => ({ enabled: reason === 'fits', reason, spareHeight });
  if (reducedMotion) return result('reduced-motion');
  if (viewportWidth < 280 || viewportHeight < 520) return result('short-viewport');
  if (contentWidth > availableWidth + 1) return result('content-width');
  if (spareHeight < (previousEnabled ? 4 : 16)) return result('content-height');
  return result('fits');
}

// No layout reads in update(): the document clock remains the sole scroll axis.
export function createCoverStory({ isCalm, isGentle = () => false, requestModel, pose }) {
  const root = document.querySelector('.cover');
  const pin = root.querySelector('.cover-pin');
  const groups = [root.querySelector('.cover-copy'), ...root.querySelectorAll('.chapter-copy')];
  const marks = [...root.querySelectorAll('.score-step')], label = root.querySelector('.score-label');
  let active = -1, pending = false, prev = -1, enabled = false, scheduled = 0, destroyed = false;
  let viewportKey = '', lastWidth = 0, lastHeight = 0, lastCalm = isCalm(), lastGentle = isGentle();
  let artTop = 0, artHeight = 1, prevArt = -1, previousMode = '', poseProgress = 0;

  let returnToCover = false;

  function measureCandidate(width, height) {
    // A fixed, inert clone has the *same* candidate geometry in both modes.
    // It never affects document height, IDs, focus, live canvas or the clock.
    const probe = document.createElement('div');
    probe.className = 'cover story-enabled story-fit-probe';
    probe.setAttribute('aria-hidden', 'true');
    probe.inert = true;
    probe.style.width = `${width}px`;
    probe.style.setProperty('--cover-vh', `${height}px`);
    const candidate = pin.cloneNode(true);
    candidate.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
    candidate.querySelectorAll('canvas').forEach(node => node.remove());
    candidate.querySelectorAll('.model-host').forEach(node => node.replaceChildren());
    candidate.querySelectorAll('[aria-labelledby], [aria-describedby]').forEach(node => {
      node.removeAttribute('aria-labelledby'); node.removeAttribute('aria-describedby');
    });
    probe.append(candidate);
    document.body.append(probe);
    try {
      const contentHeight = candidate.getBoundingClientRect().height;
      // The display title and handwritten byline can escape their own boxes.
      // Inspect actual text boxes as well as scroll overflow; transforms from
      // the story clock are explicitly neutralized on the measuring clone.
      const grid = candidate.querySelector('.cover-grid');
      const bounds = grid.getBoundingClientRect();
      let overflow = 0;
      candidate.querySelectorAll('.edition, .title-block h1, .byline, .hero-deck, .primary-cta, .section-kicker, .chapter-copy h2, .chapter-copy > p, figcaption, .fig-id, .inspect-button, .score-rail, .cover-folio').forEach(node => {
        const rect = node.getBoundingClientRect();
        // Decorative title overhang may use the existing viewport gutters.
        // Measure the scaled heading itself, not its decorative swash wrapper.
        overflow = Math.max(overflow, node.scrollWidth - node.clientWidth - 1,
          8 - rect.left, rect.right - (width - 8));
      });
      return { contentHeight, contentWidth: bounds.width + Math.max(0, overflow), availableWidth: bounds.width };
    } finally { probe.remove(); }
  }

  function enable() {
    if (destroyed) return;
    if (scheduled) { clearTimeout(scheduled); scheduled = 0; }
    const width = document.documentElement.clientWidth || window.innerWidth;
    // Pinch zoom and on-screen keyboards must not trap content behind a pin.
    const height = Math.max(1, Math.min(window.innerHeight, window.visualViewport?.height ?? window.innerHeight));
    const focused = document.activeElement;
    const externalEditing = focused && !root.contains(focused) &&
      focused.matches('input:not([type="button"]):not([type="submit"]):not([type="checkbox"]):not([type="radio"]), textarea, [contenteditable]:not([contenteditable="false"])');
    // A keyboard opened in another chapter should not collapse the offscreen
    // cover and move that chapter by hundreds of pixels while the user types.
    // Width/motion changes and focus-out still cause a genuine re-evaluation.
    const calm = isCalm();
    const gentle = isGentle();
    const preferenceUnchanged = calm === lastCalm && gentle === lastGentle;
    if (externalEditing && width === lastWidth && height < lastHeight && preferenceUnchanged) return;
    // Toolbar/keyboard animations must not resize an entire upstream chapter
    // while the visitor is reading the archive. Refit on approach instead.
    if (width === lastWidth && preferenceUnchanged && root.getBoundingClientRect().bottom < -height * .5) {
      returnToCover = true; return;
    }
    returnToCover = false;
    lastWidth = width; lastHeight = height; lastCalm = calm; lastGentle = gentle;
    const key = `${width}:${height}`;
    const geometryChanged = key !== viewportKey;
    viewportKey = key;
    root.style.setProperty('--cover-vh', `${height}px`);
    const fit = getCoverFit({ viewportWidth: width, viewportHeight: height,
      ...measureCandidate(width, height), reducedMotion: calm || gentle, previousEnabled: enabled });
    const modeChanged = enabled !== fit.enabled;
    enabled = fit.enabled;
    root.dataset.coverFit = fit.reason;
    root.classList.toggle('story-static', !enabled);
    root.classList.toggle('story-enabled', enabled);
    root.classList.toggle('story-mobile', enabled && width <= 680);
    // Only untransformed wrappers are measured; animated children cannot feed
    // back into fit or the shared document's scroll range.
    const art = root.querySelector('.scene-stage');
    if (art) {
      const bounds = art.getBoundingClientRect();
      artTop = bounds.top - root.getBoundingClientRect().top;
      artHeight = Math.max(1, bounds.height);
    }
    prevArt = -1;
    if (modeChanged || prev < 0) {
      active = -1; prev = -1; pending = false;
      // Make static copy accessible immediately, even before the next render.
      groups.forEach((el, i) => {
        el.inert = enabled && i !== 0;
        el.setAttribute('aria-hidden', String(enabled && i !== 0));
      });
    }
    if (modeChanged || geometryChanged) {
      document.dispatchEvent(new CustomEvent('portfolio:layout'));
    }
  }

  function invalidate() {
    if (destroyed) return;
    if (scheduled) clearTimeout(scheduled);
    // Trailing-edge coalescing prevents a probe per toolbar/keyboard frame.
    scheduled = setTimeout(() => { scheduled = 0; enable(); }, 100);
  }
  // ResizeObserver uses untransformed boxes; scroll poses never retrigger it.
  // A mode change may produce one follow-up notification, but the probe and
  // hysteresis make the next decision identical instead of toggling modes.
  const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(invalidate) : null;
  [root.querySelector('.cover-grid'), ...groups, root.querySelector('figcaption'),
    root.querySelector('.model-status'), root.querySelector('.cover-folio')].forEach(node => { if (node) resize?.observe(node); });
  const mutation = typeof MutationObserver === 'function' ? new MutationObserver(invalidate) : null;
  [...groups, root.querySelector('figcaption'), root.querySelector('.model-status')].forEach(node => {
    if (node) mutation?.observe(node, { childList: true, characterData: true, subtree: true });
  });
  window.visualViewport?.addEventListener('resize', invalidate, { passive: true });
  document.addEventListener('focusout', invalidate);
  document.fonts?.addEventListener('loadingdone', invalidate);
  document.fonts?.ready.then(invalidate);

  function update({ top, height, pinned, viewport }) {
    if (returnToCover && top + height > -viewport * .5) {
      returnToCover = false; invalidate();
    }
    const mode = getCoverMotionMode({ enabled, calm: isCalm(), flowOn: document.body.classList.contains('flow-on') });
    const compact = mode === 'compact';
    const sample = compact ? sampleCompactMotion({ top, height, viewport, artTop, artHeight }) : null;
    const p = mode === 'pinned' ? clamp(-top / Math.max(1, height - pinned)) : sample?.progress ?? 0;
    const artP = sample?.artProgress ?? p;
    const modeChanged = previousMode !== mode;
    if (!modeChanged && Math.abs(p - prev) < .0001 && Math.abs(artP - prevArt) < .0001) return;
    previousMode = mode; prevArt = artP;
    root.dataset.coverMotion = mode;
    if (p === 0) pending = false;
    prev = p;
    const a = smooth(.10, .36, p), b = smooth(.50, .77, p), idx = p < .23 ? 0 : p < .635 ? 1 : 2;
    const values = { '--story-p': p, '--assem-o': 1-a, '--middle-o': a*(1-b), '--end-o': b,
      '--copy-out': `${-55*a}px`, '--mid-y': `${(1-a)*38-b*38}px`, '--end-y': `${(1-b)*38}px`,
      '--plate-y': `${-46*p}px`, '--plate-x': `${-11*p}px`, '--plate-angle': `${-8*p}deg`,
      '--plate-scale': 1+.1*Math.sin(Math.PI*p), '--grid-offset': `${80*p}px`, '--line-progress': p };
    // Compact motion never fades or translates reading groups. Different art
    // and accent depths remain visible even when automatic 3D is unavailable.
    const phase = compact ? artP * 2 - 1 : 0;
    Object.assign(values, { '--compact-progress': compact ? p : 0,
      '--compact-art-progress': compact ? artP : 0,
      '--compact-art-x': `${phase * 12}px`, '--compact-art-y': `${-phase * 22}px`,
      '--compact-art-angle': `${phase * -4}deg`, '--compact-art-scale': compact ? .96 + .04 * Math.sin(Math.PI * artP) : 1,
      '--compact-line-x': `${-phase * 16}px`, '--compact-line-y': `${phase * 28}px`,
      '--compact-line-angle': `${phase * 3}deg`, '--compact-accent-x': `${compact ? p * 14 : 0}px` });
    for (const [name, value] of Object.entries(values)) root.style.setProperty(name, String(value));
    if (active !== idx || modeChanged) {
      active = idx;
      marks.forEach((el, i) => el.classList.toggle('is-current', i === idx));
      groups.forEach((el, i) => { el.inert = mode === 'pinned' && i !== idx; el.setAttribute('aria-hidden', String(mode === 'pinned' && i !== idx)); });
      label.textContent = ['Assembly', 'Vyapaar AI + DevCheck', 'VSense'][idx];
    }
    if (mode === 'pinned' && p > .035 && p < .995 && !pending && top+height > 0 && top < viewport) { pending = true; requestModel(); }
    poseProgress = artP;
    pose(poseProgress);
  }
  function destroy() {
    destroyed = true;
    if (scheduled) clearTimeout(scheduled);
    resize?.disconnect(); mutation?.disconnect();
    window.visualViewport?.removeEventListener('resize', invalidate);
    document.removeEventListener('focusout', invalidate);
    document.fonts?.removeEventListener('loadingdone', invalidate);
  }
  return { enable, invalidate, update, destroy, get progress() { return poseProgress; }, get enabled() { return enabled; } };
}
