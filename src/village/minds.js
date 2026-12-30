// How a villager decides, walks and does. Deciding is by utility: every wish is scored from needs, habits, weather and
// what the village needs, and the best one wins. A plan is then a chain of steps, and each step a small state machine:
// walk there → do it → next. Anything urgent, such as a fire or a thunderstorm, can break the chain.
import { clamp, smooth } from './random.js';
import { places } from './spots.js';
import { findPath } from './paths.js';
import { across } from './rooms.js';
import { hallOf, sites, taps, parkBenches, bath, onBath } from './plan.js';
import { walkTogether, setLeg } from './steer.js';
import { canWalk, clearWalk } from '../navigation.js';
import { ACTS, WORK, whereToFish } from './jobs.js';
import { DIET, DRY, GOODS, has, take, put, notch } from './market.js';
import { spare, wants, pack, unpackTo, swap, haggle, warm, debtOf, repay, handful, listed, bondBetween } from './barter.js';
import { stalls, paddies } from './plan.js';
import { placeNow } from './harvest.js';
import { harsh } from './climate.js';
import { HOURS, isChild, VOLUNTEERS } from './people.js';
import { worship, feast, service, keeper, rounds } from './puja.js';
import { errands, KIND, metUp, overCounter, speak } from './chatter.js';
import { hold, excuse } from './visit.js';
import { risesAt, sinceBell, knocksOff, harking } from './bellcall.js';
import { bellDuty, calledUp, staysNear, byLadder, mount, uphill, morningWatch, siesta, ROOFED } from './bellkeepers.js';
import { inTower } from '../bellhill.js';
import { aside, manners, ownPlace, WARDROBE } from './wardrobe.js';

const step = (at, tag, min, more = {}) => ({ at, tag, min, ...more });
const NEEDS = { food: 1 / 780, water: 1 / 520, rest: 1 / 1180, company: 1 / 1300, fun: 1 / 1000, clean: 1 / 1500 };
Object.assign(ACTS, WARDROBE);
export const newNeeds = dice => ({ food: dice.range(.45, .7), water: dice.range(.5, .8), rest: dice.range(.75, .95), company: dice.range(.5, .9), fun: dice.range(.5, .9), clean: dice.range(.6, .95) });

// ── Getting there ────────────────────────────────────────────────────────────
const roads = new Map();
function road(a, b, wheels) {
  const key = `${a}>${b}${wheels ? 'w' : ''}`; if (roads.has(key)) return roads.get(key); const t = places(), A = t[a].gate, B = t[b].gate, path = findPath(A, B, { rough: wheels ? 5 : 1 }) ?? [B];
  roads.set(key, path); roads.set(`${b}>${a}${wheels ? 'w' : ''}`, [...path.slice(0, -1).reverse(), A]); return path;
}
/** From one point outdoors to another, round whatever stands between them. */
const around = (a, b, wheels) => clearWalk(a, b) ? [{ x: b.x, z: b.z }] : [...(findPath(a, b, { rough: wheels ? 5 : 1 }) ?? []), { x: b.x, z: b.z }];
/** Nobody walks to the edge of a place only to turn round there: such a corner is left out where the ground between is open. */
function straighten(p, out, gate) {
  const i = out.indexOf(gate), a = i ? out[i - 1] : p, b = out[i + 1]; if (i < 0 || !b) return false; const ax = gate.x - a.x, az = gate.z - a.z, bx = b.x - gate.x, bz = b.z - gate.z, la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
  if (la < .05 || lb < .05 || ax * bx + az * bz < la * lb * .5 && Math.hypot(b.x - a.x, b.z - a.z) < 16 && clearWalk(a, b)) { out.splice(i, 1); return true; } return false;
}
/** All the points from where someone is to a spot: out through the door, along the ways, in through the next door. `exit` counts those up to the street. */
export function route(p, at, spot) {
  if (spot.aloft != null) return { path: [{ x: spot.x, z: spot.z }], exit: 0 }; if (p.aloft == null && inTower(p.x, p.z)) { const [step, sill] = places().belltower.spots[0].through; return { path: [sill, step, ...route({ ...p, ...step, at: 'belltower', spot: -2, path: [] }, at, spot).path], exit: 0 }; }
  // Out of the river one comes up the steps, wherever one is going then.
  if (onBath(p.x, p.z)) { if (spot.bath) return { path: [{ x: spot.x, z: spot.z }], exit: 0 }; const dry = { x: bath.dry, z: p.z }; return { path: [dry, ...route({ ...p, ...dry, at: 'ghat', spot: -2, path: [] }, at, spot).path], exit: 0 }; }
  const t = places(), from = p.at && t[p.at], to = t[at], out = [], free = !from || !!p.path?.length, indoors = !free && from.indoor && !(p.spot >= 0 && from.spots[p.spot]?.out) && !(p.spot === -1 && !p.inside), hall = s => !s.front || s.open; let exit = 0;
  if (p.at === at && !free) { if (indoors && !spot.out) return { path: across(at, p, spot), exit }; if (!to.indoor) return { path: to.field ? [{ x: spot.x, z: spot.z }] : spot.through ? [...around(p, spot.through[0]), ...spot.through.slice(1), { x: spot.x, z: spot.z }] : around(p, spot, p.wheels), exit }; }
  if (indoors) { if (hall(from.site)) out.push(...across(p.at, p, hallOf(p.at))); out.push(from.gate); exit = out.length; }
  // Whoever is outdoors already sets off from where they stand; only fields and front steps are left by their gate.
  const straight = !free && !indoors && !from.indoor && !from.field; if (!free && !indoors && !straight && p.at !== at) out.push(from.gate);
  const start = out.length ? from.gate : p; if (p.at !== at || free) out.push(...(free || straight ? findPath(p, to.gate, { rough: p.wheels ? 5 : 1 }) ?? [to.gate] : road(p.at, at, p.wheels)));
  const last = out.length ? out[out.length - 1] : start; if (to.indoor && !spot.out) { const door = hallOf(at); if (hall(to.site)) out.push(door, ...across(at, door, spot)); else out.push({ x: spot.x, z: spot.z }); }
  else if (to.field) out.push({ x: spot.x, z: spot.z }); else if (spot.through) out.push(...around(last, spot.through[0], p.wheels), ...spot.through.slice(1), { x: spot.x, z: spot.z }); else out.push(...around(last, spot, p.wheels));
  if (!p.wheels && p.at !== at) { if (from && !free && !indoors && !from.field) straighten(p, out, from.gate); if (!to.indoor && !to.field) straighten(p, out, to.gate); }
  return { path: out, exit };
}
export function pace(w, p) {
  const urge = p.plan?.kind === 'alarm' ? 2.1 : p.plan?.kind === 'play' || (isChild(p) && p.age < 12 && p.needs.fun > .6 && !p.carry) ? 1.35 : 1, age = p.wheels ? .85 : p.age > 72 ? .62 : p.age > 60 ? .85 : p.age < 9 ? .85 : 1;
  return 2.7 * age * urge * uphill(p) * (p.carry && p.carry.kg > 12 ? .82 : 1) * (1 - w.climate.snow * .3) * (w.climate.rain > .5 && !p.wheels ? 1.12 : 1) * (.8 + .2 * p.health) * (onBath(p.x, p.z) ? .42 : 1);
}

