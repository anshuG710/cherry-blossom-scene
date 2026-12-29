// Bodies that make room for each other. Everyone is an upright capsule, seen from above a disc. Each moment every walker
// looks a few steps ahead and picks the velocity nearest to the one they want that touches nobody, trusting the other to
// do half the work: optimal reciprocal collision avoidance (van den Berg, Guy, Lin and Manocha 2011). Walls, water and
// furniture are asked of canWalk; the way round them comes from paths.js. All of it in village minutes and metres.
import { canWalk, clearWalk, onBridge, onPier } from '../navigation.js';
import { riverX, riverWidth } from '../landscape.js';
import { findPath } from './paths.js';
import { onBath } from './plan.js';
import { openFloor } from './rooms.js';
import { clamp } from './random.js';

const EPS = 1e-6, LOOK = 1.15, REACH = 4.2, CELL = 4.2, EASE = .07;
/** Half the width somebody takes up, elbows and burdens included; `ROOM` more is kept free for manners. */
export const girth = p => p.wheels ? .40 : p.carry?.kind === 'cart' ? .42 : p.age < 12 ? .21 : .25;
export const ROOM = .11, TOUCH = .42;

// ── Choosing a velocity ──────────────────────────────────────────────────────
const lines = []; let used = 0; const line = (px, pz, dx, dz) => { const l = lines[used] ??= {}; l.px = px; l.pz = pz; l.dx = dx; l.dz = dz; used++; }, det = (ax, az, bx, bz) => ax * bz - az * bx, out = { x: 0, z: 0 };
/** The half plane of velocities that keep `a` clear of `b` for LOOK minutes; `share` is how much of the dodge is ours. */
function shun(a, b, R, share, dt) {
  const px = b.x - a.x, pz = b.z - a.z, vx = a.vx - b.vx, vz = a.vz - b.vz, dd = px * px + pz * pz, RR = R * R; let dx, dz, ux, uz;
  if (dd > RR) {
    const wx = vx - px / LOOK, wz = vz - pz / LOOK, ww = wx * wx + wz * wz, dot = wx * px + wz * pz;
    if (dot < 0 && dot * dot > RR * ww) { const w = Math.sqrt(ww) || EPS, nx = wx / w, nz = wz / w, k = R / LOOK - w; dx = nz; dz = -nx; ux = nx * k; uz = nz * k; }
    else { const leg = Math.sqrt(dd - RR); if (det(px, pz, wx, wz) > 0) { dx = (px * leg - pz * R) / dd; dz = (px * R + pz * leg) / dd; } else { dx = -(px * leg + pz * R) / dd; dz = -(-px * R + pz * leg) / dd; } const k = vx * dx + vz * dz; ux = k * dx - vx; uz = k * dz - vz; }
  } else { const t = 1 / Math.max(dt, .05), wx = vx - px * t, wz = vz - pz * t, w = Math.hypot(wx, wz) || EPS, nx = wx / w, nz = wz / w, k = R * t - w; dx = nz; dz = -nx; ux = nx * k; uz = nz * k; }
  line(a.vx + ux * share, a.vz + uz * share, dx, dz);
}
function along(i, max, wx, wz, direct) {
  const l = lines[i], dot = l.px * l.dx + l.pz * l.dz, disc = dot * dot + max * max - l.px * l.px - l.pz * l.pz; if (disc < 0) return false; const root = Math.sqrt(disc); let lo = -dot - root, hi = -dot + root;
  for (let j = 0; j < i; j++) { const m = lines[j], den = det(l.dx, l.dz, m.dx, m.dz), num = det(m.dx, m.dz, l.px - m.px, l.pz - m.pz); if (Math.abs(den) <= EPS) { if (num < 0) return false; continue; } const t = num / den; if (den >= 0) hi = Math.min(hi, t); else lo = Math.max(lo, t); if (lo > hi) return false; }
  const t = direct ? (wx * l.dx + wz * l.dz > 0 ? hi : lo) : clamp(l.dx * (wx - l.px) + l.dz * (wz - l.pz), lo, hi); out.x = l.px + t * l.dx; out.z = l.pz + t * l.dz; return true;
}
function best(n, max, wx, wz, direct) {
  if (direct) { out.x = wx * max; out.z = wz * max; } else { const l = Math.hypot(wx, wz), k = l > max ? max / l : 1; out.x = wx * k; out.z = wz * k; }
  for (let i = 0; i < n; i++) if (det(lines[i].dx, lines[i].dz, lines[i].px - out.x, lines[i].pz - out.z) > 0) { const kx = out.x, kz = out.z; if (!along(i, max, wx, wz, direct)) { out.x = kx; out.z = kz; return i; } } return n;
}
/** Too crowded for everyone's wishes at once: give way as little as the tightest neighbour allows. */
function squeeze(from, n, max) {
  const kept = []; let far = 0;
  for (let i = from; i < n; i++) {
    const l = lines[i]; if (det(l.dx, l.dz, l.px - out.x, l.pz - out.z) <= far) continue; const all = lines.slice(0, n), some = [];
    for (let j = 0; j < i; j++) { const m = all[j], d = det(l.dx, l.dz, m.dx, m.dz); let px, pz; if (Math.abs(d) <= EPS) { if (l.dx * m.dx + l.dz * m.dz > 0) continue; px = (l.px + m.px) / 2; pz = (l.pz + m.pz) / 2; } else { const t = det(m.dx, m.dz, l.px - m.px, l.pz - m.pz) / d; px = l.px + t * l.dx; pz = l.pz + t * l.dz; } const ex = m.dx - l.dx, ez = m.dz - l.dz, e = Math.hypot(ex, ez) || EPS; some.push({ px, pz, dx: ex / e, dz: ez / e }); }
    kept.length = 0; for (let j = 0; j < some.length; j++) { kept.push(lines[j]); lines[j] = some[j]; } const kx = out.x, kz = out.z; if (best(some.length, max, -l.dz, l.dx, true) < some.length) { out.x = kx; out.z = kz; } for (let j = 0; j < some.length; j++) lines[j] = kept[j];
    far = det(l.dx, l.dz, l.px - out.x, l.pz - out.z);
  }
}

