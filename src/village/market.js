// Goods and money. Every kilo is somewhere: in a store, a pantry, a cart or somebody's arms. Money only changes hands;
// the "outside" account is the rest of the country, reached by the bus.
import { clamp } from './random.js';

// price ¥/kg (eggs and milk by weight too), food energy kcal/kg, share lost per day, stock the village likes to hold.
export const GOODS = {
  paddy: { price: 330, target: 420 }, rice: { price: 500, food: 3500, target: 60, name: 'rice' }, veg: { price: 340, food: 300, spoils: .035, target: 60, name: 'vegetables' }, fruit: { price: 430, food: 560, spoils: .012, target: 24, name: 'fruit' },
  egg: { price: 520, food: 1450, spoils: .02, target: 7, name: 'eggs' }, milk: { price: 220, food: 650, spoils: .14, target: 18, name: 'milk' }, fish: { price: 1400, food: 1250, spoils: .3, target: 5, name: 'river fish' }, soy: { price: 620, food: 4100, target: 24, name: 'beans, tofu and miso' },
  honey: { price: 3000, food: 3000, target: 5, name: 'honey' }, goods: { price: 640, food: 3600, target: 70, name: 'flour, oil and things from town' }, wood: { price: 70, target: 500, name: 'coppice wood' }, craft: { price: 9000, target: 2, name: 'joinery' }, tools: { price: 3200, target: 8, name: 'tools' }, medicine: { price: 900, target: 30, name: 'medicine' }, iron: { price: 420, target: 20, name: 'iron' },
};
/** What one person eats in a day, kg: about 2,000 kcal, a little over half of it from the valley. */
export const DIET = { rice: .15, veg: .36, fruit: .08, egg: .04, milk: .14, fish: .055, soy: .045, honey: .004, goods: .25 };
const TILLS = ['village', 'coop', 'shop', 'hall', 'workshop', 'clinic'];
export const PLACES = ['kura', 'store', 'stalls', 'hall', 'clinic', 'workshop', 'mill', 'barn', 'bus'];

export function newMarket(homes) {
  const stock = Object.fromEntries(PLACES.map(p => [p, {}]));
  Object.assign(stock.kura, { paddy: 300, soy: 34, veg: 50, fruit: 16 }); Object.assign(stock.store, { rice: 60, veg: 46, fruit: 14, egg: 5, milk: 12, fish: 3, soy: 20, honey: 4, goods: 90 }); Object.assign(stock.hall, { rice: 14, veg: 9, soy: 5, goods: 16, egg: 1.5, fish: 1 }); Object.assign(stock.clinic, { medicine: 34 }); Object.assign(stock.workshop, { wood: 210, iron: 18, tools: 6, craft: 1 }); Object.assign(stock.mill, { paddy: 30 });
  for (const h of homes) stock[h.id] = Object.fromEntries(Object.entries(DIET).map(([g, kg]) => [g, kg * h.members.length * (['fish', 'milk'].includes(g) ? 1.2 : 3)]));
  return { stock, money: { outside: 0, village: 900000, coop: 700000, shop: 380000, hall: 60000, workshop: 220000, clinic: 0, ...Object.fromEntries(homes.map(h => [h.id, 60000 + h.members.length * 16000])) }, price: Object.fromEntries(Object.entries(GOODS).map(([g, d]) => [g, d.price])), order: {}, made: {}, eaten: {}, spoiled: 0, imported: 0, exported: 0, homegrown: 0, fed: 0, books: [] };
}
export const has = (m, place, good) => m.stock[place]?.[good] ?? 0;
export function put(m, place, good, kg) { const s = m.stock[place] ??= {}; s[good] = (s[good] ?? 0) + kg; }
/** Take up to `kg`, and say how much there really was. */
export function take(m, place, good, kg) { const s = m.stock[place] ??= {}, got = Math.max(0, Math.min(kg, s[good] ?? 0)); s[good] = (s[good] ?? 0) - got; return got; }
export function pay(m, from, to, yen, why) { if (!(yen > 0) || from === to) return 0; if (from !== 'outside') yen = Math.min(yen, Math.max(0, m.money[from] + (TILLS.includes(from) ? 0 : 20000)));   // a household may run a small tab
  m.money[from] -= yen; m.money[to] = (m.money[to] ?? 0) + yen; if (why) { m.books.push([from, to, Math.round(yen), why]); if (m.books.length > 40) m.books.shift(); } return yen; }
export const totalMoney = m => Object.values(m.money).reduce((a, b) => a + b, 0);
/** Prices follow how full the shelves are, never by more than a tenth in a day. */
export function reprice(m) {
  for (const g in GOODS) { const held = has(m, 'kura', g) + has(m, 'store', g) + has(m, 'stalls', g) + has(m, 'workshop', g) + (g === 'rice' ? has(m, 'kura', 'paddy') * .1 : 0), goal = GOODS[g].price * clamp(((GOODS[g].target ?? 10) / Math.max(held, .5)) ** .35, .7, 1.8); m.price[g] += clamp(goal - m.price[g], -m.price[g] * .1, m.price[g] * .1); }
}
export function spoil(m, days, compost) { for (const place in m.stock) for (const g in m.stock[place]) { const rate = GOODS[g]?.spoils; if (!rate) continue; const lost = m.stock[place][g] * rate * days * (place === 'kura' ? .6 : 1); m.stock[place][g] -= lost; m.spoiled += lost; compost.raw += lost * .4; } }
