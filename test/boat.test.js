// Two rods, the tub and the boat: that every catch finds room, that the rod in need is called first, that the boatman asks for
// one fish, and that his boat keeps to the water wherever it is sent. No browser is needed for any of it.
import assert from 'node:assert/strict';
import { PAILFUL, BIG, reachOf, berths, fits, fare, visit, setPlan, fishingPhase, hooks, calling, signOf, SIGNS, SETHOLD, KEEPS } from '../src/angling.js';
import { HULL, RANGE, MOOR, OFF, STAND, POST, CASTS, wrap, lane, afloat, pole, heading, round, settle, goodWater, anchorage } from '../src/course.js';
import { riverX, riverWidth, riverSlope } from '../src/landscape.js';
import { bridge, canWalk, onPier } from '../src/navigation.js';
import { pier, ghat } from '../src/village/plan.js';
import { believe, inShort, worth, GOALS } from '../src/company/wire.js';

const dice = (seed = 1) => () => (seed = seed * 16807 % 2147483647) / 2147483647, TURN = Math.PI * 2;

{ // The tub: a big fish has room, and nobody lies on anybody else.
  for (const cm of [18, 33, 52, 60, 75, 95]) assert(fits([], cm), `a fish of ${cm} cm fits into an empty tub`);
  assert.deepEqual(berths([]), []); assert(fits([95], 50), 'with room beside the biggest one'); assert(!fits([95, 80], 60), 'but not without end'); assert(!fits(Array(PAILFUL).fill(20), 20), 'and never more than a tubful');
  const random = dice(7); let full = 0; for (let n = 0; n < 4000; n++) {
    const kept = Array.from({ length: 1 + Math.floor(random() * PAILFUL) }, () => Math.round(16 + random() * 79)), found = berths(kept); if (!found) { full++; continue; } assert.equal(found.length, kept.length);
    kept.forEach((cm, i) => { assert(found[i].wide * reachOf(cm) * 100 > cm, 'as long an arc as the fish'); assert.equal(found[i].deep, cm > BIG ? .5 : Math.round(found[i].deep), 'a big one is as deep as both layers'); });
    for (let i = 0; i < kept.length; i++) for (let j = 0; j < i; j++) { const a = found[i], b = found[j]; if (Math.abs(a.deep - b.deep) > .6) continue; const gap = Math.abs(wrap(a.at - b.at)); assert(gap >= (a.wide + b.wide) / 2 - 1e-9, `${kept[i]} and ${kept[j]} cm keep clear of each other`); }
    const less = kept.slice(1); if (less.length) assert(berths(less), 'taking one out never makes the rest too many');
  }
  assert(full > 100 && full < 3900);
}

{ // The fare: one fish, the smallest, and nothing where there is nothing.
  assert.equal(fare([]), null); const kept = [{ length: 52 }, { length: 21 }, { length: 33 }]; assert.equal(fare(kept), kept[1]); assert.equal(kept.length, 3, 'choosing does not take it yet'); assert.equal(fare([kept[0]]), kept[0], 'a big one if there is no other');
}

{ // A rod in its rest gives more time than one in the hands, and what hooks itself waits to be reeled in.
  const held = visit(() => .4), sure = setPlan(held, () => 0), lucky = setPlan(held, () => .99); assert.equal(sure.holds, KEEPS); assert.equal(lucky.holds, 0); assert(SETHOLD > held.hold); assert.equal(setPlan(sure, () => .99), sure, 'set again, it stays as it was');
  const states = plan => { const seen = []; for (let t = 0; t < 90; t += .05) { const now = fishingPhase(t, plan); if (now !== seen.at(-1)) seen.push(now); } return seen; };
  assert.equal(states(held).at(-1), 'missed'); assert(!states(held).includes('on'), 'nothing hooks itself on a rod in the hands'); assert(states(sure).includes('on')); assert.deepEqual(states(sure).slice(-3), ['bite', 'on', 'missed']); assert(!states(lucky).includes('on'));
  assert(hooks(sure.bite + SETHOLD + KEEPS / 2, sure) && !hooks(sure.bite + SETHOLD + KEEPS / 2, lucky) && !hooks(sure.bite - 3, sure));
  // Which one calls: the fish that is gone soonest, then an empty hook, then a rod never cast.
  const wait = { state: 'waiting', bait: 1, plan: sure }, bite = { state: 'bite', bait: sure.bite + 1, plan: sure }, late = { state: 'bite', bait: lucky.bite + 3, plan: lucky }, bare = { state: 'bare' }, dry = { state: 'dry' };
  assert.equal(calling([wait, wait]), -1); assert.equal(calling([wait, bite]), 1); assert.equal(calling([bite, late]), 1); assert.equal(calling([late, bite]), 0); assert.equal(calling([bare, bite]), 1); assert.equal(calling([dry, bare]), 1); assert.equal(calling([wait, dry]), 1);
  assert.equal(signOf({ tension: 1, run: true, stamina: 1 }), 'tight'); assert.equal(signOf({ tension: .5, run: true, stamina: 1 }), 'run'); assert.equal(signOf({ tension: .5, run: false, stamina: 1 }), 'reel'); for (const name of ['bite', 'on', 'tight', 'run', 'reel']) assert.equal(SIGNS[name][1], 2, `${name} is said loudly`);
}

