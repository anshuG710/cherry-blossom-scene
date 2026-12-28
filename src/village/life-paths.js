// The bus on its road, apart from the drawing so that it can be tested.
// (the drawing lives in life.js)
import { busAt } from './world.js';
import { clamp } from './random.js';

/** Where the bus is and how it stands. Coming home it noses into the fire station's yard and backs up to the stop. */
export function busPose({ at, s }) {
  const p = busAt(s), q = busAt(s + .4), south = Math.atan2(q.x - p.x, q.z - p.z); if (at !== 'in' && at !== 'away') return { x: p.x, z: p.z, yaw: south, back: false };
  if (s > 11) return { x: p.x, z: p.z, yaw: south + Math.PI, back: false }; if (s > 8) { const t = (11 - s) / 3; return { x: p.x + 2.1 * t * t, z: p.z, yaw: south + Math.PI * (1 - .5 * t), back: false }; }
  const t = clamp((8 - s) / 3); return { x: p.x + 2.1 * (1 - t) ** 2, z: p.z, yaw: south + Math.PI * .5 * (1 - t), back: s > .1 };
}
