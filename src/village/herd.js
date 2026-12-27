// Animals people keep. They eat, drink, give milk and eggs, breed, and their dung goes back to the fields.
import { clamp, smooth } from './random.js';

export const newHerd = () => ({
  cows: [{ name: 'Hanako', full: .8, milk: 3, health: 1, due: 41 }, { name: 'Botan', full: .8, milk: 4, health: 1, due: null }, { name: 'Sumire', full: .7, milk: 2, health: 1, due: null }],
  calves: [], goats: 3, goatFull: .8, hens: 18, chicks: [], henFull: .8, eggs: 9, broody: 0, ducks: 14, ducksAt: 'barn', hay: 760, grain: 60, dung: 40, shut: false, out: false, lost: 0,
});
export function tickHerd(h, world, now, hours) {
  const { climate: w, land, wild } = world, days = hours / 24, log = world.tell;
  h.out = now.hour > 6.6 && now.hour < 17.6 && w.storm < .4 && w.snow < .4 && w.rain < 5; h.shut = now.hour < 5.6 || now.hour > 18.8;
  const heads = h.cows.length + h.calves.length * .4 + h.goats * .16;
  // Out of doors they graze; in the barn they eat hay, if somebody has put it out.
  const grazing = h.out && land.grass.pasture > .12; if (grazing) land.grass.pasture = clamp(land.grass.pasture - heads * .026 * days * 2, .05, 1);
  for (const c of h.cows) { c.full = clamp(c.full + (grazing ? 1.9 : 0) * days - .95 * days); c.milk = Math.min(16, c.milk + 11.5 * days * smooth(.05, .5, c.full) * (c.due && c.due - now.day < 3 ? .3 : 1)); c.health = clamp(c.health + (c.full > .2 ? .1 : -.25) * days - (c.milk > 15 ? .12 * days : 0), .1, 1); }
  h.goatFull = clamp(h.goatFull + (grazing ? 1.9 : 0) * days - .9 * days); h.henFull = clamp(h.henFull - .9 * days + (h.shut ? 0 : .35 * days * (.4 + wild.insects)));
  h.eggs += h.hens * .82 * days * smooth(.05, .4, h.henFull) * (now.season === 3 ? .55 : 1); if (h.eggs > 70) h.eggs = 70; h.dung += (heads * 16 + (h.hens + h.ducks) * .08) * days;
}
/** What happens once a day: births, growing up, and the fox. */
export function dayHerd(h, world, now, dice) {
  for (const c of h.cows) if (c.due === now.day) { h.calves.push({ name: dice.pick(['Kikyo', 'Tsubaki', 'Ayame', 'Yomogi']), born: now.day }); c.due = null; world.tell(`${c.name} had a calf in the night, and it was standing by milking time.`, 'good'); }
  h.calves = h.calves.filter(c => { if (now.day - c.born < 30) return true; world.earn('coop', 90000, 'a grown calf sold to a dairy down the valley'); return false; });
  if (now.yearDay === 20) { const c = h.cows.find(c => !c.due); if (c) c.due = now.day + 21; }
  if (now.season < 2 && h.hens + h.chicks.length < 24 && h.eggs > 5 && dice.chance(.3)) { const n = 3 + Math.floor(dice.next() * 3); h.eggs -= n; h.chicks.push(...Array(n).fill(now.day)); world.tell(`${n} chicks hatched under a broody hen.`, 'good'); }
  const grown = h.chicks.filter(d => now.day - d >= 6).length; h.chicks = h.chicks.filter(d => now.day - d < 6); h.hens += grown;
  if (!h.checked && world.wild.foxes > .9 && dice.chance(.12)) { h.hens = Math.max(6, h.hens - 1); h.lost++; world.tell('A fox took a hen from the yard before the door was shut.', 'bad'); }
}
