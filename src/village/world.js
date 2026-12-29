// The whole village in one object. `advance` moves it on by some minutes: bodies every call, minds and needs every minute,
// water and power every quarter of an hour, fields and wild lives every hour, what goods are worth once a day.
import { dice as roll, clamp, smooth } from './random.js';
import { moment, seasonSigns, sunHeight, sunTimes, CUSTOMS, DAY } from './calendar.js';
import { newClimate, tickClimate, sky } from './climate.js';
import { newLand, tickLand } from './soil.js';
import { newWild, tickWild } from './wild.js';
import { newHerd, tickHerd, dayHerd } from './herd.js';
import { newWorks, tickWorks, LIMITS } from './works.js';
import { newMarket, upgrade, put, take, move, has, notch, buy, sold, reprice, spoil, GOODS, DIET, DRY, SHARE, TOWN } from './market.js';
import { grumble } from './barter.js';
import { HOMES, PEOPLE, isChild } from './people.js';
import { places } from './spots.js';
import { newTemple, tickTemple, alms } from './puja.js';
import { newLeft, sortOut } from './wardrobe.js';
import { timetable, tollAt } from './hourbell.js';
import { hearBell } from './bellcall.js';
import { newDiyas, tickDiyas } from './bellkeepers.js';
import { sites, hydrants, roadX, stalls, called } from './plan.js';
import { newNeeds, movePerson, moveAll, livePerson, larderDays } from './minds.js';
import { busPose } from './life-paths.js';
import { newChat, kindred, tickChat, minuteChat, dayChat } from './chatter.js';
import { tickVisits } from './visit.js';

export const SAVE = 3;
const KEPT = ['t', 'lead', 'era', 'climate', 'land', 'wild', 'herd', 'works', 'market', 'build', 'bonds', 'laundry', 'meals', 'toolkit', 'mended', 'treated', 'swept', 'news', 'bus', 'fire', 'fires', 'history', 'duckDay', 'lessons', 'cups', 'guest', 'mandir', 'chat', 'diyas'];

