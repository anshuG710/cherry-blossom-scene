// The village simulation: does it stand up for a year, does nothing appear from nowhere, and does it answer to weather?
import assert from 'node:assert/strict';
import { places } from '../src/village/spots.js';
import { findPath, pathLength } from '../src/village/paths.js';
import { canWalk, onBridge, onPier } from '../src/navigation.js';
import { createWorld, startFire } from '../src/village/world.js';
import { GOODS, take, put, pay, totalMoney } from '../src/village/market.js';
import { PEOPLE, HOMES, HOURS } from '../src/village/people.js';
import { WORK } from '../src/village/jobs.js';
import { readFileSync } from 'node:fs';
import { seasonSigns, moment, sunTimes, openingOn, goldenHour, seasonDate } from '../src/village/calendar.js';
import { openVillage, memoryOf } from '../src/village/opening.js';
import { makeSeasons } from '../src/village/seasons.js';
import { makeHours, hourOf } from '../src/village/hours.js';
import { sites, siteAt, paddies, taps } from '../src/village/plan.js';
import { riverX, riverWidth } from '../src/landscape.js';

// ── The map ──────────────────────────────────────────────────────────────────
const all = places(), square = all.plaza.gate;
for (const p of Object.values(all)) { assert(p.gate && canWalk(p.gate.x, p.gate.z), `${p.id} has a gate one can stand at`); assert(p.spots.length, `${p.id} has something to do`); const way = findPath(square, p.gate); assert(way && Math.hypot(way.at(-1).x - p.gate.x, way.at(-1).z - p.gate.z) < .1, `${p.id} can be reached`); }
const across = findPath(all.hut1.gate, all.clinic.gate); let from = all.hut1.gate, bridged = false;
for (const to of across) { const n = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / .3); for (let i = 0; i <= n; i++) { const x = from.x + (to.x - from.x) * i / n, z = from.z + (to.z - from.z) * i / n; if (Math.abs(x - riverX(z)) < riverWidth(z)) { assert(onBridge(x, z), 'the river is only crossed on the bridge'); bridged = true; } } from = to; }
assert(bridged); const wheels = findPath(all.store.gate, all.hall.gate, { rough: 5 }); assert(pathLength(all.store.gate, wheels) < 60, 'the shop and the hall are joined by made ways');
// Sphere: nobody lives more than 500 m from drinking water. Here it is a good deal nearer.
for (const h of HOMES) assert(taps.some(t => pathLength(all[h.place].gate, findPath(all[h.place].gate, all[t.id].gate)) < 120), `${h.name} lives near a fountain`);
for (const p of PEOPLE) { assert(HOMES.some(h => h.id === p.home)); assert(HOURS[p.job] && WORK[p.job], `${p.name} has work or school`); } assert.equal(new Set(PEOPLE.map(p => p.id)).size, PEOPLE.length);
console.log(`Village map: ${Object.keys(all).length} places, all reachable; the river is crossed only by the bridge.`);

