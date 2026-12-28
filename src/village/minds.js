// How a villager decides, walks and does. Deciding is by utility: every wish is scored from needs, habits, weather and
// what the village needs, and the best one wins. A plan is then a chain of steps, and each step a small state machine:
// walk there → do it → next. Anything urgent, such as a fire or a thunderstorm, can break the chain.
import { clamp, smooth } from './random.js';
import { places } from './spots.js';
import { findPath } from './paths.js';
import { across } from './rooms.js';
import { clearWalk } from '../navigation.js';
import { hallOf, sites, taps, parkBenches } from './plan.js';
import { ACTS, WORK } from './jobs.js';
import { DIET, GOODS, has, take, put, pay } from './market.js';
import { harsh } from './climate.js';
import { HOURS, isChild, VOLUNTEERS } from './people.js';

const step = (at, tag, min, more = {}) => ({ at, tag, min, ...more });
const NEEDS = { food: 1 / 780, water: 1 / 520, rest: 1 / 1180, company: 1 / 1300, fun: 1 / 1000, clean: 1 / 1500 };
export const newNeeds = dice => ({ food: dice.range(.45, .7), water: dice.range(.5, .8), rest: dice.range(.75, .95), company: dice.range(.5, .9), fun: dice.range(.5, .9), clean: dice.range(.6, .95) });

// ── Getting there ────────────────────────────────────────────────────────────
const roads = new Map();
function road(a, b, wheels) {
  const key = `${a}>${b}${wheels ? 'w' : ''}`; if (roads.has(key)) return roads.get(key); const t = places(), A = t[a].gate, B = t[b].gate, path = findPath(A, B, { rough: wheels ? 5 : 1 }) ?? [B];
  roads.set(key, path); roads.set(`${b}>${a}${wheels ? 'w' : ''}`, [...path.slice(0, -1).reverse(), A]); return path;
}
/** Nobody walks to the edge of a place only to turn round there: such a corner is left out where the ground between is open. */
function straighten(p, out, gate) {
  const i = out.indexOf(gate), a = i ? out[i - 1] : p, b = out[i + 1]; if (i < 0 || !b) return; const ax = gate.x - a.x, az = gate.z - a.z, bx = b.x - gate.x, bz = b.z - gate.z, la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
  if (la < .05 || lb < .05 || ax * bx + az * bz < la * lb * .5 && Math.hypot(b.x - a.x, b.z - a.z) < 16 && clearWalk(a, b)) out.splice(i, 1);
}
/** All the points from where someone is to a spot: out through the door, along the ways, in through the next door. */
export function route(p, at, spot) {
  const t = places(), from = p.at && t[p.at], to = t[at], hall = s => !s.front || s.open, out = [], indoors = from && from.indoor && !(p.spot >= 0 && from.spots[p.spot]?.out) && !p.path?.length;
  if (p.at === at && from && !(from.spots[p.spot]?.out || spot.out) && !p.path?.length) return across(at, p, spot);
  if (indoors) { if (hall(from.site)) out.push(...across(p.at, p, hallOf(p.at))); out.push(from.gate); } const free = !from || p.path?.length;
  const start = free ? p : from.gate; if (!free && !indoors && p.at !== at) out.push(from.gate);
  if (p.at !== at || free) out.push(...(free ? findPath(p, to.gate, { rough: p.wheels ? 5 : 1 }) ?? [to.gate] : road(p.at, at, p.wheels)));
  if (to.indoor && !spot.out) { const door = hallOf(at); if (hall(to.site)) out.push(door, ...across(at, door, spot)); else out.push({ x: spot.x, z: spot.z }); }
  else if (spot.out) { const way = findPath(p.at === at && !indoors ? p : to.gate, spot); out.push(...(way ?? []), { x: spot.x, z: spot.z }); }
  else out.push({ x: spot.x, z: spot.z });
  if (!p.wheels && p.at !== at) { if (from && !free && !indoors && !from.field) straighten(p, out, from.gate); if (!to.indoor && !to.field) straighten(p, out, to.gate); }
  return out;
}
const lengthOf = (p, path) => { let l = 0, a = p; for (const b of path) { l += Math.hypot(b.x - a.x, b.z - a.z); a = b; } return l; };
export function pace(w, p) {
  const urge = p.plan?.kind === 'alarm' ? 2.1 : p.plan?.kind === 'play' || (isChild(p) && p.age < 12 && p.needs.fun > .6 && !p.carry) ? 1.35 : 1, age = p.wheels ? .85 : p.age > 72 ? .62 : p.age > 60 ? .85 : p.age < 9 ? .85 : 1;
  return 2.7 * age * urge * (p.carry && p.carry.kg > 12 ? .82 : 1) * (1 - w.climate.snow * .3) * (w.climate.rain > .5 && !p.wheels ? 1.12 : 1) * (.8 + .2 * p.health);
}