// ── Finding a free spot ──────────────────────────────────────────────────────
/** There is room for one at a time before the stone, whether to serve there or to pour jal. */
const AT_THE_STONE = new Set(['altar', 'jal']);
function findSpot(w, p, at, tag) {
  const place = places()[at]; if (!place) return null; if (tag === 'door') return { i: -1, spot: doorway(w, p, place) };
  if (at === 'mandir' && AT_THE_STONE.has(tag) && (w.left.jal || w.people.some(q => q !== p && (q.toAt ?? q.at) === at && AT_THE_STONE.has(place.spots[q.toSpot ?? q.spot]?.tag)))) return null;
  const busy = new Set(); for (const q of w.people) if (q !== p && !q.queue && (q.toAt ?? q.at) === at) busy.add(q.toSpot ?? q.spot);
  let best = -1, least = Infinity; place.spots.forEach((s, i) => { if ((busy.has(i) && !s.hidden) || (tag !== 'any' && s.tag !== tag) || (s.kept && tag === 'any') || (tag === 'robe' && !ownPlace(w, p, i))) return; const d = tag === 'row' ? i : tag === 'pair' && p.shoes !== undefined ? aside(p.shoes, s) : Math.hypot(s.x - p.x, s.z - p.z) + ((i * 7 + p.n * 3) % 5) * .4; if (d < least) { least = d; best = i; } });
  return best < 0 ? null : { i: best, spot: p.wheels ? parked(place, place.spots[best]) : place.spots[best] };
}
/** Who brings their own chair stops in front of the bench, not in it. */
function parked(place, s) { if (s.pose !== 'sit' || (place.indoor && place.id !== 'busstop')) return s; const x = s.x + Math.sin(s.turn) * .74, z = s.z + Math.cos(s.turn) * .74; return canWalk(x, z) ? { ...s, x, z } : s; }
const ASIDE = [[0, 0], [.8, 0], [-.8, 0], [.4, .8], [-.45, .8], [1.55, .2], [-1.55, .2], [1.2, 1], [-1.25, 1], [0, 1.6], [.85, 1.75], [-.85, 1.75], [2.1, 1.2], [-2.1, 1.2]];
/** Room in front of a door for one more: whoever is there first stands in the middle, the rest beside and behind. */
function doorway(w, p, place) {
  const a = place.angle ?? 0, c = Math.cos(a), s = Math.sin(a), g = place.gate, near = w.people.filter(q => q !== p && !q.away && !q.hidden && ((q.doing && Math.hypot(q.x - g.x, q.z - g.z) < 3) || (q.toAt === place.id && q.toSpot === -1))).map(q => q.doing ? q : { x: q.toX, z: q.toZ });
  for (const [x, z] of ASIDE) { const X = g.x + c * x + s * z, Z = g.z - s * x + c * z; if ((x || z) && !clearWalk(g, { x: X, z: Z })) continue; if (near.some(q => Math.hypot(q.x - X, q.z - Z) < .66)) continue; return { x: X, z: Z, turn: Math.atan2(g.x - s * 1.4 - X, g.z - c * 1.4 - Z), pose: 'reach', out: true, door: true }; }
  return { ...g, turn: a + Math.PI, pose: 'reach', out: true, door: true };
}

// ── Standing in line ─────────────────────────────────────────────────────────
const files = new Map();
/** Where people wait their turn: behind whoever is being served, or along the front wall from the door, a comfortable step apart. */
export function fileAt(at, tag) {
  const key = `${at}:${tag}`; if (files.has(key)) return files.get(key); const place = places()[at], first = place.spots.find(s => s.tag === tag), slots = []; let x, z, turn;
  if (place.indoor && !first.out) { x = place.gate.x; z = place.gate.z; turn = place.angle + Math.PI / 2; } else { x = first.x; z = first.z; turn = first.turn + Math.PI; }
  const others = Object.values(places()).flatMap(p => p.indoor ? [] : p.spots).filter(s => Math.hypot(s.x - x, s.z - z) < 12);
  for (let i = 0; i < 9; i++) { let hit = null; for (const bend of [0, .35, -.35, .7, -.7, 1.1, -1.1, 1.6, -1.6]) { const a = turn + bend, q = { x: x + Math.sin(a) * .86, z: z + Math.cos(a) * .86 }; if (!canWalk(q.x, q.z) || !clearWalk({ x, z }, q) || slots.some(s => Math.hypot(s.x - q.x, s.z - q.z) < .8) || others.some(s => Math.hypot(s.x - q.x, s.z - q.z) < .55)) continue; hit = { ...q, turn: Math.atan2(x - q.x, z - q.z), out: true }; turn = a; break; } if (!hit) break; slots.push(hit); x = hit.x; z = hit.z; }
  files.set(key, slots); return slots;
}
const SERVED = /:(buyer|drink|drop|patient|collect|bell|tea|lamp|mill|pair)$/;
export function leaveLine(p) { if (!p.queue) return; const i = p.queue.list.indexOf(p.id); if (i >= 0) p.queue.list.splice(i, 1); p.queue = null; }
/** One look at the line: my turn yet, a step forward, or enough of waiting? Says whether they are on their feet. */
function wait(w, p) {
  const q = p.queue, i = q.list.indexOf(p.id), s = p.plan.steps[p.plan.i], slots = fileAt(q.at, q.tag); if (i < 0 || !slots.length) { leaveLine(p); return false; }
  if (i === 0 && (q.i === 0 && !p.path.length || q.i > 0)) { const found = findSpot(w, p, q.at, q.tag); if (found) { leaveLine(p); goTo(w, p, s, found); return true; } }
  if (w.t - q.since > 14 + (p.n % 5) * 2 && !p.carry && i > 1) { leaveLine(p); p.mood = clamp(p.mood - .015); finish(p); return false; }
  if (q.i !== i) { q.i = i; const r = q.there ? { path: around(p, slots[i], p.wheels), exit: 0 } : route(p, q.at, slots[i]); if (!q.there) { p.exit = p.inside ? r.exit : 0; if (!p.exit) { p.at = null; p.inside = false; } } p.path = r.path; p.leg = null; }
  if (p.path.length) return true; q.there = true; p.moving = false; p.pose = 'stand'; p.turn = slots[i].turn; return false;
}
function begin(w, p) {
  const s = p.plan.steps[p.plan.i]; if (!s) return finish(p); const rungs = byLadder(p, s); if (rungs) { p.plan.steps.splice(p.plan.i, 0, ...rungs); return begin(w, p); } const first = manners(p, s); if (first) { p.plan.steps.splice(p.plan.i, 0, ...first); return begin(w, p); } const key = `${s.at}:${s.tag}`, list = (w.lines ??= {})[key], served = SERVED.test(key); let found = served && list?.length ? null : findSpot(w, p, s.at, s.tag) ?? (s.tag !== 'any' && !s.act && !served ? findSpot(w, p, s.at, 'any') : null);
  if (!found && served && places()[s.at]?.spots.some(x => x.tag === s.tag)) { const line = w.lines[key] ??= []; if (line.length < fileAt(s.at, s.tag).length) { line.push(p.id); p.queue = { list: line, at: s.at, tag: s.tag, i: -1, since: w.t }; return; } }
  if (!found && s.spare) { p.plan.i++; return begin(w, p); }
  if (!found) { p.plan.waited = (p.plan.waited ?? 0) + 1; if (p.plan.waited > 2 && !p.carry) { (p.full ??= {})[p.plan.label] = w.t + 25; return finish(p); } if (p.plan.waited > 6) { p.plan.i++; return; } p.pause = 5; return; }
  // A brigade doesn't queue at the door: hoses side by side in front, helpers a few steps behind them.
  if (found.spot.door && p.plan.kind === 'alarm') { const place = places()[s.at], n = VOLUNTEERS.indexOf(p.id), a = place.angle ?? 0, side = (n % 4 - 1.5) * 1.5, back = n < 4 ? 1.6 : 3.4; found = { i: -1, spot: { ...found.spot, turn: a + Math.PI, x: place.gate.x + Math.cos(a) * side + Math.sin(a) * back, z: place.gate.z - Math.sin(a) * side + Math.cos(a) * back } }; }
  goTo(w, p, s, found);
}
function goTo(w, p, s, found) {
  mount(p, s, found.spot); const r = route(p, s.at, found.spot); p.exit = p.inside && p.at ? r.exit : 0; if (!p.exit && p.at !== s.at) { p.at = null; p.inside = false; } p.path = s.loop ? [...rounds(s.loop), ...r.path] : r.path; p.leg = null; p.stuck = 0; p.squeeze = 0; p.aside = null; p.toAt = s.at; p.toSpot = found.i; p.toX = found.spot.x; p.toZ = found.spot.z; p.toTurn = found.spot.turn; p.left = s.min; p.doing = false; p.talk = null;
  p.toPose = s.pose ?? found.spot.pose; p.toHidden = !!found.spot.hidden || (s.hide ?? false); p.row = found.spot.row ? { ...found.spot.row, x: found.spot.x, z: found.spot.z, s: p.row?.at === s.at ? p.row.s : (p.n * .37) % 1, dir: 1, at: s.at, lane: Math.max(0, found.i) } : null;
}
function finish(p) { leaveLine(p); p.deal = null; p.plan = null; p.path = []; p.leg = null; p.doing = false; p.row = null; }
export function give(p, plan) { leaveLine(p); p.deal = null; p.plan = { ...plan, steps: plan.steps.map(s => ({ ...s })), i: 0 }; p.path = []; p.leg = null; p.doing = false; p.toAt = null; p.toSpot = null; }

