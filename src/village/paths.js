// How feet find their way: A* over a one-metre grid of the whole valley floor, then the corners pulled straight.
// Worn ways cost least, so people keep to them and cut across the grass only when it is worth it, as real paths come about.
import { canWalk, villageGround, onBridge, onVeranda } from '../navigation.js';
import { ways, plaza, plots, toLocal, roadX, inCourt } from './plan.js';
import { hutPlaces, eastRoad } from '../places.js';

const X0 = -63, Z0 = -58, W = 127, H = 109, STEP = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
let cost = null; const deck = new Uint8Array(W * H), shut = new Uint8Array(W * H);
const col = x => Math.round(x - X0), rowOf = z => Math.round(z - Z0), at = (i, j) => j * W + i;

/** The old roads of land.js, as lines. */
const west = [], east = []; for (let z = 24; z >= -56; z -= 2) { west.push([-26 + Math.sin((20 - z) / 1.8 * .22) * 3, z]); east.push([eastRoad(z), z]); }
const oldRoads = [west, east, [[1.5, 9], [-6.6, 11.4], [-7, 13], [-8.2, 16], [-14, 18], [-25, 20]], [[20, 9], [23.4, 8.6]], [[-6.6, 11], [-7.6, 4], [-6.6, -2.4]], [[-16.3, -12.4], [-21, -9], [-25, -4]], ...hutPlaces.map(h => { const f = [h.x + Math.sin(h.angle) * 4.4, h.z + Math.cos(h.angle) * 4.4], side = h.x < 0 ? west : east; return [f, side.reduce((a, b) => Math.hypot(a[0] - f[0], a[1] - f[1]) < Math.hypot(b[0] - f[0], b[1] - f[1]) ? a : b)]; })];

/** Distance to the nearest way, stamped along every line instead of asked for in every cell. */
function wayMap() {
  const near = new Float32Array(W * H).fill(9);
  const stampAt = (x, z, less) => { const i = col(x), j = rowOf(z); for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const I = i + a, J = j + b; if (I < 0 || J < 0 || I >= W || J >= H) continue; const d = Math.hypot(X0 + I - x, Z0 + J - z) - less, n = at(I, J); if (d < near[n]) near[n] = d; } };
  const line = (points, less) => { for (let i = 1; i < points.length; i++) { const [ax, az] = points[i - 1], [bx, bz] = points[i], n = Math.ceil(Math.hypot(bx - ax, bz - az) / .5) || 1; for (let k = 0; k <= n; k++) stampAt(ax + (bx - ax) * k / n, az + (bz - az) * k / n, less); } };
  oldRoads.forEach(l => line(l, 0)); ways.forEach(w => line(w.line, w.width / 2 - .5)); line(Array.from({ length: 8 }, (_, i) => [roadX(44 + i), 44 + i]), .8);
  return near;
}
/** Where the bus stands most of the day. Nobody is stopped from crossing it when it is out, but no way leads through it. */
const bay = (x, z) => Math.abs(x - 40.9) < 1.5 && Math.abs(z - 26.4) < 3.4;
/** What a step costs in every cell; 0 means nobody can stand there. `shut` marks the cells that only villagers plan their ways over. */
export function costGrid() {
  if (cost) return cost; const grid = new Float32Array(W * H), near = wayMap();
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = X0 + i, z = Z0 + j; if (!villageGround(x, z) || bay(x, z)) continue; if (!canWalk(x, z)) shut[at(i, j)] = 1;
    if (onBridge(x, z)) { grid[at(i, j)] = 1; deck[at(i, j)] = 1; continue; }
    const d = Math.min(near[at(i, j)], Math.max(0, Math.hypot(x - plaza.x, z - plaza.z) - plaza.r + 1));
    let c = d < .9 || inCourt(x, z) ? 1 : d < 1.8 ? 1.35 : 2.1;
    for (const p of plots) { const q = toLocal(p, x, z); if (Math.abs(q.x) < p.w / 2 && Math.abs(q.z) < p.d / 2) c = 5; }
    if (onVeranda(x, z)) c += 6; grid[at(i, j)] = c;
  }
  return cost = grid;
}
// Walls are asked about every half metre, and each answer is kept.
const known = new Uint8Array(W * H * 4);
const veranda = (x, z) => { const i = Math.round((x - X0) * 2), j = Math.round((z - Z0) * 2); return known[j * W * 2 + i] === 3; };
function free(x, z) { const i = Math.round((x - X0) * 2), j = Math.round((z - Z0) * 2), n = j * W * 2 + i; if (i < 0 || j < 0 || i >= W * 2 || j >= H * 2) return false; if (!known[n]) known[n] = villageGround(X0 + i / 2, Z0 + j / 2) && !bay(X0 + i / 2, Z0 + j / 2) ? onVeranda(X0 + i / 2, Z0 + j / 2) ? 3 : 1 : 2; return known[n] !== 2; }

