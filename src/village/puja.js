// What happens at the Shiva temple. The keeper wakes the god before sunrise with water carried up from the river, lamp,
// flowers and incense; people come by before work, wash, ring, pray, walk round once and leave a small light; at dusk there
// is aarti, and singing after it. Everything used here comes from somewhere: marigolds from the keepers' garden, oil and
// incense from the store, water from the river, and the rice people leave goes on to whoever has least.
import { clamp } from './random.js';
import { DIET, GOODS, has, put, take } from './market.js';
import { warm, spare, amount, listed } from './barter.js';
import { places } from './spots.js';
import { sites, shrine, toWorld } from './plan.js';

const step = (at, tag, min, more = {}) => ({ at, tag, min, ...more });
const task = (score, label, ...steps) => ({ score, label, steps: steps.flat() });
const first = p => p.name.split(' ')[0];
/** Little lamps the stand has room for, and the hours of the evening service: when it begins, and when the singing ends. */
export const RACK = 30, TRICKLE = .15, AARTI = [18.1, 18.75], SONGS = 19.7;
export const newTemple = () => ({ woken: -1, held: -1, lamp: .3, water: .3, flowers: .35, incense: 0, rack: 4, clean: .8, rung: 0, last: null, aarti: false, singing: 0, came: 0, today: 0, afloat: [], doors: {}, given: 0 });

// ── Who comes ────────────────────────────────────────────────────────────────
/** Nobody has to. Some have prayed all their lives, some like the quiet, and some keep other prayers and only come for the songs. */
export const faith = p => p.home === 'adhikari' ? 1 : p.home === 'okafor' || p.id === 'leilahaddad' ? 0 : p.likes.includes('pray') ? .8 : p.age > 60 ? .5 : ((p.n * 37) % 10) / 10 * .45;
/** Who serves today: the priest, or somebody of the family when he is ill or away. */
export function keeper(w) { const able = q => q && !q.away && q.sick < .5; const own = w.people.find(q => q.job === 'priest'); return able(own) ? own : w.people.find(q => q.home === 'adhikari' && q !== own && q.age > 20 && able(q)) ?? null; }
const serving = w => { const q = keeper(w); return q?.doing && q.at === 'mandir' ? q : null; };
/** Is the river fit to stand in? Not when rain has brought it up, and not under lightning. */
export const calmWater = w => w.climate.rain < .5 && w.climate.storm < .4 && w.climate.snowfall < .1 && (w.climate.high ?? 0) < .30;
/** Who goes in: the devout from the first mild mornings to the first frost, everybody else once it is warm. Steps under water are nothing for a stick or wheels. */
export const bathes = (w, p, much = 0) => !p.wheels && !p.cane && p.age > 6 && p.age < 82 && p.sick < .2 && p.health > .5 && p.bathed !== w.now.day && calmWater(w) && w.climate.temperature > (faith(p) > .6 ? 5 : 11) - much;
/** The river at the temple steps: under three times, or splashing about where it is shallow. */
export const dip = (p, min = 15) => p.age < 13 ? step('ghat', 'splash', min + 6, { act: 'splash', pose: 'splash' }) : step('ghat', 'bathe', min, { act: 'dubki', pose: 'dubki' });
/** What someone asks for, or gives thanks for. Conversations pick this up later. */
export function prayer(w, p) {
  const ill = w.people.find(q => q !== p && q.sick > .35 && (q.home === p.home || (w.bonds[[p.id, q.id].sort().join('+')] ?? 0) > .6)), f = Object.values(w.land.fields);
  if (ill) return { for: 'health', who: ill.id }; if (w.fire && !w.fire.drill) return { for: 'safety' }; if (p.sick > .2) return { for: 'health', who: p.id }; if (w.worry?.[p.home] > 1) return { for: 'debt' };
  if (['rice', 'veg'].includes(p.job)) return { for: f.some(x => x.crop && x.moist < .35) && w.climate.rain < .1 ? 'rain' : f.some(x => x.stage === 'ripe') ? 'dry weather' : 'the harvest' }; if (p.job === 'fisher') return { for: 'the river' }; if (['pupil', 'student'].includes(p.job)) return { for: 'school' }; return { for: p.mood > .72 ? 'thanks' : p.needs.company < .35 ? 'company' : ['a quiet day', 'thanks', 'the children', 'the harvest'][(p.n + w.now.day) % 4] };
}

