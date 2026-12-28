// Wild lives, as numbers that lean on each other. Insects feed frogs and swallows; frogs need the flooded paddies; voles
// feed the foxes and the owl; fish need clean water. 1 is what the valley carries in a good year.
import { clamp, smooth, towards } from './random.js';
import { seasonSigns } from './calendar.js';
import { newShoals, tickShoals } from './shoals.js';

export const newWild = () => ({ insects: .35, frogs: .4, swallows: .15, sparrows: .8, voles: .7, foxes: .8, owls: .8, deer: .9, fish: 118, shoals: newShoals(), pressure: {}, climbed: 0, river: .92, litter: .08, debris: .1, fallen: 0, variety: .8 });
export function tickWild(x, world, now, hours) {
  const { climate: w, land, works } = world, days = hours / 24, warm = smooth(4, 21, w.temperature), signs = seasonSigns(now.turn), fields = Object.values(land.fields);
  const flooded = fields.filter(f => f.water > .3).length / 9, green = land.grass.meadow, live = v => clamp(v, .02, 1.6);
  x.insects = live(x.insects + (x.insects * (1.7 * warm * (.35 + .65 * green) * (1 - x.insects / 1.5) - .42 * x.frogs - .36 * x.swallows - .1 * x.sparrows - (1 - warm) * .5) + .03) * days);
  x.frogs = live(x.frogs + (x.frogs * (.95 * x.insects * (.25 + .75 * flooded) * (1 - x.frogs / 1.4) - .2 - (1 - warm) * .12) + .02) * days);
  const nests = now.season < 2 ? smooth(.03, .12, now.turn) * clamp(.5 + x.insects * .6) : now.season === 2 ? 1 - smooth(.56, .66, now.turn) : 0; x.swallows = clamp(towards(x.swallows, nests, .3 * days), 0, 1.4);
  x.sparrows = live(x.sparrows + (x.sparrows * (.35 * (.4 + .4 * x.insects + (fields.some(f => f.stage === 'racked' || f.stage === 'ripe') ? .5 : 0)) * (1 - x.sparrows / 1.3) - .14)) * days);
  x.voles = live(x.voles + (x.voles * (.85 * (.3 + .7 * green) * (1 - x.voles / 1.5) - .28 * x.foxes - .26 * x.owls)) * days);
  x.foxes = clamp(x.foxes + x.foxes * (.22 * x.voles - .17) * days, .25, 1.4); x.owls = clamp(x.owls + x.owls * (.16 * x.voles - .12) * days, .3, 1.3);
  x.deer = clamp(x.deer + (.05 * signs.green * (1.3 - x.deer) - .03 * (w.snow > .3 ? 1 : 0)) * days, .4, 1.4);
  // The river: rain washes soil and litter in, reeds and pickers take them out again.
  x.litter = clamp(x.litter + (.02 + w.rain * .012) * days, 0, 1); x.debris = clamp(x.debris + (.05 + w.wind * .06 + w.rain * .05 + (now.season === 2 ? .12 : 0)) * days, 0, 1);
  x.river = clamp(towards(x.river, clamp(1 - works.effluent * .55 - x.litter * .3 - w.rain * .012), .35 * days), .1, 1);
  tickShoals(x, world, now, hours);                             // each kind of fish by itself (shoals.js)
  const lives = [x.insects, x.frogs, x.swallows || .02, x.sparrows, x.voles, x.foxes, x.owls, x.deer, x.fish / 120, land.bees.strength], sum = lives.reduce((a, b) => a + b, 0); x.variety = -lives.reduce((a, v) => a + (v / sum) * Math.log(v / sum), 0) / Math.log(lives.length);
}
