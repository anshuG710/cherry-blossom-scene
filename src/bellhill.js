import { bellHill, bellLodge } from './places.js';

// The hill of the hour bell: a wooded spur that runs down from Fuji's skirts and ends in a steep nose above the river. It
// is not in the baked mountains but a curve laid over them, so whoever asks how high the land is gets the same answer:
// the meshes and trees of land.js, the camera, and the sound of the bell, which has to come over the brow.
/** How far the slopes run out from the middle of the top: to the river, to the village, back to the mountains and upstream. */
const REACH = { east: 45, south: 64, west: 86, north: 66 };
/** The stone stairs from the village side: half as wide as `half`, from the edge of the terrace down to the trees. */
export const stairs = { half: 1.35, from: 8.2, to: 57 };
/** The square terrace the tower stands on, half as wide as this, and how far it stands out of the hilltop. */
export const terrace = { half: 6.5, tall: 1 };
/** The tower is drawn a little larger than the measures in belltower.js. */
export const TALL = 1.26;
const S = Math.sin(bellHill.angle), C = Math.cos(bellHill.angle), smooth = (t, a = 0, b = 1) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
/** From the valley to the hill's own axes – `side` to the right and `front` towards the village – and back. */
export const onHill = (x, z) => ({ side: (x - bellHill.x) * C - (z - bellHill.z) * S, front: (x - bellHill.x) * S + (z - bellHill.z) * C });
export const offHill = (side, front) => ({ x: bellHill.x + side * C + front * S, z: bellHill.z - side * S + front * C });
/** Is this the way of the stairs? 1 on them, 0 a few metres to either side. */
const onStairs = (side, front) => front > 0 ? 1 - smooth(Math.abs(side), 2.2, 7) : 0;

/** An even slope with a round shoulder and a foot that runs out gently. */
function slope(t) { const a = .24, b = .42, m = 1 / (1 - (a + b) / 2); return t <= 0 ? 1 : t >= 1 ? 0 : t < a ? 1 - m * t * t / (2 * a) : t < 1 - b ? 1 - m * (t - a / 2) : m * (1 - t) ** 2 / (2 * b); }
/** How much of the hill lies here: 1 on its flat top, 0 beyond its foot. */
export function hillAt(x, z) {
  const dx = x - bellHill.x, dz = z - bellHill.z, r = Math.hypot(dx, dz); if (r <= bellHill.flat) return 1; if (r > 98) return 0; const c = dx / r, s = dz / r, { side, front } = onHill(x, z), wild = 1 - onStairs(side, front), a = Math.atan2(dz, dx);
  const reach = (c > 0 ? REACH.east : REACH.west) * c * c + (s > 0 ? REACH.south : REACH.north) * s * s, ribs = 1 + wild * (.055 * Math.sin(a * 3 + 1.1) + .04 * Math.sin(a * 7 + .4 + r * .03) + .022 * Math.sin(a * 13 + r * .11)); return slope((r - bellHill.flat) / (reach * ribs - bellHill.flat));
}
/** The land with the hill on it. `floor` is how high the baked mountains lie there. */
export function withHill(x, z, floor) {
  const k = hillAt(x, z); if (k <= 0) return floor; const { side, front } = onHill(x, z), rough = k * (1 - k) * 4 * (1 - onStairs(side, front)) * (Math.sin(x * .33 + Math.sin(z * .21) * 1.4) * Math.cos(z * .29) * .7 + Math.sin(x * .71 + z * .53) * .25);
  return floor + (bellHill.top - floor) * k + rough;
}