// ── Finding a free spot ──────────────────────────────────────────────────────
function findSpot(w, p, at, tag) {
  const place = places()[at]; if (!place) return null; const busy = new Set(); for (const q of w.people) if (q !== p && (q.toAt ?? q.at) === at) busy.add(q.toSpot ?? q.spot);
  if (tag === 'door') return { i: -1, spot: { ...place.gate, turn: (place.angle ?? 0) + Math.PI, pose: 'reach', out: true, door: true } };
  let best = -1, least = Infinity; place.spots.forEach((s, i) => { if ((busy.has(i) && !s.hidden) || (tag !== 'any' && s.tag !== tag)) return; const d = tag === 'row' ? i : Math.hypot(s.x - p.x, s.z - p.z) + ((i * 7 + p.n * 3) % 5) * .4; if (d < least) { least = d; best = i; } });
  return best < 0 ? null : { i: best, spot: place.spots[best] };
}
function begin(w, p) {
  const s = p.plan.steps[p.plan.i]; if (!s) return finish(p); const found = findSpot(w, p, s.at, s.tag) ?? (s.tag !== 'any' && !s.act ? findSpot(w, p, s.at, 'any') : null);
  if (!found) { p.plan.waited = (p.plan.waited ?? 0) + 1; if (p.plan.waited > 2 && !p.carry) return finish(p); if (p.plan.waited > 6) { p.plan.i++; return; } p.pause = 5; return; }
  // A brigade doesn't queue at the door: hoses side by side in front, helpers a few steps behind them.
  if (found.spot.door && p.plan.kind === 'alarm') { const n = VOLUNTEERS.indexOf(p.id), a = found.spot.turn - Math.PI, side = (n % 4 - 1.5) * 1.5, back = n < 4 ? 1.6 : 3.4; found.spot = { ...found.spot, x: found.spot.x + Math.cos(a) * side + Math.sin(a) * back, z: found.spot.z - Math.sin(a) * side + Math.cos(a) * back }; }
  const path = route(p, s.at, found.spot); p.exit = p.inside && p.at && p.at !== s.at ? path.indexOf(places()[p.at].gate) + 1 : 0; if (!p.exit && p.at !== s.at) p.at = null; p.path = path; p.toAt = s.at; p.toSpot = found.i; p.toX = found.spot.x; p.toZ = found.spot.z; p.toTurn = found.spot.turn; p.left = s.min; p.doing = false; p.talk = null;
  p.toPose = s.pose ?? found.spot.pose; p.toHidden = !!found.spot.hidden || (s.hide ?? false); p.row = found.spot.row ? { ...found.spot.row, x: found.spot.x, z: found.spot.z, s: p.row?.at === s.at ? p.row.s : (p.n * .37) % 1, dir: 1, at: s.at } : null;
}
function finish(p) { p.plan = null; p.path = []; p.doing = false; p.row = null; }
export function give(p, plan) { p.plan = { ...plan, steps: plan.steps.map(s => ({ ...s })), i: 0 }; p.path = []; p.doing = false; p.toAt = null; p.toSpot = null; }

