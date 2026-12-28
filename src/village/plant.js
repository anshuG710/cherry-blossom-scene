// The hydropower station as numbers. The river is held back by a weir; what the gate lets in passes a coarse rack, a
// settling basin, the canal and a fine rack, and falls through the penstock into a crossflow turbine. Its generator runs
// at a steady speed because whatever the village does not use is burnt as heat in the ballast heaters, which dry the
// harvest. Leaves, sand and storms work against it, so somebody has to come by with a rake and a spade.
import { clamp, smooth, towards } from './random.js';
import { weir } from './plan.js';

/** Cubic metres a second the turbine is built for, what always stays in the river for the fish, and full speed in turns a minute. */
export const DESIGN = 1.0, LEFT = .45, TURNS = 380, HEAD = weir.up - weir.down;
export const newPlant = () => ({ gate: 1, river: 2, take: 1, pass: 1, spill: 1, over: 0, fine: .06, silt: .12, head: HEAD, turns: TURNS, able: 14, power: 0, hertz: 50, dump: 0, heat: 0, running: true, stopped: '', since: 0, made: 0, dues: {} });

/** What the water could give now, in kilowatts. `k` holds the wear and the river's flow, `debris` what drifts in it. */
export function tickPlant(p, k, world, hours) {
  const { climate: w, now } = world, days = hours / 24, debris = world.wild.debris;
  p.river = 1.35 + k.flow * 2.1 + w.rain * .22;
  // Leaves that get past the first rack settle on the second; sand and gravel fill the basin and the canal, most of it in a flood.
  p.fine = clamp(p.fine + (.07 + debris * .3 + w.wind * .05 + (now.season === 2 ? .16 : 0) + w.rain * .03) * days * p.take); p.silt = clamp(p.silt + (.035 + w.rain * .05 + w.storm * .12) * days);
  p.take = Math.max(0, Math.min(DESIGN * p.gate * (1 - debris * .82) * (1 - p.silt * .45), p.river - LEFT)); p.pass = p.running ? p.take * (1 - p.fine * .72) : 0; p.over = p.take - p.pass; p.spill = p.river - p.take;
  p.head = HEAD - Math.min(.5, w.rain * .035) - .09 - .24 * p.pass * p.pass; p.able = p.pass < .16 ? 0 : 9.81 * p.pass * p.head * .76 * (1 - k.worn.hydro * .35);
  if (p.running && p.pass < .16) stop(p, world, debris > .7 ? 'the rack at the weir is choked' : p.fine > .7 ? 'the forebay rack is choked with leaves' : 'there is too little water');
  if (p.running && w.storm > .72 && world.dice.chance(.10 * hours)) stop(p, world, 'lightning tripped it');
  p.turns = towards(p.turns, p.running ? TURNS : 0, hours * 30); return p.able;
}
function stop(p, world, why) { p.running = false; p.stopped = why; p.since = world.t; p.able = p.pass = 0; world.tell(`The power station stopped: ${why}. The lamps run on the battery until someone sees to it.`, 'bad'); }
/** Someone stands at the panel: does it run again? */
export function start(p, k, world) {
  const flow = Math.min(DESIGN * p.gate * (1 - world.wild.debris * .82) * (1 - p.silt * .45), p.river - LEFT) * (1 - p.fine * .72);
  if (p.running) return true; if (flow < .24 || world.climate.storm > .72) return false; p.running = true; p.stopped = ''; world.tell('The turbine is running again.', 'good'); return true;
}
/** After the loads are met: `used` kilowatts went to the village and `stored` into the battery; the rest is ballast. */
export function balance(p, used, hours) { p.power = p.able; p.dump = Math.max(0, p.able - used); p.hertz = p.running ? 50 + clamp(.4 - p.fine, -.4, .2) - smooth(.92, 1.05, used / Math.max(.1, p.able)) * 1.4 : 0; p.heat = clamp(p.heat + (p.dump * .035 - .12) * hours); p.made += p.able * hours; }