/** The corners of the gallery, clockwise with the god on the right, `turns` times round. */
export function rounds(turns) { const r = 2.22, out = []; for (let i = 0; i < turns; i++) for (const [x, z] of [[-r, r], [-r, -r], [r, -r], [r, r]]) out.push(toWorld(sites.mandir, x, z)); return out; }

// ── What is done there ───────────────────────────────────────────────────────
const oil = (w, kg) => take(w.market, 'mandir', 'goods', kg) >= kg * .5;
/** Somebody rings: the simulation counts, the view swings the bell and makes the sound. */
export function ring(w, by, bell = 'big') { const k = w.mandir; k.rung++; k.last = { t: w.t, by, bell }; }
export function lightLamp(w, by, n = 1) { const k = w.mandir; if (k.rack >= RACK || !oil(w, .008 * n)) return false; k.rack = Math.min(RACK, k.rack + n); k.lit = { t: w.t, by }; return true; }
/** Jal: the pot over the stone is full again. It never runs dry (`tickTemple`), but a fuller one drips faster. */
export function offerJal(w, by) { const k = w.mandir; k.water = 1; k.jal = { t: w.t, by, n: (k.jal?.n ?? 0) + 1 }; return true; }
/** Something laid before the god: flowers show there, food goes to the kitchen pot. */
export function offer(w, good, kg) { const k = w.mandir; if (GOODS[good]) put(w.market, 'mandir', good, kg); if (good === 'flower' || good === 'petals') k.flowers = clamp(k.flowers + kg * 1.6); k.given += kg; }
export const PUJA = {
  /** A plate to take along: marigolds if the house has any, a handful of rice or fruit, a wick. */
  thali: { done(w, p) { const m = w.market, f = take(m, p.home, 'flower', .1), food = has(m, p.home, 'fruit') > DIET.fruit * 6 ? 'fruit' : 'rice', plenty = has(m, p.home, food) > DIET[food] * 4, kg = plenty ? take(m, p.home, food, .14) : 0; p.carry = { good: f > .02 ? 'flower' : food, kg: f > .02 ? f : kg, kind: 'thali', own: true, also: f > .02 && kg ? { good: food, kg } : null }; } },
  purify: { done(w, p) { p.needs.clean = clamp(p.needs.clean + .06); p.needs.water = clamp(p.needs.water + .12); } },
  // Dubki: wading in at the steps, three times right under, and then both hands full of water held up to the light and let go.
  dubki: {
    each(w, p) { p.needs.clean = clamp(p.needs.clean + .07); p.needs.fun = clamp(p.needs.fun + .012); p.dipped = w.t; return !calmWater(w); },
    done(w, p) { const k = w.mandir; p.bathed = w.now.day; p.dipped = w.t; p.needs.clean = 1; p.needs.rest = clamp(p.needs.rest + .02); p.mood = clamp(p.mood + .012); k.bathed = (k.bathed ?? 0) + 1; if (w.climate.temperature < 9) w.note(p, 'The river was so cold this morning that I came up praying aloud.'); },
  },
  splash: { each(w, p) { p.needs.fun = clamp(p.needs.fun + .014); p.needs.clean = clamp(p.needs.clean + .04); p.dipped = w.t; return !calmWater(w); }, done(w, p) { p.bathed = w.now.day; } },
  ring: { done(w, p) { ring(w, p.id); p.needs.fun = clamp(p.needs.fun + .02); } },
  worship: { done(w, p) {
    const k = w.mandir, c = p.carry, q = serving(w); if (c?.kind === 'thali') { offer(w, c.good, c.kg); if (c.also) offer(w, c.also.good, c.also.kg); p.carry = null; } p.prayed = w.now.day; p.prayer = { ...prayer(w, p), t: w.t }; k.came++; k.today++;
    if (q && q !== p) { p.tika = w.t; warm(w, p.id, q.id, .008); } p.needs.fun = clamp(p.needs.fun + .10); p.mood = clamp(p.mood + .012); p.needs.rest = clamp(p.needs.rest + .01);
  } },
  /** Water poured into the copper pot over the stone. It takes the rest of the day to go through, a drop at a time. */
  jal: { done(w, p) { offerJal(w, p.id); p.needs.fun = clamp(p.needs.fun + .03); p.mood = clamp(p.mood + .004); } },
  light: { done(w, p) { if (lightLamp(w, p.id)) { p.needs.fun = clamp(p.needs.fun + .03); p.lamp = w.t; } } },
  /** Standing before the door while the lamps are swung. It begins when the keeper begins, not when one arrives. */
  attend: {
    each(w, p) { const k = w.mandir, h = w.now.hour; p.pose = k.aarti ? (p.n + Math.floor(w.t / 7)) % 3 ? 'clapping' : 'pray' : 'stand'; p.needs.company = clamp(p.needs.company + .006); if (k.aarti) { p.needs.fun = clamp(p.needs.fun + .008); p.heard = w.now.day; } return p.heard === w.now.day ? !k.aarti : h > 19.2 || k.held === w.now.day; },
    done(w, p) { if (p.heard !== w.now.day) return; const k = w.mandir, m = w.market; p.tika = w.t; p.prayed = w.now.day; k.came++; k.today++; for (const g of ['fruit', 'milk']) { const got = take(m, 'mandir', g, .05); if (got > .01) { p.needs.food = clamp(p.needs.food + got * GOODS[g].food / 2000); m.homegrown += got * GOODS[g].food; m.fed += got * GOODS[g].food; m.eaten[g] = (m.eaten[g] ?? 0) + got; } } },
  },
  sing: { each(w, p) { const k = w.mandir; k.singing = w.t; p.needs.company = clamp(p.needs.company + .008); p.needs.fun = clamp(p.needs.fun + .006); return w.now.hour > SONGS + (w.festival?.kind === 'shiva' ? 3 : 0) || w.now.hour < 16; } },
  float: { done(w, p) { if (floatLamp(w, p.id)) p.needs.fun = clamp(p.needs.fun + .06); } },
  // The keeper's part.
  brush: { each(w) { w.mandir.clean = clamp(w.mandir.clean + .07); } },
  draw: { done(w, p) { p.carry = { good: 'water', kg: 6, kind: 'gagri' }; } },
  bathe: { done(w, p) {
    const k = w.mandir, m = w.market; if (p.carry?.good === 'water') { p.carry = null; offerJal(w, p.id); } if (oil(w, .04)) { k.lamp = 1; k.incense = 1; } const f = take(m, 'adhikari', 'flower', .35) + take(m, 'mandir', 'flower', .1); if (f > .02) k.flowers = clamp(k.flowers * .3 + f * 2.2);
    if (k.woken !== w.now.day) { k.woken = w.now.day; k.today = 0; } ring(w, p.id, 'hand');
  } },
  /** Red powder, rice and curd on the forehead of whoever comes, over the sill of the door. */
  bless: { each(w, p) { p.needs.company = clamp(p.needs.company + .004); if (w.mandir.lamp < .25 && oil(w, .03)) w.mandir.lamp = 1; return w.now.hour > 9.7 && w.now.hour < 17; } },
  trim: { each(w) { const k = w.mandir; if (k.lamp < .9 && oil(w, .03)) k.lamp = 1; if (k.rack < 9 && oil(w, .008)) k.rack++; }, done(w) { w.mandir.trimmed = w.now.day; } },
  /** Nobody starts before the hour: there may still be somebody coming up the path. */
  await: { each(w, p) { p.needs.company = clamp(p.needs.company + .003); return w.now.hour >= AARTI[0] || w.now.hour < 12; } },
  aarti: {
    each(w, p) { const k = w.mandir; if (!k.aarti) { k.aarti = true; k.since = w.t; if (oil(w, .06)) k.lamp = 1; k.incense = 1; } ring(w, p.id, 'hand'); return w.t - k.since > (AARTI[1] - AARTI[0]) * 60; },
    done(w, p) { const k = w.mandir; k.aarti = false; k.held = w.now.day; k.incense = 1; floatLamp(w, p.id); for (const q of w.people) if (q !== p && q.doing && q.at === 'mandir') warm(w, p.id, q.id, .004); },
  },
  supplies: { done(w, p) { const kg = take(w.market, 'store', 'goods', 1.6); if (kg > .05) p.carry = { good: 'goods', kg, kind: 'bag' }; } },
  shelveOil: { done(w, p) { if (p.carry?.good === 'goods') { put(w.market, 'mandir', 'goods', p.carry.kg); p.carry = null; } } },
  read: { each(w, p) { p.needs.fun = clamp(p.needs.fun + .003); p.needs.rest = clamp(p.needs.rest + .0008); } },
  // Tihar: a row of lamps by the door, and children who sing for something sweet.
  doorLamps: { done(w, p) { if (take(w.market, p.home, 'goods', .06) > .02) { w.mandir.doors[p.home] = w.t; p.needs.fun = clamp(p.needs.fun + .06); } } },
  deusi: { done(w, p, s) {
    const home = w.homes.find(h => h.id === s.arg), m = w.market, there = w.people.filter(q => home.members.includes(q.id) && !q.away && q.inside && q.at === home.place); if (!there.length) return; const treat = has(m, home.id, 'fruit') > .3 ? 'fruit' : 'rice', kg = take(m, home.id, treat, .12); (w.mandir.sung ??= {})[home.id] = w.now.day;
    p.needs.food = clamp(p.needs.food + kg * GOODS[treat].food / 1500); p.needs.fun = clamp(p.needs.fun + .12); p.needs.company = clamp(p.needs.company + .08); for (const q of there) { warm(w, p.id, q.id, .02); q.mood = clamp(q.mood + .01); } w.note(p, `Sang at the ${home.name}s’ door and got ${kg > .02 ? amount(treat, kg) : 'a pat on the head'}.`);
  } },
};
/** A lamp in a leaf, put on the water. The river takes it from there. */
export function floatLamp(w, by) { const k = w.mandir; if (k.afloat.length >= 48) k.afloat.shift(); k.afloat.push({ t: w.t, by, n: (k.boats = (k.boats ?? 0) + 1) }); return true; }