// ── Moving and doing, every frame ────────────────────────────────────────────
export function movePerson(w, p, minutes) {
  if (p.pause > 0) { p.pause -= minutes; return; } if (!p.plan) return; if (!p.toAt && !p.doing) { begin(w, p); if (!p.toAt) return; }
  if (!p.doing) {
    if (p.held && minutes < .1) return;                               // somebody is in the way (passing.js)
    let go = pace(w, p) * minutes; p.moving = true; p.hidden = false;
    while (go > 0 && p.path.length) { const q = p.path[0], dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d > .02) p.turn = Math.atan2(dx, dz); if (d <= go) { p.x = q.x; p.z = q.z; go -= d; p.path.shift(); if (p.exit > 0 && !--p.exit) { p.at = null; p.inside = false; } } else { p.x += dx / d * go; p.z += dz / d * go; go = 0; } p.walked += Math.min(d, pace(w, p) * minutes); }
    if (p.path.length) return;
    p.moving = false; p.doing = true; p.at = p.toAt; p.spot = p.toSpot; p.turn = p.toTurn; p.pose = p.toPose; p.hidden = p.toHidden; const place = places()[p.at]; p.inside = !!place.indoor && !place.spots[p.spot]?.out && p.spot >= 0; if (p.toSpot === -1 && place.indoor) p.inside = false; return;
  }
  if (p.row) { const r = p.row; r.s += r.dir * minutes * .16 / r.length; if (r.s > 1) { r.s = 1; r.dir = -1; } if (r.s < 0) { r.s = 0; r.dir = 1; } p.x = r.x + r.dx * r.s * r.length; p.z = r.z + r.dz * r.s * r.length; p.turn = Math.atan2(r.dx * r.dir, r.dz * r.dir); }
}
/** The working half of a step, once a minute. */
function work(w, p) {
  const s = p.plan.steps[p.plan.i], act = ACTS[s.act]; p.left -= 1; const enough = act?.each?.(w, p, s, 1); if (s.need) for (const k in s.need) p.needs[k] = clamp(p.needs[k] + s.need[k]);
  if (p.left > 0 && !enough) return; act?.done?.(w, p, s); if (!p.plan) return; p.plan.i++; p.toAt = null; p.doing = false; if (p.plan.i >= p.plan.steps.length) finish(p);
}

// ── Deciding ─────────────────────────────────────────────────────────────────
const wish = (score, label, kind, ...steps) => ({ score, label, kind, steps: steps.flat() });
/** A meal from the family's own shelves: a third of a day's food, mixed from whatever there is. */
function eat(w, p) {
  const m = w.market, big = isChild(p) ? .75 : p.age > 70 ? .8 : 1; let kcal = 0, kinds = 0, home = 0;
  for (const g in DIET) { const got = take(m, p.home, g, DIET[g] / 3 * big * 1.02); if (got > DIET[g] * .1) kinds++; const e = got * GOODS[g].food; kcal += e; if (g !== 'goods') home += e; m.eaten[g] = (m.eaten[g] ?? 0) + got; }
  const want = 2000 / 3 * big; if (kcal < want * .85) for (const g of ['rice', 'goods', 'soy', 'veg']) { const got = take(m, p.home, g, (want - kcal) / GOODS[g].food); kcal += got * GOODS[g].food; if (g !== 'goods') home += got * GOODS[g].food; m.eaten[g] = (m.eaten[g] ?? 0) + got; if (kcal >= want * .95) break; }
  m.homegrown += home; m.fed += kcal; p.needs.food = clamp(p.needs.food + .66 * kcal / want); p.needs.water = clamp(p.needs.water + .4); p.diet += (kinds / 9 - p.diet) * .2; w.works.bins.food += .05; if (kcal < want * .4) w.note(p, 'There was not much in the cupboard tonight.');
}
ACTS.eat = { done: eat };
ACTS.lunch = { done(w, p) { if (w.meals < .9) return; w.meals -= 1; w.market.homegrown += 520; w.market.fed += 680; p.needs.food = clamp(p.needs.food + .66); p.needs.water = clamp(p.needs.water + .4); p.needs.company = clamp(p.needs.company + .12); p.diet += (.95 - p.diet) * .2; if (p.job !== 'pupil') pay(w.market, p.home, 'hall', 420, 'lunch at the hall'); else pay(w.market, 'village', 'hall', 300, 'school lunch'); } };
ACTS.sip = { done(w, p) { if (!w.works.dryTaps) { p.needs.water = clamp(p.needs.water + .7); w.works.tank = Math.max(0, w.works.tank - .0006); } } };
ACTS.wash = { done(w, p) { if (w.works.dryTaps) return; p.needs.clean = 1; p.needs.rest = clamp(p.needs.rest + .03); w.works.tank = Math.max(0, w.works.tank - .02); w.works.sewage += .02; } };
ACTS.buy = { done(w, p, s) {
  const m = w.market, home = w.homeOf(p), n = home.members.length, shelf = s.shelf ?? 'store', bag = {}; let kg = 0, bill = 0; const purse = m.money[p.home] + 15000;
  for (const g of ['rice', 'veg', 'goods', 'soy', 'milk', 'egg', 'fish', 'fruit', 'honey']) { const want = Math.max(0, DIET[g] * n * (GOODS[g].spoils > .1 ? 2 : 4.4) - has(m, p.home, g)), got = Math.min(want, 22 - kg, has(m, shelf, g) * (GOODS[g].target < 10 ? .4 : 1), Math.max(0, purse - bill) / m.price[g]); if (got > .02) { bag[g] = take(m, shelf, g, got); kg += got; bill += got * m.price[g]; } }
  if (!kg) return; pay(m, p.home, 'shop', bill, 'shopping'); const key = 'bag:' + p.id, held = m.stock[key] ??= {}; for (const g in bag) held[g] = (held[g] ?? 0) + bag[g]; p.carry = { good: 'bag', kg: kg + (p.carry?.kg ?? 0), kind: 'bag' }; } };
