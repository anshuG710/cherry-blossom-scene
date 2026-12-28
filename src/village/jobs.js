// Work that changes something. A task is a short list of steps; a step is a place, a posture, some minutes and an act.
// Acts below are the only way fields are ploughed, cows milked or shelves filled, so if nobody does it, it does not happen.
import { clamp } from './random.js';
import { CROPS, standing, nextCrop } from './soil.js';
import { has, put, take, pay, GOODS } from './market.js';
import { sites, paddies, plots } from './plan.js';
import { start } from './plant.js';

const step = (at, tag, min, more = {}) => ({ at, tag, min, ...more });
const task = (score, label, ...steps) => ({ score, label, steps: steps.flat() });
const load = p => p.carry?.kg ?? 0;
/** Pick goods up, or set them down; `kind` is what it looks like in someone's arms. */
function lift(w, p, from, good, kg, kind = 'crate') { const got = take(w.market, from, good, kg); if (got > .01) p.carry = p.carry?.good === good ? { ...p.carry, kg: p.carry.kg + got } : { good, kg: got, kind }; return got; }
function drop(w, p, to) { const c = p.carry; if (!c) return 0; p.carry = null; if (to === 'compost') { w.land.compost.raw += c.kg; return c.kg; } if (to === 'recycling') { w.works.recycling += c.kg; return c.kg; } put(w.market, to, c.good, c.kg); return c.kg; }
const sell = (w, p, good, kg) => pay(w.market, 'coop', p.home, kg * w.market.price[good] * .72, `${GOODS[good].name ?? good} brought in`);
const field = (w, s) => w.land.fields[s.at];
const tooled = w => .55 + .45 * clamp(w.toolkit);
/** Clear whatever is in the water's way, then go to the panel. */
const revive = w => [...(w.wild.debris > .4 ? [step('intake', 'rack', 40, { act: 'rack', pose: 'hoe' })] : []), ...(w.works.plant.fine > .3 ? [step('forebay', 'rack', 24, { act: 'leafrack', pose: 'hoe' })] : []), step('hydro', 'meter', 12, { act: 'restart', pose: 'reach' })];
/** Person-hours needed for one field. */
const HOURS = { plough: 2.6, plant: 4.2, weed: 1.5, reap: 4.4, sow: 1.2, pick: 1.8, dress: .5 };
const labour = (w, s, p, dt, hours) => dt / 60 / hours * tooled(w) * (p.age > 64 || p.age < 16 ? .6 : 1) * (.6 + .4 * p.needs.rest);

