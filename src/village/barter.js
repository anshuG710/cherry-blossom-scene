// Swapping. Somebody comes with a basket of what their home can spare and goes away with what it lacks. Both sides want
// something, so they talk it over: a friend gets a kinder rate, a hungry family too, and near closing time so does everybody.
// Whoever has nothing to give owes a favour, and favours are remembered.
import { clamp } from './random.js';
import { GOODS, DIET, DRY, has, put, take, notch } from './market.js';

export const pair = (a, b) => [a, b].sort().join('+');
export const bondOf = (w, a, b) => w.bonds[pair(a, b)] ?? .3;
export const warm = (w, a, b, by) => { const k = pair(a, b); w.bonds[k] = clamp((w.bonds[k] ?? .3) + by); };
// Days of each food a family likes to have in, and the least it keeps for itself before it gives any away.
const STOCK = { rice: [5, 3], veg: [2.6, 1.6], fruit: [4, 2], egg: [4, 2], milk: [1.5, .8], fish: [1.4, .7], soy: [5, 3], honey: [6, 3], goods: [5, 3] };
/** Things that are used up slowly: how much a home needs to have. */
const WARES = { craft: .1, tools: .25 };
const eaters = home => home.members.length;

/** What this family could give away without going short, richest first. */
export function spare(w, home) {
  const m = w.market, n = eaters(home), out = []; for (const g in m.stock[home.id] ?? {}) { const d = GOODS[g]; if (!d || g === 'medicine' || g === 'iron' || g === 'paddy' || g === 'wood') continue; const held = has(m, home.id, g), least = STOCK[g] ? DIET[g] * n * STOCK[g][1] : WARES[g] ?? (g === 'dried' ? .1 * n : 0), kg = held - least; if (STOCK[g] && held < DIET[g] * n * STOCK[g][0] * .88) continue; if (kg * m.worth[g] > .12) out.push({ good: g, kg }); }
  return out.sort((a, b) => b.kg * m.worth[b.good] - a.kg * m.worth[a.good]);
}
/** What they are short of, most needed first: kilos, and how badly from 0 to 1. What is already in the `basket` counts as well. */
export function wants(w, home, basket = {}) {
  const m = w.market, n = eaters(home), out = []; for (const g in STOCK) { const goal = DIET[g] * n * STOCK[g][0], held = has(m, home.id, g) + (basket[g] ?? 0) + (g === 'fish' ? (has(m, home.id, 'dried') + (basket.dried ?? 0)) * DRY : 0), kg = goal - held; if (kg > goal * .12) out.push({ good: g, kg, need: clamp(kg / goal) * (g === 'rice' || g === 'goods' ? 1.25 : g === 'veg' ? 1.1 : g === 'honey' ? .5 : .85) }); }
  for (const g in WARES) { const kg = WARES[g] - has(m, home.id, g) - (basket[g] ?? 0); if (kg > WARES[g] * .3) out.push({ good: g, kg, need: .35 }); }
  return out.sort((a, b) => b.need - a.need);
}
const bag = (w, p) => w.market.stock['bag:' + p.id] ??= {};
export const weight = pile => { let kg = 0; for (const g in pile) kg += pile[g]; return kg; };
/** Fill a basket at home with what can be spared, up to what one person carries and to the worth of what is wanted. */
export function pack(w, p, limit = 13, most = Infinity, only = null) {
  const m = w.market, home = w.homeOf(p), into = bag(w, p); let kg = weight(into), worth = 0; for (const s of spare(w, home)) { if (only && !only.includes(s.good)) continue; const got = take(m, home.id, s.good, Math.min(s.kg, limit - kg, Math.max(0, most - worth) / m.worth[s.good])); if (got < .02) continue; into[s.good] = (into[s.good] ?? 0) + got; kg += got; worth += got * m.worth[s.good]; if (kg > limit - .1 || worth > most) break; }
  p.carry = kg > .02 ? { good: 'bag', kg, kind: 'basket' } : null; return worth;
}
/** Whatever is in the basket goes on the shelf at `place`. */
export function unpackTo(w, p, place) { const m = w.market, b = bag(w, p); for (const g in b) if (b[g] > 0) put(m, place, g, b[g]); delete m.stock['bag:' + p.id]; p.carry = null; }
export function packFrom(w, p, place, kind = 'crate') { const m = w.market, b = bag(w, p), s = m.stock[place] ?? {}; for (const g in s) if (s[g] > .005) { b[g] = (b[g] ?? 0) + s[g]; s[g] = 0; } const kg = weight(b); p.carry = kg > .02 ? { good: 'bag', kg, kind } : null; }