ACTS.putAway = { done(w, p) { const m = w.market, bag = m.stock['bag:' + p.id]; if (bag) { for (const g in bag) put(m, p.home, g, bag[g]); delete m.stock['bag:' + p.id]; } p.carry = null; } };
ACTS.launder = { done(w, p) { w.laundry[p.home] = { out: w.t, dry: 0 }; w.works.sewage += .06; w.works.tank = Math.max(0, w.works.tank - .06); p.needs.clean = clamp(p.needs.clean + .1); } };
ACTS.takeIn = { done(w, p) { delete w.laundry[p.home]; } };
ACTS.hose = { each(w, p) { if (w.fire && w.works.tank > .5) { w.works.tank -= .16; w.fire.heat -= .02; w.fire.jets = (w.fire.jets ?? 0) + 1; return false; } return true; } };
ACTS.seeFire = { each(w) { return !w.fire; } };

/** Days of food at home, counting the scarcest staple. */
const larder = (w, home) => Math.min(...['rice', 'veg', 'goods'].map(g => has(w.market, home.id, g) / (DIET[g] * home.members.length)));
export const larderDays = larder;
const OUTDOOR = new Set(['plaza', 'playground', 'pier', 'torii', 'blossoms', 'bridge', 'stalls', 'orchard', 'pasture', 'hives', 'compost', 'woodyard', 'pond', 'reedbed', 'temple', ...taps.map(t => t.id), ...parkBenches.map((_, i) => 'seat' + i)]);
const outdoors = s => OUTDOOR.has(s.at) || /^(paddy|plot|hydrant)/.test(s.at) || ['garden', 'step', 'laundry', 'veranda'].includes(s.tag);