// ── The boat ──
// Stones as the meadow lays them out: some in the river, some on its banks.
const stones = [[8.3, 21.7, .6], [7.2, 17.7, .3], [6.1, -22.8, .5], [-2.1, -16.9, .4], [5.5, -26, .5], [16.3, 30.4, .5], [6.5, 23.4, .6], [-2.7, -37.1, .6], [9.8, -5.3, .6], [-3.6, -24.3, .4], [3, 3.2, .4], [11.8, -2.2, .3], [17.8, 19.5, .3], [3.9, -35.9, .5]].map(([x, z, r]) => ({ x, z, r }));
const POSTS = [-.26, 0, .26].map(k => bridge.x + k * 2 * bridge.halfLength), along = (s, u) => ({ x: s.x + Math.sin(s.yaw) * u * HULL.half, z: s.z + Math.cos(s.yaw) * u * HULL.half }), hull = s => [-1, -.75, -.5, -.25, 0, .25, .5, .75, 1].map(u => along(s, u));
/** How far any part of the boat is up a bank, in metres, and how close it comes to a post of the bridge. */
const aground = s => Math.max(...hull(s).map(p => Math.abs(p.x - riverX(p.z)) - (riverWidth(p.z) - HULL.beam * .64)));
const toPost = s => { let near = 9; if (Math.abs(s.z - bridge.z) < 6) for (const x of POSTS) for (const z of [bridge.z - 1.2, bridge.z + 1.2]) { const dx = x - s.x, dz = z - s.z, u = dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw), v = Math.abs(dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw)); if (Math.abs(u) < HULL.half) near = Math.min(near, v); } return near; };

{ // Where things are.
  for (let z = RANGE.from; z <= RANGE.to; z += .25) for (const side of [-1, 1]) { const [lo, hi] = lane(z, side, stones); assert(hi - lo > 1.5, `room to pass at ${z}`); assert(Math.abs(lo - riverX(z)) < riverWidth(z) && Math.abs(hi - riverX(z)) < riverWidth(z), 'on the water'); }
  assert(onPier(STAND.x, STAND.z) && canWalk(STAND.x, STAND.z), 'the passenger stands on the pier'); assert(Math.abs(MOOR.z - pier.z) - pier.half > HULL.beam && Math.abs(MOOR.z - pier.z) - pier.half < 1.2, 'she lies beside it, a step away'); assert(Math.abs(POST.z - pier.z) < pier.half && POST.x < pier.end);
  assert(aground(MOOR) < 0 && aground(OFF) < 0, 'afloat at the pier');
}

{ // Up and down the river by herself, for ten minutes: never aground, never against the bridge, and all the way to both ends.
  const s = afloat(), dt = 1 / 30; let t = 0; while (!settle(s, OFF, dt)) { t += dt; assert(t < 15, 'off the pier in good time'); } let top = 99, end = -99, up = -9, post = 9;
  for (t = 0; t < 600; t += dt) { pole(s, round(s, stones), dt, stones, 1.55); top = Math.min(top, s.z); end = Math.max(end, s.z); up = Math.max(up, aground(s)); post = Math.min(post, toPost(s)); assert(Math.abs(s.v) < 2, 'at a gentle pace'); }
  assert(up < .1, `she stays off the banks (${up.toFixed(2)} m)`); assert(post > HULL.beam, `and clear of the posts (${post.toFixed(2)} m)`); assert(top < RANGE.from + 4 && end > RANGE.to - 4, 'and sees the whole river');
  // Home from anywhere, also from under the bridge, whichever way she points.
  for (const z of [-36, -10, 9, 25, 54]) { for (const yaw of z === 9 ? [riverSlope(z), riverSlope(z) + Math.PI] : [z, -z]) { const [lo, hi] = lane(z, 1, stones), h = { ...afloat(), x: (lo + hi) / 2, z, yaw }; let n = 0; while (Math.abs(h.z - OFF.z) > 3.2) { pole(h, heading(h, OFF.z, stones), dt, stones, 1.55); assert((n += dt) < 90, `home from ${z}`); } while (!settle(h, OFF, dt)) assert((n += dt) < 110); while (!settle(h, MOOR, dt, .85)) assert((n += dt) < 125); assert.deepEqual([h.x, h.z], [MOOR.x, MOOR.z]); } }
}

