// Bodies: do people make room for each other, wait their turn, keep out of walls and water, and still get where they are going?
import assert from 'node:assert/strict';
import { createWorld } from '../src/village/world.js';
import { canWalk, onBridge, onPier } from '../src/navigation.js';
import { siteAt, fieldAt, onBath, sites, toWorld } from '../src/village/plan.js';
import { across, openFloor } from '../src/village/rooms.js';
import { walkTogether } from '../src/village/steer.js';
import { fileAt, route } from '../src/village/minds.js';
import { places } from '../src/village/spots.js';
import { riverX, riverWidth } from '../src/landscape.js';

// ── Two people, one way ──────────────────────────────────────────────────────
const someone = (n, x, z, to) => ({ n, id: 'p' + n, age: 30, x, z, vx: 0, vz: 0, turn: 0, walked: 0, go: !!to, doing: !to, yields: !to, path: to ? [{ ...to }] : [], hidden: false, away: false });
function walk(people, minutes, guests = [], each = () => {}) { let near = Infinity; for (let t = 0; t < minutes; t += .01) { walkTogether(people, guests, .01, { paceOf: () => 2.7, passed() {}, arrive(p) { p.go = false; p.doing = true; } }); for (let i = 0; i < people.length; i++) for (const b of [...people.slice(i + 1), ...guests]) near = Math.min(near, Math.hypot(people[i].x - b.x, people[i].z - b.z)); each(t); } return near; }
{ const a = someone(0, 22, -8, { x: 22, z: -20 }), b = someone(1, 22, -20, { x: 22, z: -8 }); assert(canWalk(22, -14)); const near = walk([a, b], 6); assert(near > .5, `two people meeting head on pass at ${near.toFixed(2)} m`); assert(!a.go && !b.go, 'and both arrive'); }
{ const ring = Array.from({ length: 10 }, (_, i) => { const t = i / 10 * Math.PI * 2; return someone(i, -26 + Math.sin(t) * 5, -42 + Math.cos(t) * 5, { x: -26 - Math.sin(t) * 5, z: -42 - Math.cos(t) * 5 }); }); assert(ring.every(p => canWalk(p.x, p.z))); const near = walk(ring, 14); assert(near > .4, `ten people crossing one spot keep ${near.toFixed(2)} m apart`); assert(ring.every(p => !p.go), 'and nobody is left standing in the middle'); }
{ const a = someone(0, 22, -8, { x: 22, z: -18 }), you = { x: 22, z: -13, vx: 0, vz: 0, r: .3, guest: true }; assert(walk([a], 6, [you]) > .5, 'the visitor is walked round'); assert(!a.go); }
{ const a = someone(0, 22, -8, { x: 22, z: -18 }), b = someone(1, 22, -13); let most = 0; walk([a, b], 6, [], () => { most = Math.max(most, Math.hypot(b.x - 22, b.z + 13)); }); assert(most > .05, 'whoever stands in the way steps aside'); assert(Math.hypot(b.x - 22, b.z + 13) < .1, 'and back again'); }

// The visitor, sent somewhere by a tap, goes round whoever stands there and still arrives.
{ const { stepAround } = await import('../src/walking.js'); const stands = [{ x: 0, z: 2 }, { x: .5, z: 4 }, { x: -.45, z: 4 }], p = { x: 0, z: 0 }, goal = { x: 0, z: 6 }, free = to => !stands.some(b => { const d = Math.hypot(b.x - to.x, b.z - to.z); return d < .46 && d < Math.hypot(b.x - p.x, b.z - p.z); }); let n = 0;
  while (Math.hypot(goal.x - p.x, goal.z - p.z) > .12 && n++ < 400) { const d = Math.hypot(goal.x - p.x, goal.z - p.z), move = { x: (goal.x - p.x) / d * .05, z: (goal.z - p.z) / d * .05 }, to = { x: p.x + move.x, z: p.z + move.z }, next = free(to) ? to : stepAround(p, move, free); assert(next, 'there is a way past'); Object.assign(p, next); assert(stands.every(b => Math.hypot(b.x - p.x, b.z - p.z) > .44), 'without walking through anybody'); } assert(n < 200, `and does not dither (${n} steps)`); }

