// The fish, as schools that go where the food is. Sweetfish graze the stony shallows by day and in summer; cherry trout rise
// to insects at dawn and dusk; char want cold water and climb the fish pass at the weir to spawn; carp stir the pond when
// it is warm. `n` is kilos of living fish. An angler does well only where a school is, and only when it feeds.
import { clamp, smooth, towards } from './random.js';

/** Stretches of water from the weir down to the pier, and the pond. `z` is the middle of each. */
export const REACHES = { upper: { z: -55.2, name: 'above the weir' }, pool: { z: -41.5, name: 'the pool below the weir' }, run: { z: -18, name: 'the stony run' }, bend: { z: 22, name: 'the bend below the bridge' }, pier: { z: 37, name: 'the deep water by the pier' }, pond: { name: 'the irrigation pond' } };
export const RIVER = ['upper', 'pool', 'run', 'bend', 'pier'];
const bell = (h, at, wide) => Math.exp(-(((h - at) / wide) ** 2)), dusk = h => Math.max(bell(h, 6, 1.7), bell(h, 18.3, 1.8));
// kind: its number in angling.js. `likes`: how good each stretch is to it. `eats`: its appetite from 0 to 1 by hour, warmth and insects.
export const SPECIES = {
  ayu: { kind: 4, name: 'sweetfish', part: .4, likes: { pool: .5, run: 1, bend: .9, pier: .5 }, rests: 'pool', eats: (h, t) => (.25 + .75 * bell(h, 12.5, 4)) * smooth(7, 17, t) },
  yamame: { kind: 5, name: 'cherry trout', part: .34, likes: { pool: 1, run: .8, bend: .7, pier: .8 }, rests: 'pier', eats: (h, t, insects) => (.15 + .85 * dusk(h)) * (.45 + .55 * clamp(insects)) * smooth(0, 6, t) },
  iwana: { kind: 6, name: 'char', part: .26, likes: { upper: 1, pool: .8, run: .4 }, rests: 'pool', eats: (h, t) => (.2 + .8 * dusk(h)) * (1 - .6 * smooth(19, 28, t)) },
  carp: { kind: 7, name: 'carp', part: 0, likes: { pond: 1 }, rests: 'pond', eats: (h, t) => (.3 + .7 * bell(h, 14.5, 4)) * smooth(8, 18, t) },
};
// `least`: below this many kilos everything that is caught goes back.
export const newShoals = () => ({ ayu: { n: 47, least: 22, at: 'run' }, yamame: { n: 40, least: 20, at: 'pool' }, iwana: { n: 31, least: 15, at: 'pool' }, carp: { n: 19, least: 11, at: 'pond' } });
export const riverFish = x => x.shoals.ayu.n + x.shoals.yamame.n + x.shoals.iwana.n;

/** An hour for the fish: they grow, breed and move. `x` is the wild state, `works` tells how much water the fish pass gets. */
export function tickShoals(x, world, now, hours) {
  const days = hours / 24, t = world.climate.temperature, warm = smooth(4, 21, t), S = x.shoals, holds = 170 * smooth(.2, .9, x.river); x.pressure ??= {};
  for (const id in S) { const f = S[id], d = SPECIES[id], room = id === 'carp' ? 30 * (.4 + .6 * clamp(world.works.pond / 60)) : holds * d.part; let rate = .085 * (.4 + .6 * warm) * (.6 + .4 * x.insects); if (id === 'iwana' && now.season === 2) rate *= x.climbed > .5 ? 1.6 : .5; f.n = Math.max(1, f.n + f.n * rate * (1 - f.n / Math.max(3, room)) * days); }
  for (const r in x.pressure) x.pressure[r] = towards(x.pressure[r], 0, .9 * days);
  // Char climb in autumn, if the pass has water enough to swim in.
  if (now.season === 2 && (world.works.plant?.pass ?? .2) > .1) x.climbed = clamp((x.climbed ?? 0) + .25 * days); else if (now.season === 0) x.climbed = 0;
  for (const id in S) { if (id === 'carp') continue; const f = S[id], d = SPECIES[id], hungry = d.eats(now.hour, t, x.insects); let best = f.at, top = -9; for (const r in d.likes) { if (r === 'upper' && f.at !== 'upper' && !(x.climbed > .3)) continue; const s = d.likes[r] * (.3 + hungry) + (r === d.rests ? .5 * (1 - hungry) : 0) - (x.pressure[r] ?? 0) * .6 + (r === f.at ? .22 : 0) + Math.sin(now.day * 2.3 + REACHES[r].z + id.length) * .12; if (s > top) { top = s; best = r; } } f.at = best; }
  x.fish = riverFish(x);
}
/** How well fishing goes at a stretch right now, 0 to about 1. */
export function prospect(x, reach, now, climate) { let sum = 0; for (const id in x.shoals) { const f = x.shoals[id], d = SPECIES[id], full = id === 'carp' ? clamp((f.n - 6) / 14) : clamp((f.n - 14) / 32), near = f.at === reach ? 1 : (d.likes[reach] ?? 0) * .18; sum += near * full * d.eats(now.hour, climate.temperature, x.insects); } return clamp(sum * (1 - .5 * (x.pressure?.[reach] ?? 0)), 0, 1.3); }
/** Which kind takes the hook here: weighted by who is about and hungry. */
export function whoBites(x, reach, now, climate, chance) { const list = Object.keys(x.shoals).map(id => [id, (x.shoals[id].at === reach ? 1 : (SPECIES[id].likes[reach] ?? 0) * .18) * Math.max(0, x.shoals[id].n - 5) * (.1 + SPECIES[id].eats(now.hour, climate.temperature, x.insects))]); let sum = list.reduce((a, b) => a + b[1], 0) * chance; for (const [id, k] of list) if ((sum -= k) <= 0 && k > 0) return id; return list.find(l => l[1] > 0)?.[0] ?? null; }
/** Out of the water, or back into it. */
export function caught(x, id, kg, reach) { const f = x.shoals[id]; if (!f) return; f.n = Math.max(1, f.n - kg); x.pressure ??= {}; if (kg > 0) x.pressure[reach] = clamp((x.pressure[reach] ?? 0) + .035); x.fish = riverFish(x); }
export const byKind = kind => Object.keys(SPECIES).find(id => SPECIES[id].kind === kind);
