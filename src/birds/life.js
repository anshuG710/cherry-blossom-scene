// How the birds of the valley spend their time. Nothing here draws: each bird is a handful of numbers, and this file says
// where it sits, why it leaves, how it flies there and what it does with its wings on the way. They all keep an eye on
// people. Whoever hurries scares them off; whoever sits still for a while becomes part of the bank, and they come closer.
import { kinds, still } from './kinds.js';

const { PI, sin, cos, min, max, abs, hypot, atan2, sqrt, exp, sign } = Math, TAU = PI * 2;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, turnBy = d => atan2(sin(d), cos(d));
const toward = (v, goal, step) => v + clamp(goal - v, -step, step), ease = (v, goal, k) => v + (goal - v) * min(1, k);

// What sets one kind apart: how many (full build, phones), pace in the air (m/s), wingbeats a second and how wide they are, how it
// keeps up (bound: a burst, then wings shut; glide; steady), how near a stranger may come (`used`: and how much of that the villagers have to keep, whom they know), where it likes to be, and what it sings.
export const HABITS = {
  mejiro:    { many: [6, 3], speed: 6.5, hz: 15, amp: 1.0, way: 'bound', fear: 2.4, likes: { branch: 1 }, stay: [6, 16], song: 'whiteeye' },
  suzume:    { many: [18, 8], speed: 8, hz: 13, amp: 1.05, way: 'bound', fear: 3.0, likes: { ground: .5, wire: .16, roof: .16, rail: .06, branch: .12 }, stay: [18, 50], song: 'sparrow', hops: true },
  tsubame:   { many: [12, 4], speed: 9, hz: 6.5, amp: .85, way: 'glide', fear: 2.6, likes: { wire: 1 }, stay: [10, 30], song: 'swallow' },
  sekirei:   { many: [2, 1], speed: 7, hz: 11, amp: 1.05, way: 'bound', fear: 3.4, likes: { stone: .4, shore: .3, rail: .18, roof: .06, ground: .06 }, stay: [9, 26], song: 'wagtail', walks: .55 },
  uguisu:    { many: [1, 1], speed: 6, hz: 14, amp: 1.0, way: 'bound', fear: 4.5, likes: { branch: 1 }, stay: [16, 40], song: 'warbler' },
  shijukara: { many: [3, 1], speed: 7, hz: 14, amp: 1.0, way: 'bound', fear: 2.2, likes: { branch: .72, post: .14, rail: .08, bench: .06 }, stay: [5, 14], song: 'tit' },
  kawasemi:  { many: [1, 1], speed: 11, hz: 12, amp: .9, way: 'steady', fear: 5, likes: { post: .5, stone: .3, pier: .2 }, stay: [14, 34], song: 'kingfisher' },
  kijibato:  { many: [2, 2], speed: 10, hz: 6, amp: 1.0, way: 'steady', fear: 4, likes: { ground: .45, wire: .28, roof: .20, torii: .07 }, stay: [22, 60], song: 'dove', walks: .32 },
  karasu:    { many: [3, 1], speed: 9.5, hz: 3.6, amp: .72, way: 'steady', fear: 7, used: .55, likes: { roof: .42, wire: .16, torii: .16, ground: .26 }, stay: [20, 60], song: 'crow', walks: .42 },
  tobi:      { many: [1, 1], speed: 9, hz: 2.6, amp: .5, way: 'soar', fear: 9, likes: {}, stay: [30, 90], song: 'kite' },
  kosagi:    { many: [2, 1], speed: 8, hz: 2.7, amp: .66, way: 'steady', fear: 6.5, used: .7, likes: { shallow: 1 }, stay: [60, 160], walks: .2 },
  tancho:    { many: [7, 4], speed: 10, hz: 1.7, amp: .52, way: 'steady', fear: 11, used: .5, likes: { field: 1 }, stay: [90, 200], song: 'crane', walks: .5 },
  magan:     { many: [9, 5], speed: 12, hz: 3.4, amp: .5, way: 'steady', fear: 30, likes: {}, stay: [0, 0], song: 'goose' },
  fukurou:   { many: [1, 1], speed: 6.5, hz: 2.8, amp: .8, way: 'glide', fear: 5, likes: { torii: .4, branch: .4, roof: .2 }, stay: [70, 180], song: 'owl' },
  jobitaki:  { many: [1, 1], speed: 7, hz: 13, amp: 1.0, way: 'bound', fear: 2.4, likes: { post: .34, rail: .22, bench: .16, branch: .16, stone: .12 }, stay: [6, 18], song: 'redstart' },
};
const FLOCK = new Set(['mejiro', 'suzume', 'kijibato']), AWAY = 82, NIGHT = new Set(['fukurou']);

/** Who is in the valley: 0 to 1 of each kind. `day`: days since the fourth of April; `wild`: the simulated numbers (village/wild.js). */
export function census({ day = 0, dark = 0, rain = 0, storm = 0, wild = {} }) {
  const dry = rain < .55 && storm < .4 ? 1 : 0, winter = day > 214 || day < 0 ? 1 - smooth(338, 352, day) : 0, night = dark > .62;
  return { mejiro: 1, suzume: clamp(wild.sparrows ?? 1, .2), tsubame: clamp(wild.swallows ?? smooth(0, 14, day) * (1 - smooth(162, 172, day))) * (night ? 0 : 1), sekirei: night ? 0 : 1, uguisu: 1, shijukara: 1, kawasemi: night || storm > .4 ? 0 : 1, kijibato: 1,
    karasu: dark > .22 ? 0 : 1, tobi: dry && dark < .3 ? 1 : 0, kosagi: storm > .5 || night ? 0 : 1, tancho: dark < .45 && rain < .7 && storm < .5 ? 1 : 0, magan: (day > 3 && day < 16) || (day > 186 && day < 222) ? dry : 0, fukurou: night && dry ? 1 : 0, jobitaki: winter * (night ? 0 : 1) };
}
/** How near a stranger may come, in metres: less and less to somebody who has kept still for `quiet` seconds. */
export const calm = (quiet, sitting = false) => smooth(5, sitting ? 48 : 75, quiet) * (sitting ? 1 : .8);
export const berth = (habit, { quiet = 0, sitting = false, pace = 0 }) => habit.fear * (1 + min(1.2, pace * .35)) * (1 - .74 * calm(quiet, sitting));

/** `groups`: places to be, [{ kind, x, y, z, spots: [{ x, y, z, yaw }], r }] (perches.js). `lie(x, z)`: the height to stand on; `over(x, z)`: what a bird
 *  has to clear; `river`: { at(z), wide(z), level(z) }. `on`: what others want to hear of: stir, sound, shake. */
