// The flight of the cranes: round the old cherry in a loose line, down to a field and up again. In the air a crane is a heading,
// a speed and a climb, and each of them changes only as fast as broad wings allow. So it never stands still up there, never
// turns on the spot and never jumps, whatever it is told to do next. Nothing here depends on how many pictures a second there are.
const { PI, sin, cos, min, max, abs, hypot, atan, atan2, sqrt, exp } = Math, TAU = PI * 2, G = 9.8;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, turnBy = d => atan2(sin(d), cos(d));
/** Closer to `goal`, by the same share in a second whatever `dt` is. */
const near = (v, goal, dt, rate) => goal + (v - goal) * exp(-dt * rate);

/** Metres a second on the round; how many fly in the first line (the others keep a wider, higher one). */
export const CRUISE = 7.8, LINE = 4;
// How far apart they fly in the line, as an angle of the round. How sharply, and how steeply, a way down may run.
const GAP = .25, BEND = .15, STEEP = .62, SPARE = .7;

/** A curve through the air, given by four points, with what one wants to know before flying it: `long`, the sharpest `bend` (1 over its
 *  radius), the `steep`est slope, and by how much it is too low for `clear(x, z)`, at worst (`short`) and all in all (`under`), and for the roofs, `solid(x, z)`, which nobody flies through (`hit`). `parts`: how closely one looks. */
export function way(p, clear = null, solid = null, parts = 20) {
  const [A, B, C, D] = p; let long = 0, bend = 0, steep = 0, short = 0, under = 0, hit = 0, lx = A.x, ly = A.y, lz = A.z, turned = 0;
  for (let i = 0; i <= parts; i++) {
    const u = i / parts, v = 1 - u, a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u, k = 3 * v * v, l = 6 * v * u, m = 3 * u * u, x = a * A.x + b * B.x + c * C.x + d * D.x, y = a * A.y + b * B.y + c * C.y + d * D.y, z = a * A.z + b * B.z + c * C.z + d * D.z;
    const dx = k * (B.x - A.x) + l * (C.x - B.x) + m * (D.x - C.x), dy = k * (B.y - A.y) + l * (C.y - B.y) + m * (D.y - C.y), dz = k * (B.z - A.z) + l * (C.z - B.z) + m * (D.z - C.z), flat = hypot(dx, dz), yaw = atan2(dx, dz);
    if (i) { const part = hypot(x - lx, y - ly, z - lz); long += part; if (flat > 1e-3) bend = max(bend, abs(turnBy(yaw - turned)) / max(.05, part)); } lx = x; ly = y; lz = z; turned = yaw;
    steep = max(steep, abs(dy) / max(1e-3, flat)); if (solid && u > .07 && u < .9 && y < 13) hit = max(hit, solid(x, z) + 1.1 - y);
    if (clear && i % 2 === 0 && u > .09 && u < .86) { const low = max(0, clear(x, z) + SPARE - y); short = max(short, low); under += low / parts; }
  }
  return { p, long, bend, steep, short, under, hit };
}
function point(p, u) {
  const v = 1 - u, a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u, A = 3 * v * v, B = 6 * v * u, C = 3 * u * u, at = k => a * p[0][k] + b * p[1][k] + c * p[2][k] + d * p[3][k], by = k => A * (p[1][k] - p[0][k]) + B * (p[2][k] - p[1][k]) + C * (p[3][k] - p[2][k]);
  return { x: at('x'), y: at('y'), z: at('z'), dx: by('x'), dy: by('y'), dz: by('z') };
}
const ahead = (from, yaw, by, y) => ({ x: from.x + sin(yaw) * by, y, z: from.z + cos(yaw) * by });

