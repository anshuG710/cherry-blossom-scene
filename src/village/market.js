// Goods, and what they are worth. Nobody in the valley uses money: things are swapped for things, and rice is the measure.
// Every kilo is somewhere: in a store, a pantry, a basket or somebody's arms. The one purse belongs to the whole village and
// goes to town with the bus, for what does not grow here: salt, oil, iron and medicine.
import { clamp } from './random.js';

// worth: kilos of rice for one kilo (eggs and milk by weight too), food energy kcal/kg, share lost per day, stock the village likes to hold.
export const GOODS = {
  paddy: { worth: .66, target: 420, name: 'unhusked rice' }, rice: { worth: 1, food: 3500, target: 60, name: 'rice' }, veg: { worth: .68, food: 300, spoils: .035, target: 60, name: 'vegetables' }, fruit: { worth: .86, food: 560, spoils: .012, target: 24, name: 'fruit' },
  egg: { worth: 1.04, food: 1450, spoils: .02, target: 7, name: 'eggs' }, milk: { worth: .44, food: 650, spoils: .14, target: 18, name: 'milk' }, fish: { worth: 2.8, food: 1250, spoils: .3, target: 5, name: 'river fish' }, dried: { worth: 9, food: 4400, spoils: .003, target: 2, name: 'dried fish' }, soy: { worth: 1.24, food: 4100, target: 24, name: 'beans, tofu and miso' },
  honey: { worth: 6, food: 3000, target: 5, name: 'honey' }, goods: { worth: 1.28, food: 3600, target: 70, name: 'salt, oil and flour from town' }, wood: { worth: .14, target: 500, name: 'firewood' }, craft: { worth: 18, target: 2, name: 'baskets and joinery' }, tools: { worth: 6.4, target: 8, name: 'tools' }, flower: { worth: 1.6, spoils: .3, target: 2, name: 'marigold garlands' },
  medicine: { worth: 1.8, target: 30, name: 'medicine' }, iron: { worth: .84, target: 20, name: 'iron' },
};
/** What one person eats in a day, kg: about 2,000 kcal, a little over half of it from the valley. */
export const DIET = { rice: .15, veg: .36, fruit: .08, egg: .04, milk: .14, fish: .055, soy: .045, honey: .004, goods: .25 };
/** Fresh fish weighs four times what is left of it after the drying rack. */
export const DRY = 4;
export const TOWN = 500;                                       // what the town pays, in yen, for the worth of a kilo of rice
export const PLACES = ['kura', 'store', 'stall0', 'stall1', 'stall2', 'stall3', 'stall4', 'stall5', 'tea', 'racks', 'hall', 'clinic', 'workshop', 'mill', 'barn', 'bus'];
/** The storehouse keeps a notched stick for every family. Work that feeds everybody, but leaves nothing to swap, is paid from it: kilos of rice, or as much of anything else, for a day. */
export const SHARE = { doctor: 2.4, nurse: 2.1, teacher: 2, driver: 1.9, waste: 1.8, water: 1.8, hall: 1.7, miller: 1.9, cook: 1.5, smith: 1.4, carpenter: 1.3, forest: 1.3, shop: 1.5, fisher: .8, priest: .7, tea: .5, weaver: .5, bell: 1.5, rice: 1.3, veg: .4, herd: .5, elder: .7, pupil: .4, student: .4 };
/** Of what somebody grows, milks or catches, this part stays with the family. The rest feeds the storehouse, and so the shares. */
export const KEEP = { veg: .4, fruit: .45, soy: .5, milk: .22, egg: .5, fish: .55, honey: .5, flower: .5 };