// ── The calendar ─────────────────────────────────────────────────────────────
assert(seasonSigns(0).blossom > .95 && seasonSigns(.4).blossom === 0 && seasonSigns(.87).snow > .8 && seasonSigns(.4).snow === 0); const summer = sunTimes(.22), winter = sunTimes(.79); assert(summer.set - summer.rise > 14 && winter.set - winter.rise < 10); assert.equal(moment(1440 * 33).year, 1);
const baked = day => JSON.parse(readFileSync(new URL(`../src/assets/real/year/day-${String(day).padStart(2, '0')}.bin`, import.meta.url), 'utf8')), opened = (y, m, d, kept) => { const on = new Date(y, m - 1, d); return createWorld(undefined, openVillage(baked(openingOn(on).day), on, kept)); };
// A visit opens on the day it is, whatever day that is, and the date then counts on without missing one.
for (const on = new Date(2026, 0, 1); on.getFullYear() < 2028; on.setDate(on.getDate() + 1)) { const o = openingOn(on), m = moment(o.day * 1440 + Math.round(goldenHour(o.day) * 60), o.lead, o.era); assert.equal(`${m.date} ${m.fullYear}`, `${on.getDate()} ${on.toLocaleString('en', { month: 'long' })} ${on.getFullYear()}`); }
{ const w = opened(2026, 12, 28), seen = [w.now.date]; assert.equal(w.now.date, '28 December'); assert.equal(w.now.seasonName, 'winter'); for (let i = 0; i < 1440; i++) { w.advance(1); if (seen.at(-1) !== w.now.date) seen.push(w.now.date); } assert.deepEqual(seen.slice(0, 6), ['28 December', '29 December', '30 December', '31 December', '1 January', '2 January']); assert.equal(w.now.fullYear, 2027); }
// The year outside is the year in the valley.
for (const [m, d, name, sign, at] of [[4, 6, 'spring', 'blossom', 1], [7, 20, 'summer', 'leaf', 1], [11, 10, 'autumn', 'autumn', .8], [1, 20, 'winter', 'snow', .9]]) { const w = opened(2026, m, d); assert.equal(w.now.seasonName, name); assert(w.signs[sign] >= at, `${sign} on ${d}/${m}`); for (const other of ['blossom', 'leaf', 'autumn']) if (other !== sign && sign !== 'autumn') assert(w.signs[other] < .1, `no ${other} on ${d}/${m}`); assert(w.climate.rain === 0 && w.now.hour > sunTimes(w.now.turn).rise, 'on a dry morning after sunrise'); w.advance(1440); assert(w.sums().mood > .5 && w.people.every(p => Number.isFinite(p.x) && Number.isFinite(p.needs.food))); }
assert(Object.values(opened(2026, 12, 28).land.fields).every(f => f.crop !== 'rice' || f.stage === 'stubble' || f.stage === 'fallow'), 'the rice is in by midwinter');
// Friendships last from visit to visit; the date does not run away with them.
{ const w = opened(2026, 12, 28); w.advance(3000); w.people[0].learned = 77; const kept = JSON.parse(JSON.stringify(memoryOf(w))), again = opened(2026, 12, 28, kept); assert.equal(again.now.date, '28 December'); assert.equal(again.people[0].learned, 77); for (const pair in w.bonds) assert(again.bonds[pair] >= w.bonds[pair] - 1e-9); for (const odd of [{}, { people: 3, bonds: 'x' }, { people: [null], bonds: { a: null } }]) opened(2026, 12, 28, odd); }
console.log('Village calendar: every date of two years opens on itself, in its own season.');
// Whoever is out with the bus is nowhere else, and nobody else is missing.
const onBus = (w, where) => { for (const p of w.people) assert.equal(!!p.away, !!w.bus.left?.includes(p.id) || (w.bus.at !== 'home' && w.bus.riders.includes(p.id)), `${p.id}, ${where}`); };
// Picking a season moves the same village there: right date, right look, same hour, and whoever holds a cow or a neighbour still holds them.
{ const real = new Date(2026, 11, 28), LOOK = { spring: ['10 April', 'blossom', 1], summer: ['20 July', 'leaf', 1], autumn: ['10 November', 'autumn', .8], winter: ['20 January', 'snow', .9], today: ['28 December', 'snow', .5] };
  const w = opened(2026, 12, 28), hours = makeHours(w, () => {}), seasons = makeSeasons({ world: w, hours, load: async day => baked(day), veil: async change => change(), today: () => real }), cow = w.herd.cows[0], who = w.people[3], field = Object.values(w.land.fields)[0]; who.learned = 91;
  for (const hour of [null, .6, 5.2, 13, 22.9]) for (const name of ['spring', 'winter', 'summer', 'today', 'autumn', 'spring']) {
    if (hour !== null) w.advance((((hour - w.now.hour) % 24 + 24) % 24) * 60); const before = w.now.hour; assert(await seasons.choose(name)); const [date, sign, at] = LOOK[name], where = `${name} at ${before.toFixed(1)}`;
    assert.equal(w.now.date, date, where); assert.equal(seasons.chosen, name); assert(w.signs[sign] >= at, `${sign} in ${where}`); assert(Math.abs(w.now.hour - before) < .06, `the hour stays: ${where}`); assert(w.climate.rain < .5, `dry: ${where}`); if (name === 'winter') assert(w.climate.snow >= .9, `snow lies: ${where}, ${w.climate.snow}`); if (name === 'summer') assert.equal(w.climate.snow, 0);
    assert(w.herd.cows[0] === cow && w.people[3] === who && Object.values(w.land.fields)[0] === field, 'nobody was exchanged'); assert(who.learned >= 91); assert(w.people.every(p => Number.isFinite(p.x) && p.path)); onBus(w, where); w.advance(200); }
  for (const at of ['out', 'away', 'in']) { const a = createWorld(5); for (let i = 0; i < 3000 && a.bus.at !== at; i++) a.advance(1); assert.equal(a.bus.at, at); const page = JSON.parse(JSON.stringify(a.save())), fresh = createWorld(5, page); onBus(fresh, `opened while the bus is ${at}`); fresh.advance(600); onBus(fresh, 'ten hours later'); const swapped = opened(2026, 12, 28); assert(swapped.become(JSON.parse(JSON.stringify(a.save())))); onBus(swapped, `moved there while the bus is ${at}`); }
  // A light that was picked stays the light; the clock that was running goes on running.
  for (const light of [.24, .68, 1]) { hours.travel(light); await seasons.choose('summer'); assert(!hours.state.flowing); assert(Math.abs(w.hold - hourOf(light, w.now.turn)) < .06); assert(Math.abs(w.now.hour - w.hold) < .06); } hours.flow(); await seasons.choose('winter'); assert(hours.state.flowing && w.hold === null);
  // Living on into the next season is noticed, and a season that cannot be fetched changes nothing.
  w.advance(1440 * 7); assert.equal(seasons.chosen, 'spring'); const lost = makeSeasons({ world: w, hours, load: async () => { throw new Error('offline'); }, veil: async change => change(), today: () => real }), was = w.now.date, quiet = console.error; console.error = () => {}; assert.equal(await lost.choose('summer'), false); console.error = quiet; assert.equal(w.now.date, was); assert.equal(lost.busy, false);
  assert.equal(seasonDate('winter', real).getFullYear(), 2027); assert.equal(seasonDate('autumn', real).getFullYear(), 2026); }
