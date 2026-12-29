// The village in words and figures, and a card for whoever you tap. Everything shown is read from the simulation.
import { tidings, wishes, aboutOthers } from './tidings.js';
import { read, tieOf } from './chatter.js';
import { attend, answer, part } from './visit.js';
import * as THREE from 'three';
import { JOBS } from './people.js';
import { places } from './spots.js';
import { LIMITS } from './works.js';
import { SEASON_DAYS, YEAR_DAYS, sunTimes } from './calendar.js';
import { smallSeason } from './smallseasons.js';
import { sites } from './plan.js';
import { startFire } from './world.js';
import { sayHello, busyWith, placeName } from './talk.js';
import { clamp } from './random.js';
import { counters, onShow, judge, strike, settle, guestOf, greet, LOTS } from './guest.js';
import { amount, listed, bondOf } from './barter.js';
import { GOODS } from './market.js';
import { SPECIES, REACHES } from './shoals.js';
import { ground } from '../landscape.js';

const h = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== null && v !== undefined && v !== false) e.setAttribute(k, v === true ? '' : v); e.append(...kids.filter(k => k !== null && k !== undefined)); return e; };
const clock = hour => { const m = Math.floor(hour * 60 + .001), f = n => String(n).padStart(2, '0'); return `${f(Math.floor(m / 60) % 24)}:${f(m % 60)}`; }, percent = v => `${Math.round(v * 100)}%`, round = (v, d = 0) => v.toLocaleString('en', { maximumFractionDigits: d });
const cap = s => s.charAt(0).toUpperCase() + s.slice(1), ago = (w, t) => { const days = Math.floor(w.t / 1440) - Math.floor(t / 1440); return days < 1 ? clock(t % 1440 / 60) : days < 2 ? 'Yesterday' : `${days} days ago`; };
const WEATHER = c => c.storm > .5 ? 'thunderstorm' : c.snowfall > .1 ? 'snow' : c.rain > 1.5 ? 'rain' : c.rain > .1 ? 'showers' : c.mist > .5 ? 'mist' : c.cloud > .7 ? 'overcast' : c.cloud > .35 ? 'some cloud' : 'clear';

