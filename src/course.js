// Where the boatman can take his boat, and how she moves: wide of the banks, the stones, the pier and the temple steps, between
// the posts of the bridge, and never crosswise under it. The visitor only says which way; he finds the water for it. Plain rules
// without a picture, so that they can be tested.
import { riverX, riverWidth, riverSlope } from './landscape.js';
import { bridge } from './navigation.js';
import { pier, ghat } from './village/plan.js';

const { abs, sign, sin, cos, atan2, hypot, PI, exp } = Math, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const wrap = a => atan2(sin(a), cos(a));

/** Half her length and half her width, in metres, and how far the middle of her stays from a bank. */
export const HULL = { half: 2.4, beam: .76, clear: 1.25 };
/** She goes no farther up than the pool below the weir, and no farther down than where the valley ends. */
export const RANGE = { from: -39, to: 56 };
/** The post she is tied to; beside the pier, bow to the river; and the open water before it, where she turns. Where a passenger stands to be taken aboard. */
export const POST = { x: 8.0, z: pier.z + .66 }, MOOR = { x: 7.55, z: pier.z + pier.half + .92, yaw: PI / 2 }, OFF = { x: 11.7, z: pier.z + 2.1, yaw: PI / 2 }, STAND = { x: 6.25, z: pier.z + .42 };
const PACE = { row: 1.55, steer: 2.1 }, SPIN = .62;
/** The posts of the bridge that stand in the water (bridge.js). */
const POSTS = [.24, .5, .76].map(f => bridge.x - bridge.halfLength + bridge.halfLength * 2 * f);

/** How much the bridge has to say at `z`: 0 away from it, 1 under it. */
export const underBridge = z => 1 - ease(2.4, 7.5, abs(z - bridge.z));
/**
 * From where to where the middle of the boat may be at `z`. `side` is the opening of the bridge she takes: -1 west, 1 east.
 * `stones` as in the meadow: { x, z, r }; other boats are given the same way.
 */
export function lane(z, side = 1, stones = []) {
  const c = riverX(z), w = riverWidth(z) - HULL.clear; let lo = c - w, hi = c + w;
  const tight = underBridge(z); if (tight > 0) { const [a, b] = side < 0 ? [POSTS[0], POSTS[1]] : [POSTS[1], POSTS[2]], room = HULL.beam + .55; lo = lerp(lo, Math.max(lo, a + room), tight); hi = lerp(hi, Math.min(hi, b - room), tight); }
  lo = lerp(lo, Math.max(lo, pier.end + HULL.beam + .35), 1 - ease(1.8, 5, abs(z - pier.z)));
  hi = lerp(hi, Math.min(hi, ghat.foot - HULL.beam - .5), 1 - ease(2.6, 7, abs(z - ghat.z)));
  for (const s of stones) { const near = 1 - ease(s.r + .6, s.r + 3.4, abs(z - s.z)); if (!near) continue; const room = s.r + HULL.beam + .3; if (s.x > c) hi = lerp(hi, Math.min(hi, s.x - room), near); else lo = lerp(lo, Math.max(lo, s.x + room), near); }
  if (hi < lo) lo = hi = (lo + hi) / 2; return [lo, hi];
}
/** Which way the river runs at `z`, as a heading. */
export const downstream = z => atan2(riverSlope(z), 1);

export const afloat = (at = MOOR) => ({ x: at.x, z: at.z, yaw: at.yaw, v: 0, vx: 0, vz: 0, spin: 0, side: 1 });
/** Which opening of the bridge lies ahead; under it nobody changes their mind any more. */
const choose = s => { if (underBridge(s.z) < .05) s.side = s.x < riverX(s.z) ? -1 : 1; };