// ── The keeper's day ─────────────────────────────────────────────────────────
export function service(w, p) {
  const k = w.mandir, h = w.now.hour, m = w.market, day = w.now.day, out = [], home = w.homeOf(p).place, wet = w.climate.rain > .6;
  if (k.woken !== day && h < 10.5) out.push(task(9.5, 'waking the temple', wet || k.clean > .97 ? [] : step('mandir', 'sweep', 7, { act: 'brush', pose: 'sweep' }), step('ghat', 'draw', 2, { act: 'draw' }), step('mandir', 'altar', 11, { act: 'bathe', pose: 'pour' })));
  if (k.woken === day && h < 9.6) out.push(task(h < 6.6 || h > 7.6 ? 7.6 : 5.2, 'giving tika to whoever comes', step('mandir', 'bless', 42, { act: 'bless' })));
  if (h > 16.7 && h < 17.6 && k.trimmed !== day) out.push(task(11, 'filling the evening lamps', h > 17.3 ? [] : step('mandir', 'sweep', 5, { act: 'brush', pose: 'sweep' }), step('diyo', 'lamp', 12, { act: 'trim', pose: 'offer' }), step('mandir', 'bless', 40, { act: 'await' })));
  if (h >= 17.6 && h < 19.1 && k.held !== day) out.push(task(14, 'holding the evening aarti', h < AARTI[0] - .1 ? step('mandir', 'bless', 40, { act: 'await' }) : [], step('mandir', 'altar', 45, { act: 'aarti', pose: 'aarti' }), step('pati', 'sing', 50, { act: 'sing', pose: 'jhyali' })));
  if (has(m, 'mandir', 'goods') < .5 && h > 9 && h < 17 && has(m, 'store', 'goods') > 3) out.push(task(6.4, 'fetching oil and incense', step('store', 'buyer', 8, { act: 'supplies' }), step('mandir', 'altar', 4, { act: 'shelveOil' })));
  if (h > 9 && h < 17) { out.push(task(2.8, 'reading in the rest shelter', step('pati', 'sing', 45, { act: 'read', pose: 'read' }))); if (k.clean < .7 && !wet) out.push(task(4.2, 'sweeping the temple court', step('mandir', 'sweep', 22, { act: 'brush', pose: 'sweep' })));
    if (p.job === 'priest') out.push(task(2, 'at the shrine', step('torii', 'pray', 16)), task(1.8, 'sweeping the pagoda steps', step('temple', 'pray', 24, { act: 'sweep', pose: 'sweep' })), task(2.4, 'in the garden', step(home, 'garden', 40, { act: 'grow' }))); }
  return out;
}