/** How two people come to terms: where each starts, how often they go back and forth, and what they settle on. 1 is an even swap; above it the buyer gives more. */
export function haggle(w, p, q, { hungry = 0, late = 0 } = {}) {
  if (!q) return { with: null, ask: 1, bid: 1, rate: 1, rounds: 1, step: 0, friend: .3 };
  const friend = bondOf(w, p.id, q.id), hard = ((q.n * 7 + 3) % 5) / 4 - .5, stubborn = ((p.n * 5 + 1) % 5) / 4 - .5, ask = clamp(1.26 - .42 * (friend - .3) - .2 * hungry - .14 * late + hard * .12, .84, 1.4), bid = clamp(.80 + .2 * (friend - .3) + .1 * hungry - stubborn * .08, .7, 1), gap = ask - bid;
  return { with: q.id, ask, bid, rate: clamp(bid + gap * (.5 + hard * .16 - stubborn * .12), .82, 1.22), rounds: gap > .38 ? 3 : gap > .2 ? 2 : 1, step: 0, friend };
}
/** How much a household fancies a good: what it lacks counts for more, what it has plenty of for less. */
export function fancy(w, home, g) { if (!home) return 1; const s = STOCK[g]; if (!s) return has(w.market, home.id, g) < (WARES[g] ?? .05) ? 1.15 : .85; const days = has(w.market, home.id, g) / (DIET[g] * eaters(home)); return days < s[1] ? 1.18 : days < s[0] ? 1 : .78; }

/**
 * The swap itself, once the talking is done. `place` is the stall or the store, `keeper` the household that runs it, or null at
 * the village store, where a family's notches count as well. Says what went each way.
 */
export function swap(w, p, place, keeper, rate = 1, { list = null, limit = 17 } = {}) {
  const m = w.market, home = w.homeOf(p), b = bag(w, p), got = {}, gave = {}; let paid = 0, took = 0, room = limit - weight(b), tally = 0, owed = 0; const buying = list ?? wants(w, home, b), wanted = new Set(buying.map(x => x.good));
  const pay = cost => { // Goods first, best liked by the other side first, but never what they have come for; then the notched stick; then a promise.
    let left = cost; for (const [g, at] of Object.keys(b).filter(g => b[g] > .005 && !got[g] && !wanted.has(g)).map(g => [g, m.worth[g] * fancy(w, keeper, g)]).sort((x, y) => y[1] / m.worth[y[0]] - x[1] / m.worth[x[0]])) { if (left < .01) break; const kg = Math.min(b[g], left / at); b[g] -= kg; put(m, place, g, kg); gave[g] = (gave[g] ?? 0) + kg; left -= kg * at; room += kg; }
    if (left > .01 && !keeper) { const n = Math.min(left, Math.max(0, m.tally[home.id] ?? 0)); if (n > 0) { notch(m, home.id, -n); tally += n; left -= n; } } return left;
  };
  for (const x of buying) {
    const g = x.good, there = has(m, place, g); if (there < .03 || room < .1) continue; const at = m.worth[g] * rate; let kg = Math.min(x.kg, room, there * ((GOODS[g].target ?? 9) < 10 ? .5 : 1)); if (kg < .02) continue;
    let short = pay(kg * at); if (short > .01) { const trust = keeper ? 1.2 + 5 * Math.max(0, bondBetween(w, home, keeper) - .28) - (m.favours[`${home.id}>${keeper.id}`] ?? 0) : (x.need > .7 ? 2.5 : .4) + Math.min(0, m.tally[home.id] ?? 0), promise = clamp(Math.min(short, trust), 0, short); short -= promise; if (keeper) owe(w, home.id, keeper.id, promise); else notch(m, home.id, -promise); owed += promise; kg -= short / at; }
    if (kg < .02) continue; const real = take(m, place, g, kg); got[g] = (got[g] ?? 0) + real; b[g] = (b[g] ?? 0) + real; room -= real; took += real * m.worth[g];
  }
  for (const g in gave) paid += gave[g] * m.worth[g]; const kg = weight(b); p.carry = kg > .02 ? { good: 'bag', kg, kind: 'basket' } : null; if (took > .01) { m.swaps++; m.books.push([p.home, keeper?.id ?? place, tidy(gave), tidy(got), Math.round(w.t)]); if (m.books.length > 30) m.books.shift(); }
  return { got, gave, took, paid, tally, owed };
}
const tidy = pile => Object.fromEntries(Object.entries(pile).filter(([, kg]) => kg > .02).map(([g, kg]) => [g, Math.round(kg * 100) / 100]));
/** How well two families know each other: their closest pair. */
export function bondBetween(w, a, b) { let best = .3; for (const x of a.members) for (const y of b.members) best = Math.max(best, w.bonds[pair(x, y)] ?? 0); return best; }