export function decide(w, p) {
  const { now, climate, dice } = w, h = now.hour, n = p.needs, home = w.homeOf(p), H = home.place, child = isChild(p), out = [], bad = harsh(climate), mild = smooth(4, 14, climate.temperature) * (1 - bad), up = child ? 6.6 : p.job === 'herd' ? 4.8 : p.age > 64 ? 5.4 : 6.1, bed = child ? 20.4 : p.job === 'herd' ? 20.8 : p.age > 64 ? 21 : 22.2, night = h > bed || h < up;
  // An alarm comes before everything.
  if (w.fire && VOLUNTEERS.includes(p.id) && p.health > .4) { const i = VOLUNTEERS.indexOf(p.id); if (w.fire.known) return i < 4 ? wish(99, w.fire.drill ? 'at the fire drill' : 'fighting the fire', 'alarm', p.at === 'firehouse' || p.hose ? [] : step('firehouse', 'crew', 2), step(w.fire.hydrant, 'work', 1), step(w.fire.at, 'door', 200, { act: 'hose', pose: 'hose' })) : wish(98, w.fire.drill ? 'at the fire drill' : 'keeping people clear of the fire', 'alarm', step(w.fire.at, 'door', 200, { act: 'seeFire', pose: 'stand' })); }
  if (p.sick > .55 && !night) { const open = !now.rest && h > 8.6 && h < 16.2 && p.told !== now.day; if (open) out.push(wish(9, 'going to the clinic', 'health', step('clinic', 'wait', 8), step('clinic', 'patient', 30, { act: 'treat' }))); out.push(wish(6.8, 'in bed with a cold', 'health', step(H, 'hearth', 90, { hide: true, need: { rest: .0012 } }))); }
  // Sleep: long at night, or a nap when worn out.
  if (night) out.push(wish(6 + (1 - n.rest) * 6, 'asleep', 'sleep', step(H, 'hearth', Math.max(20, Math.min(600, ((up - h + 24) % 24) * 60 + (p.n % 7) * 4)), { hide: true, need: { rest: 1 / 430 } }))); else if (n.rest < .2 || (p.age > 70 && h > 13 && h < 14.5 && n.rest < .75)) out.push(wish(4.8 + (1 - n.rest) * 3, 'having a nap', 'sleep', step(H, 'hearth', 50, { hide: true, need: { rest: 1 / 260 } })));
  // Food and drink.
  const meal = Math.max(Math.exp(-(((h - 7) / 1) ** 2)), Math.exp(-(((h - 12.4) / .8) ** 2)), Math.exp(-(((h - 18.8) / 1.1) ** 2))), hungry = (1 - n.food) ** 1.4 * 9 + meal * (n.food < .8 ? 4.2 : 0);
  if (!night || n.food < .1) { out.push(wish(hungry, h < 10 ? 'at breakfast' : h > 17 ? 'at dinner' : 'eating at home', 'eat', step(H, 'hearth', 26, { act: 'eat', need: { company: .002 } }))); if (w.meals > 1 && h > 11.4 && h < 14) out.push(wish(hungry + (p.job === 'pupil' ? 3 : .9), 'lunch at the hall', 'eat', step('hall', 'table', 26, { act: 'lunch' }))); }
  if (n.water < .5) { const near = p.at && ['hall', 'clinic', 'school'].includes(p.at) ? p.at : ['tapE', 'tapW', 'home'].reduce((a, b) => { const d = id => { const g = places()[id === 'home' ? H : id].gate; return Math.hypot(g.x - p.x, g.z - p.z); }; return d(a) <= d(b) ? a : b; }); out.push(wish((1 - n.water) ** 1.5 * 9.5, 'having a drink', 'drink', near === 'home' ? step(H, 'hearth', 5, { act: 'sip' }) : near.startsWith('tap') ? step(near, 'drink', 3, { act: 'sip' }) : step(near, 'any', 3, { act: 'sip', pose: 'reach' }))); }
  if (night) return pick(out, p, w, bad);

  // Work, school, and what the season asks of everyone.
  const [from, to] = HOURS[p.job], shift = h >= from && h < to, off = now.rest && !['herd', 'shop', 'nurse', 'water'].includes(p.job) && !(p.job === 'rice' && (now.yearDay < 9 || (now.yearDay > 18 && now.yearDay < 24))), crowd = id => { const [place, tag] = id.split(':'); let c = 0; for (const q of w.people) if (q !== p && q.plan && q.plan.steps.some((s, i) => i >= q.plan.i && s.at === place && (!tag || s.tag === tag))) c++; return c; };
  if (shift && !off && p.sick < .55) for (const t of WORK[p.job](w, p, crowd)) out.push({ ...t, score: t.score + (p.job === 'pupil' ? 0 : 1.4) + (p.job === 'elder' ? -1 : 0), kind: 'work' });
  if (now.yearDay >= 5 && now.yearDay <= 7 && !child && p.age < 70 && !p.wheels && h > 7.5 && h < 16.5 && !['doctor', 'nurse', 'driver', 'rice', 'cook', 'shop'].includes(p.job) && !(p.job === 'teacher' && !now.rest)) for (const id in w.land.fields) if (w.land.fields[id].stage === 'flooded' && crowd(id) < 5) { out.push(wish(6.9 - crowd(id) * .1, 'planting rice with everyone (yui)', 'work', step(id, 'row', 80, { act: 'plant', pose: 'plant', need: { company: .002, fun: .0008 } }))); break; }
  // Home.
  const days = larder(w, home); if (!child && h > 8.6 && h < 18 && days < 2.4 && !w.people.some(q => q !== p && q.home === p.home && q.plan?.label === 'shopping')) { const market = now.rest && h > 9 && h < 12.6 && has(w.market, 'stalls', 'veg') > 6; out.push(wish(3.6 + (2.4 - days) * 2 + (shift && !off ? -1.6 : 0), 'shopping', 'errand', market ? step('stalls', 'buyer', 8, { act: 'buy', shelf: 'stalls' }) : [], step('store', 'buyer', 9, { act: 'buy' }), step(H, H === 'store' ? 'any' : 'door', 3, { act: 'putAway' }))); }
  if (n.clean < .55 && (h > 18 || h < 8)) out.push(wish(2 + (1 - n.clean) * 5, 'in the bath', 'wash', step(H, 'hearth', 24, { act: 'wash', hide: true, need: { rest: .0006 } })));
  const line = w.laundry[p.home]; if (!child && H !== 'store') { if (!line && h > 7.4 && h < 10.5 && climate.rain < .05 && climate.cloud < .7 && (now.day + home.n) % 2 === 0 && !w.people.some(q => q !== p && q.home === p.home && q.plan?.label === 'hanging out washing')) out.push(wish(shift && !off ? 3 : 5.2, 'hanging out washing', 'errand', step(H, 'laundry', 14, { act: 'launder' }))); if (line && (h > 15.5 || climate.rain > .15)) out.push(wish(climate.rain > .15 ? 6.6 : 4, 'taking in the washing', 'errand', step(H, 'laundry', 8, { act: 'takeIn' }))); }
  // Things the village does together.
  if (h > 6.35 && h < 6.72 && bad < .25 && !p.wheels && (child || p.age > 58 || p.n % 3 === 0)) out.push(wish(6.4, 'morning exercises on the square', 'event', step('plaza', 'gather', 16, { need: { company: .006, fun: .005, rest: .001 } })));
  const f = w.festival; if (f && h > f.from && h < f.to && bad < .5) out.push(wish(f.pull * (child || p.likes.includes('talk') ? 1.1 : 1), f.name, 'event', f.kind === 'dance' && !p.wheels && dice.chance(.7) ? step('plaza', 'ring', 40, { need: { company: .005, fun: .006 } }) : f.kind === 'pray' ? step('temple', 'pray', 12, { need: { fun: .01, company: .01 } }) : step('plaza', dice.chance(.5) ? 'chat' : 'gather', 40, { pose: 'stand', need: { company: .005, fun: .004 } })));
  if (now.rest && h > 9 && h < 12.4 && bad < .4) { const stall = { yukimori: 'veg', miumaeda: 'fruit', shunkato: 'fish' }[p.id]; if (stall) out.push(wish(7.4, 'selling at the market', 'work', step('kura', 'load', 6, { act: 'fetch', good: stall === 'fish' ? 'soy' : stall, kg: 24, kind: 'crate' }), step('stalls', 'seller', 90, { act: 'stall', need: { company: .003 } }), step('stalls', 'seller', 90, { act: 'packUp', good: stall === 'fish' ? 'soy' : stall, need: { company: .003 } }), step('kura', 'load', 5, { act: 'shelve' }))); else out.push(wish(3.2 + n.fun * -1.4 + (1 - n.company) * 2, 'at the market', 'event', step('stalls', 'buyer', 12, { need: { company: .006, fun: .006 } }), step('plaza', 'chat', 24, { need: { company: .008 } }))); }
  // Free time, by taste.
  const like = k => p.likes.includes(k) ? 1.45 : .8, bored = 1 - n.fun, alone = 1 - n.company, free = shift && !off ? -1.6 : 0;
  if (child) out.push(wish(1.6 + bored * 5.5 + free, 'playing', 'play', step(dice.chance(.72) ? 'playground' : 'plaza', dice.chance(.8) ? 'play' : 'any', 40, { pose: 'play', need: { fun: .011, company: .006 } })));
  out.push(wish(.8 + alone * 4.6 * like('talk') + free, 'talking with neighbours', 'social', step(dice.pick(['plaza', 'plaza', 'hall', 'hall', 'seat0', 'seat1', 'seat3']), dice.chance(.5) ? 'chat' : 'veranda', 34, { need: { company: .007, fun: .002 } })));
  if (!p.wheels || climate.wet < .5) { out.push(wish(.6 + bored * 3.6 * like('walk') + free, 'out for a walk', 'stroll', step(dice.pick(['bridge', 'torii', 'seat4', 'pond', 'blossoms']), 'any', 14, { need: { fun: .012 } }), step(dice.pick(['seat0', 'seat5', 'bridge']), 'any', 14, { need: { fun: .012 } }))); if (w.signs.blossom > .5) out.push(wish(1 + bored * 4.2 * like('blossom') + free, 'looking at the blossom', 'stroll', step(dice.pick(['blossoms', 'seat4', 'plaza', 'bridge']), 'any', 26, { need: { fun: .014 } }))); }
  if (!child || p.age > 8) out.push(wish(.4 + bored * 3.6 * like('fish') + free, 'fishing for fun', 'stroll', step('pier', 'fish', 50, { need: { fun: .009, rest: .0004 } }))); if (p.likes.includes('pray') || p.age > 60) out.push(wish(.8 + bored * 2.6 * like('pray') + free, 'at the shrine', 'stroll', step(p.wheels ? 'torii' : dice.pick(['torii', 'temple']), 'pray', 9, { need: { fun: .02 } })));
  if (!child) out.push(wish(.7 + bored * 3 * like('garden') + free, 'pottering in the garden', 'errand', step(H, H === 'store' ? 'any' : 'garden', 40, { act: H === 'store' ? undefined : 'grow', need: { fun: .006 } })));
  if (h > 16.5 && !child && climate.temperature > 8) out.push(wish(1 + alone * 3 + bored * 2, 'an evening on the veranda', 'social', step('hall', 'veranda', 45, { need: { company: .006, fun: .005 } })));
  out.push(wish(1.7 + (h > 19 ? 2.4 : 0) + bad * 2 + (1 - mild) * .8, 'at home', 'rest', step(H, dice.chance(.25) && bad < .1 && h < 19 && H !== 'store' ? 'step' : 'hearth', 40, { need: { rest: .0006, fun: .0016, company: home.members.length > 1 ? .002 : 0 } })));
  return pick(out, p, w, bad);
}
function pick(list, p, w, bad) {
  let best = null, top = -Infinity;
  for (const x of list) {
    if (!x.steps.length) continue; const first = x.steps[0], g = places()[first.at]?.gate; if (!g) continue; let s = x.score + (w.dice.next() - .5) * .8 - Math.min(2.2, Math.hypot(g.x - p.x, g.z - p.z) * .012) * (x.kind === 'work' ? .4 : 1);
    if (x.kind !== 'alarm' && x.steps.some(outdoors)) s -= bad * (x.kind === 'work' ? 2.6 : 6) + (w.climate.storm > .5 ? 7 : 0); if (p.lastLabel === x.label && !['work', 'sleep'].includes(x.kind)) s -= 1.1; if (s > top) { top = s; best = x; }
  }
  return best;
}