export const ACTS = {
  // Fields
  plough: { each(w, p, s, dt) { const f = field(w, s); if (f.stage !== 'fallow' && f.stage !== 'stubble') return true; f.work += labour(w, s, p, dt, HOURS.plough); f.weeds = Math.max(.03, f.weeds - dt * .004); w.toolkit -= dt * .00006; if (f.work >= 1) { f.stage = f.kind === 'paddy' ? 'ploughed' : 'bed'; f.work = 0; f.om = clamp(f.om + .02); return true; } } },
  plant: { each(w, p, s, dt) { const f = field(w, s); if (f.stage !== 'flooded') return true; f.work += labour(w, s, p, dt, HOURS.plant); if (f.work >= 1) { Object.assign(f, { stage: 'growing', crop: 'rice', grow: 0, health: 1, work: 0, pests: 0 }); return true; } } },
  sow: { each(w, p, s, dt) { const f = field(w, s); if (f.stage !== 'bed') return true; f.work += labour(w, s, p, dt, HOURS.sow); if (f.work >= 1) { const crop = nextCrop(s.at, w.now.yearDay, w.now.year); if (crop) Object.assign(f, { stage: 'growing', crop, grow: 0, health: 1, pests: 0 }); f.work = 0; return true; } } },
  weed: { each(w, p, s, dt) { const f = field(w, s); f.weeds = Math.max(.02, f.weeds - labour(w, s, p, dt, HOURS.weed) * .8); w.toolkit -= dt * .00003; return f.weeds <= .04; } },
  water: { each(w, p, s, dt) { const f = field(w, s), litres = Math.min(dt * 9, w.works.pond * 1000); w.works.pond -= litres / 1000; f.moist = clamp(f.moist + litres / f.area / 14); return f.moist > .85; } },
  reap: { each(w, p, s, dt) { const f = field(w, s); if (f.stage !== 'ripe') return true; f.work += labour(w, s, p, dt, HOURS.reap); w.toolkit -= dt * .00005; if (f.work >= 1) { const kg = standing(f); f.stage = 'racked'; f.rack = kg; f.dry = 0; f.work = 0; w.herd.hay += kg * .8; w.land.compost.raw += kg * .25; w.market.made.paddy = (w.market.made.paddy ?? 0) + kg; return true; } } },
  thresh: { done(w, p, s) { const f = field(w, s), kg = Math.min(f.rack, 34); f.rack -= kg; if (kg > .1) p.carry = { good: 'paddy', kg, kind: 'cart' }; if (f.rack < .5) Object.assign(f, { stage: 'stubble', crop: null, rack: 0, grow: 0 }); } },
  pick: { each(w, p, s, dt) { const f = field(w, s); if (f.stage !== 'ripe') return true; f.work += labour(w, s, p, dt, HOURS.pick); }, done(w, p, s) { const f = field(w, s); if (f.stage !== 'ripe') return; const all = standing(f), kg = Math.min(26, all * Math.min(1, f.work), all - (f.taken ?? 0)); f.taken = (f.taken ?? 0) + kg; const good = f.crop === 'soy' ? 'soy' : 'veg'; if (kg > .1) p.carry = { good, kg, kind: 'crate' }; w.market.made[good] = (w.market.made[good] ?? 0) + kg; if (f.taken >= all * .96) { w.land.compost.raw += all * .3; Object.assign(f, { stage: 'fallow', crop: null, grow: 0, taken: 0, work: 0 }); } } },
  dress: { done(w, p, s) { const f = field(w, s), kg = p.carry?.kg ?? 0; p.carry = null; f.om = clamp(f.om + kg / f.area * .32); f.n = clamp(f.n + kg / f.area * .3); f.fed = w.now.day; } },
  fork: { done(w, p) { const kg = Math.min(70, w.land.compost.mature); w.land.compost.mature -= kg; p.carry = { good: 'compost', kg, kind: 'cart' }; } },
  turn: { each(w, p, s, dt) { w.land.compost.turned = clamp(w.land.compost.turned + dt * .012); return w.land.compost.turned > .97; } },
  fruit: { done(w, p, s) { const kg = Math.min(22, w.land.orchard.ripe); w.land.orchard.ripe -= kg; if (kg > .1) p.carry = { good: 'fruit', kg, kind: 'crate' }; w.market.made.fruit = (w.market.made.fruit ?? 0) + kg; } },
  prune: { each(w, p, s, dt) { w.land.orchard.pruned = clamp(w.land.orchard.pruned + dt * .004); } },
  honey: { done(w, p) { const kg = Math.max(0, Math.min(4, w.land.bees.honey - 7)); w.land.bees.honey -= kg; if (kg > .05) p.carry = { good: 'honey', kg, kind: 'basket' }; w.market.made.honey = (w.market.made.honey ?? 0) + kg; } },
  ducks: { done(w, p, s) { for (const id in w.land.fields) w.land.fields[id].ducks = 0; w.herd.ducksAt = s.arg; if (w.land.fields[s.arg]) w.land.fields[s.arg].ducks = w.herd.ducks; } },
  // What was grown goes to the co-op, and the co-op pays.
  deliver: { done(w, p, s) { const c = p.carry; if (!c) return; if (GOODS[c.good]) sell(w, p, c.good, c.kg); drop(w, p, s.arg ?? s.at); } },
  toShop: { done(w, p) { const c = p.carry; if (!c) return; pay(w.market, 'shop', p.home, c.kg * w.market.price[c.good] * .68, `${GOODS[c.good].name} for the shop`); drop(w, p, 'store'); } },
  // Animals
  milk: { each(w, p, s, dt) { const c = w.herd.cows.reduce((a, b) => a.milk > b.milk ? a : b), kg = Math.min(c.milk, dt * .55); c.milk -= kg; if (kg > .001) p.carry = { good: 'milk', kg: load(p) + kg, kind: 'churn' }; w.market.made.milk = (w.market.made.milk ?? 0) + kg; return c.milk < .4 || load(p) > 17; } },
  feed: { done(w, p) { const h = w.herd; for (const c of h.cows) { const kg = Math.min(h.hay, (1 - c.full) * 12); h.hay -= kg; c.full = clamp(c.full + kg / 12); } const kg = Math.min(h.hay, (1 - h.goatFull) * h.goats * 2); h.hay -= kg; h.goatFull = clamp(h.goatFull + kg / (h.goats * 2 || 1)); } },
  hens: { done(w, p) { const h = w.herd, want = (1 - h.henFull) * h.hens * .11, kg = Math.min(h.grain, want), peel = Math.min(w.works.bins.food, (want - kg) * 2); h.grain -= kg; w.works.bins.food -= peel; h.henFull = clamp(h.henFull + (kg + peel / 2) / (h.hens * .11)); h.checked = true; const n = Math.floor(h.eggs); h.eggs -= n; if (n) { p.carry = { good: 'egg', kg: n * .06, kind: 'basket' }; w.market.made.egg = (w.market.made.egg ?? 0) + n * .06; } } },
  muck: { done(w, p) { const kg = Math.min(45, w.herd.dung); w.herd.dung -= kg; p.carry = { good: 'dung', kg, kind: 'cart' }; } },
  mow: { done(w, p) { const g = w.land.grass, cut = Math.max(0, Math.min(.3, g.pasture - .35)); g.pasture -= cut; w.herd.hay += cut * 420; } },
  tip: { done(w, p) { drop(w, p, 'compost'); } },
  // River
  fish: { each(w, p, s, dt) { const x = w.wild, kg = dt * .016 * clamp((x.fish - 45) / 100) * (w.now.hour < 9.5 || w.now.hour > 16 ? 1.3 : .8); x.fish -= kg; p.carry = { good: 'fish', kg: load(p) + kg, kind: 'basket' }; w.market.made.fish = (w.market.made.fish ?? 0) + kg; return load(p) > 4; } },
  litter: { each(w, p, s, dt) { const x = w.wild; const got = Math.min(x.litter, dt * .0035); x.litter -= got; w.works.recycling += got * 20; return x.litter < .02; } },
  // The power station: rakes, spades and a spanner keep the water coming.
  leafrack: { each(w, p, s, dt) { const q = w.works.plant; q.fine = clamp(q.fine - dt * .03); w.land.compost.raw += dt * .12; return q.fine < .02; } },
  desilt: { each(w, p, s, dt) { const q = w.works.plant; q.silt = clamp(q.silt - dt * .0022 * (p.age < 16 || p.age > 64 ? .6 : 1)); q.dues[p.home] = (q.dues[p.home] ?? 0) - dt / 60; return q.silt < .03; } },
  restart: { done(w, p) { const q = w.works.plant; if (start(q, w.works, w)) w.note(p, 'Got the turbine running again.'); } },
  gate: { done(w, p, s) { w.works.plant.gate = s.arg; } },
  rack: { each(w, p, s, dt) { w.wild.debris = clamp(w.wild.debris - dt * .016); return w.wild.debris < .02; } },
  // Wood and buildings
  cut: { each(w, p, s, dt) { const c = w.land.coppice, i = c.indexOf(Math.max(...c)); if (c[i] < 14) return true; p.cut = (p.cut ?? 0) + dt * tooled(w); w.toolkit -= dt * .0001; if (p.cut > 150) { p.cut = 0; c[i] = 0; put(w.market, 'woodyard', 'wood', 460); w.tell('One slope of the coppice was cut. It will be back from the stumps by the time the next five are done.'); return true; } } },
  thin: { done(w) { put(w.market, 'woodyard', 'wood', 26); } },
  logs: { done(w, p, s) { lift(w, p, s.arg ?? 'woodyard', 'wood', s.kg ?? 34, 'logs'); } },
  stack: { done(w, p, s) { const kg = load(p), price = kg * w.market.price.wood * .8, to = s.arg ?? 'workshop'; pay(w.market, to === 'workshop' ? 'workshop' : to, p.home, price, 'wood delivered'); drop(w, p, to); } },
  leaves: { done(w, p) { const kg = Math.min(28, w.land.leaves); w.land.leaves -= kg; p.carry = { good: 'leaves', kg, kind: 'basket' }; } },
  mend: { each(w, p, s, dt) { const b = w.build[s.at]; if (!p.carry && !s.used) return true; if (!s.used) { s.used = p.carry.kg; p.carry = null; w.mended += s.used; } w.build[s.at] = clamp(b + dt * .0045); return w.build[s.at] > .995; } },
  joinery: { each(w, p, s, dt) { if (w.works.on.workshop < .2) return; const kg = take(w.market, 'workshop', 'wood', dt * .11); put(w.market, 'workshop', 'craft', kg * .012); } },
  smith: { each(w, p, s, dt) { if (w.works.on.workshop < .2) return; const kg = take(w.market, 'workshop', 'iron', dt * .012); put(w.market, 'workshop', 'tools', kg * .7); } },
  sharpen: { done(w) { const got = take(w.market, 'workshop', 'tools', Math.min(4, (1 - w.toolkit) * 8)); w.toolkit = clamp(w.toolkit + got / 8 + .06); pay(w.market, 'coop', 'workshop', got * w.market.price.tools, 'tools kept sharp'); } },
  wires: { each(w, p, s, dt) { w.works.worn.lines = clamp(w.works.worn.lines - dt * .012); return w.works.worn.lines < .03; } },
  turbine: { each(w, p, s, dt) { w.works.worn.hydro = clamp(w.works.worn.hydro - dt * .01); return w.works.worn.hydro < .03; } },
  panels: { each(w, p, s, dt) { w.works.cover = clamp(w.works.cover - dt * .02); } },
  millLoad: { done(w, p, s) { lift(w, p, 'kura', 'paddy', 36, 'cart'); } },
  millIn: { done(w, p) { drop(w, p, 'mill'); } },
  mill: { each(w, p, s, dt) { const kg = take(w.market, 'mill', 'paddy', dt * .7); if (!kg) return true; put(w.market, 'mill', 'rice', kg * .72); w.herd.grain += kg * .18; w.land.compost.raw += kg * .1; }, done(w, p) { const kg = lift(w, p, 'mill', 'rice', 34, 'cart'); pay(w.market, 'shop', 'coop', kg * w.market.price.rice * .8, 'rice for the shop'); } },
  // Shop, kitchen, school, clinic
  fetch: { done(w, p, s) { const kg = lift(w, p, s.from ?? s.at, s.good, s.kg, s.kind ?? 'cart'); if (kg) pay(w.market, 'shop', 'coop', kg * w.market.price[s.good] * .85, `${GOODS[s.good].name} for the shop`); } },
  shelve: { done(w, p, s) { drop(w, p, s.arg ?? s.at); } },
  stall: { done(w, p, s) { drop(w, p, 'stalls'); } },
  packUp: { done(w, p, s) { lift(w, p, 'stalls', s.good, 60, 'crate'); } },
  larder: { done(w, p) { const m = w.market; let bill = 0; for (const g of ['rice', 'veg', 'soy', 'goods', 'egg', 'fish', 'fruit']) { const want = { rice: 3.2, veg: 5, soy: 1.2, goods: 4, egg: .8, fish: 1, fruit: 1.5 }[g] * 2.2 - has(m, 'hall', g); if (want > 0) { const kg = take(m, 'store', g, Math.min(want, has(m, 'store', g) * .4)); put(m, 'bag:' + p.id, g, kg); bill += kg * m.price[g]; } } pay(m, 'hall', 'shop', bill, 'the hall kitchen'); p.carry = { good: 'bag', kg: 8, kind: 'crate' }; } },
  unpack: { done(w, p, s) { const m = w.market, bag = m.stock['bag:' + p.id]; if (bag) { for (const g in bag) put(m, s.arg ?? s.at, g, bag[g]); delete m.stock['bag:' + p.id]; } p.carry = null; } },
  cook: { each(w, p, s, dt) { const m = w.market, n = Math.min(dt * .24, has(m, 'hall', 'rice') / .05, has(m, 'hall', 'veg') / .08 + 2); if (n <= 0) return true; for (const [g, kg] of [['rice', .05], ['veg', .1], ['goods', .06], ['soy', .02], ['fish', .02], ['egg', .012], ['fruit', .02]]) { const got = take(m, 'hall', g, kg * n); m.eaten[g] = (m.eaten[g] ?? 0) + got; } w.meals += n; return w.meals > 34; } },
  teach: { each(w) { w.lessons = w.t; } }, learn: { each(w, p, s, dt) { if (w.t - w.lessons < 6) { p.learned = (p.learned ?? 0) + dt / 60; p.needs.fun = clamp(p.needs.fun + dt * .0006); } } },
  care: { each(w, p, s, dt) { w.carers[p.id] = w.t; } },
  treat: { each(w, p, s, dt) { const with_ = Object.values(w.carers).some(t => w.t - t < 6); if (!with_) return; const dose = take(w.market, 'clinic', 'medicine', dt * .012); p.sick = clamp(p.sick - dt * (dose ? .009 : .002)); p.health = clamp(p.health + dt * .003); }, done(w, p) { w.treated++; pay(w.market, p.home, 'village', 600, 'a visit to the clinic'); p.told = w.now.day; } },
  visit: { done(w, p, s) { const q = w.people.find(q => q.id === s.who); if (q) { q.sick = clamp(q.sick - .4); q.health = clamp(q.health + .15); q.needs.company = clamp(q.needs.company + .3); w.treated++; w.note(q, `${p.name.split(' ')[0]} came to the house to see how I was.`); } } },
  // Common things
  scraps: { done(w, p, s) { const b = w.works.bins, kg = Math.min(b.food, 16); b.food -= kg; p.carry = { good: 'scraps', kg: load(p) + kg, kind: 'cart' }; } },
  papers: { done(w, p, s) { const b = w.works.bins, kg = Math.min(b.dry, 22); b.dry -= kg; p.carry = { good: 'dry', kg, kind: 'cart' }; } },
  sort: { done(w, p) { drop(w, p, 'recycling'); } },
  filter: { each(w, p, s, dt) { w.works.filter = clamp(w.works.filter - dt * .012); return w.works.filter < .03; } },
  sluice: { done(w, p, s) { w.works.sluice = s.arg; } },
  reeds: { each(w, p, s, dt) { if (w.land.reeds > .6) { w.land.reeds -= dt * .0012; w.land.compost.raw += dt * .4; } } },
  sweep: { each(w, p, s, dt) { w.swept = clamp(w.swept + dt * .02); w.land.leaves = Math.max(0, w.land.leaves - dt * .05); } },
  grow: { done(w, p) { const kg = .5 * (w.now.season === 3 ? .3 : 1); put(w.market, p.home, 'veg', kg); w.market.made.veg = (w.market.made.veg ?? 0) + kg; p.needs.fun = clamp(p.needs.fun + .12); } },
  board: { done(w, p) { w.bus.call = p.id; w.bus.trip = w.now.day * 2 + (w.now.hour < 12 ? 1 : 2); } },
};

