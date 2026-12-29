// A field is worked the way people work it: in lanes, one to a person, across the lane and back again, a strip at a time. How far
// each lane has come is written down here once. The picture (fields.js) lets fall what lies behind that line and the people
// (minds.js) stand right at it, so every stalk goes down in front of somebody's sickle and nowhere else.
import { paddies, plots, furrows } from './plan.js';
import { clamp } from './random.js';

/** Lanes in a field, strips in a lane of rice, stooks left standing in a lane, bundles that fit on the two racks. */
export const LANES = { paddy: 5, plot: 4 }, STRIPS = 20, STOOKS = 5, BUNDLES = 16;
/** Two drying racks to a paddy: where they stand, and how far apart their bundles hang. */
export const RACK = { z: [2.4, -2.4], from: -3.45, pitch: .985 };
const CUT = .8, SIDE = { reap: .56, plant: -.52 }, HALF = Math.PI, byId = new Map([...paddies, ...plots].map(p => [p.id, p]));

// ── The line between done and not yet done ───────────────────────────────────
/** Which lane something at (lx, lz) in a paddy stands in, and when its turn comes there: 0 first, 1 last. */
export function turnOf(p, lx, lz) {
  const at = clamp((lx / p.w + .5) * 5, 0, 4.999), lane = Math.floor(at), down = clamp((.5 - lz / p.d) * STRIPS, 0, STRIPS - .001), row = Math.floor(down), u = at - lane;
  return { lane, order: (row + ((row + lane) % 2 ? 1 - u : u)) / STRIPS };
}
/** The same for a ridge `i` of 6 and a plant `j` of 15 in a kitchen field. Nobody treads on a ridge: outer furrows serve two each. */
export const turnOfBed = (i, j) => ({ lane: [0, 0, 1, 2, 3, 3][i], order: 1 - (j + .5) / 15 });
/** Where whoever works lane `lane` stands once `done` of it is finished. */
export function placeIn(p, kind, lane, done, act) {
  if (kind === 'plot') return { x: p.x + furrows[lane] * p.w, z: p.z - p.d * .44 + (15 * (1 - Math.min(.97, done)) - .5) * p.d * .063 + .12, turn: HALF + [.9, -.9, .9, -.9][lane] * (Math.floor(done * 15) % 2 ? 1 : .55) };
  const q = Math.min(STRIPS - .02, done * STRIPS), row = Math.floor(q), u = q - row, across = (row + lane) % 2 ? 1 - u : u;
  return { x: p.x + ((lane + .5) / 5 - .5 + (across - .5) * .125) * p.w, z: p.z + clamp(p.d * (.5 - (row + .5) / STRIPS) + SIDE[act], -p.d * .47, p.d * .47), turn: act === 'plant' ? 0 : HALF };
}
/** Stook `k` of a lane stands at its edge, out of the way of the next strip. */
export const stookAt = (p, lane, k) => ({ x: p.x + ((lane + (k % 2 ? .06 : .94)) / 5 - .5) * p.w * .96, z: p.z + p.d * (.5 - (k + .32) / STOOKS) });
/** How big it has grown while its strips were cut, 0–1; it is gone once it has been carried to the rack. */
export function stook(f, lane, k) { const i = (k * 5 + lane) / (STOOKS * 5); return (f.hung ?? 0) > i ? 0 : clamp(((f.lanes?.[lane] ?? 0) * STOOKS - k - .12) / .8); }
/** How many of the sixteen bundles hang on the racks. */
export const hanging = f => f.stage === 'ripe' ? Math.floor((f.hung ?? 0) * BUNDLES) : f.stage === 'racked' ? Math.ceil(clamp(f.rack / (f.top || 50)) * BUNDLES) : 0;
/** In front of bundle `i`, on the side the sun comes from. */
export const atRack = (p, i) => ({ x: p.x + RACK.from + (i % 8) * RACK.pitch, z: p.z + RACK.z[i < 8 ? 0 : 1] + .78, turn: HALF });

// ── The people ───────────────────────────────────────────────────────────────
/** A new round begins whenever the field's work stands at nothing. */
function lanesOf(f) { const n = LANES[f.kind]; if (!(f.work > 0) || f.lanes?.length !== n) { f.lanes = Array(n).fill(0); f.hung = 0; } return f.lanes; }
const mean = list => list.reduce((a, b) => a + b, 0) / list.length;
/** One person does `much` of a whole field. Whoever has finished a lane takes the one with most left in it; when all of them are
 *  taken, they carry stooks to the racks, or go behind a cutter and bind. True once nothing is left to do. */
