// How people pass one another. The simulation moves everybody along their own line and knows nothing of who else is on it;
// here the bodies look a few seconds ahead, step aside for whoever is coming, wait where there is no room, and never stand
// in the same place. Everyone keeps to the left if it makes no difference, so two people meeting don't dance about.
import { canWalk } from '../navigation.js';
import { clamp } from './random.js';

const SIDES = [0, .36, -.36, .72, -.72, 1.08, -1.08], MOMENTS = 10, BEAT = .3, STEP = .95;   // metres aside; how far ahead, in seconds; metres a second sideways
const AIR = .1, GUEST = .3, PATIENCE = 5, BRIEF = 1.2;
/** Half of someone's width with their arms, more behind a cart or in a wheelchair. */
const girth = a => .13 + .18 * a.size + (a.p.wheels || a.p.carry?.kind === 'cart' ? .16 : 0);
/** Who gives way when two bodies touch: walkers do, those just standing about a little, and nobody who sits or works. */
const gives = a => a.p.moving ? 1 : a.p.pose === 'stand' || a.p.spot === -1 ? .3 : 0;

/** `folk` are the villagers' bodies: `p` from the simulation and `size`; this keeps their x and z. */
export function makePassing(folk) {
  for (const a of folk) Object.assign(a, { x: a.p.x, z: a.p.z, hx: a.p.x, hz: a.p.z, px: a.p.x, pz: a.p.z, ox: 0, oz: 0, v: 0, patience: PATIENCE, aside: 0, think: 0, waited: 0, here: false, way: new Float32Array((MOMENTS + 1) * 4), others: [] });
  const seen = new Map();                                             // guests, with the speed they were last seen walking at

  /** Where someone will be at each moment ahead, and which way is left there. */
  function foresee(a) {
    const { p, way } = a; let x = p.x, z = p.z, i = 0, dx = Math.sin(p.turn), dz = Math.cos(p.turn), go = 0; const v = p.moving ? clamp(a.v, .5, 3) : 0;
    for (let k = 0; k <= MOMENTS; k++) {
      while (v && go > 0 && i < p.path.length) { const q = p.path[i], ex = q.x - x, ez = q.z - z, d = Math.hypot(ex, ez); if (d > .02) { dx = ex / d; dz = ez / d; } if (d <= go) { x = q.x; z = q.z; go -= d; i++; } else { x += dx * go; z += dz * go; go = 0; } }
      way[k * 4] = x; way[k * 4 + 1] = z; way[k * 4 + 2] = dz; way[k * 4 + 3] = -dx; go = v * BEAT;
    }
  }
  /** Ground all the way from the line to `off` beside it: the bridge has a railing with grass behind it. */
  function clear(way, k, off) { const n = Math.ceil((Math.abs(off) - .08) / .26); for (let i = n; i > 0; i--) if (!canWalk(way[k * 4] + way[k * 4 + 2] * off * i / n, way[k * 4 + 1] + way[k * 4 + 3] * off * i / n)) return false; return true; }
  /** How bad it would be to go on `side` metres to the left of the line, and when they would first touch. */
  function weigh(a, side, now, tight) {
    const { way } = a; let cost = Math.abs(side) * .5 + Math.abs(side - a.aside) * .4 + (side * a.lean < 0 ? .08 : 0), clash = 99, still = false;
    for (let k = 0; k <= MOMENTS; k++) {
      const t = k * BEAT, off = now + clamp(side - now, -STEP * t, STEP * t), x = way[k * 4] + way[k * 4 + 2] * off, z = way[k * 4 + 1] + way[k * 4 + 3] * off;
      // A wall, or the edge of the bridge. If that side is clear once I have got over to it, it is only a matter of waiting a moment.
      if (k && !clear(way, k, off)) { if (!clear(way, k, side)) return { cost: cost + 40 / (1 + t), clash, still }; if (t < clash) { clash = t; still = true; } cost += 1 / (.5 + t); }
      for (const o of a.others) {
        const ox = o.b ? o.b.way[k * 4] + o.b.ox : o.x + o.vx * Math.min(t, 1.8), oz = o.b ? o.b.way[k * 4 + 1] + o.b.oz : o.z + o.vz * Math.min(t, 1.8), d = Math.hypot(ox - x, oz - z), keep = o.keep * tight; if (d >= keep) continue;
        cost += (1 + 3 * (1 - d / keep)) * 4 / (.5 + t); if (d < keep - AIR - .05 && t < clash && o.first) { clash = t; still = o.still; }
      }
    }
    return { cost, clash, still };
  }
  function choose(a, i, guests) {
    const { p } = a, end = p.path.at(-1) ?? p; a.others.length = 0; a.lean = 1;
    for (let j = 0; j < folk.length; j++) {
      const b = folk[j]; if (j === i || !b.here) continue; const far = Math.hypot(b.x - a.x, b.z - a.z); if (far > 7) continue;
      // Whoever has settled down next to where I am going is no reason to stay away.
      let keep = girth(a) + girth(b) + AIR; if (!b.p.moving) keep = Math.min(keep, Math.hypot(b.x - end.x, b.z - end.z)); else if (b.way[2] * a.way[2] + b.way[3] * a.way[3] > .7 && j < i) a.lean = -1;
      a.others.push({ b, keep, first: !b.p.moving || j < i, still: !b.p.moving });
    }
    for (const g of guests) if (Math.hypot(g.x - a.x, g.z - a.z) < 14) a.others.push({ x: g.x, z: g.z, vx: g.vx, vz: g.vz, keep: girth(a) + GUEST + AIR, first: true });
    if (!a.others.length) { a.aside = 0; a.stop = false; return; }
    const now = a.ox * a.way[2] + a.oz * a.way[3], tight = a.waited > PATIENCE ? .7 : 1; let best = null, side = 0;
    for (const s of SIDES) { const w = weigh(a, s, now, tight); if (!best || w.cost < best.cost) { best = w; side = s; } if (!s && w.cost < .5 && !a.aside) break; }
    a.aside = side; a.stop = best.clash < .95; a.patience = best.still ? BRIEF : PATIENCE;   // no use waiting for someone who is sitting
  }

  /** Move `a` by this much if there is ground to stand on. */
  const shift = (a, x, z) => { if (!canWalk(a.x + x, a.z + z)) return false; a.ox += x; a.oz += z; a.x += x; a.z += z; return true; };
  function push(a, x, z) { shift(a, x, z) || shift(a, -z, x) || shift(a, z, -x); }
  function part(a, b, i, dt) {
    let dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz); const reach = girth(a) + (b.p ? girth(b) : GUEST) - .03; if (d >= reach) return; const mine = gives(a), theirs = b.p ? gives(b) : 0; if (!(mine + theirs)) return;
    const much = Math.min(reach - d, dt * 2.6); if (d < .01) { dx = Math.sin(i * 2.4); dz = Math.cos(i * 2.4); d = 1; } const k = much / d / (mine + theirs);
    if (mine) push(a, dx * k * mine, dz * k * mine); if (theirs) push(b, -dx * k * theirs, -dz * k * theirs);
  }

  /** One frame. `visitors` are { x, z } of everyone on foot who isn't a villager. */
  function step(dt, visitors = []) {
    if (dt <= 0) return; const follow = 1 - Math.exp(-dt * 11), guests = visitors.map((g, i) => { const key = g.id ?? i, was = seen.get(key) ?? { x: g.x, z: g.z, vx: 0, vz: 0 }, k = 1 - Math.exp(-dt * 6), far = Math.hypot(g.x - was.x, g.z - was.z) > 2, now = { x: g.x, z: g.z, vx: far ? 0 : was.vx + ((g.x - was.x) / dt - was.vx) * k, vz: far ? 0 : was.vz + ((g.z - was.z) / dt - was.vz) * k }; seen.set(key, now); return now; });
    for (const a of folk) {
      const { p } = a; if (p.hidden || p.away) { a.here = a.stop = p.held = false; a.waited = 0; continue; }
      const went = Math.hypot(p.x - a.px, p.z - a.pz) / dt; a.px = p.x; a.pz = p.z;
      // Somebody who has just come out, or a village rushing ahead to another hour: no time for manners.
      a.rush = went > 6; if (!a.here || a.rush || Math.hypot(p.x - a.hx, p.z - a.hz) > 4) { a.hx = p.x; a.hz = p.z; a.ox = a.oz = a.aside = a.waited = 0; a.stop = false; a.here = true; a.fresh = true; } else { a.fresh = false; if (went > .1) a.v += (went - a.v) * Math.min(1, dt * 5); }
      foresee(a);
    }
    folk.forEach((a, i) => {
      if (!a.here) return; const { p } = a;
      if (a.rush || !p.moving) { a.aside = 0; a.stop = false; } else if ((a.think -= dt) <= 0) { a.think = .12 + (i % 5) * .01; choose(a, i, guests); }
      // Wait for room; after a while squeeze past.
      a.waited = a.stop ? a.waited + dt : Math.max(0, a.waited - dt * .5); p.held = a.stop && a.waited < a.patience;
      a.hx += (p.x - a.hx) * follow; a.hz += (p.z - a.hz) * follow;
      let gx = a.way[2] * a.aside - a.ox, gz = a.way[3] * a.aside - a.oz; const far = Math.hypot(gx, gz), most = Math.min(far * Math.min(1, dt * 6), STEP * dt); if (far > 1e-4) { gx *= most / far; gz *= most / far; const x = a.hx + a.ox, z = a.hz + a.oz; if (!p.moving || Math.hypot(a.ox + gx, a.oz + gz) < Math.hypot(a.ox, a.oz) || !canWalk(x, z) || canWalk(x + gx, z + gz)) { a.ox += gx; a.oz += gz; } }
      // Never out of the way and into a wall.
      if (Math.abs(a.ox) + Math.abs(a.oz) > .03 && !canWalk(a.hx + a.ox, a.hz + a.oz)) { const back = 1 - Math.min(1, dt * Math.min(7, 1.8 / Math.hypot(a.ox, a.oz))); a.ox *= back; a.oz *= back; }
      a.x = a.hx + a.ox; a.z = a.hz + a.oz;
    });
    folk.forEach((a, i) => { if (!a.here || a.rush) return; for (let j = i + 1; j < folk.length; j++) { const b = folk[j]; if (b.here && !b.rush && Math.abs(a.x - b.x) < 1 && Math.abs(a.z - b.z) < 1) part(a, b, i, dt); } for (const g of guests) part(a, g, i, dt); });
  }
  return { step };
}

/** A visitor's step from `from` to `to` that leaves people standing: past them if there is room, otherwise null. `free(to)` is the ground. */
export function roundPeople(from, to, folk, free) {
  const mx = to.x - from.x, mz = to.z - from.z, long = Math.hypot(mx, mz); if (!long) return to;
  const blocks = (x, z) => folk.find(a => { const reach = girth(a) + GUEST - .06, d = Math.hypot(x - a.x, z - a.z); return d < reach && d < Math.hypot(from.x - a.x, from.z - a.z); }), who = blocks(to.x, to.z); if (!who) return to;
  // Along the edge of them, on the side one is already heading for, or else the left.
  let nx = from.x - who.x, nz = from.z - who.z; const d = Math.hypot(nx, nz) || 1; nx /= d; nz /= d; const way = mx * -nz + mz * nx, first = way < -long * .12 ? -1 : 1;
  for (const s of [first, -first]) { const next = { x: from.x + (-nz * s + nx * .06) * long, z: from.z + (nx * s + nz * .06) * long }; if (!blocks(next.x, next.z) && free(next)) return next; }
  return null;
}
