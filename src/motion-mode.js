export const choices = ['auto', 'full', 'gentle', 'off'];

export function normalizeMotionChoice(value) {
  if (value === 'on') return 'full'; // Previous footer switch.
  return choices.includes(value) ? value : 'auto';
}

export function resolveMotion(choice, prefersReduced) {
  const normalized = normalizeMotionChoice(choice);
  const mode = normalized === 'auto' ? (prefersReduced ? 'gentle' : 'full') : normalized;
  return { mode, off: mode === 'off', strength: mode === 'off' ? 0 : mode === 'gentle' ? .4 : 1 };
}