/** `heart`: the tree they go round, { x, z, top }. `tall(x, z)`: what has to be cleared there, `over(x, z)`: ground and roofs alone; `now()`: seconds; `beat(b, dt, effort)`: one wingbeat after another (life.js). */
export function makeFlight({ cranes, heart, tall, over, now, beat }) {
  const line = b => b.n < LINE ? 0 : 1, rank = b => b.n < LINE ? b.n : b.n - LINE;
  /** The round that belongs to this one just now. It breathes a little, so that no lap is quite like the last. */
  function round(b, t = now()) { const k = rank(b), far = line(b); return { x: heart.x + 2.4 * sin(t * .047), z: heart.z + 2.4 * cos(t * .039), r: 20.5 + far * 8 + k * 1.5 + 1.5 * sin(t * .083 + far * 2 + k * .5), y: heart.top - 1.4 + far * 3.6 + k * .6 + 1.1 * sin(t * .13 + far + k * .7) }; }
  /** Whoever flies before it in the line. */
  function leader(b) { let one = null; for (const o of cranes) if (o.here && o.state === 'ring' && line(o) === line(b) && o.n < b.n && (!one || o.n > one.n)) one = o; return one; }

  /** Wings need room. Whoever comes up behind another holds back a little (`pace`), and on the round goes over it or under it (`lift`). */
  function room(b) { let pace = 1, lift = 0; for (const o of cranes) { if (o === b || !o.here || o.state === 'sit' || o.path?.wait > 0) continue; const dx = o.x - b.x, dy = o.alt - b.alt, dz = o.z - b.z, d = hypot(dx, dy, dz); if (d > 7) continue; if (dx * sin(b.yaw) + dz * cos(b.yaw) > 0) pace = min(pace, mix(.72, 1, smooth(3, 7, d))); if (d < 5) lift += (5 - d) * .6 * (dy < -.3 || dy <= .3 && b.n > o.n ? 1 : -1); } return { pace, lift }; }

  /** Body and wings. `work`: 1 beats, 0 glides on still wings; going from one to the other takes a moment. */
  function wings(b, dt, work, { strong = .86, rate = 1.5 } = {}) {
    b.work = near(b.work ?? 1, work, dt, rate); beat(b, dt, b.work * strong, .92); b.flap += (1 - b.work) * (.05 + .012 * sin(now() * 1.3 + b.luck * 9));
    b.y = b.alt - (b.flap - .12) * .07 * (b.heave ?? 1);                       // wings down, body up
    b.roll = near(b.roll, atan(b.v * b.turn / G), dt, 5); b.fan = near(b.fan, .16 + .2 * abs(b.roll), dt, 3); b.look = near(b.look, clamp(b.turn * .35, -.2, .2), dt, 3);
  }
  function unfold(b, dt) { for (const k of ['feed', 'open', 'stride', 'tip', 'wag', 'bill', 'fluff']) b[k] = near(b[k], 0, dt, 8); b.asleep = 0; }

  /** One moment of the round. From wherever it is, and however it flies, it swings into its place in wide bends. */
  function wheel(b, dt) {
    const c = round(b), dx = b.x - c.x, dz = b.z - c.z, r = max(1, hypot(dx, dz)), a = atan2(dz, dx), off = atan((r - c.r) / 9), first = leader(b);
    b.turn = near(b.turn, clamp(-cos(off) * b.v / r + .9 * turnBy(-(a + off) - b.yaw), -.6, .6), dt, 2.6);
    let pace = CRUISE; if (abs(off) > .6) pace = CRUISE * 1.12; else if (first) { const fx = first.x - c.x, fz = first.z - c.z, gap = turnBy(atan2(fz, fx) - GAP * (b.n - first.n) - a); pace = clamp(first.v / max(1, hypot(fx, fz)) * r * (1 + clamp(gap * .7, -.15, .15)), 6.3, 9.8); }
    b.v = near(b.v, pace, dt, .7); b.yaw = turnBy(b.yaw + b.turn * dt); b.x += sin(b.yaw) * b.v * dt; b.z += cos(b.yaw) * b.v * dt;
    // Coming from afar they stay high until they are close.
    let y = c.y + max(0, r - 34) * .25; for (const s of [0, 1.3, 2.6]) y = max(y, tall(b.x + sin(b.yaw) * b.v * s, b.z + cos(b.yaw) * b.v * s) + 2.2);
    const space = room(b);
    b.climb = near(b.climb, clamp((y - b.alt) * .5 + space.lift, -1.5, 1.7), dt, 1.3); b.alt += b.climb * dt;
    // A few beats, then a glide. The pause runs down the line from the first to the last; whoever has to climb works.
    const pause = smooth(-.15, .45, sin(now() * .62 - rank(b) * .55 - line(b) * 2)); unfold(b, dt); b.heave = near(b.heave ?? 1, 1, dt, 2); b.fly = min(1, b.fly + dt * 2); wings(b, dt, max(1 - pause, smooth(.5, 1.3, b.climb)));
    b.pitch = near(b.pitch, atan2(b.climb, b.v) * .8, dt, 4); b.nod = near(b.nod, 0, dt, 4);
  }

  /** Along a curve: up to the round (`end` is called there, in full flight), or down to stand (`land`). `wait`: seconds on the ground before. */
  function set(b, track, { land = false, wait = 0, hurry = false, end = null } = {}) {
    const up = b.state === 'sit'; if (up) Object.assign(b, { v: .3, turn: 0, climb: 0, alt: b.y, heave: 0, work: 1 });
    Object.assign(b, { state: 'air', path: { ...track, s: 0, u: 0, land, wait, hurry, end, aim: atan2(track.p[1].x - track.p[0].x, track.p[1].z - track.p[0].z) }, due: null, sing: 0, preen: 0, peck: 0, hop: 0, goal: null });
  }
  /** True once it stands. */
  function follow(b, dt) {
    const q = b.path; unfold(b, dt);
    const turned = turnBy(q.aim - b.yaw); if (q.wait > 0 || !q.land && !q.u && b.v < 1 && abs(turned) > .2) {        // still on the ground: it turns to where it will run, and leans forward
      const most = q.hurry ? 5 : 2.4, step = clamp(turned * 4, -most, most) * dt; q.wait -= dt; b.yaw = turnBy(b.yaw + step); b.step += abs(step) * 3; b.stride = near(b.stride, min(.6, abs(turned)), dt, 16); b.tip = near(b.tip, .16, dt, 14); b.fly = max(0, b.fly - dt * 2); b.flap = near(b.flap, 0, dt, 8); b.phase = -.3; return false;
    }
    const left = q.long - q.s, brake = q.land ? 1 - smooth(1, 9, left) : 0, most = (q.land ? clamp(sqrt(.4 + 2 * 2.1 * left), .6, CRUISE) : CRUISE) * (left > 6 ? room(b).pace : 1);
    b.v += clamp(most - b.v, -5 * dt, 2.7 * dt); q.s += b.v * dt; const fast = u => { const d = point(q.p, u); return max(.01, hypot(d.dx, d.dy, d.dz)); }; q.u += b.v * dt / fast(min(1, q.u + b.v * dt / fast(q.u) / 2));      // as far along as it flies, however the curve is drawn out
    const at = point(q.p, min(1, q.u)), flat = hypot(at.dx, at.dz), slope = flat > 1e-3 ? atan2(at.dy, flat) : 0, was = b.yaw;
    if (flat > 1e-3) b.yaw = turnBy(was + turnBy(atan2(at.dx, at.dz) - was) * (1 - exp(-dt * (5 + b.v * 2)))); b.turn = near(b.turn, clamp(turnBy(b.yaw - was) / max(dt, 1e-3), -1.2, 1.2), dt, 6);
    b.x = at.x; b.z = at.z; b.alt = at.y; b.climb = b.v * sin(slope); b.heave = q.land ? 1 - brake : near(b.heave ?? 1, 1, dt, 1.5);
    // Down on set wings, legs out; the last metres are braked with deep, slow beats.
    b.fly = near(b.fly, 1 - .3 * brake, dt, q.land ? 5 : 4); wings(b, dt, q.land ? max(smooth(-.10, .06, slope), smooth(.35, .9, brake)) : 1, { strong: q.land ? .86 + .2 * brake : 1.08 - .22 * smooth(.3, 1, q.u), rate: q.land ? 2.6 : 2 });
    b.pitch = near(b.pitch, slope * .7 + brake * .40, dt, 4); b.nod = near(b.nod, -slope * .35 - brake * .4, dt, 5); b.fan = max(b.fan, brake);
    if (q.u < 1) return false; b.path = null;
    if (!q.land) { const over = (q.u - 1) * fast(1); b.state = 'ring'; b.v *= cos(slope); b.x += sin(b.yaw) * over * cos(slope); b.z += cos(b.yaw) * over * cos(slope); b.y += sin(slope) * over; b.alt += sin(slope) * over; q.end?.(b); return false; }
    b.y = q.p[3].y; b.v = b.turn = b.climb = 0; return true;
  }

  const winged = b => b.v > 2 && b.state !== 'sit';
  /** From the ground, or out of a landing, back to the round: the gentlest of many ways, if possible on the side where the others went (`side`, an angle). Returns its own. */
  function rise(b, { wait = 0, hurry = false, side = null } = {}) {
    const c = round(b, now() + 7), flying = winged(b), y = flying ? b.alt : b.y, p0 = { x: b.x, y, z: b.z }; let best = null, least = 1e9, mine = 0;
    for (let i = 0; i < 15; i++) for (const low of [.6, 4.5]) for (const lift of flying ? [0] : [.12, .32]) for (const out of flying ? [0] : [0, -.7, .7, -1.3, 1.3]) {
      const a = i / 15 * TAU, p3 = { x: c.x + cos(a) * c.r, y: c.y - low, z: c.z + sin(a) * c.r }, d = hypot(p3.x - b.x, p3.z - b.z); if (d < 12) continue; const l = d * .34, p2 = ahead(p3, -a, -l, p3.y - l * .10), yaw = flying ? b.yaw : atan2(p2.x - b.x, p2.z - b.z) + out;
      // First its shape alone; only a way that could be the best one is held against trees and roofs.
      const p = [p0, ahead(b, yaw, l, y + l * (flying ? clamp(b.climb / b.v, -.3, .3) : lift)), p2, p3], shape = way(p, null, null, 10), plain = w => w.bend * 7 + max(0, w.bend - .12) * 25 + w.steep * 2 + max(0, w.steep - .6) * 8 + d / 90 + (side === null ? 0 : .5 * abs(turnBy(a - side))); if (plain(shape) > least + .3) continue;
      const w = way(p, tall, over), cost = plain(w) + w.under * 5 + w.hit * 4; if (cost < least) { least = cost; best = w; mine = a; }
    }
    set(b, best, { wait: flying ? 0 : wait, hurry }); return mine;
  }
  /** Down to `to`, if there is a gentle way from here. If not, it flies on and asks again; the longer it has waited, the less it asks for. */
  function alight(b, to, waited = 0) {
    const end = { x: to.x, y: to.y + b.kind.stand, z: to.z }, p0 = { x: b.x, y: b.alt, z: b.z }, d = hypot(end.x - b.x, end.z - b.z), slope = clamp(b.climb / b.v, -.25, .25), ease = 1 + max(0, waited - 20) * .06; if (d < 14 || cranes.some(o => o !== b && o.path?.land && o.path.s < 15)) return false; let best = null, least = 1e9;
    for (const first of [.3, .5, .75]) for (const side of [0, -.6, .6, -1.2, 1.2]) {
      const l = clamp(d * first, 8, 26), p1 = ahead(b, b.yaw, l, b.alt + slope * l), yaw = atan2(end.x - p1.x, end.z - p1.z) + side, k = clamp(d * .34, 8, 15), w = way([p0, p1, ahead(end, yaw, -k, end.y + k * .30), end], tall); if (w.bend > BEND * ease || w.steep > STEEP * ease || w.short > (ease - 1) * 3) continue;
      const cost = w.bend * 5 + w.steep + w.short; if (cost < least) { least = cost; best = w; }
    }
    if (best) set(b, best, { land: true }); return !!best;
  }
  /** Away over the hills; `end` is called when it is gone. */
  function depart(b, to, end) { const p0 = { x: b.x, y: b.alt, z: b.z }, d = hypot(to.x - b.x, to.z - b.z), l = d * .3, yaw = atan2(to.x - b.x, to.z - b.z), p = [p0, ahead(b, b.yaw, l, b.alt + 2), ahead(to, yaw, -l, to.y - 1), to]; let w = way(p, tall); for (let n = 0; n < 5 && w.short > 0; n++) { p[1].y += w.short; p[2].y += w.short; w = way(p, tall); } set(b, w, { end }); }
  /** In the air from now on: in its place on the round, or, with `from`, coming in from there. */
  function begin(b, from = null) {
    const c = round(b), a = -GAP * rank(b) - line(b) * 2.6 - .9, at = from ?? { x: c.x + cos(a) * c.r, y: c.y, z: c.z + sin(a) * c.r };
    Object.assign(b, { here: true, state: 'ring', x: at.x, y: at.y, z: at.z, alt: at.y, yaw: from ? atan2(c.x - at.x, c.z - at.z) : -a, v: CRUISE, turn: from ? 0 : -CRUISE / c.r, climb: 0, work: 1, heave: 1, fly: 1, roll: 0, pitch: 0, due: null, path: null, spot: null, group: null, goal: null, leaving: false });
  }
  return { wheel, follow, rise, alight, depart, begin, round };
}