// ── Moving and doing, every frame ────────────────────────────────────────────
/** Is this body on its way somewhere? Sets off on the next step of the plan if there is one. */
function under(w, p, minutes) {
  if (p.visit && hold(w, p)) { leaveLine(p); return false; }            // in conversation with the visitor; the place in a line goes to the next
  if (p.halt > w.t) return false;                                       // stopped on the way for a word with somebody
  if (p.hark && harking(w, p)) return false;                            // or for the bell of the hours
  if (p.pause > 0) { p.pause -= minutes; return false; } if (!p.plan) return false; if (!p.toAt && !p.doing) { if (!p.queue) begin(w, p); if (p.queue) { p.hidden = false; return wait(w, p); } if (!p.toAt) return false; }
  if (!p.doing) { p.hidden = false; return true; }
  if (p.row) { const to = placeNow(w, p); if (to) { const dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz), go = d > 1e-4 ? Math.min(1, minutes * 2.2 / d) : 1; p.x += dx * go; p.z += dz * go; p.turn = to.turn; p.pose = to.pose; return false; } const r = p.row; r.s += r.dir * minutes * .16 / r.length; if (r.s > 1) { r.s = 1; r.dir = -1; } if (r.s < 0) { r.s = 0; r.dir = 1; } p.x = r.x + r.dx * r.s * r.length; p.z = r.z + r.dz * r.s * r.length; p.turn = Math.atan2(r.dx * r.dir, r.dz * r.dir); }
  return false;
}
function passed(p) { if (p.exit > 0 && !--p.exit) { p.at = null; p.inside = false; } }
function arrive(p) {
  p.moving = false; p.vx = p.vz = 0; if (p.queue) return; p.doing = true; p.at = p.toAt; p.spot = p.toSpot; p.turn = p.toTurn; p.pose = p.toPose; p.hidden = p.toHidden; const place = places()[p.at]; p.inside = !!place.indoor && !place.spots[p.spot]?.out && p.spot >= 0;
}
/** By whole minutes, when time is skipped: along the path, and no manners. */
export function movePerson(w, p, minutes) {
  if (!under(w, p, minutes)) return; let go = pace(w, p) * minutes; p.moving = true;
  while (go > 0 && p.path.length) { const q = p.path[0], dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d > .02) p.turn = Math.atan2(dx, dz); if (d <= go) { p.x = q.x; p.z = q.z; go -= d; p.walked += d; p.path.shift(); p.leg = null; passed(p); } else { p.x += dx / d * go; p.z += dz / d * go; p.walked += go; go = 0; } }
  if (!p.path.length) arrive(p);
}
const STANDS = new Set(['stand', 'talk', 'reach', 'exercise', 'pray']);
/** Everybody at once, a moment at a time, when somebody may be watching. */
export function moveAll(w, minutes, guests) {
  for (const p of w.people) { p.go = false; if (p.away) continue; p.go = under(w, p, minutes); if (!p.go) p.yields = STANDS.has(p.pose) && !p.wheels; }
  walkTogether(w.people, guests, minutes, { paceOf: p => pace(w, p), arrive, passed });
}
/** The working half of a step, once a minute. */
function work(w, p) {
  const s = p.plan.steps[p.plan.i], act = ACTS[s.act]; p.left -= 1; const enough = act?.each?.(w, p, s, 1); if (s.need) for (const k in s.need) p.needs[k] = clamp(p.needs[k] + s.need[k]);
  if (p.left > 0 && !enough) return; act?.done?.(w, p, s); if (s.meet) metUp(w, p, s); if (s.heed) { delete p.heed?.[s.heed]; for (const q of w.people) if (['miller', 'water'].includes(q.job)) (q.thanks ??= {})[p.id] = { what: 'spade', t: w.t }; } if (!p.plan) return; p.plan.i++; p.toAt = null; p.doing = false; if (p.plan.i >= p.plan.steps.length) finish(p);
}