// ── The way up ───────────────────────────────────────────────────────────────
// From the last bend of the west road a trodden path leaves the farms, swings out to walk under the river cherries, and
// comes to the foot of the stairs. One curve says where it runs: land.js clears it, the shaders in shared.js wear it into
// the grass, paths.js sends feet along it.
const FOOT = offHill(0, stairs.to + 1.6), RUN = [-23.1, FOOT.x], BEND = [52, Math.tan(bellHill.angle) * (FOOT.z + 42)];
export const trail = { from: -42, to: FOOT.z, half: .75, foot: FOOT };
/** The middle of the trail at this height along the river; `trailGLSL` is the same curve. */
export function trailX(z) { const u = Math.min(1, Math.max(0, (trail.from - z) / (trail.from - trail.to))), v = 1 - u; return RUN[0] + (RUN[1] - RUN[0]) * u * u * (3 - 2 * u) + u * v * v * BEND[0] - u * u * v * BEND[1] + 5.2 * u * v * Math.sin(z * .105); }
/** How far this spot is from the way up: from the trail, and from its foot on from the middle of the stairs. */
export function besideTrail(x, z) { if (z > trail.to) return Math.abs(x - trailX(z)) * C; const { side, front } = onHill(x, z); return front > 0 ? Math.abs(side) : Math.hypot(side, front); }
/** Up there the valley floor lies as high as this, and round the keepers' house it was made level. */
const FLOOR = 5.1, YARD = { half: 5.4, soft: 4.5, level: 5.05 }, LS = Math.sin(bellLodge.angle), LC = Math.cos(bellLodge.angle);
const intoYard = (x, z) => ({ x: (x - bellLodge.x) * LC - (z - bellLodge.z) * LS, z: (x - bellLodge.x) * LS + (z - bellLodge.z) * LC });
/** The ground beyond the village plan, given the wild floor there: the river's own valley, evening out towards the hill, and then the hill. */
export function upland(x, z, wild, bank) {
  const q = intoYard(x, z), yard = 1 - smooth(Math.hypot(Math.max(0, Math.abs(q.x) - YARD.half), Math.max(0, Math.abs(q.z) - YARD.half)) / YARD.soft), floor = wild + (FLOOR - wild) * smooth(-z, 128, 160) * smooth(bank, 3, 14);
  return withHill(x, z, floor + (YARD.level - floor) * yard);
}
/** The baked mountains keep off the strip beside the trail, so that one short formula is all anybody needs to know there. */
export const offTrail = (x, z) => z < -60 ? smooth(besideTrail(x, z), 17, 28) : 1;
/** The foot of the mountains as the far mesh draws it: level with that strip where the two meet, and out of sight beneath the hill. */
export const farFloor = (x, z, baked) => (z < -120 ? FLOOR + (baked - FLOOR) * offTrail(x, z) : baked) - 3 * smooth(hillAt(x, z), 0, .06);
const f = v => { const t = v.toFixed(4); return t.includes('.') ? t : t + '.'; };
export const trailGLSL = `
float trailX(float z){float u=clamp((${f(trail.from)}-z)/${f(trail.from - trail.to)},0.,1.),v=1.-u;return mix(${f(RUN[0])},${f(RUN[1])},u*u*(3.-2.*u))+u*v*v*${f(BEND[0])}-u*u*v*(${f(BEND[1])})+5.2*u*v*sin(z*.105);}
vec2 intoYard(vec2 p){vec2 d=p-vec2(${f(bellLodge.x)},${f(bellLodge.z)});return vec2(d.x*${f(LC)}-d.y*${f(LS)},d.x*${f(LS)}+d.y*${f(LC)});}
float uplandAt(vec2 p,float wild,float bank){vec2 q=abs(intoYard(p))-${f(YARD.half)};return mix(mix(wild,${f(FLOOR)},smoothstep(128.,160.,-p.y)*smoothstep(3.,14.,bank)),${f(YARD.level)},1.-smoothstep(0.,${f(YARD.soft)},length(max(q,0.))));}
// What feet have worn bare up there: the trail, the way to the keepers' door and the ground before their house. The second is where grass still grows.
vec2 trodden(vec2 p){float off=abs(p.x-trailX(p.y))*step(p.y,${f(trail.from)});vec2 q=intoYard(p);float yard=max(max(abs(q.x)-3.5,-q.y-3.5),q.y-4.6),lane=max(abs(q.x+.25*sin(q.y*.6)),max(3.-q.y,p.x-trailX(p.y)));
 float bare=max(smoothstep(1.5,.35,off),max(smoothstep(.9,-.3,yard),smoothstep(1.1,.3,lane)));return vec2(bare,1.-smoothstep(1.7,.8,min(off,min(lane,yard+.6))));}
`;

