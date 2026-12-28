// The way round the furniture. Inside each building one can look into, feet follow a small grid of its own, so nobody
// walks through a counter, a hearth or the row of desks on the way to where they are going.
import { sites, furniture, toLocal, toWorld, hallOf, siteAt } from './plan.js';

const CELL = .25, grids = new Map(), ways = new Map();
function grid(id) {
  if (grids.has(id)) return grids.get(id); const s = sites[id], w = Math.floor((s.w - .5) / CELL) + 1, h = Math.floor((s.d - .4) / CELL) + 1, open = new Uint8Array(w * h), x0 = -(w - 1) / 2 * CELL, z0 = -(h - 1) / 2 * CELL;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = x0 + i * CELL, z = z0 + j * CELL; open[j * w + i] = furniture[id].some(([a, b, c, d]) => Math.abs(x - a) < c / 2 + .2 && Math.abs(z - b) < d / 2 + .2) ? 0 : s.spots.some(q => q.tag !== 'veranda' && Math.hypot(x - q.x, z - q.z) < .52) ? 2 : 1; } const g = { w, h, open, x0, z0 }; grids.set(id, g); return g;
}
/** Is this a bit of floor between the walls, with no furniture on it? */
export function openFloor(x, z) { const id = siteAt(x, z, -.2); if (!id || !sites[id].open || !furniture[id]) return false; const g = grid(id), p = toLocal(sites[id], x, z), i = Math.round((p.x - g.x0) / CELL), j = Math.round((p.z - g.z0) / CELL); return i >= 0 && j >= 0 && i < g.w && j < g.h && g.open[j * g.w + i] > 0; }
const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
/** Points from one place in a building to another, in world metres; the last is `to`. */
export function throughRoom(id, from, to) {
  const s = sites[id]; if (!s?.open || !furniture[id]) return [{ x: to.x, z: to.z }]; const a = toLocal(s, from.x, from.z), b = toLocal(s, to.x, to.z), key = `${id}${[a.x, a.z, b.x, b.z].map(v => Math.round(v * 5)).join()}`; if (ways.has(key)) return [...ways.get(key).map(p => ({ ...p })), { x: to.x, z: to.z }];
  const g = grid(id), at = p => [Math.max(0, Math.min(g.w - 1, Math.round((p.x - g.x0) / CELL))), Math.max(0, Math.min(g.h - 1, Math.round((p.z - g.z0) / CELL)))], free = (i, j) => { const o = g.open[j * g.w + i]; if (o === 1) return 1; const x = g.x0 + i * CELL, z = g.z0 + j * CELL; return Math.hypot(x - a.x, z - a.z) < .55 || Math.hypot(x - b.x, z - b.z) < .55 ? 1 : o; };   // 2: somebody's place, gone round where there is room
  const [ai, aj] = at(a), [bi, bj] = at(b), n = g.w * g.h, cost = new Float32Array(n).fill(1e9), back = new Int32Array(n).fill(-1), queue = [aj * g.w + ai], goal = bj * g.w + bi; cost[queue[0]] = 0;
  while (queue.length) { let k = 0; for (let i = 1; i < queue.length; i++) if (cost[queue[i]] < cost[queue[k]]) k = i; const c = queue.splice(k, 1)[0]; if (c === goal) break; const i = c % g.w, j = (c - i) / g.w; for (const [di, dj, l] of DIRS) { const I = i + di, J = j + dj; if (I < 0 || J < 0 || I >= g.w || J >= g.h || !free(I, J) || (di && dj && (!free(I, j) || !free(i, J)))) continue; const m = J * g.w + I, d = cost[c] + l * (free(I, J) === 2 ? 5 : 1); if (d < cost[m] - 1e-6) { cost[m] = d; back[m] = c; if (!queue.includes(m)) queue.push(m); } } }
  const raw = []; if (back[goal] >= 0) for (let c = goal; c >= 0; c = back[c]) raw.push({ x: g.x0 + c % g.w * CELL, z: g.z0 + Math.floor(c / g.w) * CELL }); raw.reverse();
  const straight = (p, q) => { const d = Math.hypot(q.x - p.x, q.z - p.z), m = Math.ceil(d / .1); for (let i = 1; i < m; i++) { const [I, J] = at({ x: p.x + (q.x - p.x) * i / m, z: p.z + (q.z - p.z) * i / m }); if (free(I, J) !== 1) return false; } return true; }, path = []; let here = a, i = 0; while (i < raw.length) { let far = i; for (let k = i + 1; k < raw.length; k++) if (straight(here, raw[k])) far = k; here = raw[far]; path.push(here); i = far + 1; }
  const out = path.slice(0, -1).map(p => toWorld(s, p.x, p.z)); if (ways.size > 600) ways.clear(); ways.set(key, out); return [...out.map(p => ({ ...p })), { x: to.x, z: to.z }];
}
/** Into the building from its door, or out to it. */
export const fromDoor = (id, spot) => { const h = hallOf(id); return [h, ...throughRoom(id, h, spot)]; };
export const toDoor = (id, from) => throughRoom(id, from, hallOf(id));