/** One moment of poling towards `to`, a direction in the valley no longer than 1. She turns on the spot, picks up slowly and glides on. */
export function pole(s, to, dt, stones = [], pace = PACE.steer) {
  choose(s); const far = Math.min(1, hypot(to.x, to.z)), tight = Math.max(underBridge(s.z + cos(s.yaw) * 1.2), underBridge(s.z)), along = downstream(s.z); let way = far > .02 ? atan2(to.x, to.z) : s.yaw;
  // Between the posts there is no room to turn: whoever wants to go back there is taken out stern first, and she turns once she is clear.
  let back = 0; if (tight > .02) { const on = cos(s.yaw - along) >= 0 ? along : along + PI; if (far > .02 && cos(way - on) < 0) { back = ease(0, .25, tight); way += wrap(on - way) * back; } else way += wrap(on - way) * ease(0, .55, tight); }
  const off = wrap(way - s.yaw), eager = Math.max(far, tight); s.spin += (clamp(off * 1.5, -SPIN, SPIN) * eager - s.spin) * (1 - exp(-dt * 2.2)); s.yaw += s.spin * dt;
  s.v += (far * pace * (back ? -.7 * back : Math.max(0, cos(off)) ** 1.5) - s.v) * (1 - exp(-dt * (far > .02 ? .85 : .6))); const x0 = s.x, z0 = s.z, hx = sin(s.yaw), hz = cos(s.yaw); s.x += hx * s.v * dt; s.z += hz * s.v * dt;
  // Bow, stern and everything between them keep to the water.
  let west = 0, east = 0, turn = 0; for (const u of [-1, -.5, 0, .5, 1]) { const z = s.z + hz * u * HULL.half, x = s.x + hx * u * HULL.half, [lo, hi] = lane(z, s.side, stones); if (x < lo) { west = Math.max(west, lo - x); turn += u * (lo - x) * hz; } if (x > hi) { east = Math.max(east, x - hi); turn -= u * (x - hi) * hz; } }
  const k = 1 - exp(-dt * 7), ends = clamp(s.z, RANGE.from, RANGE.to) - s.z; s.x += (west - east) * k; s.z += ends * k; s.yaw += clamp(turn, -.8, .8) * dt * 1.2; if (west || east || ends) s.v *= exp(-dt * Math.min(2.5, 3 * (west + east + abs(ends)))); s.vx = dt ? (s.x - x0) / dt : 0; s.vz = dt ? (s.z - z0) / dt : 0; return s;
}
/** The way to go for somebody who wants to be at `goal` metres down the river: keeping to the left, as everybody here does. */
export function heading(s, goal, stones = []) {
  const way = sign(goal - s.z) || 1, z = s.z + way * Math.min(5, Math.max(.5, abs(goal - s.z))), side = underBridge(s.z) < .05 ? way : s.side, [lo, hi] = lane(z, side, stones), x = lerp((lo + hi) / 2, way < 0 ? lo : hi, .42), dx = x - s.x, dz = z - s.z, long = hypot(dx, dz) || 1; return { x: dx / long, z: dz / long };
}
/** Up and down the whole river without end. `s.way` is -1 up, 1 down. */
export function round(s, stones = []) { s.way ??= -1; if (s.z < RANGE.from + 3) s.way = 1; else if (s.z > RANGE.to - 3) s.way = -1; return heading(s, s.way < 0 ? RANGE.from : RANGE.to, stones); }
/** Sideways, backwards, whichever way it takes, to lie at `to` { x, z, yaw }. True once there. */
export function settle(s, to, dt, pace = 1.15) {
  const dx = to.x - s.x, dz = to.z - s.z, d = hypot(dx, dz), fast = Math.min(pace, d * .95), k = 1 - exp(-dt * 1.9), off = wrap(to.yaw - s.yaw); s.vx += (d ? dx / d * fast - s.vx : -s.vx) * k; s.vz += (d ? dz / d * fast - s.vz : -s.vz) * k; s.spin += (clamp(off * 1.15, -SPIN, SPIN) - s.spin) * k; s.x += s.vx * dt; s.z += s.vz * dt; s.yaw += s.spin * dt; s.v = s.vx * sin(s.yaw) + s.vz * cos(s.yaw);
  if (d > .035 || abs(off) > .02) return false; Object.assign(s, { x: to.x, z: to.z, yaw: to.yaw, v: 0, vx: 0, vz: 0, spin: 0 }); return true;
}

/** Open water in front of the anglers, in metres from the middle of the boat, and how much of it on either side of them. They fish over the right side. */
export const CASTS = { far: 5.6, wide: 1.9 };
/** Would lines fly free from a boat that lies like this? `strings` are the places along the river where lanterns hang across it. */
export function goodWater({ x, z, yaw }, stones = [], strings = []) {
  const out = { x: -cos(yaw), z: sin(yaw) }, [lo, hi] = lane(z, x < riverX(z) ? -1 : 1, stones); if (x < lo - .02 || x > hi + .02 || z < RANGE.from || z > RANGE.to || abs(z - bridge.z) < 5.6) return false;
  for (const along of [-CASTS.wide, 0, CASTS.wide]) { const fx = x + out.x * CASTS.far + sin(yaw) * along, fz = z + out.z * CASTS.far + cos(yaw) * along; if (abs(fx - riverX(fz)) > riverWidth(fz) - .15) return false; if (fx < pier.end + .8 && abs(fz - pier.z) < 1.9) return false; if (fx > ghat.foot - .3 && abs(fz - ghat.z) < ghat.half + 1) return false; }
  if (strings.some(row => abs(row - z) < .4)) return false;
  return !stones.some(s => { const dx = s.x - x, dz = s.z - z, ahead = dx * out.x + dz * out.z, beside = dx * sin(yaw) + dz * cos(yaw); return ahead > 0 && ahead < 6.6 && abs(beside) < s.r + 1.5 + ahead * .08; });
}
/** The nearest place to lie still and fish, along the river, with the wider water in front of the anglers. */
export function anchorage(s, stones = [], strings = []) {
  let best = null; for (let far = 0; far <= 14; far += .4) {
    for (const z of far ? [s.z - far, s.z + far] : [s.z]) for (const down of [true, false]) {
      const yaw = downstream(z) + (down ? 0 : PI), c = riverX(z), w = riverWidth(z), [lo, hi] = lane(z, s.x < c ? -1 : 1, stones), most = w - CASTS.far - .3, x = clamp(down ? Math.max(s.x, c - most) : Math.min(s.x, c + most), lo, hi), at = { x, z, yaw }; if (!goodWater(at, stones, strings)) continue;
      const cost = far + abs(x - s.x) * .6 + abs(wrap(yaw - s.yaw)) * 1.6; if (!best || cost < best.cost) best = { ...at, cost };
    }
    if (best && best.cost < far) break;
  }
  return best && { x: best.x, z: best.z, yaw: s.yaw + wrap(best.yaw - s.yaw) };
}