export function createWorld(seed = 20250404, saved = null) {
  const chance = roll({ seed }), t = places(), homes = HOMES.map((h, n) => ({ ...h, n, members: PEOPLE.filter(p => p.home === h.id).map(p => p.id) }));
  const w = {
    dice: chance, hold: null, homes, homeOf: p => homes.find(h => h.id === p.home), t: 6.1 * 60, lead: 0, era: 2025, climate: newClimate(), land: newLand(), wild: newWild(), herd: newHerd(), works: newWorks(), market: newMarket(homes),
    build: Object.fromEntries(Object.keys(sites).map((id, i) => [id, .78 + ((i * 37) % 20) / 100])), bonds: {}, chat: newChat(), talks: [], laundry: {}, meals: 0, toolkit: .8, mended: 0, treated: 0, swept: .5, news: [], carers: {}, lessons: -99, cups: 0, mandir: newTemple(), left: newLeft(), diyas: newDiyas(), fair: {}, worry: {}, guest: { bag: {}, met: {} }, fire: null, fires: 0, festival: null, history: [], present: {}, bell: { ...timetable(), toll: null },
    bus: { at: 'home', s: 0, trip: -1, riders: [], cargo: {} }, people: PEOPLE.map((p, n) => { const home = homes.find(h => h.id === p.home), g = t[home.place].gate; return { ...p, n, x: g.x, z: g.z, turn: 0, at: home.place, spot: 0, path: [], plan: null, pose: 'stand', needs: newNeeds(chance), health: clamp(.92 - Math.max(0, p.age - 60) * .006 + chance.bell() * .04), sick: 0, mood: .68, diet: .7, carry: null, talk: null, hidden: true, inside: true, moving: false, doing: false, walked: 0, pause: chance.next() * 14, learned: 0, log: [] }; }),
  };
  w.market.stock.woodyard = { wood: 260 }; w.market.stock.mandir = { goods: .9, flower: .2 }; for (const h of homes) w.market.stock[h.id].wood = 24;
  w.tell = (text, tone = '') => { w.news.unshift({ t: w.t, text, tone }); w.news.length = Math.min(w.news.length, 24); }; w.note = (p, text) => { p.log.unshift({ t: w.t, text }); p.log.length = Math.min(p.log.length, 6); }; w.earn = (to, yen) => sold(w.market, yen);
  const born = new Map(w.people.map(p => [p, new Set(Object.keys(p))])); if (saved?.v === SAVE) { for (const k of KEPT) if (k in saved) saved[k] = grown(w[k], saved[k]); takeUp(w, saved); } kindred(w.bonds);
  w.now = moment(w.t, w.lead, w.era); w.signs = seasonSigns(w.now.turn); w.festival = festivalOf(w); w.minuteAt = Math.floor(w.t); if (!saved) w.tell('The first cherries are open. There is frost some nights still, and nine paddies to turn.');
  w.advance = minutes => advance(w, minutes); w.jump = minutes => { w.t += minutes; w.minuteAt = Math.floor(w.t); if (w.bus.next) w.bus.next += minutes; }; w.become = saved => become(w, saved, born); w.save = () => save(w); w.sums = () => sums(w); return w;
}
function takeUp(w, saved) {
  upgrade(saved.market); for (const k of KEPT) if (k in saved) { if (w[k] && saved[k] && typeof w[k] === 'object') settle(w[k], saved[k]); else w[k] = saved[k]; } w.dice.state.seed = saved.seed;
  for (const p of w.people) { const s = saved.people.find(s => s.id === p.id); if (s) Object.assign(p, s, { plan: null, path: [], toAt: null, doing: false }); }
  const { at, riders = [], left } = w.bus; for (const p of w.people) if (left?.includes(p.id) || (at !== 'home' && riders.includes(p.id))) Object.assign(p, { away: true, hidden: true });
  sortOut(w);
}
/** Make `into` say what `from` says without replacing it, so that whoever holds a cow or a field goes on holding the right one. */
function settle(into, from) {
  if (Array.isArray(from)) into.length = Math.min(into.length, from.length); else for (const k in into) if (!(k in from)) delete into[k];
  for (const k in from) { const a = into[k], b = from[k]; if (a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)) settle(a, b); else into[k] = b; }
}
/** The same village on another day of its year. Whatever people were in the middle of is over. */
function become(w, saved, born) {
  if (saved?.v !== SAVE) return false; for (const p of w.people) { for (const k in p) if (!born.get(p).has(k)) delete p[k]; Object.assign(p, { pose: 'stand', talk: null, moving: false, pause: w.dice.next() * 14 }); }
  takeUp(w, saved); kindred(w.bonds); Object.assign(w, { hold: null, carers: {}, drill: false, present: {}, talks: [], lines: {}, fair: {}, worry: {}, minuteAt: Math.floor(w.t) }); w.now = moment(w.t, w.lead, w.era); w.signs = seasonSigns(w.now.turn); w.festival = festivalOf(w); return true;
}
/** A village saved before something was built gets it the next time it is opened. */
const plain = v => v && typeof v === 'object' && !Array.isArray(v), grown = (fresh, old) => { if (plain(fresh) && plain(old)) for (const k in fresh) old[k] = k in old ? grown(fresh[k], old[k]) : fresh[k]; return old; };
function save(w) { return { v: SAVE, seed: w.dice.state.seed, ...Object.fromEntries(KEPT.map(k => [k, w[k]])), people: w.people.map(({ id, x, z, aloft, turn, at, spot, needs, health, sick, mood, diet, carry, walked, learned, log, inside, hidden, knows, heed, mind, thanks, shoes, robe }) => ({ id, x, z, aloft, turn, at, spot, needs, health, sick, mood, diet, carry, walked, learned, log, inside, hidden, knows, heed, mind, thanks, shoes, robe })) }; }

function festivalOf(w) {
  const kind = CUSTOMS[w.now.yearDay]; return { hanami: { name: 'under the blossom with everyone', kind: 'picnic', from: 15.5, to: 20.5, pull: 5.6 }, bon: { name: 'dancing for Obon', kind: 'dance', from: 18.4, to: 21.4, pull: 7.4 }, harvest: { name: 'at the harvest festival', kind: 'dance', from: 15.5, to: 20.4, pull: 6.6 }, newyear: { name: 'the first visit of the year', kind: 'pray', from: 7.4, to: 12, pull: 6.2 }, tihar: { name: 'lighting lamps for Tihar', kind: 'tihar', from: 17.2, to: 21.2, pull: 6 }, shivaratri: { name: 'keeping the night of Shiva', kind: 'shiva', from: 17.4, to: 22.6, pull: 7 } }[kind] ?? null;
}