export function workOn(w, p, s, much) {
  const f = w.land.fields[s.at], L = lanesOf(f), n = L.length, r = p.row; if (!r) return true; const reap = s.act === 'reap', was = r.job, share = reap ? CUT : 1, taken = new Set(); for (const q of w.people) if (q !== p && q.doing && q.row?.at === s.at && q.row.job === 'lane') taken.add(q.row.lane);
  if (r.job !== 'lane' || L[r.lane] >= 1 || taken.has(r.lane)) { let best = -1; L.forEach((v, i) => { if (v < 1 && !taken.has(i) && (best < 0 || v < L[best] - .02 || Math.abs(v - L[best]) <= .02 && Math.abs(i - r.lane) < Math.abs(best - r.lane))) best = i; }); if (best >= 0) { r.lane = best; r.job = 'lane'; } else r.job = 'help'; }
  if (r.job === 'lane') L[r.lane] = Math.min(1, L[r.lane] + much * n / share);
  else {
    // The first rack can go up as soon as there is stubble under it, the second when everything is down.
    const least = Math.min(...L), room = !reap ? 0 : least >= 1 ? 1 : least > .4 ? .5 : 0; if (reap && f.hung < room) { if (was !== 'hang') r.nth = w.people.filter(q => q !== p && q.doing && q.row?.at === s.at && q.row.job === 'hang').length; r.job = 'hang'; f.hung = Math.min(room, f.hung + much / (1 - CUT)); }
    else if (least < 1) { r.job = 'bind'; r.lane = L.indexOf(least); const held = new Set(w.people.filter(q => q !== p && q.doing && q.row?.at === s.at && q.row.job === 'bind' && q.row.lane === r.lane).map(q => q.row.nth)); if (was !== 'bind' || held.has(r.nth)) for (r.nth = 0; held.has(r.nth);) r.nth++; L[r.lane] = Math.min(1, least + much * n / share); }
  }
  f.work = Math.max(1e-4, mean(L) * share + (reap ? f.hung * (1 - CUT) : 0)); return mean(L) >= 1 && (!reap || f.hung >= 1 - 1e-6);
}
const JOBS = new Set(['reap', 'plant', 'pick', 'thresh']);
/** Where somebody busy in a field should be just now, and what they are doing with their hands; null for work that goes up and down the rows. */
export function placeNow(w, p) {
  const s = p.plan?.steps[p.plan.i], f = w.land.fields[p.row.at], at = byId.get(p.row.at); if (!f || !JOBS.has(s?.act)) return null; const r = p.row;
  if (s.act === 'thresh') return { ...atRack(at, clamp(hanging(f) - 1 - (p.n % 2), 0, BUNDLES - 1)), pose: 'rack' };
  if (!f.lanes) return null;
  // To and fro: a stook from the stubble, then up with it onto the bar.
  if (r.job === 'hang') { const next = Math.min(STOOKS * 5 - 1, Math.floor(f.hung * STOOKS * 5) + r.nth), trip = (w.t + r.nth * 2.6) % 7; if (trip < 2.6) { const q = stookAt(at, next % 5, Math.floor(next / 5)); return { x: q.x, z: q.z + .52, turn: HALF, pose: 'bind' }; } return { ...atRack(at, clamp(Math.floor(f.hung * BUNDLES) + r.nth, 0, BUNDLES - 1)), pose: 'rack' }; }
  // One behind the other along the lane, never two on one spot.
  if (r.job === 'bind') { const q = placeIn(at, f.kind, r.lane, Math.max(0, f.lanes[r.lane] - .1), s.act), gap = .5 + .95 * (r.nth ?? 0), side = s.act === 'plant' ? -1 : 1, edge = at.d * .47; return { ...q, z: at.z + clamp(q.z + side * gap - at.z, -edge, edge), pose: s.act === 'reap' ? 'bind' : s.pose }; }
  return { ...placeIn(at, f.kind, r.lane, f.lanes[r.lane], s.act), pose: s.pose };
}
/** Whether somebody is at it, so that the picture has to keep up with their hands. */
export const inHand = f => f.work > 0 && (f.stage === 'ripe' || f.stage === 'flooded');