export function makeLife({ groups, lie, over, river, crowns = [], lite = false, rand = Math.random, on = {} }) {
  const between = (a, b) => a + (b - a) * rand(), one = list => list[Math.floor(rand() * list.length)], tell = (what, ...rest) => on[what]?.(...rest), byKind = {};
  for (const g of groups) (byKind[g.kind] ??= []).push(g);
  const birds = [], flocks = [], make = (name, n) => Object.assign(still(name), { habit: HABITS[name], name, n, luck: rand(), state: 'none', here: false, phase: rand() * TAU, v: 0, wait: rand() * 2, glance: 0, eye: 0, dip: 0, face: rand() * TAU, sing: 0, preen: 0, hop: 0, asleep: 0, until: 0, spot: null, group: null, flock: null, path: null, aim: 0, mood: 0, shift: 0 });
  for (const name in HABITS) for (let n = 0; n < HABITS[name].many[lite ? 1 : 0]; n++) birds.push(make(name, n));
  const all = name => birds.filter(b => b.name === name), flockOf = (list, extra) => { const f = { birds: list, name: list[0].name, group: null, until: 0, ...extra }; for (const b of list) b.flock = f; flocks.push(f); return f; };
  { const s = all('suzume'), share = lite ? 2 : 3; for (let i = 0; i < share; i++) flockOf(s.filter((_, n) => n % share === i)); flockOf(all('mejiro')); flockOf(all('kijibato')); }
  const cranes = all('tancho'), geese = all('magan'), swallows = all('tsubame'); let clock = 0, first = true, E = { eye: { x: 0, y: 2, z: 0 }, ahead: null, visitor: null, threats: [], dark: 0, rain: 0, cold: 0, blossom: 0 };

  // ── Choosing a place ──
  const free = (g, s) => !birds.some(b => b.here && b.spot && b.group === g && hypot(b.spot.x - s.x, b.spot.z - s.z) < (b.kind.big ? .5 : .13) && abs(b.spot.y - s.y) < .3), scare = (b, x, y, z) => { let worst = null; for (const t of E.threats) { const r = t.visitor ? berth(b.habit, t) : b.habit.fear * t.fright * (b.habit.used ?? 1), d = hypot(x - t.x, (y - (t.y ?? y)) * 1.2, z - t.z); if (d < r && (!worst || d - r < worst.by)) worst = { t, by: d - r }; } return worst?.t ?? null; };
  // Whatever lies within a few steps of somebody who sits still.
  let round = [], roundAt = null; const about = v => { if (!roundAt || hypot(roundAt.x - v.x, roundAt.z - v.z) > .6) { roundAt = { x: v.x, z: v.z }; round = groups.filter(g => hypot(g.x - v.x, g.z - v.z) < 7.5 && g.y < v.y + 5.5); } return round; };
  /** A place this kind likes, not too far, away from people – or, once somebody has been quiet for long, rather near them, and where they look. */
  function choose(b, not = null) {
    const likes = Object.entries(b.habit.likes).filter(([k]) => byKind[k]?.length); if (!likes.length) return null; let best = null, top = -1e9; const trust = E.visitor ? calm(E.visitor.quiet, E.visitor.sitting) : 0;
    const close = trust > .15 ? about(E.visitor).filter(g => b.habit.likes[g.kind]) : [];
    for (let i = 0; i < 14; i++) {
      let r = rand() * likes.reduce((a, [, w]) => a + w, 0), kind = likes[0][0]; for (const [k, w] of likes) { if ((r -= w) < 0) { kind = k; break; } } const g = i % 2 && close.length ? one(close) : one(byKind[kind]); if (g === not || g.shut || (E.rain > .5 && g.kind === 'ground' && !b.kind.big)) continue; const far = b.here ? hypot(g.x - b.x, g.z - b.z) : 0; let score = rand() * .7 - far / 70 - (g.shy ?? 0);
      if (scare(b, g.x, g.y, g.z)) continue; if (E.visitor) { const d = hypot(g.x - E.visitor.x, g.z - E.visitor.z); score += trust * 1.2 * exp(-(((d - 2.2) / 4.4) ** 2)) * (.45 + .55 * b.luck); }
      if (E.ahead) { const dx = g.x - E.eye.x, dz = g.z - E.eye.z, d = hypot(dx, dz) || 1, c = (dx * E.ahead.x + dz * E.ahead.z) / d; if (c > .72 && d > 2 && d < (b.kind.big ? 60 : 24)) score += .42; } if (E.dark > .5 && g.kind === 'branch') score += 1; if (score > top) { top = score; best = g; }
    } return best;
  }
  function spotIn(b, g) { if (g.r && !g.spots) { for (let i = 0; i < 8; i++) { const a = rand() * TAU, r = sqrt(rand()) * g.r, x = g.x + cos(a) * r, z = g.z + sin(a) * r, y = lie(x, z); if (over(x, z) - y < .7) return { x, z, y }; } return null; } for (let i = 0; i < 14; i++) { const s = one(g.spots); if (free(g, s)) return s; } return null; }

  // ── In the air ──
  /** What a large bird has to clear: it goes round or over a tree, where a small one slips through. */
  const tall = (x, z) => { let top = over(x, z); for (const c of crowns) { const d = hypot(x - c.x, z - c.z) / c.r; if (d < 1) top = max(top, c.y + (c.top - c.y) * sqrt(1 - d * d)); } return top; };
  const at = { x: 0, y: 0, z: 0 }, curve = (p, u, out) => { const v = 1 - u, a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u; for (const k of ['x', 'y', 'z']) out[k] = a * p[0][k] + b * p[1][k] + c * p[2][k] + d * p[3][k]; return out; };
  /** Off to `to`: a spot to stand on, or with `air` a point to pass through. */
  function fly(b, to, { wait = 0, haste = 1, air = false, lift = null, then = null, lean = null } = {}) {
    const p0 = { x: b.x, y: b.y, z: b.z }, p3 = { x: to.x, y: to.y + (air ? 0 : b.kind.stand), z: to.z }, dx = p3.x - p0.x, dz = p3.z - p0.z, d = hypot(dx, dz), up = lift ?? clamp(d * .13, .05, b.kind.big ? 5 : 2.4), p1 = { x: p0.x + dx * .26, y: p0.y + up * 1.1, z: p0.z + dz * .26 }, p2 = { x: p0.x + dx * .76, y: p3.y + up * .8, z: p0.z + dz * .76 }, bend = d > 4 ? between(-.16, .16) : 0;
    if (lean) { p1.x = p0.x + lean.x; p1.y = p0.y + lean.y; p1.z = p0.z + lean.z; } else { p1.x -= dz * bend; p1.z += dx * bend; p2.x -= dz * bend; p2.z += dx * bend; } const p = [p0, p1, p2, p3];
    for (let n = 0; n < 5; n++) { let short = 0; for (const u of [.14, .26, .38, .5, .62, .74, .86]) { curve(p, u, at); short = max(short, (b.kind.big ? tall(at.x, at.z) + 1.4 : over(at.x, at.z) + .5) - at.y); } if (short <= 0 || d < 1) break; p1.y += short * 1.25; p2.y += short * 1.25; }
    const steps = [0]; let long = 0, was = { ...p0 }; for (let i = 1; i <= 16; i++) { curve(p, i / 16, at); long += hypot(at.x - was.x, at.y - was.y, at.z - was.z); steps.push(long); was = { ...at }; }
    Object.assign(b, { state: 'air', path: { p, steps, long: max(.02, long), s: 0, wait, haste, air, then }, aim: atan2(p1.x - p0.x, p1.z - p0.z), v: b.fly > .5 ? b.v : b.habit.speed * .30, sing: 0, preen: 0, hop: 0, hopping: null });
  }
  /** One wingbeat after another. `effort` 0 glides, 1 works hard. The hand lags behind the arm and folds in on the way up. */
  function beat(b, dt, effort, faster = 1) { const h = b.habit; b.phase += dt * h.hz * TAU * faster; const s = sin(b.phase), c = cos(b.phase), a = h.amp * effort; b.flap = ease(b.flap, .10 + a * (s + .10) + (1 - effort) * (b.kind.big ? .02 : .05), dt * 60); b.hand = -c * a * .52 - (1 - effort) * .06; b.sweep = max(0, c) * a * (b.kind.big ? .34 : .62); }
  function rest(b, dt) { b.flap = ease(b.flap, 0, dt * 14); b.hand = ease(b.hand, 0, dt * 14); b.sweep = ease(b.sweep, 0, dt * 14); b.fan = ease(b.fan, 0, dt * 7); b.pitch = ease(b.pitch, 0, dt * 9); b.roll = ease(b.roll, 0, dt * 9); }
  function inAir(b, dt) {
    const q = b.path, h = b.habit, big = b.kind.big, slow = big ? b.kind.span * 7 : .75; if ((q.wait -= dt) > 0) { b.tip = ease(b.tip, .16, dt * 10); return; }
    b.fly = toward(b.fly, 1, dt / (big ? .32 : .10)); b.feed = ease(b.feed, 0, dt * 12); b.open = ease(b.open, 0, dt * 8); b.stride = ease(b.stride, 0, dt * 8); b.tip = ease(b.tip, 0, dt * 12); b.asleep = 0;
    const left = q.long - q.s, land = q.air ? 0 : clamp(1 - left / slow), cruise = h.speed * q.haste, most = q.air ? cruise : max(big ? 1.6 : .9, cruise * min(1, sqrt(left / (slow * 1.6) + .02))); b.v = b.v > most ? ease(b.v, most, dt * 12) : b.v + (most - b.v) * min(1, dt * (big ? 1.4 : 4.5)); q.s = min(q.long, q.s + b.v * dt);
    let i = 1; while (i < 16 && q.steps[i] < q.s) i++; const u = (i - 1 + clamp((q.s - q.steps[i - 1]) / max(1e-5, q.steps[i] - q.steps[i - 1]))) / 16, px = b.x, pz = b.z; curve(q.p, u, at); const y = at.y, x = at.x, z = at.z; curve(q.p, min(1, u + .03), at); const dx = at.x - x, dy = at.y - y, dz = at.z - z, flat = hypot(dx, dz);
    if (flat > 1e-4) b.aim = atan2(dx, dz); const turn = turnBy(b.aim - b.yaw), step = turn * min(1, dt * (big ? 3.2 : 11)); b.yaw += step; b.roll = ease(b.roll, clamp(step / max(dt, .004) * (big ? .34 : .13), -1.1, 1.1), dt * 7);
    // Small birds work in bursts and shut their wings in between, so their way through the air is a row of shallow waves.
    let effort = 1, wave = 0, tuck = 0; const climb = flat > 1e-4 ? atan2(dy, flat) : 0; if (h.way === 'bound' && q.long > 3) { const k = q.s * 1.35 + b.luck * 9, c = k % 1; wave = (c < .55 ? smooth(0, .55, c) : 1 - smooth(.55, 1, c)) * .20 * sin(clamp(q.s / q.long) * PI); tuck = c > .58 && climb < .35 && !land ? 1 : 0; } else if (h.way === 'glide' || h.way === 'soar') effort = clamp(.35 + climb * 3 + (sin(b.phase * .11 + b.luck * 9) > .1 ? .6 : -.3)); else if (big) effort = clamp(.86 + climb * 1.6, .12, 1.15);
    if (big && climb < -.12 && !land) effort *= .25; b.tuck = ease(b.tuck ?? 0, tuck, dt * 30); effort = mix(effort, 1.12, land) * (1 - b.tuck); beat(b, dt, effort, 1 + land * .12); b.sweep = max(b.sweep, b.tuck); b.fly = min(b.fly, 1 - b.tuck * .5) - land * (big ? .22 : .10) * clamp((left < slow ? 1 : 0));
    b.x = x; b.z = z; b.y = y + wave - b.flap * (big ? .06 * b.kind.span : .012); b.pitch = ease(b.pitch, climb * .75 + land * (big ? .42 : .85), dt * 12); b.fan = ease(b.fan, land > 0 ? 1 : .18, dt * 10); b.look = ease(b.look, 0, dt * 9); b.nod = ease(b.nod, -climb * .4 - land * .5, dt * 9); b.wag = ease(b.wag, -land * .3, dt * 9); b.bill = b.sing > 0 ? b.bill : 0;
    if (q.s >= q.long - .004) { const then = q.then; b.path = null; if (q.air) { b.state = 'none'; then?.(b); return; } b.state = 'sit'; b.y = q.p[3].y; b.v = 0; b.face = b.yaw; b.wait = between(.2, .8); b.eye = 0; b.shift = 1; b.waver = 1; if (b.group?.kind === 'branch') tell('shake', b); then?.(b); }
  }

  // ── At rest ──
  function gaze(b, dt) {
    const big = b.kind.big, k = dt * (b.name === 'fukurou' ? 2.4 : big ? 5 : 24); b.asleep = ease(b.asleep, E.dark > .72 && !NIGHT.has(b.name) && b.state === 'sit' ? 1 : 0, dt * .6);
    if (b.preen > 0) { b.preen -= dt; b.glance = 0; b.eye = (b.luck > .5 ? 1 : -1) * 1.9; b.dip = -.62 + .16 * sin(clock * 17 + b.luck * 9); }
    else if ((b.glance -= dt) < 0) { b.glance = big ? between(1.2, 4.5) : between(.25, 1.7); const seen = E.visitor && hypot(E.visitor.x - b.x, E.visitor.z - b.z) < (b.name === 'fukurou' ? 24 : 9) && rand() < .45; b.eye = seen ? clamp(turnBy(atan2(E.visitor.x - b.x, E.visitor.z - b.z) - b.yaw), -2.2, 2.2) : between(-1.25, 1.25) * (big ? .7 : 1); b.dip = seen ? -.12 : between(-.28, .22); if (rand() < (E.dark > .6 ? 0 : .075) && b.sing <= 0) b.preen = between(1.6, 4.5); }
    const sleep = smooth(.3, 1, b.asleep); b.look = ease(b.look, mix(b.eye, b.luck > .5 ? 2.3 : -2.3, sleep), k); b.nod = ease(b.nod, mix(b.dip + (b.sing > 0 ? .34 : 0), -.55, sleep), k); b.fluff = ease(b.fluff, big ? 0 : max(.34 * E.cold, .42 * sleep, .30 * min(1, E.rain), b.shake > 0 ? .5 : 0), dt * 1.6);
    if (b.sing > 0) { b.sing -= dt; b.bill = .25 + .6 * abs(sin(clock * (big ? 9 : 23) + b.luck * 5)); b.tip = ease(b.tip, big ? -.05 : -.16, dt * 8); b.wag = .10 * sin(clock * 31); } else { b.bill = ease(b.bill, 0, dt * 20); if (b.state === 'sit' && !b.bow) b.tip = ease(b.tip, 0, dt * 9); }
  }
  /** Feet on something: fold up, steady yourself, look about. */
  function settle(b, dt) { const big = b.kind.big; b.fly = toward(b.fly, 0, dt / (big ? .5 : .16)); b.waver = ease(b.waver ?? 0, 0, dt * 5); rest(b, dt); b.flick = max(0, (b.flick ?? 0) - dt); b.open = big ? toward(b.open, b.flick > .5 ? 1 : 0, dt * 3.4) : ease(b.open, b.flick > 0 ? .30 : 0, dt * 22); if (big && b.open > .02) { b.phase += dt * b.habit.hz * TAU * .8; b.flap = b.open * (.40 + .38 * sin(b.phase)); b.hand = -cos(b.phase) * .3 * b.open; b.sweep = (1 - b.open) * .6; b.fan = b.open; } if (b.waver > .02) b.tip = sin(b.waver * 13) * .12 * b.waver; b.yaw += turnBy(b.face - b.yaw) * min(1, dt * (big ? 3 : 13)); }
  function sit(b, dt) {
    settle(b, dt); gaze(b, dt); const h = b.habit; b.wag = b.sing > 0 ? b.wag : b.name === 'sekirei' ? .30 * max(0, sin(clock * 9 + b.luck * 6)) * (sin(clock * .9 + b.luck * 7) > -.2 ? 1 : 0) : b.name === 'jobitaki' ? .10 * sin(clock * 38) * smooth(.75, .95, sin(clock * 1.1 + b.luck * 9)) : ease(b.wag, 0, dt * 8);
    if (b.asleep > .4) return; const seat = b.group?.kind, low = b.group?.r !== undefined || seat === 'shore'; b.wait -= dt; b.hop = max(0, b.hop - dt * 6.5); b.shake = max(0, (b.shake ?? 0) - dt);
    if (low && h.hops) {      // sparrows: both feet at once, then two or three quick pecks
      if (b.hopping) { const u = 1 - b.hop; b.x = mix(b.hopping.x0, b.hopping.x1, u); b.z = mix(b.hopping.z0, b.hopping.z1, u); b.y = mix(b.hopping.y0, b.hopping.y1, u) + sin(u * PI) * .055; if (b.hop <= 0) b.hopping = null; } b.peck = max(0, (b.peck ?? 0) - dt); const bite = b.peck > 0 ? abs(sin(b.peck * 11)) : 0; b.feed = ease(b.feed, b.peck > 0 ? .85 : 0, dt * 16); b.tip = ease(b.tip, bite * .52, dt * 30);
      if (b.wait < 0) { b.wait = between(.3, 1.9); if (rand() < .52) { let a = b.yaw + between(-1.1, 1.1); const g = b.group; if (hypot(b.x - g.x, b.z - g.z) > g.r * 1.1) a = atan2(g.x - b.x, g.z - b.z); const l = between(.10, .22), x1 = b.x + sin(a) * l, z1 = b.z + cos(a) * l; b.face = a; b.hop = 1; b.hopping = { x0: b.x, y0: b.y, z0: b.z, x1, z1, y1: lie(x1, z1) + b.kind.stand }; } else b.peck = between(.4, 1.3); }
    } else if (low && h.walks) wander(b, dt);
    else if (b.wait < 0) { b.wait = between(1.2, 5) * (b.kind.big ? 1.8 : 1); const r = rand(); if (r < .30) { b.face = (b.spot?.yaw ?? b.yaw) + (b.spot?.yaw === undefined ? between(-1.2, 1.2) : (rand() < .5 ? PI : 0) + between(-.35, .35)); b.hop = b.kind.big ? 0 : 1; } else if (r < .42) b.flick = b.kind.big ? between(1.6, 2.6) : .16; else if (r < .50) b.shake = .5; }
    if (!low && !b.kind.big && b.spot) b.y = b.spot.y + b.kind.stand + sin(b.hop * PI) * .035;
  }
  /** On foot, with pauses to pick something up. */
  function wander(b, dt, ground = lie) {
    if (b.flick > 0) { b.stride = ease(b.stride, 0, dt * 9); b.pace = 0; return; }
    const h = b.habit, k = b.kind, tall = k.stand > .2, reach = k.stand * (tall ? .62 : 1.2);
    if (b.goal) { const dx = b.goal.x - b.x, dz = b.goal.z - b.z, d = hypot(dx, dz); b.face = atan2(dx, dz); const off = abs(turnBy(b.face - b.yaw)), v = h.walks * (b.hurry ?? 1) * clamp(1.3 - off) * clamp(d / .25, .3, 1); b.pace = ease(b.pace ?? 0, v, dt * 6); if (d < .06 + k.stand * .1) { b.goal = null; b.wait = between(.6, 2.6) * (tall ? 1.6 : 1); b.hurry = 1; } } else b.pace = ease(b.pace ?? 0, 0, dt * 9);
    if (b.pace > .01) { b.x += sin(b.yaw) * b.pace * dt; b.z += cos(b.yaw) * b.pace * dt; b.y = ease(b.y, ground(b.x, b.z) + k.stand, dt * 10); b.step += dt * b.pace / reach * PI; } b.stride = ease(b.stride, clamp(b.pace / (h.walks * .7)), dt * 9);
    if (b.pace > .03 && !b.goalHigh) b.nod += (tall ? .10 : .20) * sin(b.step * 2) * b.stride * min(1, dt * 14);                    // the head stays behind and catches up
    const picks = !b.goal && b.pace < .02 && (b.peck ?? 0) > 0; b.peck = max(0, (b.peck ?? 0) - dt); b.feed = ease(b.feed, picks ? 1 : 0, dt * (tall ? 2.6 : 8)); if (!tall) b.tip = ease(b.tip, picks ? .30 * abs(sin(b.peck * 9)) : 0, dt * 18); else if (picks && b.feed > .9) { b.nod = ease(b.nod, .12 * sin(clock * 6 + b.luck * 9), dt * 9); b.look = ease(b.look, .2 * sin(clock * .9 + b.luck * 7), dt * 4); }
    if (!b.goal && b.wait < 0) { b.wait = between(1.2, 4) * (tall ? 1.5 : 1); if (tall && rand() < .07) b.flick = between(1.6, 2.8); else if (rand() < (tall ? .42 : .55)) { const g = b.group, r = g?.r ?? 1.2, a = rand() * TAU, l = sqrt(rand()) * r; let to = g?.r ? { x: g.x + cos(a) * l, z: g.z + sin(a) * l } : { x: b.x + cos(a) * .5, z: b.z + sin(a) * .5 }; if (g?.spots?.length && !g.r) to = one(g.spots); const d = hypot(to.x - b.x, to.z - b.z), most = tall ? 3.5 : 1.4; if (d > most) to = { x: b.x + (to.x - b.x) / d * most, z: b.z + (to.z - b.z) / d * most }; if (!tall || !birds.some(o => o !== b && o.here && o.kind.big && hypot((o.goal ?? o).x - to.x, (o.goal ?? o).z - to.z) < 1.5)) b.goal = to; } else { b.peck = tall ? between(3, 7) : between(.6, 1.6); b.wait = b.peck + between(.4, 1.5); } }
  }

  // ── Coming and going ──
  const gate = () => { const a = rand() * TAU; return { x: cos(a) * AWAY - 6, y: between(16, 30), z: sin(a) * AWAY - 10 }; };
  function place(b, g, s) { Object.assign(b, { here: true, state: 'sit', group: g, spot: s, x: s.x, y: s.y + b.kind.stand, z: s.z, fly: 0, yaw: s.yaw !== undefined ? s.yaw + (rand() < .5 ? PI : 0) : rand() * TAU, until: clock + between(...b.habit.stay) * rand(), path: null }); b.face = b.yaw; }
  const go = (b, g, s, more) => { b.group = g; b.spot = s; b.goal = null; b.until = clock + between(...b.habit.stay); fly(b, s, more); };
  function leave(b) { if (b.state === 'leaving' || !b.here) return; b.spot = b.group = null; const to = b.name === 'karasu' ? { x: -74 - b.n * 5, y: 24 + b.n * 2, z: -58 - b.n * 6 } : gate(); fly(b, to, { air: true, wait: b.n * .35 * rand(), lift: 7, then: q => { q.here = false; q.state = 'none'; } }); b.leaving = true; }
  function arrive(b) { const g = choose(b), s = g && spotIn(b, g); if (!s) return; Object.assign(b, gate(), { here: true, leaving: false, fly: 1, v: b.habit.speed, feed: 0, asleep: 0 }); go(b, g, s); }
  /** Startled: up and away from whoever came too near, the whole company at once. */
  function flee(b, who) { const list = b.flock?.birds.filter(q => q.here && hypot(q.x - b.x, q.z - b.z) < 5) ?? [b]; let g = choose(b, b.group); if (!g) return; if (list.length > 2) tell('sound', 'flutter', b, min(1, list.length / 6)); for (const q of list) { const s = spotIn(q, g); if (s) go(q, g, s, { wait: q === b ? 0 : between(.02, .22), haste: 1.2, lift: q.kind.big ? 2.5 : 1.4 }); q.alarm = clock; } if (b.flock) { b.flock.group = g; b.flock.until = clock + between(...b.habit.stay); } }

  // Those with a life of their own.
  const hearts = groups.filter(g => g.kind === 'hunt');
  /** Falls in with a round that somebody else would already be flying: no faster than wings allow, sooner or later in step. */
  function join(b, x, z, dt, most) { const dx = x - b.x, dz = z - b.z, d = hypot(dx, dz), go = min(d, most * dt); if (d < .02 + most * dt) b.joined = true; if (d > 1e-6) { b.x += dx / d * go; b.z += dz / d * go; } return d; }
  function hawk(b, dt) {      // swallows: low over water and fields, turning on a wingtip, now and then a sip in full flight
    const h = b.heart ?? hearts[0] ?? { x: 0, z: 0, y: 1 }; b.s ??= b.luck * 90; const f = q => [h.x + sin(q * .83 + b.luck * 9) * (h.a ?? 9) + sin(q * .29) * 5, h.z + sin(q * .61 + 2 + b.luck * 5) * (h.b ?? 9) + cos(q * .37 + b.luck) * 5], [x0, z0] = f(b.s), [xq, zq] = f(b.s + .05);
    // A wide round is not flown faster than a small one.
    b.s += dt * min(1.2, (9 + b.luck * 3) / max(1, hypot(xq - x0, zq - z0) / .05)); const s = b.s, [x, z] = f(s), [x1, z1] = f(s + .05), level = river.level(z), wet = lie(x, z) < level + .05, sip = wet && sin(s * .47 + b.luck * 30) > .965, y = max(over(x, z), level) + (sip ? .10 : .55 + 1.5 * (1 + sin(s * .9 + b.luck * 8))) - (E.rain > .1 ? .2 : 0);
    const oy = b.y, ox = b.x, oz = b.z; if (b.joined) { b.x = x; b.z = z; } else join(b, x, z, dt, 15); const vx = (b.x - ox) / max(dt, .004), vz = (b.z - oz) / max(dt, .004); b.y += clamp(ease(b.y, max(y, over(b.x, b.z) + .25, over(b.x + vx * .45, b.z + vz * .45) + .4, over(b.x + vx * .9, b.z + vz * .9) + .3), dt * 4.2) - b.y, -7 * dt, 8.5 * dt); const yaw = b.joined ? atan2(x1 - x, z1 - z) : atan2(vx, vz), step = turnBy(yaw - b.yaw); b.yaw += step * min(1, dt * 14); b.roll = ease(b.roll, clamp(step / max(dt, .008) * .10, -1.15, 1.15), dt * 7); b.fly = toward(b.fly, 1, dt * 9); const rise = (b.y - oy) / max(dt, .004); b.pitch = ease(b.pitch, clamp(rise * .12, -.5, .5), dt * 6);
    beat(b, dt, clamp(.25 + rise * .45 + (sin(s * 2.3 + b.luck * 20) > -.1 ? .75 : -.2))); b.sweep = max(b.sweep, .25 * (1 - min(1, abs(b.flap) * 2))); b.fan = ease(b.fan, abs(b.roll) > .5 ? .8 : .1, dt * 8); b.look = b.nod = b.tip = b.wag = 0; if (sip && b.y < level + .2 && clock - (b.sipped ?? -9) > 3) { b.sipped = clock; tell('stir', b.x, b.z, .28); }
    if (clock > b.until) { b.until = clock + between(20, 70); if (rand() < .45) { const g = choose(b), p = g && spotIn(b, g); if (p) { b.joined = false; go(b, g, p); b.until = clock + between(8, 26); return; } } b.heart = one(hearts); b.joined = false; }
  }
  function soar(b, dt) {      // the kite hangs on the warm air; its tail does the steering
    b.a = (b.a ?? b.luck * TAU) + dt * .125; const a = b.a, x = -8 + cos(a) * 30 + sin(a * .37) * 14, z = 2 + sin(a) * 27, y = 24 + sin(a * .7) * 5 + sin(clock * .3) * .8; b.x = ease(b.x, x, b.fly < 1 ? 1 : dt * 3); b.z = ease(b.z, z, b.fly < 1 ? 1 : dt * 3); b.y = ease(b.y, y, b.fly < 1 ? 1 : dt * 2); b.fly = 1; b.yaw = atan2(-sin(a) * 30 + cos(a * .37) * 5.2, cos(a) * 27); b.roll = -.30 + .10 * sin(clock * .8); const work = smooth(.90, .99, sin(clock * .19 + b.luck * 9)); beat(b, dt, work); b.flap += .10 * (1 - work) + .02 * sin(clock * 2.1); b.sweep = max(b.sweep, .10); b.fan = .35 + .15 * sin(clock * .7); b.wag = .05 * sin(clock * 1.3); b.pitch = .03; b.look = .35 * sin(clock * .5); b.nod = -.35; }
  function fish(b, dt) {      // the egret: a statue, a slow step, a stab
    settle(b, dt); const s = b.spot; b.wait -= dt; b.fluff = 0; if (b.goal) { const dx = b.goal.x - b.x, dz = b.goal.z - b.z, d = hypot(dx, dz); b.face = atan2(dx, dz); b.pace = ease(b.pace ?? 0, b.habit.walks * clamp(1.2 - abs(turnBy(b.face - b.yaw))) * (.55 + .45 * sin(b.step)), dt * 5); b.x += sin(b.yaw) * b.pace * dt; b.z += cos(b.yaw) * b.pace * dt; b.y = ease(b.y, lie(b.x, b.z) + b.kind.stand, dt * 4); b.step += dt * 2.1; b.stride = ease(b.stride, 1, dt * 4); if (d < .08) { b.goal = null; b.wait = between(2, 7); } } else { b.stride = ease(b.stride, 0, dt * 4); b.pace = 0; }
    if (b.stab !== undefined) { const t = b.stab += dt; b.look = ease(b.look, 0, dt * 6); if (t < b.hold) { b.feed = ease(b.feed, .52, dt * 1.7); b.nod = ease(b.nod, .15, dt * 3); b.tip = ease(b.tip, .10, dt * 3); } else if (t < b.hold + .55) { b.feed = ease(b.feed, 1, dt * 22); b.tip = ease(b.tip, .28, dt * 22); b.nod = ease(b.nod, -.1, dt * 20); if (!b.struck && t > b.hold + .09) { b.struck = true; const l = b.kind.stand * 1.15; tell('stir', b.x + sin(b.yaw) * l, b.z + cos(b.yaw) * l, .5); tell('sound', 'plop', b, .35); } } else if (t < b.hold + 1.7) { b.feed = ease(b.feed, 0, dt * 4); b.tip = ease(b.tip, 0, dt * 5); b.nod = ease(b.nod, .55 + .1 * sin(t * 20), dt * 6); b.bill = .25 * abs(sin(t * 14)); } else { b.stab = undefined; b.wait = between(3, 9); } }
    else { gaze(b, dt); b.feed = ease(b.feed, 0, dt * 2); b.tip = ease(b.tip, 0, dt * 4); if (b.wait < 0) { b.wait = between(3, 9); const r = rand(); if (r < .48 && b.group) { const i = b.group.spots.indexOf(s), to = b.group.spots[clamp(i + (rand() < .5 ? -1 : 1), 0, b.group.spots.length - 1)]; if (to && to !== s) { b.goal = { x: to.x, z: to.z }; b.spot = to; } } else if (r < .85) { b.stab = 0; b.hold = between(1.2, 3.5); b.struck = false; } else b.face = b.yaw + between(-1, 1); } }
  }
  function plunge(b) { const z = b.z + between(-2.5, 2.5), side = sign(b.x - river.at(z)) || 1, x = river.at(z) + side * river.wide(z) * between(.35, .7), y = river.level(z) + .02, home = { g: b.group, s: b.spot }; fly(b, { x, y, z }, { air: true, haste: .8, lift: .35, then: q => { tell('stir', x, z, .8); tell('sound', 'plop', q, .9); q.v = 1.2; q.fly = .5; if (home.s) go(q, home.g, home.s, { haste: .8, lift: .6 }); } }); }

  // ── Cranes: now a slow ring in the sky, now down in the fields, pacing, feeding, dancing ──
  const troop = { mode: 'sky', until: 40, field: null, dance: null };
  const ring = (i, t) => { const a = t * (.062 + i * .0011) + i * .21 + (i > 3 ? 2.6 : 0), R = 22 + i * 2.4; return { x: -6 + cos(a) * R, z: -26 + sin(a) * R * .72, y: 17 + i * .7 + sin(a * 2 + i) * 1.8, yaw: atan2(-sin(a) * R, cos(a) * R * .72), a }; };
  function aloft(b, dt) { const i = b.n, r = ring(i, clock); b.fly = toward(b.fly, 1, dt * 2); if (b.joined) { b.x = r.x; b.z = r.z; } else { const dx = r.x - b.x, dz = r.z - b.z; if (join(b, r.x, r.z, dt, 9.5) > 4) r.yaw = atan2(dx, dz); } const glide = smooth(-.2, .55, sin(clock * .31 + i * 1.9)); beat(b, dt, 1 - glide * .93); b.y = ease(b.y, r.y, dt * (b.joined ? 3 : .8)) - b.flap * .02; b.yaw += turnBy(r.yaw - b.yaw) * min(1, dt * 2); b.roll = ease(b.roll, -.22 * (1 - .4 * glide), dt * 2); b.pitch = ease(b.pitch, .02, dt); b.look = b.nod = b.tip = 0; b.fan = .2; }
  function pace(b, dt) {
    settle(b, dt); const d = troop.dance, g = troop.field; b.wait -= dt; b.fluff = 0; b.wag = ease(b.wag, 0, dt * 3);
    if (d && (d.a === b || d.b === b)) { step(b, dt, d); return; } if (b.preen > 0 || b.sing > 0 || (!b.goal && !(b.peck > 0))) gaze(b, dt); else { b.look = ease(b.look, 0, dt * 3); b.nod = ease(b.nod, 0, dt * 3); b.bill = 0; } wander(b, dt); if (b.pace > .02) b.nod = ease(b.nod, .06 * sin(b.step * 2), dt * 6);
    if (g && hypot(b.x - g.x, b.z - g.z) > g.r * 1.5 && !b.goal) b.goal = { x: g.x + between(-1, 1), z: g.z + between(-1, 1) };
  }
  /** A dance for two: bow, leap with open wings, bow again; then both call with their bills to the sky. */
  function step(b, dt, d) {
    const other = d.a === b ? d.b : d.a, lead = d.a === b, t = d.t - (lead ? 0 : .55), dx = other.x - b.x, dz = other.z - b.z, far = hypot(dx, dz); b.face = atan2(dx, dz) + (lead ? .25 : -.25) * sin(d.t * .8); b.preen = b.peck = 0; b.goal = null; b.look = ease(b.look, 0, dt * 6); if (far > 2.6 && t < 1.5) { b.x += dx / far * dt * .8; b.z += dz / far * dt * .8; b.step += dt * 5; b.stride = ease(b.stride, 1, dt * 5); } else b.stride = ease(b.stride, 0, dt * 6);
    const beatIn = 2.5, k = t / beatIn, bar = Math.floor(k), u = k - bar, stand = lie(b.x, b.z) + b.kind.stand; let up = 0, bow = 0, open = 0, sky = 0, call = 0; if (t > 0 && bar < 3) { bow = smooth(0, .16, u) * (1 - smooth(.26, .38, u)); open = smooth(.22, .40, u) * (1 - smooth(.78, .98, u)); const hop = clamp((u - .40) / .30); up = sin(hop * PI) * (.85 - .15 * bar) * (hop > 0 && hop < 1 ? 1 : 0); sky = open * .55; } else if (bar >= 3 && t < beatIn * 3 + 5) { call = smooth(0, .4, t - beatIn * 3) * (1 - smooth(4.2, 5, t - beatIn * 3)); if (!d.called && lead && call > .5) { d.called = true; tell('sound', 'crane', b, 1); } }
    b.feed = ease(b.feed, bow * .62, dt * 9); b.tip = ease(b.tip, bow * .16 - open * .16 - call * .12, dt * 8); b.nod = ease(b.nod, sky + call * 1.05, dt * 7); b.open = ease(b.open, open, dt * 9); b.bill = call * (.35 + .45 * abs(sin(clock * 7.5 + (lead ? 0 : 1.4)))); b.y = stand + up; if (open > .02) { b.phase += dt * 1.6 * TAU; b.flap = open * (.42 + .42 * sin(b.phase)); b.hand = -cos(b.phase) * .3 * open; b.sweep = max(0, cos(b.phase)) * .2; b.fan = open; } if (up > .02) b.stride = ease(b.stride, .5, dt * 8);
  }
  function drill(dt, want) {
    const out = cranes.filter(b => b.here); if (!out.length) return; const fields = byKind.field ?? [], T = troop, down = T.mode === 'field', close = down && out.some(b => { const t = scare(b, b.x, b.y - b.kind.stand, b.z); return !!t; });
    if (down && (clock > T.until || close || !want)) { T.mode = 'sky'; T.dance = null; T.until = clock + between(70, 130); out.forEach((b, i) => { b.goal = null; b.group = b.spot = null; b.joined = false; const r = ring(b.n, clock + 5); fly(b, { x: r.x, y: r.y, z: r.z }, { air: true, wait: i * between(.15, .45) * (close ? .4 : 1), lift: 3.5, then: q => { q.state = 'ring'; } }); }); if (rand() < .7) tell('sound', 'crane', out[0], .8); }
    else if (T.mode === 'sky' && clock > T.until && want && fields.length) { let best = null, top = -1e9; for (const g of fields) { if (g.shut || scare(out[0], g.x, g.y, g.z)) continue; const dx = g.x - E.eye.x, dz = g.z - E.eye.z, d = hypot(dx, dz) || 1, seen = E.ahead ? (dx * E.ahead.x + dz * E.ahead.z) / d : 0, score = rand() * .7 + (seen > .72 && d > 13 && d < 60 ? .9 : 0) - d / 200; if (score > top) { top = score; best = g; } } T.until = clock + 25; if (best) { T.mode = 'field'; T.field = best; T.until = clock + between(...HABITS.tancho.stay); T.next = clock + between(16, 34); out.forEach((b, i) => { const a = i * 2.4, r = best.r * sqrt((i + .5) / out.length) * .85, x = best.x + cos(a) * r, z = best.z + sin(a) * r, s = { x, z, y: lie(x, z) }, yaw = b.yaw; b.joined = false; go(b, best, s, { wait: i * 1.1, lean: { x: sin(yaw) * 14, y: 0, z: cos(yaw) * 14 } }); }); } }
    // Room for everybody: who comes too near stops, and both step aside. Dancers need the breadth of their wings.
    if (down) for (let i = 0; i < out.length; i++) for (let j = 0; j < i; j++) { const a = out[i], b = out[j]; if (a.state !== 'sit' || b.state !== 'sit') continue; const D = T.dance, room = D && (D.a === a && D.b === b || D.a === b && D.b === a) ? 1.9 : 1.05, dx = a.x - b.x, dz = a.z - b.z, d = hypot(dx, dz); if (d >= room) continue; const by = min(dt * .55, (room - d) / 2), nx = d > .01 ? dx / d : sin(a.luck * 9), nz = d > .01 ? dz / d : cos(a.luck * 9); for (const [q, way] of [[a, 1], [b, -1]]) { if (q.goal && (q.goal.x - q.x) * nx * way + (q.goal.z - q.z) * nz * way < 0) q.goal = null; q.x += nx * by * way; q.z += nz * by * way; q.y = ease(q.y, lie(q.x, q.z) + q.kind.stand, dt * 10); q.step += by * 7; q.stride = ease(q.stride, .8, dt * 14); } }
    if (T.dance) { T.dance.t += dt; if (T.dance.t > 13.4 || !T.dance.a.here || T.dance.a.state === 'air') { for (const b of [T.dance.a, T.dance.b]) { b.open = 0; b.wait = between(1, 3); } T.dance = null; T.next = clock + between(22, 60); } } else if (down && clock > (T.next ?? 0)) { const ready = out.filter(b => b.state === 'sit' && b.fly < .05); T.next = clock + 9; if (ready.length > 1) { const a = one(ready), near = ready.filter(b => b !== a).sort((p, q) => hypot(p.x - a.x, p.z - a.z) - hypot(q.x - a.x, q.z - a.z))[0]; if (hypot(near.x - a.x, near.z - a.z) < 6) T.dance = { a, b: near, t: 0 }; } }
  }
  // ── Geese, on their way through: once in a while a wedge crosses the whole sky ──
  const wedge = { t: 1e9, next: between(18, 50) };
  /** The lowest they may fly on that line and still be well above trees, roofs and the bell on its hill. */
  const above = w => { let top = 0; for (let s = -220; s < 236; s += 5) for (const o of [-10, 0, 10]) top = max(top, over(w.x + w.dx * s + w.dz * o, -20 + w.dz * s - w.dx * o)); return top + 9; };
  function migrate(dt, some) {
    if (wedge.t > 1e8) { if (some && (wedge.next -= dt) < 0) { for (let i = 0, low = 1; low > 0 && i < 12; i++) { const a = E.spring ? between(-.35, .35) + PI : between(-.35, .35); Object.assign(wedge, { t: 0, dx: sin(a), dz: cos(a), x: between(-26, 14), y: between(34, 44) }); low = above(wedge) - wedge.y; if (low > 0 && i === 11) wedge.y += low; } tell('sound', 'goose', { x: 0, y: 40, z: -60 }, 1); } else { for (const b of geese) b.here = false; return; } }
    wedge.t += dt; const s = wedge.t * HABITS.magan.speed - 190; if (s > 230) { wedge.t = 1e9; wedge.next = between(150, 320); return; } geese.forEach((b, i) => { const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1, back = row * 2.3 + sin(clock * .5 + i) * .25, out = side * row * 1.75 + sin(clock * .37 + i * 2) * .2, px = b.x; b.here = true; b.state = 'wedge'; b.x = wedge.x + wedge.dx * (s - back) + wedge.dz * out; b.z = -20 + wedge.dz * (s - back) - wedge.dx * out; b.y = wedge.y + sin(clock * .6 + i) * .3; b.yaw = atan2(wedge.dx, wedge.dz); b.fly = 1; b.pitch = 0; b.roll = .04 * sin(clock + i); beat(b, dt, .92); b.look = b.nod = b.tip = 0; b.fan = 0; });
  }

  /** One moment. `env`: day (since 4 April), dark, rain, storm, cold 0–1, wild, eye, ahead, visitor { x, y, z, quiet, sitting, pace }, threats [{ x, y, z, fright, pace }]. */
  function step1(dt, env) {
    clock += dt; Object.assign(E, env); E.threats = [...(env.threats ?? [])]; if (env.visitor) E.threats.push({ ...env.visitor, visitor: true }); E.spring = env.day < 60 || env.day > 330; const here = census(env);
    if (first) { first = false; for (const f of flocks) { const g = choose(f.birds[0]); f.group = g; f.until = clock + between(...HABITS[f.name].stay); if (g) for (const b of f.birds) { const s = spotIn(b, g); if (s) place(b, g, s); } } for (const b of birds) if (!b.flock && b.n < Math.round(here[b.name] * HABITS[b.name].many[lite ? 1 : 0]) && Object.keys(b.habit.likes).length) { if (b.name === 'tancho') { Object.assign(b, ring(b.n, clock), { here: true, state: 'ring', fly: 1, joined: true }); continue; } if (b.name === 'tsubame') { b.heart = one(hearts); Object.assign(b, { x: b.heart?.x ?? 0, y: 2.5, z: b.heart?.z ?? 0, here: true, state: 'hawk', fly: 1, until: clock + between(10, 60) }); continue; } const g = choose(b), s = g && spotIn(b, g); if (s) place(b, g, s); } }
    for (const b of birds) {
      if (b.name === 'magan') continue; const many = here[b.name] * b.habit.many[lite ? 1 : 0], want = b.n < Math.round(many);
      if (!b.here) { if (want && (b.wait -= dt) < 0) { b.wait = between(2, 14); if (b.name === 'tobi') { Object.assign(b, { here: true, state: 'soar', fly: 0, leaving: false }); soar(b, dt); } else if (b.name === 'tancho') Object.assign(b, gate(), { here: true, state: 'ring', fly: 1, joined: false, leaving: false }); else if (b.name === 'tsubame') Object.assign(b, gate(), { here: true, state: 'hawk', heart: one(hearts), fly: 1, joined: false, leaving: false, until: clock + between(20, 60) }); else arrive(b); } continue; }
      if (!want && !b.leaving && b.state !== 'air') { if (b.name === 'tancho' && troop.mode === 'field') continue; leave(b); }
      if (b.state === 'air') { inAir(b, dt); if (b.state === 'none' && b.here) b.state = b.name === 'tsubame' ? 'hawk' : b.name === 'tancho' ? 'ring' : 'none'; continue; }
      if (b.state === 'hawk') { hawk(b, dt); continue; } if (b.state === 'soar') { soar(b, dt); continue; } if (b.state === 'ring') { aloft(b, dt); continue; } if (b.state !== 'sit') { b.here = false; continue; }
      if (b.name === 'tancho') { pace(b, dt); continue; }
      const who = b.asleep < .5 && scare(b, b.x, b.y - b.kind.stand, b.z); if (who) { flee(b, who); continue; }
      if (b.name === 'kosagi') fish(b, dt); else sit(b, dt); if (b.asleep > .4) continue;
      if (!b.flock && clock > b.until && b.sing <= 0) { if (b.name === 'kawasemi' && rand() < .6) { plunge(b); b.until = clock + between(...b.habit.stay); continue; } if (b.name === 'tsubame') { b.state = 'hawk'; b.heart = one(hearts); b.joined = false; b.until = clock + between(20, 70); b.spot = b.group = null; continue; } const near = b.group?.kind === 'branch' && rand() < .6 ? b.group : null, g = near ?? choose(b, b.group), s = g && spotIn(b, g); if (s) go(b, g, s); else b.until = clock + 5; }
      // White-eyes never keep still: from cluster to cluster, a step or two at a time.
      if (b.name === 'mejiro' && b.state === 'sit' && b.group && E.cold < .8 && (b.flit = (b.flit ?? rand() * 3) - dt) < 0) { b.flit = between(1.4, 5.5) * (E.blossom > .2 ? .7 : 1.3); const list = b.group.spots.filter(s => { const d = hypot(s.x - b.x, s.y - b.y, s.z - b.z); return d > .12 && d < 2.2; }), s = list.length && one(list); if (s && free(b.group, s)) { b.spot = s; fly(b, s, { lift: .06 }); } else b.peck = 1; } if (b.name === 'mejiro' && b.state === 'sit') { b.peck = max(0, (b.peck ?? 0) - dt); b.tip = ease(b.tip, b.flit > .3 && b.flit < .9 ? .55 : 0, dt * 10); b.bow = b.flit < 1; }
    }
    for (const f of flocks) { const out = f.birds.filter(b => b.here); if (!out.length || clock < f.until || out.some(b => b.asleep > .4)) continue; f.until = clock + between(...HABITS[f.name].stay); const g = choose(out[0], f.group); if (!g) continue; f.group = g; for (const b of out) { const s = spotIn(b, g); if (s) go(b, g, s, { wait: rand() * .7 }); } }
    drill(dt, here.tancho > .5); migrate(dt, here.magan > .5);
  }
  return { birds, flocks, troop, step: step1, HABITS, get clock() { return clock; },
    /** The nearest bird that could sing `song` just now, or null: none here, all asleep or on the wing. */
    singer(song, ear) { let best = null, least = 1e9; for (const b of birds) if (b.here && b.habit.song === song && b.asleep < .4 && b.preen <= 0 && (b.state === 'sit' || ['kite', 'swallow', 'crane', 'crow', 'goose'].includes(song))) { const d = hypot(b.x - ear.x, b.y - ear.y, b.z - ear.z) * (.7 + .6 * rand()); if (d < least) { least = d; best = b; } } return best; } };
}