function advance(w, minutes) {
  // Watched, people make room for each other a moment at a time; when time is skipped they take their paths by the minute.
  const fine = minutes < .3; let left = minutes; while (left > 1e-9) {
    const dt = Math.min(left, fine ? .05 : 1, Math.max(1e-6, w.minuteAt + 1 - w.t)); left -= dt; w.t += dt;
    if (fine) moveAll(w, dt, guests(w, dt)); else for (const p of w.people) if (!p.away) movePerson(w, p, dt); moveBus(w, dt); tickChat(w); tickVisits(w, dt);
    if (w.t >= w.minuteAt + 1 - 1e-7) { w.minuteAt++; w.t = Math.max(w.t, w.minuteAt); minute(w); }
  }
}
const BUS = { long: 4.9 }, wheels = [0, 1, 2].map(() => ({ x: 0, z: 0, vx: 0, vz: 0, r: 1.12, guest: true, long: 1 }));
/** Bodies nobody can tell what to do: the visitor, deer near the lanes, and the bus as three discs in a row. */
function guests(w, dt) {
  const list = [...(w.visitors ?? [])]; if (w.bus.at !== 'away' && w.bus.s < 60) { const p = busPose(w.bus); wheels.forEach((d, i) => { const x = p.x + Math.sin(p.yaw) * (i - 1) * BUS.long / 3, z = p.z + Math.cos(p.yaw) * (i - 1) * BUS.long / 3, near = Math.hypot(x - d.x, z - d.z) < 2 && dt > 1e-4; d.vx = near ? (x - d.x) / dt : 0; d.vz = near ? (z - d.z) / dt : 0; d.x = x; d.z = z; list.push(d); }); } return list;
}
function minute(w) {
  const before = w.now.day; w.now = moment(w.t, w.lead, w.era); if (w.hold !== null) { w.now.hour = w.hold; w.now.minute = w.hold * 60; } w.signs = seasonSigns(w.now.turn); const m = w.minuteAt;
  tickClimate(w.climate, w.now, 1, w.dice); for (const p of w.people) if (!p.away) livePerson(w, p); minuteChat(w); tickTemple(w); tickDiyas(w); if (w.fire) burn(w);
  if (m % 10 === 0) { w.present = {}; const run = {}; for (const p of w.people) if (!p.away && p.inside && p.at) { w.present[p.at] = (w.present[p.at] ?? 0) + 1; if (p.plan?.kind === 'work' && p.doing) run[p.at] = true; } tickWorks(w.works, w, w.now, 10 / 60, w.present, run); }
  if (m % 60 === 0) { if (w.hold === null) strikeHour(w); hour(w); } if (w.now.day !== before) day(w);
}
/** A full hour by the village clock: if the timetable has a bell for it, it is rung, and everybody in the valley hears it. A clock that is held strikes nothing. */
function strikeHour(w) { const toll = tollAt(w.now.hour, w.bell); if (!toll) return; w.bell.toll = { ...toll, t: w.t, n: (w.bell.toll?.n ?? 0) + 1 }; hearBell(w, w.bell.toll); }
function hour(w) {
  const { climate: c, now, land, works } = w; for (const f of Object.values(land.fields)) if (f.stage === 'ploughed' && works.sluice > .5 && now.yearDay >= 3) f.stage = 'flooding';
  tickLand(land, w, now, 1); tickWild(w.wild, w, now, 1); tickHerd(w.herd, w, now, 1); w.swept = clamp(w.swept - .012 - c.wind * .012); w.toolkit = clamp(w.toolkit, .2, 1); w.meals = Math.max(0, w.meals - (now.hour > 14.5 ? 1 : 0));
  if (now.hour > 6 && now.hour < 21) for (const id in w.laundry) { const l = w.laundry[id]; l.dry = clamp(l.dry + (c.rain > .1 ? -.4 : .16 + (1 - c.cloud) * .16)); }
  for (const id in w.build) w.build[id] = clamp(w.build[id] - (.00028 + c.rain * .00006 + c.storm * .0022 + c.snow * .0002), .25, 1);
  // Fish on the racks: three hours of warm air from the station does what a day of sun would.
  { const m = w.market, wet = has(m, 'racks', 'fish'); if (wet > 0) move1(m, Math.min(wet, wet * (.03 + .3 * works.plant.heat + (now.hour > 8 && now.hour < 17 ? .05 * (1 - c.cloud) : 0)) + .02)); }
  // Hearths: about two kilos an evening while it is cold.
  if (c.temperature < 9 && (now.hour > 16 || now.hour < 8)) for (const h of w.homes) take(w.market, h.id, 'wood', (9 - c.temperature) * .025);
  for (const p of w.people) if (p.sick < .05 && w.dice.chance(.00042 * (c.temperature < 5 ? 3 : 1) * (1.6 - p.health) * (p.needs.rest < .2 ? 2 : 1))) { p.sick = .62; w.note(p, 'Woke up with a sore throat.'); }
  // Fire: dry wood, dry wind and a working hearth or forge. Rare, and the village practises for it.
  const risk = .00022 * (c.dry > 1.5 ? 2 : .6) * (1 - c.humidity * .7) * (1 + c.wind); if (!w.fire && w.t > DAY * 3 && now.hour > 8 && now.hour < 21 && w.dice.chance(risk)) startFire(w, w.dice.pick(['workshop', 'homeE1', 'hut4', 'barn', 'store']), false);
}
const move1 = (m, kg) => put(m, 'racks', 'dried', take(m, 'racks', 'fish', kg) / DRY);
function day(w) {
  const { now, market: m, land } = w, y = now.yearDay; dayHerd(w.herd, w, now, w.dice); w.herd.checked = false; spoil(m, 1, land.compost); reprice(m); w.festival = festivalOf(w);
  // Everybody who works for everybody gets a share of the storehouse: a notch on the family's stick for each day.
  for (const h of w.homes) w.works.plant.dues[h.id] = (w.works.plant.dues[h.id] ?? 0) + .2;
  for (const p of w.people) notch(m, p.home, (SHARE[p.job] ?? .4) * (now.rest ? .6 : 1)); alms(w); grumble(w); dayChat(w); w.worry = {}; for (const k in m.favours) { const from = k.split('>')[0]; w.worry[from] = (w.worry[from] ?? 0) + m.favours[k]; }
  for (const s of stalls) for (const g in m.stock[s.id] ?? {}) move(m, s.id, s.home, g, 1e9);          // nothing stays out on a stall overnight
  // The one purse: the district pays a little in, school books, tickets and repairs from town take some out.
  sold(m, 9000); buy(m, 4000 + Math.max(0, m.purse.village - 420000) * .05);
  for (const f of Object.values(land.fields)) if (f.stage === 'stubble' && y >= 26) f.stage = 'fallow';
  const s = sums(w); w.history.push({ day: now.day - 1, food: s.foodDays, mood: s.mood, water: w.works.tank, power: w.works.battery, purse: m.purse.village, swaps: m.swaps, variety: w.wild.variety, fish: w.wild.fish, river: w.wild.river, homegrown: s.homegrown, health: s.health }); if (w.history.length > 64) w.history.shift(); m.fed *= .8; m.homegrown *= .8; w.works.short = 0; w.works.used = 0; w.works.made = 0; w.works.drawn = 0;
  const said = { 0: 'A new year in the fields. The cherries are open again.', 3: 'The sluice can be opened. Water is coming down the channel.', 5: 'Everyone who can bend is wanted in the paddies today: it is yui, shared planting.', 8: 'Plum rains. The swallows are feeding young under the eaves.', 13: 'Lanterns are up on the square. Obon dancing after dark.', 14: 'The heat has broken, and there are dragonflies over the rice.', 15: 'The rice is turning. Sickles to the workshop, please.', 16: 'The rice is ripe. Everyone who can bend is wanted in the paddies: we cut it together.', 19: 'The last bundles are off the racks. There is new rice tonight.', 21: 'Harvest festival this evening.', 22: 'Tihar. After dark there will be a lamp by every door, and children singing for sweets.', 24: 'First frost. The persimmons are sweet.', 26: 'New year. The path to the pagoda has been swept.', 30: 'The night of Shiva. The temple stays open, and nobody minds who sings.' }[y]; if (said) w.tell(said); if (now.rest) w.tell('Haat this morning: bring what you have too much of to the square.');
  if (now.day % 16 === 10) w.drill = true;
}