export function newMarket(homes) {
  const stock = Object.fromEntries(PLACES.map(p => [p, {}]));
  Object.assign(stock.kura, { paddy: 300, soy: 34, veg: 50, fruit: 16 }); Object.assign(stock.store, { rice: 60, veg: 46, fruit: 14, egg: 5, milk: 12, fish: 3, dried: 1.2, soy: 20, honey: 4, goods: 90, craft: .4, tools: 1 }); Object.assign(stock.hall, { rice: 14, veg: 9, soy: 5, goods: 16, egg: 1.5, fish: 1 }); Object.assign(stock.clinic, { medicine: 34 }); Object.assign(stock.workshop, { wood: 210, iron: 18, tools: 6, craft: 1 }); Object.assign(stock.mill, { paddy: 30 }); Object.assign(stock.tea, { goods: 3, milk: 3, wood: 10 });
  for (const h of homes) stock[h.id] = { ...Object.fromEntries(Object.entries(DIET).map(([g, kg]) => [g, kg * h.members.length * (['fish', 'milk'].includes(g) ? 1.2 : 3)])), craft: .12, tools: .3 };
  return { stock, purse: { village: 420000, town: 0 }, worth: Object.fromEntries(Object.entries(GOODS).map(([g, d]) => [g, d.worth])), tally: Object.fromEntries(homes.map(h => [h.id, 3])), favours: {}, made: {}, eaten: {}, spoiled: 0, imported: 0, exported: 0, homegrown: 0, fed: 0, swaps: 0, books: [] };
}
/** A village saved while it still used coins: they all go into the one purse. */
export function upgrade(m) { if (!m?.money) return m; const { money } = m; m.purse = { village: Math.round(Object.entries(money).reduce((a, [k, v]) => k === 'outside' ? a : a + Math.max(0, v), 0) * .2), town: 0 }; for (const k of ['money', 'price', 'order']) delete m[k]; m.books = []; if (m.stock?.stalls) { for (const g in m.stock.stalls) put(m, 'store', g, m.stock.stalls[g]); delete m.stock.stalls; } return m; }

export const has = (m, place, good) => m.stock[place]?.[good] ?? 0;
export function put(m, place, good, kg) { const s = m.stock[place] ??= {}; s[good] = (s[good] ?? 0) + kg; }
/** Take up to `kg`, and say how much there really was. */
export function take(m, place, good, kg) { const s = m.stock[place] ??= {}, got = Math.max(0, Math.min(kg, s[good] ?? 0)); s[good] = (s[good] ?? 0) - got; return got; }
export const move = (m, from, to, good, kg) => { const got = take(m, from, good, kg); if (got > 0) put(m, to, good, got); return got; };
/** The village purse and the town: the purse can never pay what it does not hold. */
export function buy(m, yen) { const paid = Math.min(Math.max(0, yen), m.purse.village); m.purse.village -= paid; m.purse.town += paid; return paid; }
export function sold(m, yen) { if (!(yen > 0)) return 0; m.purse.village += yen; m.purse.town -= yen; return yen; }
export const totalPurse = m => m.purse.village + m.purse.town;
/** What a pile of goods is worth, in rice. */
export const worthOf = (m, pile) => { let sum = 0; for (const g in pile) sum += pile[g] * (m.worth[g] ?? 0); return sum; };
const NEARBY = ['kura', 'store', 'stall0', 'stall1', 'stall2', 'stall3', 'stall4', 'stall5', 'workshop'];
/** What is scarce is worth more, never by more than a tenth from one day to the next. Rice stays the measure. */
export function reprice(m) {
  for (const g in GOODS) { if (g === 'rice') { m.worth.rice = 1; continue; } const held = NEARBY.reduce((a, p) => a + has(m, p, g), 0), was = m.worth[g] ?? GOODS[g].worth, goal = GOODS[g].worth * clamp((GOODS[g].target / Math.max(held, .5)) ** .35, .7, 1.8); m.worth[g] = was + clamp(goal - was, -was * .1, was * .1); }
}
export function spoil(m, days, compost) { for (const place in m.stock) for (const g in m.stock[place]) { const rate = GOODS[g]?.spoils; if (!rate) continue; const lost = m.stock[place][g] * rate * days * (place === 'kura' ? .6 : 1); m.stock[place][g] -= lost; m.spoiled += lost; compost.raw += lost * .4; } }
/** Notch, or cut away, some of a family's stick. What nobody fetches for a long time goes back to everybody. */
export const notch = (m, home, rice) => { m.tally[home] = clamp((m.tally[home] ?? 0) + rice, -6, 30); };