// ── Deciding ─────────────────────────────────────────────────────────────────
const wish = (score, label, kind, ...steps) => ({ score, label, kind, steps: steps.flat() });
/** A meal from the family's own shelves: a third of a day's food, mixed from whatever there is. */
function eat(w, p, s, dt, from = p.home, part = 1) {
  const m = w.market, big = (isChild(p) ? .75 : p.age > 70 ? .8 : 1) * part; let kcal = 0, kinds = 0, home = 0;
  for (const g in DIET) { let got = take(m, from, g, DIET[g] / 3 * big * 1.02); if (g === 'fish' && got < DIET.fish / 6) { const dry = take(m, from, 'dried', (DIET.fish / 3 * big - got) / DRY); got += dry * DRY; } if (got > DIET[g] * .1) kinds++; const e = got * GOODS[g].food; kcal += e; if (g !== 'goods') home += e; m.eaten[g] = (m.eaten[g] ?? 0) + got; }
  const want = 2000 / 3 * big; if (kcal < want * .85) for (const g of ['rice', 'goods', 'soy', 'veg']) { const got = take(m, from, g, (want - kcal) / GOODS[g].food); kcal += got * GOODS[g].food; if (g !== 'goods') home += got * GOODS[g].food; m.eaten[g] = (m.eaten[g] ?? 0) + got; if (kcal >= want * .95) break; }
  m.homegrown += home; m.fed += kcal; p.needs.food = clamp(p.needs.food + .66 * part * kcal / want); p.needs.water = clamp(p.needs.water + .4); p.flask = 1; p.diet += (kinds / 9 - p.diet) * .2; w.works.bins.food += .05; if (kcal < want * .4 && part === 1) w.note(p, 'There was not much in the cupboard tonight.');
}
ACTS.eat = { done: (w, p) => eat(w, p) };
ACTS.dine = { done: (w, p, s) => eat(w, p, s, 0, s.host ?? p.home) }; Object.assign(ACTS, KIND);
// Khaja: the snack somebody carries out to whoever is bent over in the field, shared with the neighbours who came to help.
const inField = (w, id) => w.people.filter(q => q.doing && q.at === id && q.plan?.kind === 'work');
ACTS.khaja = { done(w, p, s) { const m = w.market, n = inField(w, s.for).length + 1, b = m.stock['bag:' + p.id] ??= {}; let kg = 0; for (const g of ['rice', 'veg', 'egg', 'fruit', 'soy', 'goods', 'milk']) { const got = Math.min(has(m, p.home, g) * .5, DIET[g] * .24 * n); b[g] = (b[g] ?? 0) + take(m, p.home, g, got); kg += got; } p.carry = { good: 'bag', kg: Math.max(.4, kg), kind: 'basket' }; } };
ACTS.share = { done(w, p, s) { for (const q of inField(w, s.at)) { eat(w, q, null, 0, 'bag:' + p.id, .62); q.needs.company = clamp(q.needs.company + .1); warm(w, p.id, q.id, .01); w.note(q, `${p.name.split(' ')[0]} brought ${q.home === p.home ? 'my' : 'us'} lunch out to the field.`); q.fed = { by: p.id, t: w.t }; (q.thanks ??= {})[p.id] = { what: 'lunch', t: w.t }; } p.needs.company = clamp(p.needs.company + .1); } };
ACTS.lunch = { done(w, p) { if (w.meals < .9) return; w.meals -= 1; w.market.homegrown += 520; w.market.fed += 680; p.needs.food = clamp(p.needs.food + .66); p.needs.water = clamp(p.needs.water + .4); p.flask = 1; p.needs.company = clamp(p.needs.company + .12); p.diet += (.95 - p.diet) * .2; if (p.job !== 'pupil') handful(w, w.homeOf(p), 'hall', .4); } };          // everyone brings a handful of something for the pot
const KHAJA = 'bringing a snack to the field', CANAL = 'clearing the canal with everyone (parma)';
ACTS.sip = { done(w, p) { if (!w.works.dryTaps) { p.needs.water = clamp(p.needs.water + .7); p.flask = 1; w.works.tank = Math.max(0, w.works.tank - .0006); } } };
ACTS.wash = { done(w, p) { if (w.works.dryTaps) return; p.needs.clean = 1; p.needs.rest = clamp(p.needs.rest + .03); w.works.tank = Math.max(0, w.works.tank - .02); w.works.sewage += .02; } };
// Swapping: a basket packed at home, some talk over the counter, and a different basket to carry back (barter.js).
const COUNTER = new Set(['seller', 'keeper']);
export const keeperAt = (w, at) => w.people.find(q => q.doing && q.at === at && COUNTER.has(places()[at].spots[q.spot]?.tag));
const stow = (w, p) => { if (p.carry?.own && p.carry.good !== 'bag') { for (const c of [p.carry, p.carry.also]) if (c) put(w.market, p.home, c.good, c.kg); p.carry = null; } };
ACTS.pack = { done(w, p, s) { stow(w, p); pack(w, p, s.limit ?? 12, s.most); } };
ACTS.swap = {
  each(w, p, s) {
    const place = places()[s.at], q = keeperAt(w, s.at); if (!s.deal) { if (place.stall && !q) return true; const home = w.homeOf(p), bag = w.market.stock['bag:' + p.id] ?? {}; s.deal = haggle(w, p, q, { hungry: clamp(1 - larder(w, home) / 2), late: place.stall && w.now.hour > (w.now.rest ? 12 : 10) ? 1 : 0 }); Object.assign(s.deal, { t: w.t, at: s.at, want: wants(w, home, bag).find(x => has(w.market, s.at, x.good) > .1)?.good ?? null, give: Object.keys(bag).sort((a, b) => bag[b] * w.market.worth[b] - bag[a] * w.market.worth[a])[0] ?? null }); p.deal = s.deal; if (!s.deal.want) return true; }
    s.deal.step = Math.floor((w.t - s.deal.t) / 2); if (q && !s.deal.talk && s.deal.with === q.id && (s.deal.talk = overCounter(w, p, q, s.deal))) p.left = Math.max(p.left, 16); if (s.deal.talk) return s.deal.talk.over; return !q && w.t - s.deal.t > 3;
  },
  done(w, p, s) {
    const place = places()[s.at], d = s.deal, q = d?.with && w.people.find(x => x.id === d.with), home = w.homeOf(p), m = w.market; p.deal = null; if (!d?.want) return; const keeper = place.stall ? w.homes.find(h => h.id === place.stall.home) : null, r = swap(w, p, s.at, keeper, d.rate); if (q && r.took > .05) { warm(w, p.id, q.id, d.rate < .98 ? .012 : d.rounds > 2 ? .003 : .007); p.last = { with: q.id, gave: r.gave, got: r.got, owed: r.owed, t: w.t }; q.last = { with: p.id, gave: r.got, got: r.gave, owed: -r.owed, t: w.t }; if (r.owed > .8 && keeper) w.note(p, `${q.name.split(' ')[0]} let us have ${listed(r.got)} on a promise.`); }
    // Whoever missed the last canal morning gives grain for the light instead: from the basket, or off the notched stick.
    const bag = m.stock['bag:' + p.id] ?? {}, dues = w.works.plant.dues; if (!keeper && (dues[p.home] ?? 0) > 1.4) { let left = (dues[p.home] - .6) * .7; const n = Math.min(left, Math.max(0, m.tally[p.home] ?? 0) * .5); notch(m, p.home, -n); dues[p.home] -= n / .7; left -= n; for (const g of Object.keys(bag)) if (!r.got[g] && left > 0) { const kg = Math.min(bag[g], left / m.worth[g]); bag[g] -= kg; put(m, 'store', g, kg); left -= kg * m.worth[g]; dues[p.home] -= kg * m.worth[g] / .7; } }
  },
};
ACTS.browse = { done(w, p, s) { const q = keeperAt(w, s.at); if (q) warm(w, p.id, q.id, .002); } };
ACTS.repay = { each(w, p, s) { if (!s.said) { s.said = true; speak(w, p, '[warm,give]Here is what we owed you. And thank you.'); } }, done(w, p, s) { repay(w, p, s.arg); for (const q of w.people) if (q.home === p.home) delete q.heed?.[`owe:${s.arg}`]; w.note(p, `Made good what we owed the ${w.homes.find(h => h.id === s.arg).name}s.`); } };
ACTS.putAway = { done(w, p) { stow(w, p); unpackTo(w, p, p.home); } };
ACTS.cup = { done(w, p) { if (!(w.cups >= 1)) { finish(p); return; } w.cups -= 1; p.tea = w.t; handful(w, w.homeOf(p), 'tea', .15); } };
ACTS.chiya = { each(w, p) { p.needs.water = clamp(p.needs.water + .03); return !(p.tea >= 0); }, done(w, p) { p.tea = null; p.needs.fun = clamp(p.needs.fun + .06); } };
ACTS.launder = { done(w, p) { w.laundry[p.home] = { out: w.t, dry: 0 }; w.works.sewage += .06; w.works.tank = Math.max(0, w.works.tank - .06); p.needs.clean = clamp(p.needs.clean + .1); } };
ACTS.takeIn = { done(w, p) { delete w.laundry[p.home]; } };
ACTS.hose = { each(w, p) { if (w.fire && w.works.tank > .5) { w.works.tank -= .16; w.fire.heat -= .02; w.fire.jets = (w.fire.jets ?? 0) + 1; return false; } return true; } };
ACTS.seeFire = { each(w) { return !w.fire; } };