{ // Steered by somebody who has no idea, for a quarter of an hour.
  const random = dice(3), s = afloat(OFF), dt = 1 / 30; let to = { x: 0, z: 0 }, up = -9, post = 9; for (let i = 0; i < 27000; i++) { if (i % 80 === 0) { const a = random() * TURN, l = random() < .2 ? 0 : 1; to = { x: Math.sin(a) * l, z: Math.cos(a) * l }; } pole(s, to, dt, stones); assert(Number.isFinite(s.x + s.z + s.yaw + s.v)); up = Math.max(up, aground(s)); post = Math.min(post, toPost(s)); assert(s.z > RANGE.from - .6 && s.z < RANGE.to + .6); }
  assert(up < .35, `hardly a scrape along the bank (${up.toFixed(2)} m)`); assert(post > HULL.beam * .8, `not through a post (${post.toFixed(2)} m)`);
}

{ // Fishing: from wherever they ask there is good water near by, and the lines fall into it.
  for (let z = RANGE.from + 1; z < RANGE.to; z += 1.5) for (const o of [-.8, 0, .8]) {
    const [lo, hi] = lane(z, o < 0 ? -1 : 1, stones), at = anchorage({ x: (lo + hi) / 2 + (hi - lo) / 2 * o, z, yaw: z * 3.3 }, stones); assert(at, `a place to fish near ${z}`); assert(goodWater(at, stones)); assert(Math.abs(at.z - z) < 14); assert(Math.abs(at.z - bridge.z) > bridge.halfWidth + HULL.half, 'no part of her under the bridge'); assert(aground(at) < 0);
    const fall = { x: at.x - Math.cos(at.yaw) * CASTS.far, z: at.z + Math.sin(at.yaw) * CASTS.far }; assert(Math.abs(fall.x - riverX(fall.z)) < riverWidth(fall.z), 'the float lies on the water'); assert(!(fall.x > ghat.foot - .3 && Math.abs(fall.z - ghat.z) < ghat.half), 'and not among the bathers'); assert(!onPier(fall.x, fall.z));
  }
}

{ // What friends are told: two rods and a boat, as they were sent, and nothing that could do harm.
  const plain = { visible: true, seated: false, bench: 0, offset: 0, x: 1, y: 1, z: 2, angle: .5, walking: false, rest: null, act: null, supper: null, pail: null, fire: 0 }, boat = { at: [9.2, 21.4], yaw: 3.1, poling: true };
  const rods = { mine: 1, wet: true, sign: 0, turn: 0, other: { wet: true, sign: 2, target: [4, 20] } }, act = { as: 'fish', phase: 'watch', t: 1, want: Array(GOALS.fish).fill(0), quick: 5, open: [0, 1, 0, 0, 1, 0], spot: [9, 21, 1], target: [4, 22], rods };
  assert.deepEqual(believe({ ...plain, boat }).boat, boat); assert(!('boat' in believe(plain)), 'nobody is out who does not say so'); const got = believe({ ...plain, act, boat }).act; assert.equal(got.phase, 'watch'); for (const key of ['mine', 'wet', 'sign', 'turn', 'other']) assert.deepEqual(got.rods[key], rods[key]);
  const wild = believe({ ...plain, act: { ...act, rods: { mine: 7, sign: -3, turn: 1e9, other: 'x' } }, boat: { at: [1e9, 'x'], yaw: NaN, poling: 'yes' } }); const numbers = o => Object.values(o).flatMap(v => typeof v === 'number' ? [v] : v && typeof v === 'object' ? numbers(v) : []); assert(numbers(wild).every(v => Number.isFinite(v) && Math.abs(v) <= 900)); assert.equal(wild.boat.poling, false);
  assert.equal(inShort({ ...plain, boat }), 'out in the boat'); assert.equal(inShort({ ...plain, boat, act }), 'fishing from the boat'); assert.equal(inShort({ ...plain, act }), 'fishing');
  const still = { ...plain, boat: { ...boat, poling: false } }, bites = { ...plain, act: { ...act, rods: { ...rods, other: { ...rods.other, sign: 3 } } } }; assert(worth({ ...plain, boat }, plain, .15) && worth(still, { ...plain, boat }, .15), 'setting off and stopping are news'); assert(worth(bites, { ...plain, act }, .15), 'and so is a bite'); assert(!worth(still, still, .15));
}
console.log('boat ok');
