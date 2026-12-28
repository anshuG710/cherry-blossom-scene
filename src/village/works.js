// Water, power, warmth and waste: what the village runs on, and what happens when there is not enough of it.
import { clamp, smooth, towards } from './random.js';
import { sites } from './plan.js';
import { sunHeight } from './calendar.js';
import { newPlant, tickPlant, balance } from './plant.js';

const TANK = 60, FIRE_RESERVE = 20, POND = 95, BATTERY = 60, HEAD = 1.8, SOLAR = Object.values(sites).reduce((a, s) => a + (s.solar ?? 0), 0);
export const LIMITS = { tank: TANK, pond: POND, battery: BATTERY, reserve: FIRE_RESERVE, solar: SOLAR };
export const newWorks = () => ({ tank: 46, ground: .6, filter: .15, pond: 80, sluice: 0, effluent: .1, sewage: 0, flow: .5, hydro: 0, solar: 0, battery: 27, load: 0, served: 1, on: Object.fromEntries(Object.keys(sites).map(id => [id, 1])), worn: { hydro: .1, lines: .1 }, bus: .9, cover: 0, used: 0, made: 0, drawn: 0, short: 0, bins: { food: 4, dry: 3 }, recycling: 14, plant: newPlant() });

/** Since the station was built people cook and heat water with electricity, the mill hulls rice with a motor and the shop keeps things cold. */
const DEMAND = 2.1, MEALS = h => .9 * Math.exp(-(((h - 6.6) / .7) ** 2)) + 1.3 * Math.exp(-(((h - 18.3) / .9) ** 2));

/** A quarter of an hour or so. `present` counts who is in each building; `work` marks machines that are running. */
export function tickWorks(k, world, now, hours, present, running) {
  const { climate: w } = world, days = hours / 24;
  // Spring water: rain sinks in, and comes out clear at the foot of the hill weeks later. Muddy days clog the sand filter.
  k.ground = clamp(k.ground + (w.rain * .0032 + (w.snow > .1 && w.temperature > 2 ? .004 : 0)) * hours - k.ground * .024 * days, .08, 1); k.flow = towards(k.flow, clamp(.28 + k.ground * .3 + w.rain * .05, .2, 1.4), .12 * hours); k.filter = clamp(k.filter + (.035 + w.rain * .014) * days);
  const spring = 12.6 * (.35 + .95 * k.ground) * (1 - k.filter * .7) * days * smooth(0, .5, k.on.tank); k.tank = Math.min(TANK, k.tank + spring);
  // Taps: people use about 150 litres a day at home, mostly morning and evening, plus kitchens and animals.
  const rhythm = .25 + 1.9 * Math.exp(-(((now.hour - 7) / 1.4) ** 2)) + 2.3 * Math.exp(-(((now.hour - 19) / 2) ** 2)), people = world.people.length, wanted = (people * .15 * rhythm * .92 + .5 * (now.hour > 7 && now.hour < 18 ? 2 : .1)) * days;
  const give = Math.min(wanted, Math.max(0, k.tank - (world.fire ? 0 : FIRE_RESERVE * .5))); k.tank -= give; k.drawn += give; k.dryTaps = give < wanted * .6; k.sewage += give * .8;
  // Everything that went down a drain crosses the reed bed before the river gets it.
  const treat = Math.min(k.sewage, 13 * days * (.35 + .65 * world.land.reeds)); k.sewage -= treat; k.effluent = clamp(towards(k.effluent, clamp(.34 - world.land.reeds * .3 + k.sewage * .02 + (w.temperature < 4 ? .08 : 0)), .5 * days));
  k.pond = clamp(k.pond + (k.flow * 62 * days) + w.rain * .12 * hours - .8 * days, 0, POND);
  // Power: the station carries the village, the sun helps by day, and the old mill wheel turns a small dynamo. P = 9.81·Q·H·η.
  const station = tickPlant(k.plant, k, world, hours);
  const Q = Math.min(.26, .13 + k.flow * .22); k.hydro = 9.81 * Q * HEAD * .6 * (1 - world.wild.debris * .7) * (1 - k.worn.hydro * .35); k.solar = SOLAR * .8 * Math.max(0, sunHeight(now.turn, now.hour)) ** 1.15 * (1 - w.cloud * .78) * (1 - k.cover * .85); k.cover = clamp(k.cover + w.snowfall * .14 * hours - Math.max(0, w.temperature) * .03 * hours);
  const dark = smooth(.12, -.05, sunHeight(now.turn, now.hour)), loads = {}; let load = 0;
  for (const id in sites) { const s = sites[id], here = present[id] ?? 0, awake = now.hour > 5.5 && now.hour < 22.3; loads[id] = s.load * (s.kind === 'home' ? .34 + (here && awake ? .5 + dark * .7 : 0) + (w.temperature < 7 && here ? .55 : 0) : s.vital ? .5 + (here ? .4 : 0) : here ? .55 + dark * .5 + (running[id] ? .6 : 0) : .1) * DEMAND + (s.kind === 'home' && here ? MEALS(now.hour) : 0); load += loads[id]; }
  const lamps = dark * 1.9, charging = world.bus.at === 'home' && k.bus < .98 && k.battery > 9 ? 3.2 : 0; load += lamps + charging;
  // Least needed goes first. The clinic, the pumps, the firehouse and the mill keep their light longest.
  let have = k.hydro + k.solar + station, room = k.battery / Math.max(hours, .01); const order = Object.keys(sites).sort((a, b) => (sites[b].vital ? 1 : 0) - (sites[a].vital ? 1 : 0) || (sites[a].kind === 'home' ? -1 : 1) - (sites[b].kind === 'home' ? -1 : 1)), scarce = k.battery < 5, spend = kw => { const direct = Math.min(have, kw); have -= direct; const rest = kw - direct; if (rest <= 0) return 1; if (room >= rest) { room -= rest; k.battery -= rest * hours; return 1; } return direct / kw; };
  let served = 0; for (const id of order) { const vital = sites[id].vital, level = scarce && !vital ? Math.min(spend(loads[id] * .3), 1) * .3 : spend(loads[id]); k.on[id] = towards(k.on[id], level, hours * 6); served += loads[id] * level; }
  k.lamps = scarce ? .35 : spend(lamps); if (charging) { const got = spend(charging); k.bus = Math.min(1, k.bus + got * charging * hours / 60); }
  const stored = Math.min(Math.max(0, have), (BATTERY - k.battery) / hours / .93); k.battery = clamp(k.battery + stored * hours * .93, 0, BATTERY); balance(k.plant, Math.max(0, station - Math.max(0, have - stored)), hours); k.load = load; k.served = served / Math.max(.01, load - lamps - charging); k.used += served * hours; k.made += (k.hydro + k.solar + station) * hours; if (k.served < .9) k.short += hours;
  k.worn.hydro = clamp(k.worn.hydro + .03 * days); k.worn.lines = clamp(k.worn.lines + (.015 + w.storm * .8 + w.snowfall * .03) * days); if (k.worn.lines > .9) for (const id of ['homeE2', 'hut5', 'hut6']) k.on[id] = 0;
  k.bins.food += people * .12 * days; k.bins.dry += people * .16 * days;
}