/** One figure with its bar. The words carry the meaning; the bar only shows how much room is left. */
function meter(name, value, text, low = false) { return h('div', { class: 'v-meter' }, h('span', {}, name), h('b', {}, low ? h('i', { class: 'v-low' }, '▾ low') : null, text), h('div', { class: 'v-bar', 'aria-hidden': 'true' }, h('i', { style: `width:${clamp(value) * 100}%` }))); }
/** A small line over the days so far, with the value of the day under the pointer. */
function line(name, days, read, show) {
  const W = 260, H = 44, values = days.map(read), top = Math.max(...values), low = Math.min(...values), span = top - low || top * .1 || 1, x = i => values.length > 1 ? i / (values.length - 1) * (W - 8) + 4 : W / 2, y = v => H - 6 - (v - low) / span * (H - 14), ns = 'http://www.w3.org/2000/svg', s = (t, a) => { const e = document.createElementNS(ns, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${name}: ${show(values[0])} on the first day shown, ${show(values.at(-1))} yesterday` }), path = s('polyline', { points: values.map((v, i) => `${x(i)},${y(v)}`).join(' ') }), dot = s('circle', { r: 4, cx: x(values.length - 1), cy: y(values.at(-1)) }), out = h('b', {}, show(values.at(-1)));
  svg.append(s('line', { x1: 0, x2: W, y1: H - 1, y2: H - 1 }), path, dot); const at = i => { dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(values[i])); out.textContent = i === values.length - 1 ? show(values[i]) : `day ${days[i].day + 1}: ${show(values[i])}`; };
  svg.addEventListener('pointermove', e => { const r = svg.getBoundingClientRect(); at(Math.round(clamp((e.clientX - r.left) / r.width) * (values.length - 1))); }); svg.addEventListener('pointerleave', () => at(values.length - 1)); return h('div', { class: 'v-line' }, h('span', {}, name), out, svg);
}

const ASK = { news: 'What is new?', hello: 'How is it going?', need: 'Do you need anything?', others: 'And the neighbours?' }, NEAR = 7, GONE = 9;          // metres: close enough to be stopped by a tap, and too far to go on talking
export function makeVillagePanel({ world, village, hours, camera, controls, canvas, input, solids = null, busy = () => false, onFollow = () => {}, visitor = { at: () => null, fish: () => [], give() {}, goTo: null, face() {}, says() {} } }) {
  const open = document.getElementById('village-open'), card = h('section', { id: 'village-card', class: 'feature-card village-card', 'aria-label': 'The village', hidden: true }), note = h('button', { class: 'village-note', hidden: true, type: 'button' }), place = document.querySelector('.place span:last-child'); document.body.append(card, note);
  let tab = 'today', who = null, greeted = {}, said = '', due = 1, shown = '', followed = null, fly = null, told = world.news[0]?.t ?? 0, noteFor = 0; const at = new THREE.Vector3(), was = new THREE.Vector3(), from = new THREE.Vector3(), aim = new THREE.Vector3(), goal = new THREE.Vector3(), look = new THREE.Vector3(), sight = new THREE.Raycaster(); let peek = 0, clear = 0, ending = false, partner = null, leash = Infinity, heard = null;
  const person = id => world.people.find(p => p.id === id), head = (eyebrow, title, back) => h('div', { class: 'v-head' }, back ? h('button', { class: 'icon-button', type: 'button', 'aria-label': 'Back to the village', 'data-back': '', onclick: () => { if (!who && counter) { counter = null; draw(); return; } who = null; tab = 'people'; said = ''; draw(); } }, '‹') : null, h('div', {}, h('p', { class: 'v-eyebrow' }, eyebrow), h('h2', {}, title)), h('button', { class: 'icon-button', type: 'button', 'aria-label': 'Close', onclick: () => shut() }, '×'));

  function today() {
    const { now, climate: c, festival } = world, sun = sunTimes(now.turn), gone = now.turn * YEAR_DAYS, part = Math.floor(gone / SEASON_DAYS), nextSeason = Math.max(1, Math.ceil((part + 1) * SEASON_DAYS - gone)), flowing = hours.state.flowing;
    return [head(`${clock(now.hour)} · ${now.seasonName}`, `${now.date} ${now.fullYear}`),
      h('p', { class: 'v-lead' }, `${Math.round(c.temperature)}° and ${WEATHER(c)}. Sun from ${clock(sun.rise)} to ${clock(sun.set)}. ${now.rest ? 'A day of rest: market in the morning, no school.' : 'A working day.'}`),
      (s => h('p', { class: 'v-small' }, h('b', { lang: 'ja' }, s.kanji), h('span', {}, s.words), h('small', {}, h('i', { lang: 'ja-Latn' }, s.romaji), `, small season ${s.number} of 72`)))(smallSeason(now.turn)),
      festival ? h('p', { class: 'v-feast' }, `Today, ${festival.name}, from ${clock(festival.from)}.`) : null, flowing ? null : h('p', { class: 'v-quiet' }, 'The light is being held where you set it. Choose “Time flows” to let it move on.'),
      h('div', { class: 'v-actions' }, h('button', { type: 'button', onclick: () => { hours.travel(.24); } }, 'Next morning'), h('button', { type: 'button', onclick: () => { hours.skip(1); } }, 'Skip a day'), h('button', { type: 'button', onclick: () => { hours.skip(nextSeason); } }, `On to ${['summer', 'autumn', 'winter', 'the blossom'][part]}`)),
      h('h3', {}, 'What people are saying'), h('ul', { class: 'v-news' }, ...world.news.slice(0, 7).map(n => h('li', { class: n.tone }, h('time', {}, ago(world, n.t)), n.text)))];
  }
  function people() {
    const homes = world.homes.map(home => h('section', {}, h('h3', {}, `${home.name} · ${sites[home.place].name}`), h('ul', { class: 'v-people' }, ...home.members.map(id => { const p = person(id); return h('li', {}, h('button', { type: 'button', onclick: () => meet(id) }, h('i', { class: 'v-face', style: `--skin:${p.skin};--hair:${p.hair};--top:${p.top}`, 'aria-hidden': 'true' }), h('span', {}, h('b', {}, p.name), h('small', {}, cap(busyWith(world, p)))))); }))));
    return [head(`${world.people.length} people, ${world.homes.length} homes`, 'Who lives here'), h('p', { class: 'v-quiet' }, 'Tap a name, or anyone you see out in the valley.'), ...homes];
  }
  function figures() {
    const s = world.sums(), w = world.works, m = world.market, wild = world.wild, y = world.history, cows = world.herd.cows.length, q = w.plant, made = w.hydro + w.solar + q.power, tap = q.running ? `${round(q.power, 1)} kW` : 'stopped';
    return [head('How the village is doing', 'Living here'),
      h('h3', {}, 'Food and trade'), meter('Food in store', s.foodDays / 90, `${Math.round(s.foodDays)} days`, s.foodDays < 10), meter('Grown here', s.homegrown, percent(s.homegrown)), h('p', { class: 'v-row' }, h('span', {}, 'Rice in the storehouse'), h('b', {}, `${round(s.rice)} kg`)), h('p', { class: 'v-row' }, h('span', {}, 'Swaps made, favours still owed'), h('b', {}, `${round(m.swaps)}, ${Object.keys(m.favours).length}`)), h('p', { class: 'v-row' }, h('span', {}, 'Fish drying on the racks'), h('b', {}, `${round((m.stock.racks?.fish ?? 0) + (m.stock.racks?.dried ?? 0) * 4, 1)} kg`)), h('p', { class: 'v-row' }, h('span', {}, 'Purse, for the town only'), h('b', {}, `¥${round(m.purse.village)}`)), h('p', { class: 'v-row' }, h('span', {}, 'Sold to town, bought from town'), h('b', {}, `${round(m.exported)} kg, ${round(m.imported)} kg`)),
      h('h3', {}, 'Water, power, repair'), meter('Drinking water', w.tank / LIMITS.tank, `${round(w.tank)} of ${LIMITS.tank} m³`, w.tank < LIMITS.reserve * 1.3), meter('Battery', w.battery / LIMITS.battery, `${round(w.battery)} of ${LIMITS.battery} kWh`, w.battery < 12), h('p', { class: 'v-row' }, h('span', {}, 'Water and sun, against use'), h('b', {}, `${round(made, 1)} kW, ${round(w.load, 1)} kW`)), h('h3', {}, 'The power station'), meter('Turbine', q.power / 17, tap, !q.running), q.running ? null : h('p', { class: 'v-quiet' }, `It stopped: ${q.stopped}.`), h('p', { class: 'v-row' }, h('span', {}, 'River, and what the turbine takes'), h('b', {}, `${round(q.river, 1)} and ${round(q.pass, 2)} m³/s`)), h('p', { class: 'v-row' }, h('span', {}, 'Fall'), h('b', {}, `${round(q.head, 2)} m`)), meter('Leaves on the racks', Math.max(w.plant.fine, world.wild.debris), percent(Math.max(q.fine, world.wild.debris)), Math.max(q.fine, world.wild.debris) > .6), meter('Sand in the canal', q.silt, percent(q.silt), q.silt > .7), h('p', { class: 'v-row' }, h('span', {}, 'Spare power, warming the drying racks'), h('b', {}, `${round(q.dump, 1)} kW`)), meter('Buildings in repair', Object.values(world.build).reduce((a, b) => a + b, 0) / Object.keys(world.build).length, percent(Object.values(world.build).reduce((a, b) => a + b, 0) / Object.keys(world.build).length)),
      h('h3', {}, 'People'), meter('Contentment', s.mood, percent(s.mood), s.mood < .45), meter('Health', s.health, s.sick ? `${percent(s.health)}, ${s.sick} ill` : percent(s.health), s.health < .6),
      h('h3', {}, 'Living things'), meter('Variety of wild life', wild.variety, percent(wild.variety), wild.variety < .4), meter('Clean river', wild.river, percent(wild.river), wild.river < .5), ...Object.entries(wild.shoals).map(([id, f]) => h('p', { class: 'v-row' }, h('span', {}, `${cap(SPECIES[id].name)}, now in ${REACHES[f.at].name.replace(/^above/, 'the water above')}`), h('b', {}, `${round(f.n)} kg`))), h('p', { class: 'v-row' }, h('span', {}, 'Cows, goats, hens'), h('b', {}, `${cows}, ${world.herd.goats}, ${world.herd.hens}`)),
      ...(y.length > 2 ? [h('h3', {}, `The last ${y.length} days`), line('Food in store', y, d => d.food, v => `${Math.round(v)} days`), line('Contentment', y, d => d.mood, percent), line('Fish', y, d => d.fish, v => round(v))] : []),
      h('h3', {}, 'Safety'), h('p', { class: 'v-quiet' }, 'Eight volunteers, seven hydrants, and a third of the tank kept back for fire.'), h('div', { class: 'v-actions' }, h('button', { type: 'button', disabled: !!world.fire, onclick: () => { startFire(world, ['homeE1', 'workshop', 'hall', 'store'][world.fires % 4], true); draw(); } }, world.fire ? world.fire.drill ? 'Drill under way' : 'Fire!' : 'Hold a fire drill'))];
  }
  function someone(p) {
    const talking = p.visit?.said && !p.visit.going, n = p.needs, home = world.homes.find(q => q.id === p.home), where = placeName(world, p), near = world.people.filter(q => q !== p).map(q => ({ q, tie: tieOf(world, p, q), bond: bondOf(world, p.id, q.id) })).filter(o => !/neighbour$/.test(o.tie) || o.bond > .40).sort((a, b) => (b.q.home === p.home) - (a.q.home === p.home) || (b.tie === 'not on speaking terms') - (a.tie === 'not on speaking terms') || b.bond - a.bond).slice(0, 8);
    return [head(`${cap(JOBS[p.job])}, ${p.age} · ${home.name} home`, p.name, true), h('p', { class: 'v-lead' }, `${cap(busyWith(world, p))}${where && !p.away ? `, ${where}` : ''}.`), h('p', { class: 'v-quiet' }, p.about),
      h('div', { class: 'v-actions' }, h('button', { type: 'button', onclick: () => talkTo(p, 'hello') }, 'Say hello'), h('button', { type: 'button', 'aria-pressed': String(followed === p.id && !ending), disabled: !!p.away, onclick: () => { if (followed === p.id && !ending) return release(); if (partner === p.id) goodbye('[warm]Come along, then.'); follow(p.id); } }, followed === p.id && !ending ? 'Stop following' : 'Walk along'), talking ? h('button', { type: 'button', onclick: () => { goodbye(); draw(); } }, 'Say goodbye') : null),
      said ? h('blockquote', { 'aria-live': 'polite' }, said) : null, talking ? h('div', { class: 'v-ask', role: 'group', 'aria-label': `Ask ${p.name.split(' ')[0]}` }, ...Object.entries(ASK).map(([key, words]) => h('button', { type: 'button', onclick: () => talkTo(p, key) }, words))) : null, h('h3', {}, 'How they are'), meter('Fed', n.food, percent(n.food), n.food < .25), meter('Rested', n.rest, percent(n.rest), n.rest < .22), meter('Company', n.company, percent(n.company), n.company < .22), meter('Joy', n.fun, percent(n.fun), n.fun < .15), meter('Health', p.health, p.sick > .1 ? 'a cold' : percent(p.health)),
      h('h3', {}, 'Close to'), h('ul', { class: 'v-ties' }, ...near.map(({ q, tie }) => h('li', {}, h('button', { type: 'button', onclick: () => meet(q.id) }, q.name, h('small', {}, tie))))), ...(p.log.length ? [h('h3', {}, 'Lately'), h('ul', { class: 'v-news' }, ...p.log.slice(0, 5).map(l => h('li', {}, h('time', {}, ago(world, l.t)), l.text)))] : [])];
  }
  // ── The market: who is open, and the visitor's own swapping, with both sides on a pair of scales ──
  let counter = null, want = {}, give = {}, cups = 0, fish = new Set(), spoken = '', offered = null; const clear1 = () => { want = {}; give = {}; cups = 0; fish.clear(); };
  const near = far => { const at = visitor.at(); return at ? counters(world, at).find(c => c.far < far) : null; }, house = id => world.homes.find(q => q.id === id)?.name ?? (id === 'guest' ? 'You' : sites[id]?.name ?? 'the store');
  function openCounter(id) { counter = id; clear1(); spoken = ''; who = null; tab = 'market'; show(); }
  function market() {
    const m = world.market, here = visitor.at(), list = counters(world, here), c = list.find(q => q.id === counter); if (c) return counterCard(c, here); counter = null; const mine = guestOf(world), carried = listed(mine.bag), debts = Object.entries(mine.owes);
    return [head(world.now.rest ? 'Haat: the whole square today' : 'Nobody here uses money', 'Market'), h('p', { class: 'v-lead' }, 'People bring what they have too much of and swap it for what they lack. A kilo of rice is the measure of everything.'),
      h('h3', {}, 'Open now'), list.length ? h('ul', { class: 'v-people' }, ...list.map(q => h('li', {}, h('button', { type: 'button', onclick: () => { counter = q.id; clear1(); spoken = ''; draw(); } }, h('i', { class: 'v-face', style: `--skin:${q.keeper.skin};--hair:${q.keeper.hair};--top:${q.keeper.top}`, 'aria-hidden': 'true' }), h('span', {}, h('b', {}, q.place.name), h('small', {}, `${q.keeper.name}${onShow(world, q.id).length ? `: ${onShow(world, q.id).slice(0, 4).map(o => GOODS[o.good].name).join(', ')}` : ''}`)))))) : h('p', { class: 'v-quiet' }, 'Every stall is packed up. The store and the tea stall open in the morning, the stalls on some mornings, and all of them every fourth day.'),
      h('h3', {}, 'You carry'), h('p', { class: 'v-quiet' }, [carried === 'nothing' ? null : carried, visitor.fish().length ? `${visitor.fish().length} fish in the pail` : null].filter(Boolean).join(', and ') || 'Nothing yet. A fish from the river would be a good beginning.'), ...debts.map(([id, rice]) => h('p', { class: 'v-quiet' }, `You promised the ${house(id)}s something worth ${round(rice, 1)} kilos of rice.`)),
      ...(m.books.length ? [h('h3', {}, 'Lately swapped'), h('ul', { class: 'v-news' }, ...m.books.slice(-6).reverse().map(([a, b, gave, got, t]) => h('li', {}, h('time', {}, ago(world, t)), `${house(a)} gave ${Object.keys(gave).length ? listed(gave) : a === 'guest' ? 'a promise' : 'a notch off the stick'} for ${listed(got)}, at ${b === 'store' ? 'the store' : `the ${house(b)}s’ stall`}.`)))] : [])];
  }
  function counterCard(c, here) {
    const g = guestOf(world), stock = onShow(world, c.id), close = here && c.far < 7, pail = visitor.fish().filter(f => !fish.has(f.id)), pile = { ...give }; for (const f of visitor.fish()) if (fish.has(f.id)) pile.fish = (pile.fish ?? 0) + f.kg; const v = judge(world, c, want, pile, cups), debt = c.home ? g.owes[c.home] ?? 0 : 0;
    const step = (name, count, words, less, more, room) => h('div', { class: 'v-lot' }, h('span', {}, name, h('small', {}, words)), h('button', { type: 'button', 'aria-label': `Less ${name}`, disabled: !count, onclick: less }, '−'), h('b', {}, String(count)), h('button', { type: 'button', 'aria-label': `More ${name}`, disabled: !room, onclick: more }, '+'));
    const shift = (into, good, by) => () => { into[good] = Math.max(0, (into[good] ?? 0) + by * LOTS[good]); if (into[good] < 1e-6) delete into[good]; spoken = ''; draw(); }, n = (from, good) => Math.round((from[good] ?? 0) / LOTS[good]);
    const deal = () => { const taken = visitor.fish().filter(f => fish.has(f.id)), promise = debt > 0 && !Object.keys(want).length && !cups; const line = promise ? settle(world, c, pile) : strike(world, c, want, pile, cups); if (!line) return; for (const f of taken) visitor.give(f); spoken = line; clear1(); draw(); };
    return [head(c.place.name, c.keeper.name, true), h('blockquote', { 'aria-live': 'polite' }, spoken || (debt > 0 && !Object.keys(want).length && !Object.keys(pile).length ? 'You still have something of ours to make good. No hurry.' : v.say)),
      h('div', { class: 'v-scale', role: 'img', 'aria-label': v.tilt > .02 ? 'The scale leans to your side' : v.tilt < -.02 ? 'The scale leans to what you want' : 'The scale is level', style: `--tilt:${(v.tilt * 13).toFixed(1)}deg` }, h('i', {}, h('u', {}, h('span', {}, cups || Object.keys(want).length ? 'you want' : '')), h('u', {}, h('span', {}, Object.keys(pile).length ? 'you give' : '')))),
      h('h3', {}, 'On the counter'), ...(c.id === 'tea' && (world.cups ?? 0) >= 1 ? [step('Milk tea with ginger', cups, 'a glass', () => { cups--; spoken = ''; draw(); }, () => { cups++; spoken = ''; draw(); }, cups < Math.floor(world.cups))] : []), ...stock.map(o => step(cap(GOODS[o.good].name), n(want, o.good), o.words, shift(want, o.good, -1), shift(want, o.good, 1), n(want, o.good) < o.lots)), stock.length || c.id === 'tea' ? null : h('p', { class: 'v-quiet' }, 'Everything is gone for today.'),
      h('h3', {}, 'What you have'), visitor.fish().length ? step('Fish from the pail', fish.size, pail[0]?.words ?? visitor.fish().find(f => fish.has(f.id))?.words ?? '', () => { fish.delete([...fish].at(-1)); spoken = ''; draw(); }, () => { fish.add(pail[0].id); spoken = ''; draw(); }, pail.length > 0) : null, ...Object.keys(g.bag).filter(k => LOTS[k] && (g.bag[k] ?? 0) > LOTS[k] * .5).map(k => step(cap(GOODS[k].name), n(give, k), amount(k, LOTS[k]), shift(give, k, -1), shift(give, k, 1), ((give[k] ?? 0) + LOTS[k] * .9) <= g.bag[k])), !visitor.fish().length && !Object.keys(g.bag).length ? h('p', { class: 'v-quiet' }, 'Nothing yet. Catch a fish or two and bring them in the pail.') : null,
      h('div', { class: 'v-actions' }, close ? h('button', { type: 'button', disabled: !['yes', 'trust', 'gift'].includes(v.answer), onclick: deal }, v.answer === 'gift' ? debt > 0 ? 'Make good the favour' : 'Give it' : v.answer === 'trust' ? 'Swap, and owe the rest' : 'Swap') : here && visitor.goTo ? h('button', { type: 'button', onclick: () => visitor.goTo(c.place.gate) }, 'Walk there') : h('button', { type: 'button', disabled: true }, 'Come down into the valley to trade'))];
  }
  const TABS = { today: ['Today', today], people: ['People', people], market: ['Market', market], figures: ['Figures', figures] };
  function draw() {
    if (card.hidden) return; const p = who && person(who), key = p ? p.id : tab + (counter ?? ''), keep = key === shown ? card.scrollTop : 0, focus = card.contains(document.activeElement) ? [...card.querySelectorAll('button')].indexOf(document.activeElement) : -1; shown = key;
    card.replaceChildren(...(p ? someone(p) : TABS[tab][1]()).filter(Boolean), ...(p ? [] : [h('nav', { class: 'v-tabs', 'aria-label': 'Village pages' }, ...Object.entries(TABS).map(([id, [name]]) => h('button', { type: 'button', 'aria-pressed': String(id === tab), onclick: () => { tab = id; counter = null; draw(); } }, name)))])); card.scrollTop = keep; if (focus >= 0) card.querySelectorAll('button')[focus]?.focus({ preventScroll: true });
  }
  function show() { card.hidden = false; open?.setAttribute('aria-expanded', 'true'); document.body.classList.add('with-village'); draw(); } function shut() { card.hidden = true; who = null; said = ''; release(); open?.setAttribute('aria-expanded', 'false'); document.body.classList.remove('with-village'); }
  /** Say something to somebody and hear what comes back: on the card, over their head, and out loud. */
  function talkTo(p, what) {
    const n = greeted[`${p.id} ${what}`] = (greeted[`${p.id} ${what}`] ?? -1) + 1, lines = { news: tidings, need: wishes, others: aboutOthers }[what]?.(world, p), line = what === 'hello' || !lines ? sayHello(world, p, n) : lines.length ? lines[n % lines.length] : '[calm]Nothing that you have not heard already.'; said = read(line).text;
    // They stay for as long as the visitor does. The visitor speaks first, then they answer.
    if (attend(world, p) && partner !== p.id) { partner = p.id; leash = Infinity; } const aloud = !!p.visit && beside(p.id); if (aloud) visitor.says?.(what);
    answer(world, p, line, aloud ? .35 : 0); heard = p.say; const a = village.crowd.of(p.id); if (a) a.met = village.crowd.clock; if (n < 3) greet(world, p.id, what === 'hello' ? .02 : .012); draw();
  }
  /** Metres between the visitor and somebody, or null while either of them is not in the valley. */
  function away(id) { const a = village.crowd.of(id), at = visitor.at(); return a?.here && at ? Math.hypot(a.x - at.x, a.z - at.z) : null; }
  const beside = id => (away(id) ?? 99) < NEAR;
  /** Whoever the visitor was talking with has their last word, and then goes on with their day. */
  function goodbye(line) { const p = partner && person(partner); partner = null; const last = p && part(world, p, line); if (last && who === p.id) said = read(last).text; }
  /** A conversation lasts until goodbye is said, the card is put away or shows somebody else, or the visitor walks off. */
  function mind(dt) {
    const q = who && person(who); if (q?.say && q.say !== heard) { heard = q.say; if (heard.to === 'guest') { said = heard.text; due = 1; } }
    if (!partner) return; const p = person(partner), far = away(partner); if (!p.visit || p.visit.going) { partner = null; due = 1; return; }
    // Begun from further off, it bears that distance and a few steps more.
    if (far !== null) leash = Math.min(leash, Math.max(GONE, far + 4)); if (card.hidden || who !== partner || far > leash) { goodbye(); due = 1; return; } if (far !== null && far < NEAR) visitor.face?.(village.crowd.of(partner), dt);
  }
  /** Somebody tapped close by stops at once: with a card to read first, they would be gone before anybody could say hello. */
  function meet(id) {
    const p = person(id); if (partner && partner !== id) goodbye(); if (partner !== id && beside(id) && attend(world, p)) { partner = id; leash = GONE; }
    who = id; said = ''; heard = p.say; show(); if (followed && followed !== id) follow(id);
  }

  // ── Walking along with somebody ──
  // On a phone they stand above the card.
  function spotOf(id) { const a = village.crowd.of(id); return a && !a.p.away ? at.set(a.x, a.y + a.size * 1.45 - (innerWidth <= 700 ? .95 : 0), a.z) : null; }
  /** Stand a few steps in front of them; for somebody indoors, out in front of the open side of the house. */
  function follow(id) {
    const p = spotOf(id); if (!p) return; const q = person(id), s = q.inside && q.at ? sites[q.at] : null, angle = s ? s.angle + .25 : (village.crowd.of(id).yaw ?? 0) + .65, far = s ? s.d / 2 + 5.2 : 4.6; followed = id; ending = false; from.copy(camera.position); aim.copy(controls.target); goal.set(Math.sin(angle) * far, s ? .75 : .55, Math.cos(angle) * far); was.copy(p); fly = { at: 0, long: clamp(from.distanceTo(p) / 26, 1.2, 3.4) }; onFollow(true); draw();
  }
  /** Let go. Halfway there the camera still finishes its flight, rather than stopping in somebody's roof. */
  function release(now = false) { if (!followed) return; if (fly && !now) { if (!ending) { ending = true; draw(); } return; } ending = false; followed = null; fly = null; onFollow(false); draw(); }
  function trail(dt) {
    if (!followed) return; const p = spotOf(followed); if (!p) { release(true); return; }
    if (fly) { fly.at += dt / fly.long; const u = clamp(fly.at), e = u * u * (3 - 2 * u); look.copy(p).add(goal); look.y = Math.max(look.y, ground(look.x, look.z) + 1.1); camera.position.lerpVectors(from, look, e); camera.position.y += Math.sin(u * Math.PI) * Math.min(9, from.distanceTo(look) * .16); controls.target.lerpVectors(aim, p, e); if (u >= 1) { fly = null; if (ending) { release(true); return; } } }
    else { const k = 1 - Math.exp(-dt * 5); look.copy(p).sub(controls.target).multiplyScalar(k); if (look.lengthSq() < 900) { controls.target.add(look); camera.position.add(look); } }
    // Something in between, such as a wall or a post: come round to this side of it.
    if (!fly && solids && (peek += dt) > .12) { peek = 0; look.copy(camera.position).sub(controls.target); const far = look.length(); sight.set(controls.target, look.normalize()); sight.near = .5; sight.far = far; const hit = solids.cast(sight.ray); clear = hit && hit.point.distanceTo(controls.target) < far ? Math.max(1.3, hit.point.distanceTo(controls.target) - .35) : 0; } if (clear) { look.copy(camera.position).sub(controls.target); const far = look.length(); if (far > clear) camera.position.copy(controls.target).add(look.multiplyScalar((far + (clear - far) * Math.min(1, dt * 6)) / far)); }
    was.copy(p);
  }

  note.addEventListener('click', e => { if (!offered) return; e.stopImmediatePropagation(); note.hidden = true; openCounter(offered); }, true);
  // A tap on somebody opens their card, and is then used up: walking there isn't also begun. A captured pointer is given back, to use the card with.
  const mouse = new THREE.Vector2(), caster = new THREE.Raycaster(); let asked = null, looked = 0; const whoAt = (x, y, far) => { caster.setFromCamera(mouse.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), camera); return village.crowd.pick(caster, far); };
  input.when('tap', ({ x, y, ms }) => { if (ms > 500 || busy()) return false; const a = whoAt(x, y); if (!a) return false; input.lock.leave(); meet(a.p.id); return true; }, 10);
  input.when('cancel', () => { if (card.hidden) return false; shut(); return true; }, 5);
  /** Whose name the pointer is on. Asked now and then, and only while it moves and turns nothing. */
  function hover(dt) {
    const { x, y, over, moved } = input.hover; if ((looked += dt) < .1 || !moved) return; looked = 0; input.hover.moved = false;
    const a = !over || busy() || input.dragging || input.move.far || input.lock.on ? null : whoAt(x, y, 45); canvas.style.cursor = a ? 'pointer' : ''; canvas.title = a ? a.p.name : '';
  }
  open?.addEventListener('click', () => card.hidden ? show() : shut()); note.addEventListener('click', () => { note.hidden = true; tab = 'today'; who = null; show(); });
  return {
    meet, openCounter, /** Whose counter somebody stands at. */ counterAt: p => counters(world, p).find(c => c.far < 3.4) ?? null, follow, release, show, shut, get following() { return followed; }, get open() { return !card.hidden; },
    /** Whom the visitor stands talking with, as a body in the valley, or null. */
    get partner() { return partner && beside(partner) ? village.crowd.of(partner) : null; }, leave() { release(true); }, /** Goodbye, because the visitor is off somewhere else. */ depart() { release(true); if (partner) { goodbye(); draw(); } },
    /** The village has moved to another day: nothing said before is news. */
    refresh() { release(); told = world.news[0]?.t ?? 0; said = ''; note.hidden = true; due = 1; },
    update(dt) {
      trail(dt); hover(dt); mind(dt); due += dt; noteFor -= dt; if (noteFor < 0 && !note.hidden) note.hidden = true; if (due < 1) return; due = 0; if (!card.hidden && !card.matches(':active')) draw(); if (place) place.textContent = `${world.now.date}, ${world.now.seasonName}`.toUpperCase();
      // Only what a passer-by would notice is said out loud: the bell, and feasts.
      const news = world.news[0]; if (news && news.t > told) { told = news.t; if (/fire|drill|lantern|festival|blossom/i.test(news.text) && card.hidden) { note.textContent = news.text; note.className = `village-note ${news.tone}`; note.hidden = false; noteFor = 9; offered = null; } }
      // Standing at a counter with somebody behind it: they look up and ask.
      const c = card.hidden && !busy() ? near(3.4) : null; if (c && c.id !== asked) { asked = c.id; offered = c.id; note.textContent = `${c.keeper.name.split(' ')[0]} looks up from the ${c.id === 'tea' ? 'kettle' : 'scales'}. See what there is?`; note.className = 'village-note'; note.hidden = false; noteFor = 12; } else if (!c && (asked = null, offered) && noteFor > 1) { offered = null; noteFor = .5; }
    },
  };
}