/** Days of food at home, counting the scarcest staple. */
const larder = (w, home) => Math.min(...['rice', 'veg', 'goods'].map(g => has(w.market, home.id, g) / (DIET[g] * home.members.length)));
export const larderDays = larder;
const OUTDOOR = new Set(['ghanta', 'shoes', 'diyo', 'hiti', 'pethi', 'ghat', 'plaza', 'playground', 'pier', 'torii', 'blossoms', 'bridge', 'racks', 'orchard', 'pasture', 'hives', 'compost', 'woodyard', 'pond', 'reedbed', 'temple', ...taps.map(t => t.id), ...parkBenches.map((_, i) => 'seat' + i)]);
/** Who stands behind a stall today: its own keeper, or somebody else of the family when they are ill or away. */
const tends = (w, s) => { const able = q => q && !q.away && q.sick < .4, own = w.people.find(q => q.id === s.seller); return able(own) ? own : w.people.find(q => q.home === s.home && q !== own && q.age > 16 && q.age < 80 && able(q)) ?? null; };
const outdoors = s => !s.must && (s.at === 'belltower' ? !ROOFED.has(s.tag) : OUTDOOR.has(s.at) || /^(paddy|plot|hydrant|stall|bank)/.test(s.at) || ['garden', 'step', 'laundry', 'veranda'].includes(s.tag));