// ── Everybody else ───────────────────────────────────────────────────────────
const MORNING = 'morning prayers at the temple', EVENING = 'evening aarti at the temple', SINGING = 'singing in the rest shelter', RIVER = 'bathing in the river', STEPS = 'sitting on the temple steps';
/** What draws people here now. `now` holds what the caller has already worked out: h, bad, shift, off, child, H, front, alone. */
export function worship(w, p, { h, bad, shift, off, child, H, front, alone, sells, wish }) {
  const k = w.mandir, day = w.now.day, f = faith(p), out = [], busy = shift && !off, wet = w.climate.rain > .3 || w.climate.storm > .4, near = p.wheels || p.cane, like = p.likes.includes('talk') ? 1.3 : .9, serves = keeper(w) === p;
  if (serves) return out; const plate = step(H, front, 2, { act: 'thali' }), bell = step('ghanta', 'bell', 1, { act: 'ring', pose: 'ring' }), pour = step('mandir', 'jal', 3, { act: 'jal', spare: true }), sits = step('pethi', 'sit', 14, { need: { company: .006, fun: .003, rest: .0012 } });
  // Before the day's work. The devout every morning, others now and then, or when there is something to ask for.
  if (h > (child ? 6.8 : 5.2) && h < 9.6 && p.prayed !== day && f > .1 && !(child && !p.likes.includes('pray') && p.home !== 'adhikari')) {
    const turn = (day + p.n) % (f > .6 ? 1 : f > .35 ? 2 : 6) === 0, asks = prayer(w, p), need = ['health', 'rain', 'debt', 'safety'].includes(asks.for) ? 1.1 : 0; if ((turn || need) && !sells) out.push(wish(2.5 + f * 4 + need + (w.now.rest ? .6 : 0) - (busy ? 1.6 : 0), MORNING, 'worship', plate, wet || near ? [] : bathes(w, p) && (f > .6 || (day + p.n) % 2) ? dip(p) : step('hiti', 'drink', 1, { act: 'purify', pose: 'wash' }), bell,
      near ? step('mandir', 'aarti', 4, { act: 'worship', pose: 'pray' }) : [step('mandir', 'pray', 4, { act: 'worship', pose: 'pray' }), f > .6 || (day + p.n) % 2 ? pour : [], step('mandir', 'round', 1, { loop: f > .7 ? 3 : 1, pose: 'pray' })], step('diyo', 'lamp', 2, { act: 'light', pose: 'offer' }), wet || near || busy ? [] : sits));
  }
  // On a hot afternoon the same steps are simply the coolest place in the valley.
  if (h > 11.5 && h < 17.4 && w.climate.temperature > 23.5 && bathes(w, p)) out.push(wish(1.5 + (w.climate.temperature - 23) * .22 + (1 - p.needs.fun) * 2.4 + (child ? .9 : 0) + (w.now.rest ? .6 : 0) - (busy ? 1.6 : 0) + (p.n % 5) * .12, RIVER, 'play', dip(p, 18), sits));
  if (k.held !== day && h > 17.25 && h < 18.35 && (f > 0 || (day + p.n) % 3 === 0)) out.push(wish(2.7 + f * 4.4 + alone * 1.6 + (w.now.rest ? .7 : 0) - (busy ? .6 : 0) - (child ? .8 : 0), EVENING, 'worship', h < 18 ? bell : [], step('mandir', 'aarti', 80, { act: 'attend', pose: 'stand' }),
    f > .3 && !near ? step('diyo', 'lamp', 2, { act: 'light', pose: 'offer' }) : [], w.dice.chance(.6) && !near ? step('pati', 'sing', 45, { act: 'sing', pose: p.id === 'bishaladhikari' ? 'madal' : 'singing' }) : wet ? [] : { ...sits, min: 34 }));
  if (k.held === day && h > 18.6 && h < SONGS - .2 && w.t - k.singing < 12) out.push(wish(2.1 + alone * 3.4 * like + (f > 0 ? .4 : .2), SINGING, 'social', dicey(w, p) ? step('pati', 'sing', 40, { act: 'sing', pose: p.id === 'bishaladhikari' ? 'madal' : 'singing' }) : step('pati', 'listen', 34, { need: { company: .007, fun: .006 } })));
  // Its steps are the best bench in the valley: warm stone, and everybody passes.
  if (!wet && !child && !near && h > 7 && h < 19.5 && w.climate.temperature > 7) out.push(wish(.9 + alone * 4.2 * like + (h > 15.5 ? .5 : 0) - (busy ? 1.6 : 0), STEPS, 'social', step('pethi', 'sit', 30, { need: { company: .007, fun: .003, rest: .001 } })));
  return out;
}
const dicey = (w, p) => (p.n + w.now.day) % 3 > 0;