/** The flat stones of the stairs from the top down: how far out each lies and how high. They follow the hillside. */
const DEEP = .27;
export const treads = (() => { const out = []; let last = Infinity; for (let front = terrace.half - .1; front < stairs.to; front += DEEP) { const { x, z } = offHill(0, front), y = Math.min(last, Math.max(withHill(x, z, FLOOR) + .16, front < stairs.from + 1 ? bellHill.top + terrace.tall - .16 - (front - terrace.half) * .42 : -9)); out.push({ front, y }); last = y; } return out; })();
export const tread = { deep: DEEP, lap: .08 };
/** Flagstones before the lowest stair: from, to, how far to either side and how high above the earth. */
export const landing = { from: stairs.to + .3, to: stairs.to + 7.6, half: 2.3, lift: .13 };
/** The plinth of the tower with three steps before its door, in metres of the valley. */
export const plinth = { half: 3.0 * TALL, top: .33 * TALL, wide: 1.1 * TALL, steps: [[3.27, .405], [3.57, .275], [3.87, .145]].map(([to, top]) => [to * TALL, top * TALL]) };
/** The top of the stone somebody stands on up there, or null beside them. `each` gives every stair its edge, otherwise they run together into a ramp: bodies rise evenly, feet do not. */
export function stoneAt(x, z, each = false) {
  if (z > trail.to + 9) return null; const { side, front } = onHill(x, z), s = Math.abs(side), T = terrace.half, level = bellHill.top + terrace.tall;
  if (s < T && Math.abs(front) < T) { if (s < plinth.half && Math.abs(front) < plinth.half) return level + (front > plinth.steps[0][0] - .34 * TALL && s < plinth.wide ? plinth.steps[0][1] : plinth.top); if (s < plinth.wide && front > 0) for (const [to, top] of plinth.steps) if (front < to) return level + top; return level; }
  if (front > landing.from && front < landing.to && s < landing.half) return withHill(x, z, FLOOR) + landing.lift; if (s > stairs.half + .25 || front < T || front > landing.from) return null; const n = treads.length - 1;
  if (each) return treads[Math.min(n, Math.max(0, Math.ceil((front - treads[0].front - (DEEP + tread.lap) / 2) / DEEP)))].y;
  const k = (front - treads[0].front - tread.lap / 2) / DEEP, i = Math.floor(k); if (i < 0) return level + (treads[0].y - level) * Math.max(0, k + 1); if (i >= n) return treads[n].y; return treads[i].y + (treads[i + 1].y - treads[i].y) * (k - i);
}
/** The door of the tower, the dark room behind it and the loft above, on the hill's own axes: where a keeper stands. */
export const loft = { y: bellHill.top + terrace.tall + 8.75 * TALL, ladder: [.44, 1.51], rope: [2.17, .30], lookout: [1, 1.85], mat: [-.75, 1.55] };
/** Where the hands are on the pull rope while the beam hangs `out` from the bell: metres to the side of the bell's axis, in front of it, and over the floor of the loft. Drawn back they come past the hip. */
export function ropeGrip(out, into = {}) { const k = Math.max(0, (out - .62) / .5); into.side = (out + .55) * TALL + .02 + .05 * k; into.front = .13 - .11 * k; into.up = 1.15 - .10 * k; return into; }
export const inTower = (x, z) => { const { side, front } = onHill(x, z); return Math.abs(side) < 2.9 && Math.abs(front) < 3; };
/** How much of the way from `a` to `b` is free before the tower's walls are in between: 1 with nothing in the way, and also from within. */
export function clearOfTower(a, b) {
  const W = 2.71 * TALL, p = onHill(a.x, a.z), q = onHill(b.x, b.z); let from = 0, to = 1;
  for (const k of ['side', 'front']) { const d = q[k] - p[k]; if (Math.abs(d) < 1e-9) { if (Math.abs(p[k]) >= W) return 1; continue; } const u = (-W - p[k]) / d, v = (W - p[k]) / d; from = Math.max(from, Math.min(u, v)); to = Math.min(to, Math.max(u, v)); }
  return from > 0 && from < to ? from : 1;
}
/** Posts and stones nobody walks through: the lanterns at the head and the foot of the stairs. */
export const hillPosts = [-1, 1].flatMap(s => [{ side: s * 1.85 * TALL, front: terrace.half - .62 * TALL, r: .55 }, { side: s * 2.5, front: stairs.to + 2.2, r: .5 }]).map(p => ({ ...p, ...offHill(p.side, p.front) }));
/** May feet go here, beyond the last fields? Along the trail, round the keepers' house, up the stairs and about the terrace. */
export function wayUp(x, z) {
  const q = intoYard(x, z); if (Math.max(Math.abs(q.x), Math.abs(q.z)) < 3.1) return false;
  if (z < trail.to + 8) for (const p of hillPosts) if (Math.hypot(x - p.x, z - p.z) < p.r) return false; const { side, front } = onHill(x, z), s = Math.abs(side);
  if (front < stairs.to + .8) { if (front > terrace.half - .62) return s < stairs.half - .22; if (Math.max(s, Math.abs(front)) > terrace.half - .62) return false; return s > plinth.half + .24 || Math.abs(front) > plinth.half + .24 || front > 0 && s < plinth.wide - .16 && front > 2.55 * TALL + .3; }
  if (besideTrail(x, z) < Math.min(3.3, stairs.half - .22 + Math.max(0, front - stairs.to - .8) * 1.1)) return true; return Math.abs(q.x) < 7 && q.z > -5.6 && q.z < 11;
}