export function decide(w, p) {
  const { now, climate, dice } = w, h = now.hour, n = p.needs, home = w.homeOf(p), H = home.place, child = isChild(p), out = [], bad = harsh(climate), mild = smooth(4, 14, climate.temperature) * (1 - bad), up = risesAt(w, p), bed = child ? 20.4 : p.job === 'herd' ? 20.8 : morningWatch(p) ? 20.6 : p.age > 64 ? 21 : 22.2, night = h > bed || h < up;
  // An alarm comes before everything.
  if (w.fire && VOLUNTEERS.includes(p.id) && p.health > .4) { const i = VOLUNTEERS.indexOf(p.id); if (w.fire.known) return i < 4 ? wish(99, w.fire.drill ? 'at the fire drill' : 'fighting the fire', 'alarm', p.at === 'firehouse' || p.hose ? [] : step('firehouse', 'crew', 2), step(w.fire.hydrant, 'work', 1), step(w.fire.at, 'door', 200, { act: 'hose', pose: 'hose' })) : wish(98, w.fire.drill ? 'at the fire drill' : 'keeping people clear of the fire', 'alarm', step(w.fire.at, 'door', 200, { act: 'seeFire', pose: 'stand' })); }
  if (p.sick > .55 && !night) { const open = !now.rest && h > 8.6 && h < 16.2 && p.told !== now.day; if (open) out.push(wish(9, 'going to the clinic', 'health', step('clinic', 'wait', 8), step('clinic', 'patient', 30, { act: 'treat' }))); out.push(wish(6.8, 'in bed with a cold', 'health', step(H, 'hearth', 90, { hide: true, need: { rest: .0012 } }))); }
  const duty = bellDuty(w, p); if (duty) return duty;
  // Sleep: long at night, or a nap when worn out.
  // Nobody lies down hungry or thirsty: a night takes about a fifth of a meal and a third of a drink.
  if (night) { if (n.food < (n.rest > .06 ? .3 : .15)) out.push(wish(13, 'a late bite before bed', 'eat', step(H, 'hearth', 18, { act: 'eat' }))); if (n.water < (n.rest > .06 ? .4 : .15)) out.push(wish(13.5, 'having a drink at home', 'drink', step(H, 'hearth', 5, { act: 'sip' }))); }
  if (night) out.push(wish(6 + (1 - n.rest) * 6, 'asleep', 'sleep', step(H, 'hearth', Math.max(20, Math.min(600, ((up - h + 24) % 24) * 60 + (p.n % 7) * 4)), { hide: true, need: { rest: 1 / 430 } }))); else if (n.rest < .2 || (p.age > 70 && h > 13 && h < 14.5 && n.rest < .75) || (h > 13 && h < 16 && siesta(p))) out.push(wish(4.8 + (1 - n.rest) * 3, 'having a nap', 'sleep', step(H, 'hearth', 50, { hide: true, need: { rest: 1 / 260 } })));
  // The noon bell brings everybody to the table, and the evening bell the children home.
  const noon = sinceBell(w, 'noon', h), dusk = sinceBell(w, 'evening', h), table = (noon !== null && noon < 1.4 && !(p.job === 'cook') || dusk !== null && dusk < 1.4) && n.food < .86 ? 2.2 : 0;
  // Food and drink.
  const meal = Math.max(Math.exp(-(((h - 7) / 1) ** 2)), Math.exp(-(((h - 12.4) / .8) ** 2)), Math.exp(-(((h - 18.8) / 1.1) ** 2))), hungry = (1 - n.food) ** 1.4 * 9 + meal * (n.food < .8 ? 4.2 : 0) + table;
  if (!night || n.food < .1) { out.push(wish(hungry, h < 10 ? 'at breakfast' : h > 17 ? 'at dinner' : 'eating at home', 'eat', step(H, 'hearth', 26, { act: 'eat', need: { company: .002 } }))); if (w.meals > 1 && h > 11.4 && h < 14) out.push(wish(hungry + (p.job === 'pupil' ? 3 : .9), 'lunch at the hall', 'eat', step('hall', 'table', 26, { act: 'lunch' }))); }
  // The tea keeper brings a box from home, so that the kettle is not left alone.
  if (p.job === 'tea' && p.at === 'tea' && h >= HOURS.tea[0] && h < HOURS.tea[1] - 1.5) out.push(wish(hungry + 1.2, 'eating behind the counter', 'eat', step('tea', 'keeper', 14, { act: 'eat', need: { company: .002 } })));
  if (n.water < .5) { const near = p.at && ['hall', 'clinic', 'school'].includes(p.at) ? p.at : ['tapE', 'tapW', ...(p.full?.['having a drink at home'] > w.t ? [] : ['home'])].reduce((a, b) => { const d = id => { const g = places()[id === 'home' ? H : id].gate; return Math.hypot(g.x - p.x, g.z - p.z); }; return d(a) <= d(b) ? a : b; }); out.push(wish((1 - n.water) ** 1.5 * 9.5, near === 'home' ? 'having a drink at home' : 'having a drink', 'drink', near === 'home' ? step(H, 'hearth', 5, { act: 'sip' }) : near.startsWith('tap') ? step(near, 'drink', 3, { act: 'sip' }) : step(near, 'any', 3, { act: 'sip', pose: 'reach' }))); }
  if (night) return pick(out, p, w, bad);

  // Work, school, and what the season asks of everyone.
  const [from, to] = HOURS[p.job], shift = h >= from && h < to && !(p.job === 'shop' && dusk !== null), off = p.job === 'tea' ? now.day % 4 === 0 : now.rest && !['herd', 'shop', 'nurse', 'water', 'priest'].includes(p.job) && !(p.job === 'rice' && (now.yearDay < 9 || (now.yearDay > 18 && now.yearDay < 24))), crowd = id => { const [place, tag] = id.split(':'); let c = 0; for (const q of w.people) if (q !== p && q.plan && q.plan.steps.some((s, i) => i >= q.plan.i && s.at === place && (!tag || s.tag === tag))) c++; return c; };
  const faint = Math.max(0, .22 - n.food) * 20 + Math.max(0, .15 - n.water) * 20;
  if (shift && !off && p.sick < .55) for (const t of WORK[p.job](w, p, crowd)) out.push({ ...t, score: t.score - faint + (p.job === 'pupil' ? 0 : 1.4) + (p.job === 'elder' ? -1 : 0), kind: 'work' });
  if (p.home === 'adhikari' && p.job !== 'priest' && p.age > 20 && keeper(w) === p) for (const t of service(w, p)) out.push({ ...t, kind: 'work' });          // the god does not wait for the priest to get well
  if (now.yearDay >= 5 && now.yearDay <= 7 && !child && p.age < 70 && !p.wheels && h > 7.5 && h < 16.5 && !['doctor', 'nurse', 'driver', 'rice', 'cook', 'shop'].includes(p.job) && !(p.job === 'teacher' && !now.rest)) for (const id in w.land.fields) if (w.land.fields[id].stage === 'flooded' && crowd(id) < 5) { out.push(wish(6.9 - crowd(id) * .1, 'planting rice with everyone (yui)', 'work', step(id, 'row', 80, { act: 'plant', pose: 'plant', need: { company: .002, fun: .0008 } }))); break; }
  // And everyone cuts it together: nobody's rice waits for the next rain.
  if (now.yearDay >= 14 && now.yearDay <= 20 && !child && p.age < 70 && !p.wheels && h > 7.5 && h < 16.8 && bad < .35 && !['doctor', 'nurse', 'driver', 'rice', 'cook', 'shop'].includes(p.job) && !(p.job === 'teacher' && !now.rest)) { const ripe = paddies.map(q => q.id).filter(id => w.land.fields[id].stage === 'ripe' && crowd(id) < 5).sort((a, b) => w.land.fields[b].work - w.land.fields[a].work || crowd(b) - crowd(a)); if (ripe.length) out.push(wish(6.9 - crowd(ripe[0]) * .1, 'bringing in the rice with everyone (yui)', 'work', step(ripe[0], 'row', 80, { act: 'reap', pose: 'scythe', need: { company: .002, fun: .0008 } }))); }
  // Every eighth day each home sends somebody with a spade: the canal carries everyone's light, so everyone keeps it clear.
  if (now.yearDay % 8 === 2 && w.works.plant.silt > .12 && !child && p.age < 70 && !p.wheels && h > 7.4 && h < 11.4 && w.climate.storm < .4 && !['doctor', 'nurse', 'driver', 'cook', 'shop', 'teacher'].includes(p.job)) { const there = crowd('intake:silt'), along = crowd('forebay:silt'), owed = w.works.plant.dues[p.home] ?? 0, one = w.people.some(q => q !== p && q.home === p.home && q.plan?.label === CANAL); if (there + along < 5) out.push(wish(6.3 + Math.min(1, owed * .4) - (one ? 1.2 : 0), CANAL, 'work', step(there < 3 ? 'intake' : 'forebay', 'silt', 75, { act: 'desilt', pose: 'fork', need: { company: .002, fun: .0006 } }))); }
  // Home.
  const days = larder(w, home), busyHome = label => w.people.some(q => q !== p && q.home === p.home && q.plan?.label === label), m = w.market, open = id => w.t - (w.fair?.[id] ?? -99) < 4, front = H === 'store' ? 'any' : 'door';
  if (!child && h > 7.6 && h < 18 && !busyHome('shopping')) {
    const lack = wants(w, home), miss = lack.reduce((a, x) => a + x.need, 0), stops = stalls.filter(s => s.home !== p.home && open(s.id) && lack.some(x => has(m, s.id, x.good) > .08)).sort((a, b) => lack.filter(x => has(m, b.id, x.good) > .08).length - lack.filter(x => has(m, a.id, x.good) > .08).length).slice(0, 3), told = stops.some(s => p.heed?.[`stall:${s.id}`]);
    if (days < 2.4 || miss > 3 || (stops.length && miss > (told ? .3 : .8))) out.push(wish(3.5 + Math.max(0, 2.6 - days) * 2 + Math.min(1.3, miss * .22) + (stops.length ? .9 : 0) + (told ? .9 : 0) + (shift && !off ? -1.5 : 0), 'shopping', 'errand', step(H, front, 4, { act: 'pack' }), stops.map(s => step(s.id, 'buyer', 14, { act: 'swap' })), step('store', 'buyer', 14, { act: 'swap' }), step(H, front, 3, { act: 'putAway' })));
  }
  if (!child && h > 9.6 && h < 16.8 && bad < .4 && !p.wheels && (!shift || off || ['elder', 'cook', 'veg'].includes(p.job)) && !busyHome(KHAJA)) { const q = w.people.find(q => q !== p && q.home === p.home && q.doing && q.plan?.kind === 'work' && /^(paddy|plot)/.test(q.at ?? '') && q.needs.food < .5); if (q && days > .8) out.push(wish(5.4 + (.5 - q.needs.food) * 7, KHAJA, 'errand', step(H, front, 5, { act: 'khaja', for: q.at }), step(q.at, 'door', 9, { act: 'share', pose: 'talk', need: { company: .006 } }), step(H, front, 2, { act: 'putAway' }))); }
  // A favour is made good as soon as there is something to make it good with.
  if (!child && h > 9 && h < 18.5 && !busyHome('making good a favour')) { const d = debtOf(w, home), asked = d && p.heed?.[`owe:${d.to}`] ? 1.3 : 0; if (d && d.rice > .8 && now.day - d.since > (asked ? 0 : 1)) { const can = spare(w, home).reduce((a, x) => a + x.kg * m.worth[x.good], 0), to = w.homes.find(q => q.id === d.to); if (can > Math.min(2, d.rice * .6)) out.push(wish(3.3 + asked + Math.min(1.6, d.rice * .25) + (shift && !off ? -1.4 : 0), 'making good a favour', 'errand', step(H, front, 3, { act: 'pack', most: d.rice * 1.05 }), step(to.place, to.place === 'store' ? 'buyer' : 'door', 7, { act: 'repay', arg: d.to }), step(H, front, 2, { act: 'putAway' }))); } }
  if (n.clean < .55 && (h > 18 || h < 8)) out.push(wish(2 + (1 - n.clean) * 5, 'in the bath', 'wash', step(H, 'hearth', 24, { act: 'wash', hide: true, need: { rest: .0006 } })));
  const line = w.laundry[p.home]; if (!child && H !== 'store') { if (!line && h > 7.4 && h < 10.5 && climate.rain < .05 && climate.cloud < .7 && (now.day + home.n) % 2 === 0 && !w.people.some(q => q !== p && q.home === p.home && q.plan?.label === 'hanging out washing')) out.push(wish(shift && !off ? 3 : 5.2, 'hanging out washing', 'errand', step(H, 'laundry', 14, { act: 'launder' }))); if (line && (h > 15.5 || climate.rain > .15)) out.push(wish(climate.rain > .15 ? 6.6 : 4, 'taking in the washing', 'errand', step(H, 'laundry', 8, { act: 'takeIn' }))); }
  // Things the village does together.
  if (h > 6.35 && h < 6.72 && bad < .25 && !p.wheels && (child || p.age > 58 || p.n % 3 === 0)) out.push(wish(6.4, 'morning exercises on the square', 'event', step('plaza', 'gather', 16, { need: { company: .006, fun: .005, rest: .001 } })));
  const f = w.festival; if (f && ['tihar', 'shiva'].includes(f.kind)) { if (h > f.from && h < f.to) { const x = feast(w, p, f, { h, bad, child, H, front, wish }); if (x) out.push(x); } } else if (f && h > f.from && h < f.to && bad < .5) out.push(wish(f.pull * (child || p.likes.includes('talk') ? 1.1 : 1), f.name, 'event', f.kind === 'dance' && !p.wheels && dice.chance(.7) ? step('plaza', 'ring', 40, { need: { company: .005, fun: .006 } }) : f.kind === 'pray' ? step('temple', 'pray', 12, { need: { fun: .01, company: .01 } }) : step('plaza', dice.chance(.5) ? 'chat' : 'gather', 40, { pose: 'stand', need: { company: .005, fun: .004 } })));
  // Market: every fourth day the whole square, on other mornings a stall or two. Families bring what they have too much of.
  const mine = stalls.findIndex(q => q.home === p.home && tends(w, q) === p), haat = now.rest && h > 6.9 && h < 11.8; if (mine >= 0 && bad < .4 && (haat || (!now.rest && (now.day + mine) % 2 === 0 && h > 6.9 && h < 9.6)) && spare(w, home).reduce((a, x) => a + (stalls[mine].goods.includes(x.good) ? x.kg * m.worth[x.good] : 0), 0) > (haat ? .5 : 1.6)) out.push(wish(haat ? 9 : 7.8, 'selling at the market', 'work', step(H, front, 5, { act: 'packFair', goods: stalls[mine].goods }), step(stalls[mine].id, 'seller', 330, { act: 'sell', need: { company: .002 } }), step(H, front, 4, { act: 'putAway' })));
  const out1 = stalls.filter(q => open(q.id)); if (out1.length && bad < .4 && (now.rest || !shift)) { const s1 = dice.pick(out1); out.push(wish(3.2 + n.fun * -1.4 + (1 - n.company) * 2, 'at the market', 'event', step(s1.id, 'buyer', 6, { act: 'browse', need: { company: .006, fun: .008 } }), step('plaza', 'chat', 24, { need: { company: .008 } }))); }
  out.push(...worship(w, p, { h, bad, shift, off, child, H, front, alone: 1 - n.company, sells: mine >= 0 && now.rest, wish }), ...errands(w, p, { h, bad, child, shift, off, H, front, wish }));
  // Free time, by taste.
  const like = k => p.likes.includes(k) ? 1.45 : .8, bored = 1 - n.fun, alone = 1 - n.company, free = shift && !off ? -1.6 : 0; if (!child && w.cups >= 1 && h > 6.8 && h < 18) out.push(wish(1.1 + alone * 3.4 * like('talk') + (1 - n.water) * 2 + (h < 8.6 || h > 15.6 ? .7 : 0) + (climate.temperature < 8 ? .4 : 0) + free * .8, 'tea and talk at Maya’s stall', 'social', step('tea', 'buyer', 2, { act: 'cup' }), step('tea', 'cup', 22, { act: 'chiya', need: { company: .009, fun: .004 } })));
  if (child) out.push(wish(1.6 + bored * 5.5 + free, 'playing', 'play', step(dice.chance(.72) ? 'playground' : 'plaza', dice.chance(.8) ? 'play' : 'any', 40, { pose: 'play', need: { fun: .011, company: .006 } })));
  out.push(wish(.8 + alone * 4.6 * like('talk') + free, 'talking with neighbours', 'social', step(dice.pick(['plaza', 'plaza', 'hall', 'hall', 'seat0', 'seat1', 'seat3']), dice.chance(.5) ? 'chat' : 'veranda', 34, { need: { company: .007, fun: .002 } })));
  if (!p.wheels || climate.wet < .5) { out.push(wish(.6 + bored * 3.6 * like('walk') + free, 'out for a walk', 'stroll', step(dice.pick(['bridge', 'torii', 'seat4', 'pond', 'blossoms']), 'any', 14, { need: { fun: .012 } }), step(dice.pick(['seat0', 'seat5', 'bridge']), 'any', 14, { need: { fun: .012 } }))); if (w.signs.blossom > .5) out.push(wish(1 + bored * 4.2 * like('blossom') + free, 'looking at the blossom', 'stroll', step(dice.pick(['blossoms', 'seat4', 'plaza', 'bridge']), 'any', 26, { need: { fun: .014 } }))); }
  if (!child || p.age > 8) { const water = whereToFish(w, p); if (water) out.push(wish(.3 + water.go * .7 + bored * 3.6 * like('fish') + free, 'fishing for fun', 'stroll', step(water.id, 'fish', 55, { act: 'fish', need: { fun: .008, rest: .0004 } }))); } if (p.likes.includes('pray') || p.age > 60) out.push(wish(.8 + bored * 2.6 * like('pray') + free, 'at the shrine', 'stroll', step(p.wheels ? 'torii' : dice.pick(['torii', 'temple']), 'pray', 9, { need: { fun: .02 } })));
  if (!child) out.push(wish(.7 + bored * 3 * like('garden') + free, 'pottering in the garden', 'errand', step(H, H === 'store' ? 'any' : 'garden', 40, { act: H === 'store' ? undefined : 'grow', need: { fun: .006 } })));
  if (h > 16.5 && !child && climate.temperature > 8) out.push(wish(1 + alone * 3 + bored * 2, 'an evening on the veranda', 'social', step('hall', 'veranda', 45, { need: { company: .006, fun: .005 } })));
  out.push(wish(1.7 + (h > 19 ? 2.4 : 0) + bad * 2 + (1 - mild) * .8, 'at home', 'rest', step(H, dice.chance(.25) && bad < .1 && h < 19 && H !== 'store' ? 'step' : 'hearth', 40, { need: { rest: .0006, fun: .0016, company: home.members.length > 1 ? .002 : 0 } })));
  if (child && dusk !== null) for (const x of out) if (['play', 'stroll', 'social'].includes(x.kind) && x.steps[0].act !== 'tale') x.score -= 5;
  return pick(out, p, w, bad);
}
function pick(list, p, w, bad) {
  let best = null, top = -Infinity; if (staysNear(w, p)) { const H = w.homeOf(p).place, near = list.filter(x => x.steps.every(s => s.at === H)); if (near.length) list = near; }
  for (const x of list) {
    if (!x.steps.length || p.full?.[x.label] > w.t) continue; const first = x.steps[0], g = places()[first.at]?.gate; if (!g) continue; let s = x.score + (w.dice.next() - .5) * .8 - Math.min(2.2, Math.hypot(g.x - p.x, g.z - p.z) * .012) * (x.kind === 'work' ? .4 : 1);
    if (x.kind !== 'alarm' && x.steps.some(outdoors)) s -= bad * (x.kind === 'work' ? 2.6 : 6) + (w.climate.storm > .5 ? 7 : 0); if (p.lastLabel === x.label && !['work', 'sleep'].includes(x.kind)) s -= 1.1; if (s > top) { top = s; best = x; }
  }
  return best;
}

