// The two waters one can fish: the river, which flows, and the irrigation pond, which stands and rises and falls with what
// the fields take from it. Whoever swims, floats or wades asks here how far the edge is, how high the water and how deep.
import { riverX, riverWidth, riverSlope, waterAt, lowWater } from './landscape.js';
import { pond, pondReach } from './village/plan.js';
import { REACHES, RIVER } from './village/shoals.js';

const hypot = Math.hypot;
export const RIVERSIDE = {
  id: 'river', name: 'the river', drift: .05,
  /** Metres to the water's edge: below zero on the water. */
  edge: (x, z) => Math.abs(x - riverX(z)) - riverWidth(z), level: (x, z) => waterAt(z),
  bed: (x, z) => lowWater(z) + .03 - 1.18 * (1 - Math.min(1, Math.abs(x - riverX(z)) / riverWidth(z)) ** 2.6),
  inside(p, margin = .45) { const w = riverWidth(p.z) - margin, x = riverX(p.z); p.x = Math.min(x + w, Math.max(x - w, p.x)); return p; },
  /** Which way a fish faces to hold its place. */
  upstream: z => Math.atan2(-riverSlope(z), -1), reach: z => RIVER.reduce((a, b) => Math.abs(REACHES[a].z - z) < Math.abs(REACHES[b].z - z) ? a : b),
};
export const PONDSIDE = {
  id: 'pond', name: 'the pond', drift: 0, fill: 80,
  edge(x, z) { const r = pondReach(x, z); return r < .02 ? -this.shore() * Math.min(pond.w, pond.d) / 2 : hypot(x - pond.x, z - pond.z) * (1 - this.shore() / r); }, level() { return pond.rim - .34 + this.fill / 95 * .3; },
  bed: (x, z) => pond.rim - pond.deep * (1 - Math.min(1, pondReach(x, z)) ** 2.6),
  /** How far out the water stands, as a share of the basin. */
  shore() { return Math.min(1, (1 - (pond.rim - this.level()) / pond.deep) ** (1 / 2.6)); },
  inside(p, margin = .45) { const r = pondReach(p.x, p.z), most = this.shore() - margin / 5; if (r > most) { p.x = pond.x + (p.x - pond.x) * most / r; p.z = pond.z + (p.z - pond.z) * most / r; } return p; }, upstream: () => null, reach: () => 'pond',
};
export const waterBy = (x, z) => hypot(x - pond.x, z - pond.z) < 16 ? PONDSIDE : RIVERSIDE;