// ── Where feet may go ────────────────────────────────────────────────────────
/** Open ground, a clear bit of floor indoors, or a hand's breadth either side of a leg that leads through a doorway or into a field. */
function allowed(p, x, z) {
  if (canWalk(x, z)) return true; if (Math.abs(x - riverX(z)) < riverWidth(z) + .1 && !onBridge(x, z) && !onPier(x, z) && !onBath(x, z)) return false; if (openFloor(x, z)) return true;
  const to = p.path[0], a = p.leg; if (!to || !a?.through) return false; const dx = to.x - a.x, dz = to.z - a.z, l = dx * dx + dz * dz || 1, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / l); return Math.hypot(x - a.x - dx * t, z - a.z - dz * t) < .34;
}
/** Remember where a leg starts, and whether it leads where feet do not usually go. */
export function setLeg(p, from) { const to = p.path[0]; p.leg = to ? { x: from.x, z: from.z, through: !clearWalk(from, to) } : null; }
const hash = new Map(), cellOf = (x, z) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);
function sort(bodies) { for (const list of hash.values()) list.length = 0; for (const b of bodies) { const k = cellOf(b.x, b.z); let list = hash.get(k); if (!list) hash.set(k, list = []); list.push(b); } }
function around(x, z, reach, visit) { const n = Math.ceil(reach / CELL); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const list = hash.get(cellOf(x + i * CELL, z + j * CELL)); if (list) for (const b of list) visit(b); } }
const near = [];

/**
 * Move everybody who is walking by `dt` minutes. `paceOf(p)` is how fast they would like to go, `arrive(p)` is called when
 * the last point of the path is reached, `passed(p)` for every point before it. `guests` are bodies that give no way: the
 * visitor, and the bus as a row of discs.
 */