// ── Fire ─────────────────────────────────────────────────────────────────────
export function startFire(w, at, drill = true) {
  if (w.fire) return; const g = places()[at].gate; let best = 0; hydrants.forEach((h, i) => { if (Math.hypot(h.x - g.x, h.z - g.z) < Math.hypot(hydrants[best].x - g.x, hydrants[best].z - g.z)) best = i; });
  w.fire = { at, drill, heat: drill ? .5 : .18, since: w.t, known: drill, hydrant: `hydrant${best}`, jets: 0 }; w.fires++; if (drill) w.tell(`Fire drill at ${called(at)}. The bell is ringing.`);
}
function burn(w) {
  const f = w.fire, age = w.t - f.since; if (!f.known && (age > 5 || f.heat > .3)) { f.known = true; w.tell(`Fire at ${called(f.at)}! The bell is ringing and the brigade is on its way.`, 'bad'); }
  if (!f.drill) { f.heat = Math.min(1.2, f.heat + .009 * (1 - w.climate.rain * .15)); w.build[f.at] = clamp(w.build[f.at] - f.heat * .0035, .2, 1); } f.spray = f.jets; f.jets = 0;
  if (f.heat <= 0 || age > (f.drill ? 60 : 400)) { const mins = Math.round(age); w.tell(f.drill ? `Drill over: water on the roof, everyone counted, ${mins} minutes from the first bell.` : `The fire at ${called(f.at)} is out after ${mins} minutes. ${w.build[f.at] < .5 ? 'It will need a good deal of timber.' : 'The damage is small.'}`, f.drill ? '' : 'good'); w.fire = null; }
}