/** One minute of being alive, then perhaps a new plan. */
export function livePerson(w, p) {
  const n = p.needs, asleep = p.plan?.kind === 'sleep' && p.doing; for (const k in NEEDS) n[k] = clamp(n[k] - NEEDS[k] * (asleep && k !== 'clean' ? .35 : 1) * (k === 'rest' && p.plan?.kind === 'work' ? 1.15 : 1) * (k === 'water' && w.climate.temperature > 26 ? 1.5 : 1));
  // Body: hunger, cold and tiredness wear it down; good food and rest build it up.
  p.health = clamp(p.health + ((n.food < .08 ? -.0007 : .00012) + (n.water < .05 ? -.0008 : 0) + (n.rest < .08 ? -.0003 : 0) + (p.diet - .55) * .00012) - p.sick * .00022, .05, 1); p.sick = Math.max(0, p.sick - (.00016 + p.health * .00012 + (asleep ? .0002 : 0)));
  const feels = n.food * .16 + n.water * .1 + n.rest * .16 + n.company * .17 + n.fun * .17 + n.clean * .06 + p.health * .18, sky = (1 - w.climate.cloud * .5) * .04 - (w.fire && !w.fire.drill ? .1 : 0) - (w.works.on[w.homeOf(p).place] < .3 ? .06 : 0) + (w.market.money[p.home] < 0 ? -.05 : 0) + w.signs.blossom * .03; p.mood += (clamp(feels * 1.12 + sky) - p.mood) * .006;
  if (p.doing && p.plan) work(w, p);
  if (p.pause > 0) return;
  // Break off for weather or an alarm.
  if (p.plan && p.plan.kind !== 'alarm') { const s = p.plan.steps[p.plan.i]; if (w.fire?.known && VOLUNTEERS.includes(p.id) && p.health > .4 && p.plan.kind !== 'health') { keep(w, p); finish(p); } else if (s && outdoors(s) && w.climate.storm > .55 && p.plan.kind !== 'event-end') { if (!p.carry) finish(p); } else if (p.plan.kind === 'sleep' && w.fire?.known && w.fire.at === w.homeOf(p).place) finish(p); }
  if (!p.plan) { if (p.carry) { const c = p.carry; give(p, c.good === 'bag' ? { label: 'taking things home', kind: 'errand', steps: [step(p.home === 'sato' ? 'store' : w.homeOf(p).place, p.home === 'sato' ? 'any' : 'door', 3, { act: 'putAway' })] } : { label: 'putting things away', kind: 'errand', steps: [GOODS[c.good] ? step(c.good === 'wood' ? 'workshop' : ['rice', 'fish', 'milk', 'egg', 'honey'].includes(c.good) ? 'store' : 'kura', c.good === 'wood' ? 'buyer' : ['rice', 'fish', 'milk', 'egg', 'honey'].includes(c.good) ? 'stock' : 'load', 4, { act: 'shelve' }) : step(c.good === 'dry' ? 'recycling' : 'compost', c.good === 'dry' ? 'drop' : 'work', 4, { act: c.good === 'dry' ? 'sort' : 'tip' })] }); return; }
    const plan = decide(w, p); if (plan) { p.lastLabel = plan.label; give(p, plan); } else p.pause = 6; }
}
function keep(w, p) { if (p.carry && p.carry.good === 'bag') return; }

