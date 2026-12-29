// Where a bird can come down in this valley. Each group is one place (a stretch of wire, a bough, a clearing) with the spots in
// it: { x, y, z } where the feet go, and `yaw` for those who can only face two ways there, across the wire or the branch.
import { ground, riverX, riverWidth, waterAt } from '../landscape.js';
import { bellAt } from '../bellhill.js';
import { walkHeight, bridge, bridgeHeight, onBridge, onPier, PIER } from '../navigation.js';
import { torii, postRows, bareRow, benchPlaces, hearth } from '../places.js';
import { POLES, LINES, ways, plaza, playground, paddies, orchard, pond, pier, court } from '../village/plan.js';
import { RIVERSIDE } from '../waters.js';

const { PI, sin, cos, min, max, abs, hypot, atan2 } = Math;
export const river = { at: riverX, wide: riverWidth, level: waterAt };
const inRiver = (x, z) => abs(x - riverX(z)) < riverWidth(z) && !onBridge(x, z) && !onPier(x, z);
/** What feet find at a place: the ground, the planks, or the river's bed. */
export const lie = (x, z) => inRiver(x, z) ? RIVERSIDE.bed(x, z) : walkHeight(x, z);

// The ridges of the roofs, from end to end: [height, x, z, x, z], and how far the eaves reach out to either side.
export const RIDGES = [
  [9.04, 29.5, .5, 38.1, .5, 5], [7.74, 55, 4, 55, 10, 5], [6.77, 54, 17.4, 54, 26.2, 5], [6.49, 49.99, 31.6, 49.99, 37.3, 4.5], [4.69, 33.47, 39.8, 33.52, 44.2, 3], [7.35, -38, 26.3, -37.99, 35.8, 4.5], [4.23, -30.8, 37.61, -28.2, 37.61, 2.4],
  [6.67, 30.3, -15.01, 38.6, -15.01, 4.6], [6.81, 14.8, -24.8, 14.8, -16.5, 4.6], [9.4, -20.7, -17.13, -15.3, -18.76, 6.5], [5.89, -18.9, -1.3, -18.1, -1.9, 2.4], [5.36, 28.2, -8.5, 29, -7.9, 2.4],
];
/** What a bird on its way has to clear: ground, water, roofs, and the tower of the hour bell. */
export function over(x, z) {
  let top = max(ground(x, z), waterAt(z)); if (hypot(x - bellAt.x, z - bellAt.z) < 7) top = max(top, bellAt.y + 8); if (abs(z - 9) < 2 && abs(x - bridge.x) < bridge.halfLength) top = max(top, bridgeHeight(x) + .9);
  for (const [y, x0, z0, x1, z1, reach] of RIDGES) { const dx = x1 - x0, dz = z1 - z0, t = min(1, max(0, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz))), d = hypot(x - x0 - dx * t, z - z0 - dz * t); if (d < reach) top = max(top, y - d * .62); }
  return top;
}

/** `trees`: the grown cherries (cherry.js); `stones`: { x, y, z } tops of boulders, `inWater` for those in the current. `bare(id)`: is this paddy empty? `grass(x, z)`: how
 *  much of it grows there, 0 to 1. */