/** Two feasts of the keepers' own, that the whole valley has come to share. */
export function feast(w, p, f, { bad, child, H, front, wish }) {
  const k = w.mandir, near = p.wheels || p.cane, foul = bad > .6; if (foul && f.kind !== 'tihar') return null;
  if (f.kind === 'shiva') return keeper(w) === p ? wish(9, f.name, 'worship', step('mandir', 'altar', 12, { act: 'bathe', pose: 'pour' }), step('pati', 'sing', 60, { act: 'sing', pose: 'jhyali' })) : wish(f.pull + faith(p) * 1.6 - (child ? 1 : 0), f.name, 'worship', bathes(w, p, 4) ? dip(p, 12) : [], step('ghanta', 'bell', 1, { act: 'ring', pose: 'ring' }), step('mandir', near ? 'aarti' : 'pray', 4, { act: 'worship', pose: 'pray' }), near ? [] : step('mandir', 'jal', 3, { act: 'jal', spare: true }), step('diyo', 'lamp', 2, { act: 'light', pose: 'offer' }), dicey(w, p) && !near ? step('pati', 'sing', 60, { act: 'sing', pose: p.id === 'bishaladhikari' ? 'madal' : 'singing' }) : step('pethi', 'sit', 50, { need: { company: .006, fun: .006 } }));
  if (child && p.age > 5) { if (foul) return null; const doors = w.homes.filter(o => o.id !== p.home && !o.far && k.sung?.[o.id] !== w.now.day && o.place !== 'store' && w.people.some(q => q.home === o.id && q.inside && q.at === o.place)).map(o => ({ o, d: Math.hypot(places()[o.place].gate.x - p.x, places()[o.place].gate.z - p.z) })).sort((a, b) => a.d - b.d).slice(0, 3); return doors.length ? wish(f.pull + 1.4, 'singing deusi from door to door', 'play', ...doors.map(({ o }) => step(o.place, 'door', 4, { act: 'deusi', arg: o.id, pose: 'clapping' }))) : null; }
  if (w.t - (k.doors[p.home] ?? -9999) > 600 && !w.people.some(q => q !== p && q.home === p.home && q.plan?.label === 'setting lamps by the door')) return wish(f.pull + 1.2, 'setting lamps by the door', 'errand', step(H, bad > .4 ? 'door' : front, 6, { act: 'doorLamps', pose: 'offer' }));          // under the eaves, if it snows
  if (foul) return null;
  return wish(f.pull - 1.4 + faith(p), f.name, 'worship', near ? step('diyo', 'lamp', 2, { act: 'light', pose: 'offer' }) : step('ghat', 'float', 3, { act: 'float', pose: 'scoop' }), step('pethi', 'sit', 30, { need: { company: .006, fun: .006 } }));
}