/** People standing near each other with nothing pressing fall into talk, and get to know each other. */
export function mingle(w) {
  const idle = w.people.filter(p => p.doing && !p.hidden && p.plan && ['social', 'event', 'stroll', 'rest', 'eat'].includes(p.plan.kind) && !['sleep', 'fish', 'dance', 'exercise', 'pray'].includes(p.pose)); for (const p of idle) if (p.talk && !idle.some(q => q.id === p.talk && q.talk === p.id)) p.talk = null;
  for (const p of idle) if (!p.talk) { let best = null, near = 3.1; for (const q of idle) if (q !== p && !q.talk) { const d = Math.hypot(p.x - q.x, p.z - q.z); if (d < near && d > .2) { near = d; best = q; } } if (best && w.dice.chance(.4)) { p.talk = best.id; best.talk = p.id; } }
  for (const p of idle) if (p.talk) { const q = w.people.find(q => q.id === p.talk), key = [p.id, q.id].sort().join('+'); w.bonds[key] = clamp((w.bonds[key] ?? .3) + .0009); p.needs.company = clamp(p.needs.company + .004); if (p.sick > .3 && w.dice.chance(.0012 * p.sick) && q.sick < .05) { q.sick = .5; w.note(q, `Caught a cold, probably from ${p.name.split(' ')[0]}.`); } if (w.dice.chance(.03)) p.talk = null; }
}