// ── Indoors ──────────────────────────────────────────────────────────────────
for (const id in sites) { const s = sites[id]; if (!s.open || !s.stuff) continue; const at = places()[id]; for (const [i, spot] of at.spots.entries()) { if (spot.out) continue; const { path, exit } = route({ x: at.gate.x, z: at.gate.z, at: null, spot: 0, path: [] }, id, spot); assert(Math.hypot(path.at(-1).x - spot.x, path.at(-1).z - spot.z) < 1e-6); assert.equal(exit, 0);
  let from = path.find(p => siteAt(p.x, p.z, -.3)) ?? spot, on = false; for (const to of path) { if (to === from) { on = true; continue; } if (!on) continue; const n = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / .1); for (let k = 0; k <= n; k++) { const x = from.x + (to.x - from.x) * k / n, z = from.z + (to.z - from.z) * k / n; assert(openFloor(x, z) || Math.hypot(x - spot.x, z - spot.z) < .75 || Math.hypot(x - path[0].x, z - path[0].z) < 3.2, `${id} ${i}: the way in goes round the furniture`); } from = to; } } }
{ const [a, b] = [toWorld(sites.store, 1.5, 2.8), toWorld(sites.store, -2.4, -1.4)]; assert(across('store', a, b).length > 1, 'past the counter, not through it'); }

// ── A market morning, a moment at a time ─────────────────────────────────────
const w = createWorld(7); w.climate.pinned = 'clear'; w.advance(1440 * 3 + 9.2 * 60 - w.t);
let samples = 0, tight = 0, wet = 0, walls = 0, longest = 0, served = 0, stuck = 0, walkers = 0; const before = new Map();
for (let i = 0; i < 4200; i++) {
  w.advance(.03); if (i % 8) continue; samples++; const seen = w.people.filter(p => !p.hidden && !p.away); for (const list of Object.values(w.lines ?? {})) { longest = Math.max(longest, list.length); assert(new Set(list).size === list.length); for (const id of list) assert(w.people.find(p => p.id === id).queue?.list === list, 'whoever is in line knows it'); }
  for (const p of seen) { if (!onBridge(p.x, p.z) && !onPier(p.x, p.z) && !onBath(p.x, p.z) && Math.abs(p.x - riverX(p.z)) < riverWidth(p.z) - .05) wet++; if (p.go && !canWalk(p.x, p.z) && siteAt(p.x, p.z, -.3) && !openFloor(p.x, p.z) && !fieldAt(p.x, p.z, .3)) walls++; if (p.go) { walkers++; const q = before.get(p.id); if (q && q.go && Math.hypot(q.x - p.x, q.z - p.z) < .03) stuck++; } if (/^(stall|tea|store)/.test(p.toAt ?? '') && p.queue === null && p.doing) served++; before.set(p.id, { x: p.x, z: p.z, go: p.go }); }
  for (let a = 0; a < seen.length; a++) for (let b = a + 1; b < seen.length; b++) if (Math.hypot(seen[a].x - seen[b].x, seen[a].z - seen[b].z) < .36) tight++;
}
assert.equal(wet, 0, 'nobody steps into the river but to bathe'); assert(tight <= samples * .02, `bodies overlap in ${tight} of ${samples} moments`); assert(walls < walkers * .02, `people keep out of the furniture (${walls} of ${walkers})`); assert(stuck < walkers * .06, `people get on with it (${stuck} of ${walkers} stood still on the way)`); assert(longest >= 2, 'there is a line at the market'); assert(served > 50, 'and it moves');
assert(fileAt('tapE', 'drink').length > 3 && fileAt('store', 'buyer').length > 3, 'there is room to wait');
console.log(`Village bodies: ${samples} moments of market morning, ${tight} overlaps, lines of up to ${longest}; walkers, visitor, doors and furniture verified.`);