// Becoming a saved day leaves nothing of the day before: the same as opening on it.
{ const page = () => openVillage(baked(12), new Date(2026, 6, 20)), a = createWorld(undefined, page()), b = opened(2026, 12, 28); b.advance(5000); b.become(page()); assert.deepEqual(JSON.parse(JSON.stringify({ ...b.save(), seed: 0 })), JSON.parse(JSON.stringify({ ...a.save(), seed: 0 }))); }
console.log('Village seasons: picked at any hour, with the same people, cows and fields.');

// ── Money only changes hands ─────────────────────────────────────────────────
{ const w = createWorld(5), m = w.market, before = totalMoney(m); assert.equal(take(m, 'store', 'rice', 1e6), 60); put(m, 'store', 'rice', 60); pay(m, 'mori', 'shop', 500, ''); assert.equal(totalMoney(m), before); assert(pay(m, 'coop', 'mori', 1e9, '') <= 700000, 'a till cannot pay what it does not hold'); }

// ── A year, a minute at a time ───────────────────────────────────────────────
const w = createWorld(7), cash = totalMoney(w.market), done = new Set(), stages = new Set(); let lowest = 1, trips = 0, was = 'home', wet = 0, onWater = 0, steps = 0;
const kilos = g => Object.values(w.market.stock).reduce((a, s) => a + (s[g] ?? 0), 0) + w.people.reduce((a, p) => a + (p.carry?.good === g ? p.carry.kg : 0), 0); let paddyBefore = kilos('paddy'), drift = 0;
for (let i = 0; i < 1440 * 32; i++) {
  const made = w.market.made.paddy ?? 0, racks = paddies.reduce((a, p) => a + w.land.fields[p.id].rack, 0), out = w.market.exported; w.advance(1);
  if (i % 7 === 0) for (const p of w.people) if (!p.away) { if (p.plan) done.add(p.plan.label); if (p.moving && !p.hidden) { steps++; if (!onBridge(p.x, p.z) && !onPier(p.x, p.z) && Math.abs(p.x - riverX(p.z)) < riverWidth(p.z) - .4) onWater++; } lowest = Math.min(lowest, p.health); assert(Number.isFinite(p.x + p.z + p.mood), p.name); }
  if (i % 60 === 0) for (const p of paddies) stages.add(w.land.fields[p.id].stage); if (w.bus.at !== was) { if (w.bus.at === 'out') trips++; was = w.bus.at; }
}
const s = w.sums();
assert(Math.abs(totalMoney(w.market) - cash) < 1, 'money is neither made nor lost'); for (const place in w.market.stock) for (const g in w.market.stock[place]) assert(w.market.stock[place][g] > -1e-6, `${place} never owes ${g}`);
assert.equal(onWater, 0, 'nobody walks on the river'); assert(steps > 5000);
assert(lowest > .4, 'nobody is left to starve'); assert(s.foodDays > 8, 'there is food in store'); assert(s.homegrown > .4 && s.homegrown < .9, 'over half the food is grown here'); assert(s.mood > .6);
for (const stage of ['fallow', 'ploughed', 'flooding', 'flooded', 'growing', 'ripe', 'racked', 'stubble']) assert(stages.has(stage), `the paddies went through ${stage}`); assert(w.market.made.paddy > 250, 'there was a rice harvest');
for (const work of ['milking', 'planting out rice', 'cutting rice', 'threshing and carrying in the rice', 'milling rice', 'cooking lunch', 'at school', 'seeing patients', 'driving to town', 'joinery', 'collecting kitchen scraps', 'raking the sand filter', 'playing', 'planting rice with everyone (yui)']) assert(done.has(work), `somebody was ${work}`);
assert(trips > 30, 'the bus ran most days'); assert(w.wild.variety > .7 && w.wild.fish > 60 && w.wild.river > .7, 'the river and its lives are well'); assert(Object.values(w.build).every(b => b > .5), 'buildings are kept up');
console.log(`Village year: ${done.size} kinds of activity, ${w.market.made.paddy.toFixed(0)} kg of rice, ${trips} bus trips, ${(s.homegrown * 100).toFixed(0)}% of food homegrown, money conserved.`);