/** The same ways as lines, for whoever draws or follows them: the trail, the short lane to the keepers' door, and the stairs with a round of the terrace. */
const steps = (a, b, by) => Array.from({ length: Math.ceil(Math.abs(b - a) / by) + 1 }, (_, i) => a + Math.sign(b - a) * Math.min(Math.abs(b - a), i * by)), XZ = p => [p.x, p.z], offYard = (x, z) => [bellLodge.x + x * LC + z * LS, bellLodge.z - x * LS + z * LC];
export const hillWays = [
  { width: 1.5, line: steps(trail.from, trail.to, 4).map(z => [trailX(z), z]) }, { width: 1, line: [offYard(0, 4.4), offYard(.2, 8), [trailX(-148.2), -148.2]] },
  { width: 2.2, line: steps(stairs.to + 1.6, 5, 6).map(front => XZ(offHill(0, front))) }, { width: 1.8, line: [[0, 5], [5, 5], [5, -5], [-5, -5], [-5, 5], [0, 5]].map(([s, f]) => XZ(offHill(s, f))) },
];

/** What grows there: 0 grass and stone, 1 forest. The top and the stairs are kept clear. */
export function woodsAt(x, z) { const { side, front } = onHill(x, z), r = Math.hypot(side, front); return smooth(r, 9.5, 14) * (front > 0 ? smooth(Math.abs(side), 2.4, 4.6) : 1); }

// ── The lamps round the tower ────────────────────────────────────────────────
// Diyas, small clay lamps of the kind the Adhikaris light at the temple: a row along the edge of the terrace, open where the
// stairs come up, and three to either side of the steps before the door. The keeper lights the neighbours two and three at a time.
/** One lamp: where it stands and how high, and which of the keeper's stops it belongs to. */
export const diyas = [];
/** Where the keeper crouches, the way they face, and the lamps in reach there, right hand first. */
export const lampStops = [];
{
  const EDGE = 6.28, STAND = 5.74, level = bellHill.top + terrace.tall, stop = (side, front, turn, lamps) => { const n = lampStops.length, at = offHill(side, front); lampStops.push({ side, front, ...at, turn: bellHill.angle + turn, lamps: lamps.map(([s, f, y = level]) => diyas.push({ side: s, front: f, ...offHill(s, f), y, stop: n }) - 1) }); };
  // Round the terrace from the head of the stairs: `u` runs along each edge.
  const edge = (turn, list) => { const c = Math.cos(turn), s = Math.sin(turn), put = (u, out) => [u * c + out * s, -u * s + out * c]; for (const pair of list) { const mid = Math.max(-STAND, Math.min(STAND, (pair[0] + pair.at(-1)) / 2)); stop(...put(mid, STAND), turn, pair.map(u => put(u, EDGE))); } };
  const whole = [-5.76, -3.66, -1.57, .52, 2.62, 4.71].map(u => [u, u + 1.05]); edge(0, [[3.2, 4.24], [5.28, EDGE]]); edge(Math.PI / 2, whole); edge(Math.PI, whole); edge(-Math.PI / 2, whole); edge(0, [[-EDGE, -5.28], [-4.24, -3.2]]);
  for (const s of [-1, 1]) stop(s * 1.98, 4.42, -s * Math.PI / 2, plinth.steps.map(([to, top]) => [s * (plinth.wide - .09), to - .19, level + top]));
}
/** Where the bell hangs: in the open loft, a dozen metres above the terrace. */
export const bellAt = { x: bellHill.x, y: bellHill.top + terrace.tall + 10.4 * TALL, z: bellHill.z };