export function walkTogether(people, guests, dt, { paceOf, arrive, passed }) {
  const bodies = []; for (const p of people) { p.vx ??= 0; p.vz ??= 0; if (!p.hidden && !p.away) { p.r = girth(p); bodies.push(p); } } for (const g of guests) bodies.push(g); sort(bodies);
  for (const p of people) if (p.go) {
    if (!p.path.length) { arrive(p); continue; } if (!p.leg) setLeg(p, p); const to = p.path[0], tight = p.leg.through; const last = p.path.length === 1, dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz), pace = paceOf(p); p.moving = true;
    // Keep left on open ground, so people who meet are already half out of each other's way.
    let tx = to.x, tz = to.z; if (!last && d > 1.6 && !tight) { const lx = to.x + dz / d * .34, lz = to.z - dx / d * .34; if (canWalk(lx, lz) && canWalk((p.x + lx) / 2, (p.z + lz) / 2)) { tx = lx; tz = lz; } }
    const ex = tx - p.x, ez = tz - p.z, e = Math.hypot(ex, ez) || EPS, want = Math.min(pace, last ? Math.max(d / Math.max(dt, .05), .15) : pace); let wx = ex / e * want, wz = ez / e * want;
    used = 0; near.length = 0; if (!p.hidden) around(p.x, p.z, REACH, b => { if (b === p) return; const q = Math.hypot(b.x - p.x, b.z - p.z); if (q < REACH + (b.long ?? 0)) near.push([q - b.r, b]); }); near.sort((a, b) => a[0] - b[0]); const tightly = p.squeeze > 0 ? .1 : last && d < 1.4 ? .02 : ROOM;
    for (let i = 0; i < near.length && i < 9; i++) { const b = near[i][1], still = !b.go; shun(p, b, Math.max(.2, p.r + b.r + (p.squeeze > 0 ? -tightly : tightly)), b.guest || still ? 1 : .5, dt); }
    // Two people walking straight at each other both step to their left.
    for (const [q, b] of near) if (q < 2.6 && b.go && b.vx * wx + b.vz * wz < -.5 * want * want && Math.abs((b.x - p.x) * wz - (b.z - p.z) * wx) < .5 * want) { const c = Math.cos(.16), s = Math.sin(.16), nx = wx * c + wz * s; wz = wz * c - wx * s; wx = nx; break; }
    const got = best(used, pace * 1.12, wx, wz, false); if (got < used) squeeze(got, used, pace * 1.12);
    const k = 1 - Math.exp(-dt / EASE); p.vx += (out.x - p.vx) * k; p.vz += (out.z - p.vz) * k; let sx = p.vx * dt, sz = p.vz * dt; const l = Math.hypot(sx, sz); if (l > d && last) { sx = dx; sz = dz; }
    if (!allowed(p, p.x + sx, p.z + sz)) { let ok = false; for (const a of [.5, -.5, 1, -1, 1.5, -1.5]) { const c = Math.cos(a), s = Math.sin(a), nx = sx * c + sz * s, nz = sz * c - sx * s; if (allowed(p, p.x + nx, p.z + nz)) { sx = nx * Math.cos(a); sz = nz * Math.cos(a); ok = true; break; } } if (!ok) { if (!canWalk(p.x, p.z)) setLeg(p, p); const m = Math.min(1, l / (d || 1)); const nx = dx * m, nz = dz * m; if (allowed(p, p.x + nx, p.z + nz)) { sx = nx; sz = nz; } else sx = sz = 0; } p.vx = sx / dt; p.vz = sz / dt; }
    const before = d; p.x += sx; p.z += sz; const step = Math.hypot(sx, sz); p.walked += step; const speed = step / dt; p.moving = speed > .3 || (p.stuck ?? 0) < .1; if (speed > .35) p.turn = Math.atan2(p.vx, p.vz); else if (last && d > .3) p.turn = Math.atan2(dx, dz);
    const left = Math.hypot(to.x - p.x, to.z - p.z), lx = to.x - p.leg.x, lz = to.z - p.leg.z, past = (p.x - p.leg.x) * lx + (p.z - p.leg.z) * lz >= lx * lx + lz * lz - .1; p.stuck = clamp((p.stuck ?? 0) + (before - left < want * dt * .3 ? dt : -dt * 1.6), 0, 9); if (p.squeeze > 0) p.squeeze -= dt;
    if (last ? left < .05 : left < .22 || left < .5 && past || left < 1 && (past || near.length) && opens(p)) { p.stuck = 0; if (last) { p.x = to.x; p.z = to.z; } p.path.shift(); setLeg(p, to); passed(p); if (!p.path.length) arrive(p); }
    else if (p.stuck > 1.5 && !p.tried) { p.tried = true; roundabout(p); } else if (p.stuck > 3) { p.squeeze = 2.2; p.stuck = 0; p.tried = false; }
  }
  // Whoever stands in the way of somebody passing shifts their weight aside, and back again afterwards.
  for (const p of people) { if (p.go || p.hidden || p.away || !p.doing) continue; const a = p.aside ??= { x: 0, z: 0 }; let gx = 0, gz = 0; if (p.yields) around(p.x, p.z, 1.6, b => { if (b === p || !(b.go || b.guest)) return; const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz) || EPS, R = p.r + b.r + .3; if (d > R) return; const v = Math.hypot(b.vx, b.vz), side = v > .3 ? Math.sign(dx * b.vz - dz * b.vx) || 1 : 0, nx = v > .3 ? b.vz / v * side : dx / d, nz = v > .3 ? -b.vx / v * side : dz / d; gx += nx * (R - d) * 1.3; gz += nz * (R - d) * 1.3; }); const l = Math.hypot(gx, gz), m = l > .42 ? .42 / l : 1, k = 1 - Math.exp(-dt / (l > .01 ? .12 : .5)), ax = a.x + (gx * m - a.x) * k, az = a.z + (gz * m - a.z) * k; if ((ax || az) && !p.row && (canWalk(p.x + ax - a.x, p.z + az - a.z) || Math.hypot(ax, az) < Math.hypot(a.x, a.z))) { p.x += ax - a.x; p.z += az - a.z; a.x = ax; a.z = az; } p.vx = p.vz = 0; }
  // Whatever still touches is moved apart: two solid bodies are never in one place.
  for (let round = 0; round < 2; round++) for (const p of people) { if (!p.go || p.hidden || p.away) continue; around(p.x, p.z, 1.2, b => { if (b === p) return; const R = Math.min(p.r + b.r, b.guest ? 9 : TOUCH + .04) - (p.squeeze > 0 ? .06 : 0); let dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz); if (d >= R) return; if (d < .01) { dx = Math.cos(p.n * 2.4); dz = Math.sin(p.n * 2.4); d = 1; } const push = (R - Math.min(d, R)) * (b.go ? .55 : 1), x = p.x + dx / d * push, z = p.z + dz / d * push; if (allowed(p, x, z)) { p.x = x; p.z = z; } else { const sx = p.x - dz / d * push * .7, sz = p.z + dx / d * push * .7; if (allowed(p, sx, sz)) { p.x = sx; p.z = sz; } } }); }
}
/** Is the point after this one already in reach, so that a corner somebody is standing on can be cut? */
function opens(p) { const q = p.path[1]; if (!q) return false; const n = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / .35)); for (let i = 1; i < n; i++) if (!canWalk(p.x + (q.x - p.x) * i / n, p.z + (q.z - p.z) * i / n)) return false; return canWalk(q.x, q.z); }
/** Held up for a while: look for another way to the next point that is on open ground. */
function roundabout(p) { if (!canWalk(p.x, p.z)) return; const side = p.n % 2 ? 1 : -1; for (const s of [side, -side]) { const x = p.x + Math.cos(p.turn) * s * .9, z = p.z - Math.sin(p.turn) * s * .9; if (!canWalk(x, z)) continue; const i = p.path.findIndex(q => canWalk(q.x, q.z)); if (i < 0) return; const way = findPath({ x, z }, p.path[i]); if (way) { p.path.splice(0, i + 1, { x, z }, ...way); setLeg(p, p); } return; } }