// ── Cause and effect ─────────────────────────────────────────────────────────
{ // With the sluice shut the paddies stay dry, and no rice is planted.
  const dry = createWorld(7); for (let d = 0; d < 9; d++) for (let i = 0; i < 1440; i++) { dry.advance(1); dry.works.sluice = 0; dry.climate.rain = 0; } assert(paddies.every(p => dry.land.fields[p.id].crop !== 'rice'), 'no water, no rice'); }
{ // Rain clears the fields and the square; a clear day does not.
  const count = front => { const v = createWorld(11); v.climate.pinned = front; v.advance(1440 + 60 * 8); let outside = 0; for (let i = 0; i < 300; i++) { v.advance(1); outside += v.people.filter(p => !p.away && !p.inside && !p.hidden && p.doing).length; } return outside / 300; }; const fine = count('clear'), foul = count('storm'); assert(foul < fine * .5, `storms send people indoors (${foul.toFixed(1)} against ${fine.toFixed(1)})`);
  // Clouded panels leave less in the battery, and the least needed lamps go first.
  const gloom = createWorld(3); gloom.climate.pinned = 'rain'; gloom.works.battery = 2; gloom.wild.debris = 1; gloom.t = 1440 + 20 * 60; gloom.minuteAt = gloom.t; gloom.advance(150); assert(gloom.works.on.clinic > gloom.works.on.store + .2, 'the clinic keeps its light longest'); }
{ // The summer dance fills the square on a dry evening, and is called off in the rain.
  const dancers = sky => { const v = createWorld(12); v.advance(1440 * 13 + 60 * 8); assert.equal(v.now.yearDay, 13); v.climate.pinned = sky; let most = 0; for (let i = 0; i < 60 * 15; i++) { v.advance(1); if (v.now.hour > 19 && v.now.hour < 21) most = Math.max(most, v.people.filter(p => p.pose === 'dance').length); } return most; };
  assert(dancers('clear') > 5, 'they dance when it is dry'); assert.equal(dancers('rain'), 0, 'nobody dances in the rain'); }
{ // The brigade puts out a fire with water that has to come from the tank.
  const v = createWorld(4); v.advance(1440 + 60 * 10); const tank = v.works.tank; startFire(v, 'workshop', false); v.advance(300); assert.equal(v.fire, null, 'the fire is out'); assert(v.works.tank < tank, 'the hoses drew on the tank'); }
{ // Yesterday's village is there today.
  const a = createWorld(9); a.advance(3000); const kept = JSON.parse(JSON.stringify(a.save())), b = createWorld(9, kept); assert.equal(b.t, a.t); assert.deepEqual(b.market, a.market); assert.equal(b.people[4].log.length, a.people[4].log.length); b.advance(600); assert(JSON.stringify(kept).length < 200000); }
assert(!siteAt(0, 0) && Object.keys(sites).length > 20 && GOODS.rice);
console.log('Village cause and effect: water, weather, power, fire and saving verified.');