// ── Time ─────────────────────────────────────────────────────────────────────
/** Every minute: oil burns, water dries on the stone, flowers fade. */
export function tickTemple(w) {
  const k = w.mandir, { climate: c } = w; k.lamp = clamp(k.lamp - 1 / 560); k.water = Math.max(TRICKLE, k.water - 1 / 420); k.flowers = clamp(k.flowers - 1 / 1500); k.incense = clamp(k.incense - 1 / 55); k.clean = clamp(k.clean - .00035 - c.wind * .0006);
  if (k.rack > 0 && w.t - (k.lit?.t ?? -99) > 25 && w.dice.chance(k.rack / 95 * (1 + c.wind * .6 + c.storm * 4))) k.rack--; while (k.afloat.length && w.t - k.afloat[0].t > 160) k.afloat.shift(); if (k.aarti && !serving(w)) k.aarti = false;
}
/** Overnight: what was left before the god and not shared goes to the house that has least, and nobody says from where. */
export function alms(w) {
  const m = w.market, s = m.stock.mandir ??= {}, days = h => Math.min(...['rice', 'veg'].map(g => has(m, h.id, g) / (DIET[g] * h.members.length))), poor = [...w.homes].sort((a, b) => days(a) - days(b))[0], gave = {}; for (const g of ['rice', 'fruit', 'milk']) if (s[g] > (g === 'rice' ? .25 : .1)) { gave[g] = take(m, 'mandir', g, 1e9); put(m, poor.id, g, gave[g]); }
  if (Object.keys(gave).length) { const q = w.people.find(p => p.home === poor.id && p.age > 16); w.mandir.alms = { to: poor.id, gave, day: w.now.day }; if (q) w.note(q, `Found ${listed(gave)} on the doorstep this morning. Nobody will say who left it.`); }
}
export { MORNING, EVENING, SINGING, STEPS, RIVER };
