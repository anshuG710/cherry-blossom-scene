// The visitor at the counter. No coins here either: fish from the pail, or whatever was swapped for before, against what is
// on the stall. The keeper weighs both, says what they think of it, and is softer on a familiar face. All plain numbers.
import { clamp } from './random.js';
import { GOODS, has, put, take, notch } from './market.js';
import { fancy, listed, amount } from './barter.js';
import { keeperAt } from './minds.js';
import { places } from './spots.js';
import { stalls } from './plan.js';

/** One helping of each good, in kilos: what one press of a button adds. */
export const LOTS = { rice: 1, veg: .5, fruit: .5, egg: .36, milk: 1, fish: .28, dried: .1, soy: .5, honey: .25, flower: .2, craft: .06, tools: .4, goods: .3 };
const CUP = .15, first = p => p.name.split(' ')[0];
export const guestOf = w => { const g = w.guest ??= {}; g.bag ??= {}; g.met ??= {}; g.owes ??= {}; return g; };
export const known = (w, id) => guestOf(w).met[id] ?? .15;
export const greet = (w, id, by = .02) => { const g = guestOf(w); g.met[id] = clamp((g.met[id] ?? .15) + by); };

/** Every counter with somebody behind it, nearest to the visitor first when there is one. */
export function counters(w, at = null) {
  const out = []; for (const id of [...stalls.map(s => s.id), 'tea', 'store']) { const place = places()[id], keeper = keeperAt(w, id) ?? (id === 'store' ? w.people.find(p => p.job === 'shop' && p.doing && p.at === 'store') : null); if (keeper) out.push({ id, place, keeper, home: place.stall ? place.stall.home : id === 'tea' ? 'adhikari' : null, far: at ? Math.hypot(place.gate.x - at.x, place.gate.z - at.z) : 0 }); } return out.sort((a, b) => a.far - b.far);
}
/** What lies on this counter, as helpings. */
export function onShow(w, id) { const s = w.market.stock[id] ?? {}, own = id === 'tea' ? ['milk', 'goods', 'wood'] : id === 'store' ? ['medicine', 'iron', 'wood'] : []; return Object.keys(LOTS).filter(g => !own.includes(g) && (s[g] ?? 0) > LOTS[g] * .5).map(g => ({ good: g, lots: Math.max(1, Math.floor(s[g] / LOTS[g])), words: amount(g, LOTS[g]) })); }

/** What the keeper makes of an offer. `want` and `give` are kilos by good; `cups` of tea. */
export function judge(w, c, want, give, cups = 0) {
  const m = w.market, home = w.homes.find(h => h.id === c.home) ?? null, friend = known(w, c.keeper.id), rate = 1.2 - .28 * friend; let ask = cups * CUP, bid = 0; for (const g in want) ask += want[g] * m.worth[g]; for (const g in give) bid += give[g] * m.worth[g] * fancy(w, home, g); ask *= rate;
  const tilt = clamp((bid - ask) / Math.max(.3, ask), -1, 1), short = ask - bid, debt = c.home ? guestOf(w).owes[c.home] ?? 0 : 0, trust = c.home && debt < .3 ? Math.max(0, friend - .3) * 3 : 0; let answer = 'yes', say = '';
  if (ask < .001 && bid < .001) { answer = 'none'; say = c.id === 'tea' ? 'Sit, sit. Ginger tea, or something from the shelf?' : 'Look as long as you like. What do you have in that pail?'; }
  else if (ask < .001) { answer = 'gift'; say = `For me? ${bid > .8 ? 'That is far too kind.' : 'Thank you.'}`; }
  else if (short <= .02) say = tilt > .4 ? 'That is more than it is worth. Let me add something.' : friend > .5 ? 'For you, always.' : 'That is a fair swap.';
  else if (short <= trust) { answer = 'trust'; say = 'Bring me the rest another day. I know where to find you.'; }
  else { answer = 'more'; const have = Object.keys(give)[0]; say = bid < .01 ? 'And what would you give for it?' : short < ask * .25 ? 'Nearly. A little more and it is yours.' : have === 'veg' ? 'Vegetables I have plenty of. Have you got fish?' : 'The scale does not agree with you yet.'; }
  return { answer, say, ask, bid, tilt, short };
}
/** Hands across the counter. The fish have been taken from the pail by whoever calls this. Returns what the keeper says, or null if they would not have it. */
export function strike(w, c, want, give, cups = 0) {
  const v = judge(w, c, want, give, cups); if (!['yes', 'trust', 'gift'].includes(v.answer)) return null; const m = w.market, g = guestOf(w), got = {}, into = c.id;
  for (const k in give) { const own = k === 'fish' ? 0 : Math.min(g.bag[k] ?? 0, give[k]); if (own) { g.bag[k] -= own; if (g.bag[k] < .01) delete g.bag[k]; } put(m, into, k, give[k]); }
  for (const k in want) { got[k] = take(m, into, k, want[k]); g.bag[k] = (g.bag[k] ?? 0) + got[k]; } if (cups) { w.cups = Math.max(0, (w.cups ?? 0) - cups); g.cup = w.t; }
  let extra = null; if (v.answer !== 'trust' && v.bid - v.ask > .25) { const x = onShow(w, into).find(o => !give[o.good] && m.worth[o.good] * LOTS[o.good] < (v.bid - v.ask) * 1.3); if (x) { extra = { [x.good]: take(m, into, x.good, LOTS[x.good]) }; g.bag[x.good] = (g.bag[x.good] ?? 0) + extra[x.good]; } else if (c.home && g.owes[c.home]) g.owes[c.home] = Math.max(0, g.owes[c.home] - (v.bid - v.ask)); }
  if (v.answer === 'trust') g.owes[c.home] = (g.owes[c.home] ?? 0) + v.short; m.swaps++; m.books.push(['guest', c.home ?? c.id, { ...give }, { ...got, ...extra }, Math.round(w.t)]); if (m.books.length > 30) m.books.shift();
  greet(w, c.keeper.id, v.answer === 'gift' ? .12 : .05); c.keeper.needs.company = clamp(c.keeper.needs.company + .05); w.note(c.keeper, `The visitor ${v.answer === 'gift' ? `gave us ${listed(give)}` : cups && !Object.keys(got).length ? 'had tea at the stall' : `swapped ${listed(give)} for ${listed({ ...got })}`}.`);
  return extra ? `${v.say} Here, ${listed(extra)} as well.` : v.say;
}
/** Paying back what was promised, at the counter of the family it is owed to. */
export function settle(w, c, give) { const g = guestOf(w), debt = g.owes[c.home] ?? 0; let paid = 0; for (const k in give) { if (k !== 'fish') { g.bag[k] = Math.max(0, (g.bag[k] ?? 0) - give[k]); if (g.bag[k] < .01) delete g.bag[k]; } put(w.market, c.id, k, give[k]); paid += give[k] * w.market.worth[k]; } g.owes[c.home] = Math.max(0, debt - paid); if (g.owes[c.home] < .05) { delete g.owes[c.home]; greet(w, c.keeper.id, .1); return `${first(c.keeper)} nods. “I knew you would.”`; } return 'That is some of it. No hurry about the rest.'; }
