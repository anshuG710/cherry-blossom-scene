// Ways through a room: round the tables, not through them. A fine grid over each open building, with a hand's breadth kept
// from the furniture and a little more where there is room for it, then the corners pulled straight.
import { sites, siteAt, toWorld, toLocal } from './plan.js';

const CELL = .2, BODY = .25, rooms = new Map();
/** What each cell of a floor costs; 0 where somebody would stand in the furniture. */
function room(id) {
  if (rooms.has(id)) return rooms.get(id); const s = sites[id]; if (!s?.stuff) { rooms.set(id, null); return null; }
  const X = s.w / 2 - .3, Z = s.d / 2 - .3, w = Math.floor(2 * X / CELL) + 1, h = Math.floor(2 * Z / CELL) + 1, cost = new Float32Array(w * h), seats = s.spots.filter(p => p.seat && Math.abs(p.seat.x) < s.w / 2 && Math.abs(p.seat.z) < s.d / 2 - .3).map(p => p.seat);
  const blocks = [...s.stuff, ...seats.filter(q => !q.floor).map(q => [q.x - .22, q.z - .22, q.x + .22, q.z + .22])];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = i * CELL - X, z = j * CELL - Z; let near = 9; for (const [x0, z0, x1, z1] of blocks) near = Math.min(near, Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)));
    const cushion = seats.some(q => q.floor && Math.hypot(q.x - x, q.z - z) < .4); cost[j * w + i] = near < BODY ? 0 : near < .42 || cushion ? 2.2 : 1;
  }
  const r = { s, X, Z, w, h, cost }; rooms.set(id, r); return r;
}
/** Is this a bit of floor between the walls, with no furniture on it? */
export function openFloor(x, z) { const id = siteAt(x, z, -.2), r = id && sites[id].open && room(id); if (!r) return false; const p = toLocal(r.s, x, z), i = Math.round((p.x + r.X) / CELL), j = Math.round((p.z + r.Z) / CELL); return i >= 0 && j >= 0 && i < r.w && j < r.h && r.cost[j * r.w + i] > 0; }
const cellOf = (r, p) => { const i = Math.round((p.x + r.X) / CELL), j = Math.round((p.z + r.Z) / CELL); let best = -1, least = 1e9; for (let n = 0; n < 6 && best < 0; n++) for (let b = -n; b <= n; b++) for (let a = -n; a <= n; a++) { const I = i + a, J = j + b; if (Math.max(Math.abs(a), Math.abs(b)) !== n || I < 0 || J < 0 || I >= r.w || J >= r.h || !r.cost[J * r.w + I]) continue; const d = Math.hypot(I * CELL - r.X - p.x, J * CELL - r.Z - p.z); if (d < least) { least = d; best = J * r.w + I; } } return best; };
/** What the straight line costs, or Infinity when it goes through something. */
function line(r, a, b) { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(d / .1)); let sum = 0; for (let k = 0; k <= n; k++) { const i = Math.round((a.x + (b.x - a.x) * k / n + r.X) / CELL), j = Math.round((a.z + (b.z - a.z) * k / n + r.Z) / CELL), c = i < 0 || j < 0 || i >= r.w || j >= r.h ? 0 : r.cost[j * r.w + i]; if (!c) return Infinity; sum += c; } return sum / (n + 1) * d; }

/** From one point in a building to another, in the world: the corners between them (often none), then the end itself. */
export function across(id, from, to) {
  const end = { x: to.x, z: to.z }, r = room(id); if (!r) return [end]; const a = toLocal(r.s, from.x, from.z), b = toLocal(r.s, to.x, to.z), A = cellOf(r, a), B = cellOf(r, b); if (A < 0 || B < 0 || A === B) return [end];
  const { w, h, cost } = r, dist = new Float32Array(w * h).fill(1e9), prev = new Int32Array(w * h).fill(-1), queue = [[A]]; dist[A] = 0;
  // Costs are small, so a row of buckets a tenth of a metre apart is all the order that is needed.
  for (let q = 0; q < queue.length; q++) for (const n of queue[q] ?? []) {
    if (Math.floor(dist[n] * 10) !== q) continue; if (n === B) { queue.length = 0; break; } const i = n % w, j = (n - i) / w;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const I = i + di, J = j + dj, m = J * w + I; if (!di && !dj || I < 0 || J < 0 || I >= w || J >= h || !cost[m] || di && dj && (!cost[j * w + I] || !cost[J * w + i])) continue; const k = dist[n] + Math.hypot(di, dj) * CELL * (cost[n] + cost[m]) / 2; if (k < dist[m] - 1e-6) { dist[m] = k; prev[m] = n; (queue[Math.floor(k * 10)] ??= []).push(m); } }
  }
  if (prev[B] < 0) return [end]; const cells = []; for (let n = B; n >= 0; n = prev[n]) cells.push({ x: n % w * CELL - r.X, z: Math.floor(n / w) * CELL - r.Z, d: dist[n] }); cells.reverse();
  // Pulled straight as long as the short cut is no dearer; the ends may stand close to a table, the corners do not.
  const out = []; let here = 0; while (here < cells.length - 1) { let far = here + 1; for (let k = here + 2; k < cells.length; k++) if (line(r, cells[here], cells[k]) <= (cells[k].d - cells[here].d) * 1.03 + .08) far = k; here = far; if (here < cells.length - 1) out.push(toWorld(r.s, cells[here].x, cells[here].z)); }
  const last = cells.at(-1); if (Math.hypot(last.x - b.x, last.z - b.z) > .3) out.push(toWorld(r.s, last.x, last.z)); return [...out, end];
}