// ── Favours ──────────────────────────────────────────────────────────────────
/** One family owes another: what is owed both ways cancels out. */
export function owe(w, from, to, rice) { if (!(rice > .01) || from === to) return; const f = w.market.favours, back = `${to}>${from}`, key = `${from}>${to}`, less = Math.min(rice, f[back] ?? 0); if (less) { f[back] -= less; if (f[back] < .02) delete f[back]; rice -= less; } if (rice > .01) { f[key] = (f[key] ?? 0) + rice; w.market.since ??= {}; w.market.since[key] ??= w.now.day; } }
/** The largest favour this family could make good today. */
export function debtOf(w, home) { let best = null; for (const k in w.market.favours) { const [from, to] = k.split('>'); if (from === home.id && (!best || w.market.favours[k] > best.rice)) best = { to, rice: w.market.favours[k], since: w.market.since?.[k] ?? w.now.day }; } return best; }
/** Give what is in the basket at the door of the family it is owed to. */
export function repay(w, p, to) {
  const m = w.market, key = `${p.home}>${to}`, owed = m.favours[key] ?? 0, b = bag(w, p); let left = owed; const gave = {}; for (const g in b) { if (left < .01) break; const kg = Math.min(b[g], left / m.worth[g]); b[g] -= kg; put(m, to, g, kg); gave[g] = kg; left -= kg * m.worth[g]; } if (left < .05) { delete m.favours[key]; if (m.since) delete m.since[key]; } else m.favours[key] = left;
  const kg = weight(b); p.carry = kg > .02 ? { good: 'bag', kg, kind: 'basket' } : null; const other = w.homes.find(h => h.id === to); if (owed - left > .05) for (const id of other.members) warm(w, p.id, id, .03); return gave;
}
/** Once a day: a favour nobody has made good for a week begins to be talked about. */
export function grumble(w) { const { favours, since } = w.market; for (const k in favours) if (since && w.now.day - (since[k] ?? w.now.day) > 7) { const [a, b] = k.split('>').map(id => w.homes.find(h => h.id === id)); if (a && b) for (const x of a.members) for (const y of b.members) { const q = pair(x, y); if (w.bonds[q] > .2) w.bonds[q] -= .012; } } }
/** Something for work done at their door: eggs for firewood, vegetables for the doctor. If the house has nothing, it stays a favour. Returns what is handed over. */
export function thank(w, home, to, rice) {
  const m = w.market, has1 = spare(w, home)[0]; if (has1) { const kg = Math.min(has1.kg, rice / m.worth[has1.good]); take(m, home.id, has1.good, kg); const left = rice - kg * m.worth[has1.good]; if (left > .1) owe(w, home.id, to, left); return { good: has1.good, kg }; } owe(w, home.id, to, rice); return null;
}
/** A handful from the family's shelf, for the pot at the hall or a cup of tea. */
export function handful(w, home, into, rice) { const m = w.market, s = spare(w, home)[0]; if (s) { const kg = Math.min(s.kg, rice / m.worth[s.good]); put(m, into, s.good, take(m, home.id, s.good, kg)); return s.good; } notch(m, home.id, -rice); return null; }

/** "two kilos of rice", "six eggs": amounts the way people say them. */
const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export function amount(good, kg) {
  const n = v => NUMBER[v] ?? String(v); if (good === 'egg') { const k = Math.max(1, Math.round(kg / .06)); return k === 1 ? 'an egg' : `${n(k)} eggs`; } if (good === 'craft') return kg < .1 ? 'a basket' : `${n(Math.max(2, Math.round(kg / .06)))} baskets`; if (good === 'tools') return kg < .5 ? 'a sickle' : 'a set of tools'; if (good === 'flower') return kg < .35 ? 'a garland' : `${n(Math.round(kg / .2))} garlands`; if (good === 'fish') { const k = Math.max(1, Math.round(kg / .28)); return k === 1 ? 'a fish' : `${n(k)} fish`; }
  const what = { milk: 'milk', soy: 'beans', goods: 'salt and oil', dried: 'dried fish', honey: 'honey', fruit: 'fruit', veg: 'vegetables', rice: 'rice', wood: 'firewood' }[good] ?? GOODS[good]?.name ?? good; if (good === 'milk') return kg < 1.5 ? 'a jug of milk' : `${n(Math.round(kg))} litres of milk`; if (kg < .3) return `a handful of ${what}`; if (kg < .75) return `half a kilo of ${what}`; if (kg < 1.5) return `a kilo of ${what}`; return `${n(Math.round(kg))} kilos of ${what}`;
}
export const listed = pile => { const parts = Object.entries(pile).filter(([, kg]) => kg > .03).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([g, kg]) => amount(g, kg)); return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0] ?? 'nothing'; };