const nearest = (list, w, p, places) => list.reduce((a, b) => { const d = id => Math.hypot(places[id].gate.x - p.x, places[id].gate.z - p.z); return d(a) <= d(b) ? a : b; });
const early = w => w.now.hour < 9;

/** What each trade sees needing doing, best first after scoring. `w.now` is the moment, `crowd(id)` who is already on it. */
export const WORK = {
  rice(w, p, crowd) {
    const { land, now, herd, works, market: m } = w, y = now.yearDay, out = [];
    for (const { id } of paddies) {
      const f = land.fields[id], busy = crowd(id), keen = f.work > 0 ? .8 : 0, less = busy * .5 + (busy > 3 ? 9 : 0);
      if (f.stage === 'racked' && f.dry >= 1) out.push(task(8 - less, 'threshing and carrying in the rice', step(id, 'row', 26, { act: 'thresh', pose: 'scythe' }), step('kura', 'load', 6, { act: 'deliver' })));
      if (f.stage === 'ripe') out.push(task(7.4 + keen - less, 'cutting rice', step(id, 'row', 70, { act: 'reap', pose: 'scythe' })));
      if (f.stage === 'flooded' && y >= 4) out.push(task(7 + keen - less * .4, 'planting out rice', step(id, 'row', 70, { act: 'plant', pose: 'plant' })));
      if ((f.stage === 'fallow' || f.stage === 'stubble') && y < 9 && y >= 1) { if (f.om < .7 && f.fed < now.day - 12 && land.compost.mature > 60) out.push(task(6.6 - less, 'spreading compost', step('compost', 'work', 8, { act: 'fork', pose: 'fork' }), step(id, 'row', 14, { act: 'dress', pose: 'sow' }))); out.push(task(6 + keen - less, 'turning the paddy', step(id, 'row', 70, { act: 'plough', pose: 'hoe' }))); }
      if (f.stage === 'growing' && f.weeds > .3 && f.grow < .8) out.push(task(4 + f.weeds * 2.4 - less, 'weeding between the rows', step(id, 'row', 50, { act: 'weed', pose: 'plant' })));
      if (f.stage === 'growing' && f.n < .16 && f.grow < .6 && f.fed < now.day - 3 && land.compost.mature > 40) out.push(task(5 - less, 'feeding the rice', step('compost', 'work', 8, { act: 'fork', pose: 'fork' }), step(id, 'row', 14, { act: 'dress', pose: 'sow' })));
    }
    // Ducks go round the young paddies, one each day, and home before the ears form.
    const young = paddies.map(p => p.id).filter(id => { const f = land.fields[id]; return f.stage === 'growing' && f.grow > .06 && f.grow < .72; }), next = young.length ? young.reduce((a, b) => land.fields[a].weeds + land.fields[a].pests > land.fields[b].weeds + land.fields[b].pests ? a : b) : 'barn';
    if (early(w) && next !== herd.ducksAt && w.duckDay !== now.day && !crowd('barn') && p.id !== 'kenjimori') out.push(task(6.5, young.length ? 'walking the ducks to a paddy' : 'bringing the ducks home', step(herd.ducksAt === 'barn' ? 'barn' : herd.ducksAt, herd.ducksAt === 'barn' ? 'load' : 'row', 6), step(next, next === 'barn' ? 'load' : 'row', 8, { act: 'ducks', arg: next, pose: 'sow' })));
    out.push(...WORK.veg(w, p, crowd).map(t => ({ ...t, score: t.score - 1.6 })), task(1.2, 'walking the bunds and looking at the water', step(paddies[(now.day + p.age) % 9].id, 'row', 24, { pose: 'stand' })), task(1.1 + (w.herd.hay < 500 ? 2 : 0) - crowd('pasture'), 'mowing hay', step('pasture', 'mow', 60, { act: 'mow' })));
    return out;
  },
  veg(w, p, crowd) {
    const { land, now } = w, y = now.yearDay, out = [], o = land.orchard;
    for (const { id } of plots) {
      const f = land.fields[id], less = crowd(id) * .8 + (crowd(id) > 2 ? 9 : 0), crop = nextCrop(id, y, now.year);
      if (f.stage === 'ripe') out.push(task(7 - less, `picking ${CROPS[f.crop].name}`, step(id, 'row', 40, { act: 'pick', pose: 'pick' }), step('kura', 'load', 5, { act: 'deliver' })));
      if (f.stage === 'bed' && crop) out.push(task(6.4 - less, `sowing ${CROPS[crop].name}`, step(id, 'row', 45, { act: 'sow', pose: 'plant' })));
      if (f.stage === 'fallow' && crop) { if (f.om < .8 && f.fed < now.day - 3 && land.compost.mature > 30) out.push(task(6.2 - less, 'feeding the soil', step('compost', 'work', 8, { act: 'fork', pose: 'fork' }), step(id, 'row', 12, { act: 'dress', pose: 'sow' }))); else out.push(task(6 - less, 'digging the bed over', step(id, 'row', 55, { act: 'plough', pose: 'hoe' }))); }
      if (f.stage === 'growing' && f.moist < .3) out.push(task(6.1 - less, 'watering', step(id, 'row', 30, { act: 'water', pose: 'water' })));
      if (f.stage === 'growing' && f.weeds > .24) out.push(task(3.6 + f.weeds * 2 - less, 'weeding the vegetables', step(id, 'row', 40, { act: 'weed', pose: 'plant' })));
      if (f.stage === 'growing' && f.n < .12 && f.fed < now.day - 2 && land.compost.mature > 30) out.push(task(4.6 - less, 'side-dressing with compost', step('compost', 'work', 8, { act: 'fork', pose: 'fork' }), step(id, 'row', 12, { act: 'dress', pose: 'sow' })));
    }
    if (o.ripe > 1) out.push(task(6.4 - crowd('orchard') * .8, 'picking persimmons', step('orchard', 'tree', 45, { act: 'fruit' }), step('kura', 'load', 5, { act: 'deliver' })));
    if (now.season === 3 && o.pruned < .8) out.push(task(3.4 - crowd('orchard'), 'pruning the persimmons', step('orchard', 'tree', 50, { act: 'prune' })));
    if (land.bees.honey > 9 && !crowd('hives') && now.season < 3) out.push(task(4, 'taking honey', step('hives', 'work', 26, { act: 'honey' }), step('store', 'buyer', 4, { act: 'toShop' })));
    out.push(task(1.4 - crowd('hives'), 'watching the hives', step('hives', 'work', 16, { pose: 'stand' })), task(1.3 - crowd('orchard') * .5, 'looking over the orchard', step('orchard', 'tree', 24, { pose: 'reach' })));
    return out;
  },
  herd(w, p, crowd) {
    const { herd: h, market: m, now } = w, out = [], milk = Math.max(...h.cows.map(c => c.milk));
    if (milk > 4 && !crowd('barn:milk')) out.push(task(5 + milk * .25, 'milking', step('barn', 'milk', 34, { act: 'milk' }), step('store', 'buyer', 4, { act: 'toShop' })));
    if (Math.min(...h.cows.map(c => c.full)) < (now.hour > 14.5 ? .8 : .5)) out.push(task(6 - crowd('barn:feed') * 3, 'feeding the cows', step('barn', 'feed', 16, { act: 'feed' })));
    if (h.eggs >= 5 || h.henFull < .4) out.push(task(5.2 - crowd('coop') * 5, 'feeding the hens and collecting eggs', step('coop', 'feed', 6), step('coop', 'eggs', 8, { act: 'hens' }), step('store', 'buyer', 4, { act: 'toShop' })));
    if (h.dung > 40) out.push(task(4.4 - crowd('compost') * 2, 'mucking out', step('barn', 'feed', 18, { act: 'muck', pose: 'fork' }), step('compost', 'work', 8, { act: 'tip', pose: 'fork' })));
    if (w.land.grass.pasture > .62 && h.hay < 1000 && now.season < 3) out.push(task(3.6 - crowd('pasture') * .8, 'making hay', step('pasture', 'mow', 70, { act: 'mow' })));
    out.push(task(1.6 - crowd('pasture') * .5, 'checking the animals', step('pasture', 'feed', 26, { pose: 'stand' }))); return out;
  },
  fisher(w, p, crowd) {
    const out = [], x = w.wild; if (x.fish > 72 && (w.now.hour < 10.5 || w.now.hour > 15) && has(w.market, 'store', 'fish') < 6) out.push(task(5.6, 'fishing', step('pier', 'fish', 120, { act: 'fish' }), step('store', 'buyer', 5, { act: 'toShop' })));
    if (x.litter > .08) out.push(task(3 + x.litter * 6, 'clearing the banks', step(w.dice.pick(['pier', 'bridge', 'torii', 'mill']), 'any', 40, { act: 'litter', pose: 'pick' })));
    if (x.debris > .35) out.push(task(5, 'raking the mill race', step('mill', 'work', 30, { act: 'rack' })));
    out.push(task(1.5, 'counting fish', step('bridge', 'look', 24)), task(1.4, 'mending nets', step('pier', 'fish', 40, { pose: 'floor' }))); return out;
  },
  forest(w, p, crowd) {
    const { land, market: m, now } = w, out = [], cold = now.season === 3 || now.yearDay > 21, cords = has(m, 'woodyard', 'wood');
    const needy = w.homes.filter(h => has(m, h.id, 'wood') < 9); if (cords > 30 && needy.length && (cold || now.season === 0)) { const h = needy[(p.age + now.day) % needy.length]; out.push(task(6, 'bringing firewood round', step('woodyard', 'load', 8, { act: 'logs' }), step(h.place, 'door', 6, { act: 'stack', arg: h.id }))); }
    if (Math.max(...land.coppice) >= 14 && (now.season === 3 || cords < 60)) out.push(task(5.4, 'cutting coppice', step('woodyard', 'work', 90, { act: 'cut' })));
    if (cords > 34 && has(m, 'workshop', 'wood') < 420) out.push(task(4.4, 'hauling timber to the workshop', step('woodyard', 'load', 8, { act: 'logs' }), step('workshop', 'buyer', 6, { act: 'stack' })));
    if (land.leaves > 28) out.push(task(4.2 + land.leaves / 120, 'raking leaves for compost', step('woodyard', 'any', 34, { act: 'leaves', pose: 'sweep' }), step('compost', 'work', 6, { act: 'tip', pose: 'fork' })));
    out.push(task(2, 'thinning the slope', step('woodyard', 'work', 70, { act: 'thin' }))); return out;
  },
  carpenter(w, p) {
    const out = [], m = w.market, worst = Object.keys(w.build).reduce((a, b) => w.build[a] < w.build[b] ? a : b);
    if (w.build[worst] < .82 && has(m, 'workshop', 'wood') > 10) out.push(task(5 + (1 - w.build[worst]) * 6, `repairing ${sites[worst].name.toLowerCase()}`, step('workshop', 'work', 10, { act: 'logs', arg: 'workshop', kg: 12 }), step(worst, 'door', 110, { act: 'mend', pose: 'hammer' })));
    out.push(task(3, 'joinery', step('workshop', 'work', 90, { act: 'joinery', pose: 'saw' }))); return out;
  },
  smith(w, p) {
    const out = [], k = w.works, m = w.market; if (k.worn.lines > .28) out.push(task(5 + k.worn.lines * 4, 'mending the power line', step('tower', 'check', 60, { act: 'wires', pose: 'reach' }))); if (k.worn.hydro > .4) out.push(task(5.2, 'servicing the turbine', step('hydro', 'work', 60, { act: 'turbine', pose: 'reach' }))); if (!k.plant.running) out.push(task(5.8, 'getting the turbine going again', ...revive(w)));
    if (w.toolkit < .72) out.push(task(5.6, 'sharpening tools', step('workshop', 'work', 45, { act: 'sharpen', pose: 'hammer' }))); out.push(task(has(m, 'workshop', 'tools') < 9 ? 3.6 : 1.4, 'at the forge', step('workshop', 'work', 80, { act: 'smith', pose: 'hammer' })), task(1.6, 'checking the mast', step('tower', 'check', 20))); return out;
  },
  miller(w, p) {
    const out = [], k = w.works, m = w.market, q = k.plant, shovel = step('intake', 'silt', 60, { act: 'desilt', pose: 'fork' });
    if (!q.running) out.push(task(8, 'getting the turbine going again', ...revive(w)));
    if (w.wild.debris > .24) out.push(task(5 + w.wild.debris * 3.4, 'raking the rack at the weir', step('intake', 'rack', 40, { act: 'rack', pose: 'hoe' }))); if (q.fine > .22) out.push(task(5 + q.fine * 3.4, 'clearing leaves from the forebay', step('forebay', 'rack', 24, { act: 'leafrack', pose: 'hoe' })));
    if (q.silt > .5) out.push(task(4.6 + q.silt, 'shovelling sand out of the basin', shovel)); if (k.worn.hydro > .3) out.push(task(5.2, 'servicing the turbine', step('hydro', 'work', 50, { act: 'turbine', pose: 'reach' })));
    const need = has(m, 'store', 'rice') < 70; if (need && has(m, 'mill', 'paddy') > 12) out.push(task(5.4, 'milling rice', step('mill', 'work', 50, { act: 'mill' }), step('store', 'stock', 6, { act: 'shelve' }))); else if (need && has(m, 'kura', 'paddy') > 10) out.push(task(5.4, 'fetching rice to mill', step('kura', 'load', 8, { act: 'millLoad' }), step('mill', 'work', 6, { act: 'millIn' })));
    out.push(task(2.5, 'reading the meters at the power station', step('hydro', 'meter', 22, { pose: 'reach' }), step('hydro', 'work', 16, { pose: 'stand' })), task(1.6, 'walking the canal', step('forebay', 'gate', 8, { pose: 'reach' }), step('intake', 'look', 14, { pose: 'stand' })), task(1.5 + k.cover * 6, k.cover > .3 ? 'sweeping snow off the solar panels' : 'dusting the solar panels', step(w.dice.pick(['hall', 'school', 'clinic']), 'door', 24, { act: 'panels', pose: 'sweep' }))); return out;
  },
  shop(w, p, crowd) {
    const m = w.market, out = [], h = w.now.hour, stalls = w.now.rest && h > 8.4 && h < 12.6;
    if (p.wheels || !w.people.some(q => q.job === 'shop' && q !== p && q.plan?.label === 'minding the shop')) out.push(task(5.6 - crowd('store:keeper') * 6, 'minding the shop', step('store', 'keeper', 60)));
    if (!p.wheels) for (const g of ['veg', 'fruit', 'soy']) { const short = GOODS[g].target * .8 - has(m, 'store', g); if (short > 4 && has(m, 'kura', g) > 3) out.push(task(4.6 + short / GOODS[g].target * 2, `fetching ${GOODS[g].name} from the storehouse`, step('kura', 'load', 8, { act: 'fetch', good: g, kg: Math.min(34, short) }), step('store', 'stock', 8, { act: 'shelve' }))); }
    out.push(task(2.6, 'filling shelves', step('store', 'stock', 26)), task(1.5, 'post and parcels', step('store', 'keeper', 24))); return out;
  },
  cook(w, p, crowd) {
    const m = w.market, h = w.now.hour, out = []; if (has(m, 'hall', 'veg') < 5 || has(m, 'hall', 'rice') < 3.4) if (has(m, 'store', 'rice') > 2) out.push(task(6.4 - crowd('store:buyer') * .4, 'shopping for the hall', step('store', 'buyer', 8, { act: 'larder' }), step('hall', 'cook', 5, { act: 'unpack' })));
    if (h < 13 && w.meals < 30) out.push(task(6, 'cooking lunch', step('hall', 'cook', 45, { act: 'cook' }))); out.push(task(2.4, h < 14 ? 'serving at the hall' : 'washing up', step('hall', 'cook', 24))); return out;
  },
  doctor(w, p) { const bed = w.people.find(q => q !== p && q.sick > .72 && q.inside && q.at && w.homeOf(q).place === q.at); return [...(bed ? [task(6.4, `visiting ${bed.name.split(' ')[0]} at home`, step(w.homeOf(bed).place, 'door', 24, { act: 'visit', who: bed.id, pose: 'stand' }))] : []), task(5, 'seeing patients', step('clinic', 'doctor', 50, { act: 'care' }))]; },
  nurse(w, p) { return [task(5, 'at the dispensary', step('clinic', 'nurse', 50, { act: 'care' }))]; },
  teacher(w, p) { return w.now.hour < 15.1 ? [task(6.6, 'teaching', step('school', 'teacher', 45, { act: 'teach' }))] : [task(3, 'watching the playground', step('playground', 'watch', 30))]; },
  driver(w, p) { const h = w.now.hour, trip = h > 6.9 && h < 8 ? 1 : h > 15.3 && h < 16.6 ? 2 : 0; if (trip && w.bus.at === 'home' && w.bus.trip !== w.now.day * 2 + trip) return [task(9, 'driving to town', step('busstop', 'wait', 10, { act: 'board' }))]; return [task(2.6, 'washing the bus', step('busstop', 'wait', 40, { pose: 'reach' })), task(2.4, 'carrying parcels', step('store', 'buyer', 8), step('kura', 'load', 6)), task(1.8, 'checking the fire engine', step('firehouse', 'crew', 30))]; },
  waste(w, p, crowd) {
    const k = w.works, out = [], round = (n) => { const homes = w.homes.map(h => h.place), i = (w.now.day * 3 + n) % homes.length; return [homes[i], homes[(i + 3) % homes.length]]; };
    if (k.bins.food > 9) out.push(task(5.2, 'collecting kitchen scraps', round(0).map(id => step(id, 'door', 4, { act: 'scraps', pose: 'pick' })), step('compost', 'work', 10, { act: 'tip', pose: 'fork' })));
    if (k.bins.dry > 12) out.push(task(4.8, 'collecting for recycling', step(round(1)[0], 'door', 5, { act: 'papers', pose: 'pick' }), step('recycling', 'drop', 14, { act: 'sort' })));
    if (w.land.compost.turned < .6) out.push(task(4.6 - crowd('compost'), 'turning the compost', step('compost', 'work', 40, { act: 'turn' }))); if (w.wild.litter > .15) out.push(task(4, 'picking up litter', step('plaza', 'chat', 20, { act: 'litter', pose: 'pick' }))); out.push(task(1.6, 'sorting at the station', step('recycling', 'drop', 40))); return out;
  },
  water(w, p) {
    const k = w.works, out = [], f = Object.values(w.land.fields).filter(f => f.kind === 'paddy'), want = f.some(f => (f.stage === 'ploughed' || f.stage === 'flooding' || f.stage === 'flooded') || (f.stage === 'growing' && f.grow < .84)) ? 1 : 0;
    if (k.filter > .3) out.push(task(5 + k.filter * 3, 'raking the sand filter', step('tank', 'check', 50, { act: 'filter', pose: 'hoe' }))); if (want !== k.sluice) out.push(task(6, want ? 'opening the sluice' : 'closing the sluice', step('pond', 'sluice', 10, { act: 'sluice', arg: want })));
    if (w.land.reeds > .92 && w.now.season > 1) out.push(task(3.6, 'cutting reeds', step('reedbed', 'work', 60, { act: 'reeds' }))); out.push(task(2.4, 'testing the water', step(w.dice.pick(['tapE', 'tapW', 'reedbed', 'tank']), 'any', 16, { pose: 'reach' })), task(1.8, 'walking the channel', step('pond', 'look', 20))); return out;
  },
  hall(w, p) { return [task(3, 'village paperwork', step('hall', 'table', 50)), task(4 - w.swept * 4, 'sweeping the square', step('plaza', 'chat', 34, { act: 'sweep', pose: 'sweep' })), task(2, 'looking in on people', step('hall', 'veranda', 30)), task(1.8, 'checking the hoses', step('firehouse', 'crew', 24))]; },
  elder(w, p) { const dry = w.climate.rain < .3 && w.climate.temperature > 4; return [task(dry ? 3.6 : 0, 'in the garden', step(w.homeOf(p).place, 'garden', 50, { act: 'grow' })), ...(p.id === 'genzohara' ? [task(w.now.hour < 9.5 ? 5 : 1, 'sweeping the pagoda steps', step('temple', 'pray', 40, { act: 'sweep', pose: 'sweep' }))] : []), ...(p.wheels ? [] : [task(2.4, 'telling the children how it was', step('school', 'teacher', 40, { act: 'teach', pose: 'stand' }))]), task(2.8, 'tea on the veranda', step('hall', 'veranda', 50))]; },
  pupil(w, p) { return [task(7, 'at school', step('school', 'desk', 45, { act: 'learn' }))]; },
  student(w, p) { return w.bus.at === 'home' && w.now.hour < 8.2 ? [task(8, 'waiting for the bus', step('busstop', 'wait', 40, { act: 'ride' }))] : [task(1, 'homework', step(w.homeOf(p).place, 'hearth', 50))]; },
};
ACTS.ride = { each() {} };