export function makePerches({ trees = [], stones = [], bare = () => true, grass = () => 0, lite = false, rand = Math.random } = {}) {
  const groups = [], between = (a, b) => a + (b - a) * rand(), add = (kind, spots, more) => { if (!spots.length) return; const m = spots[spots.length >> 1]; groups.push({ kind, x: m.x, y: m.y, z: m.z, spots, ...more }); }, area = (kind, x, z, r, more) => groups.push({ kind, x, z, r, y: lie(x, z), ...more });
  // Where feet have worn the ground a bird can see what comes, and can be seen: nobody looks for a sparrow in tall grass.
  const worn = (x, z, r) => { const spots = []; for (let i = 0; i < 70 && spots.length < 26; i++) { const a = rand() * 2 * PI, q = Math.sqrt(rand()) * r, u = x + cos(a) * q, v = z + sin(a) * q, y = lie(u, v); if (grass(u, v) < .3 && over(u, v) - y < .7 && !inRiver(u, v)) spots.push({ x: u, y, z: v }); } if (spots.length > 7) { const c = spots.reduce((c, s) => ({ x: c.x + s.x / spots.length, z: c.z + s.z / spots.length }), { x: 0, z: 0 }); groups.push({ kind: 'ground', x: c.x, z: c.z, y: lie(c.x, c.z), r, spots }); } };
  const row = (a, b, gap, y = t => a[1] + (b[1] - a[1]) * t) => { const l = hypot(b[0] - a[0], b[2] - a[2]), n = max(1, Math.floor(l / gap)), yaw = atan2(b[0] - a[0], b[2] - a[2]) + PI / 2; return Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return { x: a[0] + (b[0] - a[0]) * t, y: y(t), z: a[2] + (b[2] - a[2]) * t, yaw }; }); };
  // Wires: the pair at the crossarm and the thick one below. A flock shares four metres of one of them.
  for (const [i, j] of LINES) {
    const a = POLES[i], b = POLES[j], l = hypot(a.x - b.x, a.z - b.z), nx = (b.z - a.z) / l, nz = -(b.x - a.x) / l, ya = ground(a.x, a.z), yb = ground(b.x, b.z);
    for (const [side, up, sag] of [[-.42, 7.1, .03], [.42, 7.1, .03], [0, 6.2, .035]]) { const from = between(.12, .55) * l, long = min(4.2, l - from - 1), at = t => (from + long * t) / l, P = t => [a.x + nx * side + (b.x - a.x) * at(t), 0, a.z + nz * side + (b.z - a.z) * at(t)]; if (long > 1) add('wire', row(P(0), P(1), .19, t => { const u = at(t), k = min(7, Math.floor(u * 8)), S = q => sin(q / 8 * PI) * l * sag, f = u * 8 - k; return ya + up + (yb - ya) * u - (S(k) * (1 - f) + S(k + 1) * f) + .014; })); }
  }
  for (const [y, x0, z0, x1, z1] of RIDGES) add('roof', row([x0, y, z0], [x1, y, z1], .32));
  // The parapet of the bridge, both sides, in lengths of a few metres.
  for (const z of [7.35, 10.65]) for (let x = 2.4; x < 14.6; x += 4) add('rail', row([x, 0, z], [min(x + 3.6, 15), 0, z], .3).map(s => ({ ...s, y: rail(s.x) })));
  for (const z of postRows) if (!bareRow(z)) for (const s of [-1, 1]) { const x = riverX(z) + s * (riverWidth(z) + .22); add('post', [{ x, y: ground(x, z) + 2.225, z }]); }
  for (let x = pier.from + .4; x < pier.to; x += 1.5) for (const s of [-1, 1]) { const y = PIER + (s > 0 ? .31 : .23), z = pier.z + s * .66; if (y > lie(x, z)) add(x > pier.from + 2 ? 'pier' : 'post', [{ x, y, z }]); }     // the first posts are deep in the bank
  add('torii', row([torii.x - 2.5, 5.55, torii.z], [torii.x + 2.5, 5.55, torii.z], .34, t => 5.45 + .15 * (2 * t - 1) ** 2));
  // The back of a bench, and the ground before it, for whoever has learned that nothing bad comes from there.
  for (const b of benchPlaces) { const c = cos(b.angle), s = sin(b.angle), y = ground(b.x, b.z), at = (x, z) => [b.x + x * c + z * s, y + 1.205, b.z - x * s + z * c]; add('bench', row(at(-1.55, -.5), at(1.55, -.5), .22)); const p = at(0, 2); worn(p[0], p[2], 2); }
  for (const s of stones) add('stone', [{ x: s.x, y: s.y, z: s.z }], { shy: s.inWater ? 0 : .3 });
  for (let z = -34; z < 42; z += 3) for (const s of [-1, 1]) if (abs(z - 9) > 3.5 && abs(z - pier.z) > 2) add('shore', Array.from({ length: 9 }, (_, i) => { const q = z - 1.2 + i * .3, x = riverX(q) + s * (riverWidth(q) + between(.04, .30)); return { x, y: ground(x, q), z: q }; }));
  // Ankle-deep water, for long legs.
  for (const [z, s] of [[17, -1], [20.5, 1], [14.5, 1], [2, -1], [-8, 1], [-17, -1], [27, -1], [33, -1], [37, 1]]) add('shallow', Array.from({ length: 10 }, (_, i) => { const q = z - 2 + i * .45, x = riverX(q) + s * riverWidth(q) * between(.945, .982); return { x, y: lie(x, q), z: q }; }));
  for (const [x, z, r] of [[plaza.x - 3, plaza.z + 4, 2.2], [plaza.x + 4.5, plaza.z - 2, 2], [-28.6, 43, 2.2], [playground.x, playground.z + 3, 2], [-33, 33, 2], [court.x - 4, court.z + 2, 2], [torii.x - .2, torii.z - 3.2, 2], [hearth.x + 2.6, hearth.z - 2.4, 1.8], [orchard.x + 5.6, orchard.z, 1.8], [23.6, 12.4, 2], [24.2, 17, 2], [21, 5.4, 2]]) worn(x, z, r);
  for (const { line } of ways) for (let i = 1; i < line.length; i++) if (rand() < .3) { const [x, z] = line[i]; worn(x, z, 1.7); }
  // Open grass, wide enough to run up and take off from; in winter the empty paddies as well.
  for (const [x, z, r] of [[22, .6, 3.4], [-14.6, 3.6, 3], [-18, 10.6, 3.6], [-22, 0, 3.4], [-21, -42, 4], [25, 17.4, 2.6], [36, -47, 4]]) area('field', x, z, r);
  for (const p of [paddies[8], paddies[7], paddies[4]]) { area('field', p.x, p.z, 3.6); Object.defineProperty(groups.at(-1), 'shut', { get: () => !bare(p.id) }); }
  // Swallows quarter these: over the water, the fields, the square.
  for (const [x, z, a, b] of [[riverX(18), 18, 6, 11], [riverX(-6), -6, 6, 11], [paddies[4].x, paddies[4].z, 11, 11], [plaza.x - 4, plaza.z, 8, 9], [pond.x, pond.z, 8, 8], [-14, 24, 8, 8]]) groups.push({ kind: 'hunt', x, z, y: 1, a, b });
  trees.forEach((tree, k) => boughs(tree, lite ? [14, 4, 4][k] : [26, 9, 7][k]));
  return groups;

  /** Twigs thin enough to hold and level enough to stand on. Each spot knows how its wood moves in the wind (cherry.js: `sway`). */
  function boughs({ data: { at, radius, parent, shade, count, cluster }, tree, drawn, place }, many = 6) {
    const heir = new Int32Array(count).fill(-1), tip = new Int32Array(count).fill(-1); for (let i = 1; i < count; i++) if (heir[parent[i]] < 0 || radius[i] > radius[heir[parent[i]]]) heir[parent[i]] = i; const end = i => { let q = i; while (heir[q] >= 0) q = heir[q]; return q; };
    const c = cos(place.turn), s = sin(place.turn), S = place.scale, least = lite ? .034 : .0125, wood = [];
    for (let i = 1; i < count; i++) {
      const p = parent[i], r = min(radius[i], radius[p]); if (r < least || radius[i] > .075 || (drawn && !drawn[i])) continue; const d = [0, 1, 2].map(n => at[i * 3 + n] - at[p * 3 + n]), flat = hypot(d[0], d[2]); if (abs(d[1]) > flat * .75 || flat < .02) continue; tip[i] = end(i);
      for (const t of [.5, 1]) { const q = [0, 1, 2].map(n => at[p * 3 + n] + d[n] * t), y = place.y + q[1] * S; if (y - ground(place.x, place.z) < 1.7) continue; const dx = d[0] * c + d[2] * s, dz = -d[0] * s + d[2] * c; wood.push({ x: place.x + (q[0] * c + q[2] * s) * S, y: y + r * S * .92, z: place.z + (-q[0] * s + q[2] * c) * S, yaw: atan2(dx, dz) + PI / 2, flex: min(1, max(0, (.17 - r) / .17)) ** 1.4 * min(1, hypot(q[0], q[1] - 2, q[2]) / 9), phase: shade[tip[i] * 2] / 255, out: hypot(q[0], q[2]), at: q }); }
    }
    if (!wood.length) return;
    // A white-eye buried in a cloud of blossom is a rustle, no more. The best places have flowers all round, but none right before the bird.
    if (cluster && tree) { const cell = .5, key = (x, y, z) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`, bins = new Map(); for (let i = 0; i < cluster.length; i += 4) { const q = [0, 1, 2].map(k => tree.low[k] + cluster[i + k] / 65535 * tree.size[k]), k = key(...q); (bins.get(k) ?? bins.set(k, []).get(k)).push(q); }
      for (const w of wood) { let close = 0, about = 0; const [x, y, z] = w.at; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let e = -1; e < 2; e++) for (const q of bins.get(key(x + a * cell, y + b * cell, z + e * cell)) ?? []) { const d = hypot(q[0] - x, q[1] - y - .06, q[2] - z); if (d < .20) close++; else if (d < .55) about++; } w.crowd = close * 3 + (about < 2 ? 2 : about * .22); } }
    wood.sort((a, b) => (a.crowd ?? 0) - (b.crowd ?? 0)); wood.length = Math.ceil(wood.length * .34); const seeds = []; for (let n = 0; n < many * 9 && seeds.length < many; n++) { const w = wood[Math.floor(rand() * wood.length)]; if (w.out < 2.2 || w.y - place.y > 7 * S || seeds.some(o => hypot(o.x - w.x, o.y - w.y, o.z - w.z) < 1.5)) continue; const near = wood.filter(o => hypot(o.x - w.x, o.y - w.y, o.z - w.z) < 1.5); if (near.length < 5) continue; seeds.push(w); near.sort((a, b) => hypot(a.x - w.x, a.z - w.z) - hypot(b.x - w.x, b.z - w.z)); groups.push({ kind: 'branch', x: w.x, y: w.y, z: w.z, spots: near.slice(0, 40).map(({ x, y, z, yaw, flex, phase }) => ({ x, y, z, yaw, flex, phase })), shy: (w.y - place.y) * .035 }); }
  }
}
// The top of the bridge's parapet by the metre, measured in the finished scene.
const TOPS = [2.64, 2.82, 2.99, 3.16, 3.30, 3.42, 3.52, 3.60, 3.64, 3.66, 3.65, 3.61, 3.54, 3.45, 3.33], rail = x => { const u = min(13.999, max(0, x - 1)), i = Math.floor(u); return TOPS[i] + (TOPS[i + 1] - TOPS[i]) * (u - i); };
