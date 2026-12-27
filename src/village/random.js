// Chance that can be saved and played again: the whole state is one number.
export function dice(state = { seed: 1 }) {
  const next = () => { state.seed = (state.seed + 0x6D2B79F5) | 0; let t = Math.imul(state.seed ^ (state.seed >>> 15), 1 | state.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { next, state, range: (a, b) => a + (b - a) * next(), pick: list => list[Math.floor(next() * list.length)], chance: p => next() < p, bell: () => (next() + next() + next()) / 1.5 - 1 };
}
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const towards = (x, goal, step) => x < goal ? Math.min(goal, x + step) : Math.max(goal, x - step);