/** One minute of being alive, then perhaps a new plan. */
export function livePerson(w, p) {
  const n = p.needs, asleep = p.plan?.kind === 'sleep' && p.doing; for (const k in NEEDS) n[k] = clamp(n[k] - NEEDS[k] * (asleep && k !== 'clean' ? .35 : 1) * (k === 'rest' && p.plan?.kind === 'work' ? 1.15 : 1) * (k === 'water' && w.climate.temperature > 26 ? 1.5 : 1));
  // Body: hunger, cold and tiredness wear it down; good food and rest build it up.
  p.health = clamp(p.health + ((n.food < .08 ? -.0007 : .00012) + (n.water < .05 ? -.0008 : 0) + (n.rest < .08 ? -.0003 : 0) + (p.diet - .55) * .00012) - p.sick * .00011, .05, 1); p.sick = Math.max(0, p.sick - (.00009 + p.health * .00007 + (asleep ? .00012 : 0)));
  const feels = n.food * .16 + n.water * .1 + n.rest * .16 + n.company * .17 + n.fun * .17 + n.clean * .06 + p.health * .18, sky = (1 - w.climate.cloud * .5) * .04 - (w.fire && !w.fire.drill ? .1 : 0) - (w.works.on[w.homeOf(p).place] < .3 ? .06 : 0) + (w.worry?.[p.home] > 3 ? -.03 : 0) + w.signs.blossom * .03; p.mood += (clamp(feels * 1.12 + sky) - p.mood) * .006;
  if (p.doing && p.plan?.kind === 'work' && n.water < .3 && p.flask > 0) { n.water += .32; p.flask -= .5; }          // everyone takes a bottle to work
  // Whatever they were at waits for the end of a conversation with the visitor. The fire bell does not.
  if (p.visit) { if (!w.fire?.known || !(VOLUNTEERS.includes(p.id) && p.health > .4 || w.fire.at === w.homeOf(p).place)) return; excuse(w, p, '[worry,point]The bell! I have to go.'); }
  if (p.doing && p.plan) work(w, p);
  if (p.pause > 0) return;
  // Break off for the bell, for weather or an alarm.
  if (p.plan && knocksOff(w, p)) { delete p.knocks; finish(p); } if (calledUp(w, p)) finish(p);
  if (p.plan && p.plan.kind !== 'alarm') { const s = p.plan.steps[p.plan.i]; if (w.fire?.known && VOLUNTEERS.includes(p.id) && p.health > .4 && p.plan.kind !== 'health') { keep(w, p); finish(p); } else if (s && outdoors(s) && w.climate.storm > .55 && p.plan.kind !== 'event-end') { if (!p.carry) finish(p); } else if (p.plan.kind === 'sleep' && w.fire?.known && w.fire.at === w.homeOf(p).place) finish(p); }
  if (!p.plan) { if (p.carry?.good === 'water') p.carry = null; if (p.carry) { const c = p.carry; give(p, c.good === 'bag' || c.own ? { label: 'taking things home', kind: 'errand', steps: [step(p.home === 'sato' ? 'store' : w.homeOf(p).place, p.home === 'sato' ? 'any' : 'door', 3, { act: 'putAway' })] } : { label: 'putting things away', kind: 'errand', steps: [GOODS[c.good] ? step(c.good === 'wood' ? 'workshop' : ['rice', 'fish', 'dried', 'milk', 'egg', 'honey'].includes(c.good) ? 'store' : 'kura', c.good === 'wood' ? 'buyer' : ['rice', 'fish', 'dried', 'milk', 'egg', 'honey'].includes(c.good) ? 'stock' : 'load', 4, { act: 'shelve' }) : step(c.good === 'dry' ? 'recycling' : 'compost', c.good === 'dry' ? 'drop' : 'work', 4, { act: c.good === 'dry' ? 'sort' : 'tip' })] }); return; }
    const plan = decide(w, p); if (plan) { p.lastLabel = plan.label; give(p, plan); } else p.pause = 6; }
}
function keep(w, p) { if (p.carry && p.carry.good === 'bag') return; }