// ── The bus: how things and people get in and out ────────────────────────────
export const BUS_STOP = 26.4, busAt = s => ({ x: s < 23.6 ? 40.9 - .9 * smooth(0, 14, s) + (roadX(50) - 40) * smooth(14, 23.6, s) - .2 * Math.sin(s * .13) : roadX(BUS_STOP + s), z: BUS_STOP + s });
/** Is anybody standing or walking just ahead of the bus? The driver waits for them, though not for ever. */
function inTheWay(w, b, way) { const p = busPose(b), q = busPose({ ...b, s: Math.max(0, b.s + way * .6) }), l = Math.hypot(q.x - p.x, q.z - p.z) || 1, x = p.x + (q.x - p.x) / l * 3.3, z = p.z + (q.z - p.z) / l * 3.3, hit = o => Math.hypot(o.x - x, o.z - z) < 1.35; return w.people.some(o => !o.hidden && !o.away && hit(o)) || !!w.visitors?.some(hit); }
function moveBus(w, dt) {
  const b = w.bus; if (b.at === 'home') { if (b.call) leave(w); return; } if (b.at === 'away') { b.wait -= dt; if (b.wait <= 0) { b.at = 'in'; b.s = 100; } return; }
  const way = b.at === 'out' ? 1 : -1, slow = clamp(b.at === 'in' ? b.s / 18 : (b.s + 1) / 18, .12, 1); const held = dt < .3 && b.s < 60 && inTheWay(w, b, way) && (b.held = (b.held ?? 0) + dt) < 3; if (!held && b.held > 0) b.held = b.held >= 3 ? 3 : 0; b.s += way * 9.5 * slow * dt * (held ? 0 : b.held >= 3 ? .25 : 1); if (b.at === 'out' && b.s >= 100) { b.at = 'away'; b.wait = b.trip % 2 ? 62 : 40; trade(w); } else if (b.at === 'in' && b.s <= .05) arrive(w);
}
function leave(w) {
  const b = w.bus, m = w.market, driver = w.people.find(p => p.id === b.call); b.call = null; if (w.works.bus < .25) { w.tell('The bus stayed home: not enough charge for the road.', 'bad'); return; } b.at = 'out'; b.s = 0; b.morning = w.now.hour < 12;
  const ride = [driver, ...w.people.filter(p => p.at === 'busstop' && p !== driver && p.doing && b.morning)]; b.riders = ride.map(p => p.id).concat(b.left ?? []); for (const p of ride) { p.away = true; p.hidden = true; p.plan = null; p.path = []; p.toAt = null; p.doing = false; p.visit = null; }
  // What the valley can spare goes down the road: a year of rice is kept back first.
  const people = w.people.length, spare = { paddy: has(m, 'kura', 'paddy') - people * .22 * 32 * .9, veg: has(m, 'kura', 'veg') - 55, fruit: has(m, 'kura', 'fruit') - 40, soy: has(m, 'kura', 'soy') - 30 }; b.cargo = {};
  for (const g in spare) if (spare[g] > 5) { const kg = take(m, 'kura', g, Math.min(spare[g], 120)); b.cargo[g] = kg; put(m, 'bus', g, kg); } for (const [place, g, keep] of [['store', 'milk', 16], ['store', 'egg', 7], ['store', 'fish', 6], ['store', 'dried', 5], ['workshop', 'craft', .9], ['store', 'honey', 6]]) { const kg = take(m, place, g, Math.max(0, has(m, place, g) - keep)); if (kg > .05) { b.cargo[g] = (b.cargo[g] ?? 0) + kg; put(m, 'bus', g, kg); } } b.dry = w.works.recycling; w.works.recycling = 0;
}
function trade(w) {
  const b = w.bus, m = w.market; for (const g in b.cargo) { const kg = take(m, 'bus', g, b.cargo[g]); m.exported += kg; sold(m, kg * GOODS[g].worth * TOWN * .8); } sold(m, b.dry * 14); b.cargo = {};
  if (b.morning) b.left = b.riders.filter(id => w.people.find(p => p.id === id).job !== 'driver'); else b.left = [];
  const fetch = (g, place, goal) => { const kg = Math.max(0, goal - has(m, place, g)), can = Math.min(kg, Math.max(0, m.purse.village) / (GOODS[g].worth * TOWN * .72)); if (can < .05) return; buy(m, can * GOODS[g].worth * TOWN * .72); put(m, 'bus', g, can); m.imported += can; b.cargo[g] = (b.cargo[g] ?? 0) + can; b.to = { ...(b.to ?? {}), [g]: place }; };
  fetch('goods', 'store', 120); fetch('medicine', 'clinic', 36); fetch('iron', 'workshop', 20); for (const [g, low, goal] of [['veg', 14, 40], ['fruit', 4, 14], ['egg', 1.5, 5], ['milk', 4, 14], ['soy', 6, 18], ['fish', .6, 3], ['rice', 14, 40]]) if (has(m, 'store', g) + has(m, 'kura', g) < low) fetch(g, 'store', goal);
}
function arrive(w) {
  const b = w.bus, m = w.market; b.at = 'home'; b.s = 0; w.works.bus = Math.max(.05, w.works.bus - .2); const g = places().busstop; for (const id of b.riders) { if (b.morning && b.left?.includes(id)) continue; const p = w.people.find(p => p.id === id); p.away = false; p.hidden = false; p.inside = false; p.at = 'busstop'; p.spot = 3; p.x = g.spots[3].x; p.z = g.spots[3].z; if (p.job === 'student') { p.learned += 7; p.needs.company = clamp(p.needs.company + .5); p.needs.food = clamp(p.needs.food + .55); p.needs.water = 1; } }
  if (!b.morning) b.left = []; b.riders = []; for (const good in b.cargo) { const kg = take(m, 'bus', good, b.cargo[good]); put(m, b.to?.[good] ?? 'store', good, kg); } b.cargo = {}; b.to = {};
}

/** The numbers people here would ask about. */
export function sums(w) {
  const m = w.market, eaters = w.people.length, all = g => Object.values(m.stock).reduce((a, s) => a + (s[g] ?? 0), 0), mean = f => w.people.reduce((a, p) => a + f(p), 0) / eaters; let kcal = all('paddy') * .72 * GOODS.rice.food; for (const g in DIET) kcal += all(g) * GOODS[g].food;
  return { people: eaters, foodDays: kcal / (eaters * 1850), rice: all('rice') + all('paddy') * .72, homegrown: m.fed ? m.homegrown / m.fed : 0, mood: mean(p => p.mood), health: mean(p => p.health), sick: w.people.filter(p => p.sick > .3).length, needs: Object.fromEntries(Object.keys(w.people[0].needs).map(k => [k, mean(p => p.needs[k])])), purse: m.purse.village, swaps: m.swaps, favours: Object.keys(m.favours).length, sky: sky(w.climate), larder: Math.min(...w.homes.map(h => larderDays(w, h))), limits: LIMITS };
}
export { sunHeight, sunTimes };