// Search state is kept between calls: a stamp says which entries belong to this search.
const best = new Float32Array(W * H), from = new Int32Array(W * H), seen = new Uint32Array(W * H), done = new Uint32Array(W * H); let stamp = 0;
const heap = [], keys = [];
function push(n, k) { let i = heap.length; heap.push(n); keys.push(k); while (i) { const p = (i - 1) >> 1; if (keys[p] <= k) break; heap[i] = heap[p]; keys[i] = keys[p]; i = p; } heap[i] = n; keys[i] = k; }
function pop() { const top = heap[0], n = heap.pop(), k = keys.pop(), size = heap.length; if (size) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= size) break; if (c + 1 < size && keys[c + 1] < keys[c]) c++; if (keys[c] >= k) break; heap[i] = heap[c]; keys[i] = keys[c]; i = c; } heap[i] = n; keys[i] = k; } return top; }

/** The nearest cell one can stand in, in case someone starts beside a wall. `ok` narrows the choice. */
function standing(x, z, grid, ok = () => true) {
  const i = col(x), j = rowOf(z); for (let r = 0; r < 5; r++) { let found = -1, near = 1e9; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const I = i + a, J = j + b; if (I < 0 || J < 0 || I >= W || J >= H || !grid[at(I, J)] || !ok(at(I, J))) continue; const d = Math.hypot(X0 + I - x, Z0 + J - z); if (d < near) { near = d; found = at(I, J); } } if (found >= 0) return found; } return -1;
}
/** The same for the visitor: a cell with nothing in between, or -1. */
const inReach = (p, grid, clear) => standing(p.x, p.z, grid, n => !shut[n] && clear(p, point(n)));
/** Some gaps between buildings are so narrow that no cell lies in them. For somebody in one of those: the nearest point, straight on, from where a cell is in reach. */
function mouth(p, clear) {
  const grid = costGrid(); if (!canWalk(p.x, p.z) || inReach(p, grid, clear) >= 0) return null;
  for (let r = .5; r <= 8; r += .5) for (let a = 0; a < 16; a++) { const to = { x: p.x + Math.sin(a * Math.PI / 8) * r, z: p.z + Math.cos(a * Math.PI / 8) * r }; if (clear(p, to) && inReach(to, grid, clear) >= 0) return to; } return null;
}
const point = n => ({ x: X0 + n % W, z: Z0 + Math.floor(n / W) });
/** What a straight line costs, or Infinity where something is in the way. */
function direct(a, b, grid) {
  const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(d / .5)); let sum = 0;
  for (let k = 0; k <= n; k++) { const x = a.x + (b.x - a.x) * k / n, z = a.z + (b.z - a.z) * k / n, c = grid[at(Math.min(W - 1, Math.max(0, col(x))), Math.min(H - 1, Math.max(0, rowOf(z))))]; if (!c || !free(x, z)) return Infinity; sum += veranda(x, z) ? c + 6 : c; }
  return sum / (n + 1) * d;
}
/** The bridge has rails thinner than a cell: nobody steps on or off it but at its ends. */
function overRail(i, j, I, J) { for (let k = 1; k < 10; k++) if (!canWalk(X0 + i + (I - i) * k / 10, Z0 + j + (J - j) * k / 10)) return true; return false; }
/** Points from `start` (left out) to `end`, or null when there is no way. `rough` above 1 keeps wheels on the made ways. */
/* `clear` is the visitor's own test for a straight step. */
export function findPath(start, end, { clear = null, rough = 1 } = {}) {
  if (clear) { const a = mouth(start, clear), b = mouth(end, clear); if (a || b) { const way = findPath(a ?? start, b ?? end, { clear, rough }); return way && [...a ? [a] : [], ...way, ...b ? [{ x: end.x, z: end.z }] : []]; } }
  // Fences are thinner than a cell. Where a way turns out to lead through one, that step and those next to it are remembered as barred, and the search goes on without them.
  let raw = null; for (let tries = clear ? 24 : 1; tries; tries--) { raw = search(start, end, clear, rough); if (!raw) return null; if (!clear || !raw.reduce((shut, p, i) => i && !clear(raw[i - 1], p) ? bar(raw[i - 1], p, clear) : shut, false)) break; }
  return tighten(raw, start, end, clear);
}
const barred = new Set(), side = (a, b) => at(col(a.x), rowOf(a.z)) * 9 + (b.x - a.x + 1) * 3 + b.z - a.z + 1, bar = (a, b, clear) => {
  for (const p of [a, b]) for (const [dx, dz] of STEP) { const q = { x: p.x + dx, z: p.z + dz }; if (canWalk(q.x, q.z) && !barred.has(side(p, q)) && !clear(p, q)) barred.add(side(p, q)).add(side(q, p)); } return true;
};
function search(start, end, clear, rough) {
  const grid = costGrid(), [s, e] = [start, end].map(p => { const near = clear ? inReach(p, grid, clear) : -1; return near < 0 ? standing(p.x, p.z, grid, n => !clear || !shut[n]) : near; }); if (s < 0 || e < 0) return null;
  stamp++; heap.length = keys.length = 0; const guess = n => { const dx = Math.abs(n % W - e % W), dz = Math.abs(Math.floor(n / W) - Math.floor(e / W)); return Math.max(dx, dz) + .4142 * Math.min(dx, dz); };
  best[s] = 0; from[s] = -1; seen[s] = stamp; push(s, guess(s)); let found = false;
  while (heap.length) {
    const n = pop(); if (n === e) { found = true; break; } if (done[n] === stamp) continue; done[n] = stamp; const i = n % W, j = (n - i) / W;
    for (const [dx, dz, l] of STEP) {
      if (clear && barred.has(n * 9 + (dx + 1) * 3 + dz + 1)) continue;
      const I = i + dx, J = j + dz; if (I < 0 || J < 0 || I >= W || J >= H) continue; const m = at(I, J), c = grid[m]; if (!c || done[m] === stamp || clear && shut[m]) continue;
      if (dx && dz && (!grid[at(I, j)] || !grid[at(i, J)])) continue;                 // no squeezing past corners
      if (deck[n] !== deck[m] && overRail(i, j, I, J)) continue;
      // Nor over what is thinner than a cell and stands between two of them. The railings of the bridge hold everybody, so it is entered and left at its
      // ends; at doors and fences elsewhere villagers have manners of their own (steer.js), while the visitor would be left standing there.
      const hx = X0 + i + dx / 2, hz = Z0 + j + dz / 2; if ((clear || onBridge(hx, hz)) && !free(hx, hz)) continue;
      const k = best[n] + l * ((c > 1 ? c * rough : c) + grid[n]) / 2; if (seen[m] === stamp && best[m] <= k) continue; best[m] = k; seen[m] = stamp; from[m] = n; push(m, k + guess(m));
    }
  }
  if (!found) return null;
  const raw = []; for (let n = e; n >= 0; n = from[n]) raw.push(point(n)); return raw.reverse();
}
function tighten(raw, start, end, clear) {
  const grid = costGrid(), last = raw.length - 1; if (canWalk(end.x, end.z)) { const to = { x: end.x, z: end.z }; if (clear && !clear(last ? raw[last - 1] : start, to)) raw.push(to); else raw[last] = to; }
  const path = []; let here = { x: start.x, z: start.z }, i = raw.length > 1 ? 1 : 0;
  if (clear && !clear(here, raw[i])) { path.push(raw[0]); here = raw[0]; }
  // Pull the string tight, but only while the short cut is no dearer than the way it replaces.
  while (i < raw.length) {
    let far = i, along = 0, last = here; const limit = Math.min(raw.length, i + 26);
    for (let k = i; k < limit; k++) { const p = raw[k], step = Math.hypot(p.x - last.x, p.z - last.z); along += step * (grid[at(Math.min(W - 1, Math.max(0, col(p.x))), Math.min(H - 1, Math.max(0, rowOf(p.z))))] || 1); last = p; if (direct(here, p, grid) <= along * 1.02 + .2 && (!clear || clear(here, p))) far = k; }
    path.push(raw[far]); here = raw[far]; i = far + 1;
  }
  return path;
}
export const pathLength = (start, path) => { let sum = 0, p = start; for (const q of path) { sum += Math.hypot(q.x - p.x, q.z - p.z); p = q; } return sum; };
