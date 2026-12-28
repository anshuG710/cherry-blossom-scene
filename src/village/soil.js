// Fields, orchard, bees and compost. Nothing grows by decree: every crop takes water, warmth and nitrogen, loses some to
// weeds and insects, and what leaves the soil has to be put back as compost, straw and leaves, as a satoyama does it.
import { clamp, smooth, towards } from './random.js';
import { paddies, plots, orchard } from './plan.js';
import { seasonSigns } from './calendar.js';

// Days from sowing to harvest in the village's short year, harvest in kg/m², nitrogen drawn, warmth wanted.
export const CROPS = {
  rice: { days: 13.6, yield: .56, draws: .5, cool: 9, name: 'rice' },
  greens: { days: 4.4, yield: 2.1, draws: .26, cool: 2, name: 'spring greens and onions' },
  summer: { days: 5.6, yield: 3.2, draws: .36, cool: 11, name: 'aubergine, tomato and cucumber' },
  soy: { days: 8, yield: .34, draws: -.22, cool: 9, name: 'soybeans' },
  daikon: { days: 5, yield: 4, draws: .3, cool: 3, name: 'daikon and cabbage' },
};
export function newLand() {
  return {
    fields: Object.fromEntries([
      ...paddies.map((p, i) => [p.id, { kind: 'paddy', area: p.w * p.d, stage: 'fallow', crop: null, work: 0, grow: 0, health: 1, n: .5, om: .55 + (i % 3) * .04, water: .1, moist: .5, weeds: .25, pests: 0, rack: 0, dry: 0, fed: 0, ducks: 0, last: 0 }]),
      ...plots.map((p, i) => [p.id, { kind: 'plot', area: p.w * p.d, stage: 'growing', crop: ['greens', 'greens', 'daikon'][i], work: 0, grow: [.35, .7, .9][i], health: 1, n: .55, om: .6, water: 0, moist: .6, weeds: .15, pests: 0, rack: 0, dry: 0, fed: 0, last: 0 }]),
    ]),
    orchard: { set: .6, grow: 0, ripe: 0, pruned: .4, health: 1 }, grass: { pasture: .7, meadow: .7 }, reeds: .5,
    bees: { strength: .5, honey: 9, forage: .5 }, compost: { raw: 420, mature: 760, turned: .6 }, coppice: Array.from({ length: 6 }, (_, i) => i * 3.2), leaves: 30, pollination: .5, lost: 0, seeds: .5,
  };
}
/** The crop a kitchen field gets next. Soybeans take turns with the rest, because they give nitrogen back. */
export function nextCrop(id, yearDay, year) { if (yearDay < 4) return 'greens'; if (yearDay < 12) return (Number(id.slice(-1)) + year) % 3 === 0 ? 'soy' : 'summer'; if (yearDay >= 15 && yearDay < 22) return 'daikon'; if (yearDay >= 28) return 'greens'; return null; }

/** One hour in every field. `world` gives weather, water and wildlife; harvests and losses are reported back. */
export function tickLand(land, world, now, hours) {
  const { climate: w, wild, works } = world, days = hours / 24, signs = seasonSigns(now.turn), rain = w.rain * hours, warm = smooth(2, 22, w.temperature), sun = 1 - w.cloud * .45;
  const bees = land.bees, blooming = signs.flowers * (.4 + land.grass.meadow * .6) + (now.yearDay < 4 ? .7 * signs.blossom : 0) + Object.values(land.fields).filter(f => f.crop && f.crop !== 'rice' && f.grow > .35 && f.grow < .7).length * .12;
  const flying = clamp(1 - w.rain) * smooth(7, 15, w.temperature) * (1 - w.wind * .4); bees.forage = blooming * flying;
  bees.strength = clamp(bees.strength + (bees.forage * .5 - .12 - (now.season === 3 ? .02 : .06) * bees.strength) * days, .12, 1); bees.honey = Math.max(0, bees.honey + (bees.forage * bees.strength * 3.4 - .22) * days);
  land.pollination = clamp(bees.strength * .75 + wild.insects * .3) * flying;

  for (const id in land.fields) {
    const f = land.fields[id], crop = CROPS[f.crop], live = f.stage === 'growing' && crop;
    // Water: rain, the channel for paddies, and what the air takes.
    if (f.kind === 'paddy') {
      const wanted = f.stage === 'flooding' || f.stage === 'flooded' ? .8 : live ? f.grow > .84 ? 0 : f.grow > .45 && f.grow < .52 ? .25 : .7 : 0, lead = wanted - f.water;
      if (lead > 0 && works.sluice > .05) { const take = Math.min(lead, 2.2 * days * works.sluice, works.pond / 14); f.water += take; works.pond -= take * 10; }
      f.water = clamp(f.water + rain * .009 - (wanted ? .11 : 1.6) * days * (.5 + warm), 0, 1.05); f.moist = towards(f.moist, f.water > .1 ? 1 : .35, (f.water > .1 ? 6 : .35) * days); if (f.stage === 'flooding' && f.water > .62) { f.stage = 'flooded'; f.work = 0; }
    } else f.moist = clamp(f.moist + rain * .05 - (.26 + warm * .3) * sun * days);
    // Soil life turns what was dug in into food for roots; bare wet soil loses some of it to the river.
    const released = Math.min(f.om, f.om * (.02 + .055 * warm) * days * (f.moist > .2 ? 1 : .4)); f.om -= released * .5; f.n = clamp(f.n + released * 1.15 - (live ? 0 : rain * .0012 * f.n));
    if (f.stage === 'fallow' || f.stage === 'stubble') f.n = clamp(f.n + .018 * days * warm);                // milk vetch between crops
    f.weeds = clamp(f.weeds + f.weeds * (1 - f.weeds) * (f.stage === 'flooded' || f.water > .4 ? .34 : .5) * warm * days * (f.ducks ? -2.2 : 1.4) + .012 * warm * days, .02, 1);
    if (!live) { f.pests = towards(f.pests, 0, days); if (f.stage === 'racked') { f.dry = clamp(f.dry + (w.rain > .2 ? -.5 : .55 + sun * .4 + w.wind * .3) * days); if (w.rain > 3) f.rack -= f.rack * .06 * days; } continue; }
    const pressure = clamp(wild.insects * 1.1 - wild.frogs * .35 - wild.swallows * .3 - (f.ducks ? .5 : 0)); f.pests = clamp(f.pests + (pressure * .5 * warm - f.pests * .35) * days);
    const drink = f.kind === 'paddy' ? smooth(.02, .3, Math.max(f.water, f.grow > .8 ? 1 : f.moist * .6)) : smooth(.08, .35, f.moist), food = .45 + .55 * smooth(.02, .32, f.n), heat = smooth(crop.cool - 5, crop.cool + 7, w.temperature + 5);
    const step = days / crop.days * (.25 + .75 * drink) * food * (.15 + .85 * heat) * (.8 + .3 * sun) * 1.12; f.grow = Math.min(1, f.grow + step); f.n = clamp(f.n - crop.draws * step + (f.ducks ? .02 * days : 0));
    f.health = clamp(f.health - ((1 - drink) * .2 + f.weeds * .055 + f.pests * .1 + (1 - food) * .1 + (w.storm > .6 && f.grow > .7 ? .5 : 0) + (w.temperature < crop.cool - 8 ? .1 : 0)) * days + (f.weeds < .3 && f.pests < .3 ? .025 * days : 0), .08, 1);
    if (['summer', 'soy'].includes(f.crop) && f.grow > .35 && f.grow < .7) f.health = clamp(f.health + (land.pollination - .28) * .16 * days, .08, 1);
    if (f.grow >= 1) { f.stage = 'ripe'; f.work = 0; }
  }
  // Persimmons set fruit when the bees are out in late spring, swell all summer and colour as the nights cool.
  const o = land.orchard; if (now.yearDay >= 4 && now.yearDay < 8) o.set = clamp(o.set + (land.pollination * 1.5 - .3) * .28 * days, .1, 1); if (now.yearDay === 0) { o.grow = 0; o.ripe = 0; }
  if (now.yearDay >= 7 && now.yearDay < 24) o.grow = clamp(o.grow + days / 11.5 * (.5 + .5 * warm)); if (o.grow >= 1 && !o.done && now.yearDay >= 17) { o.done = true; o.ripe = orchard.trees.length * 24 * o.set * (.7 + .3 * o.pruned) * o.health; } if (now.yearDay < 7) o.done = false; o.pruned = towards(o.pruned, .1, .03 * days);
  if (o.ripe > 0 && now.season === 3) { const fall = Math.min(o.ripe, 22 * days); o.ripe -= fall; land.compost.raw += fall * .5; world.wild.fallen = (world.wild.fallen ?? 0) + fall * .5; }   // windfalls feed birds, then soil
  const g = land.grass, meadow = signs.green * (.3 + .7 * warm) * (w.dry > 4 ? .6 : 1); g.pasture = clamp(g.pasture + g.pasture * (1.05 - g.pasture) * .75 * meadow * days + .01 * days * meadow - (1 - signs.green) * .02 * days, .05, 1); g.meadow = clamp(g.meadow + (.2 + .8 * signs.green - g.meadow) * .2 * days);
  land.reeds = clamp(land.reeds + (signs.green * .16 - .02) * days, .1, 1); land.leaves = Math.min(260, land.leaves + (now.yearDay > 18 && now.yearDay < 26 ? 34 : 1.5) * days);
  const c = land.compost, done = Math.min(c.raw, c.raw * (.05 + .13 * c.turned) * (.35 + .65 * warm) * days); c.raw -= done; c.mature += done * .52 - c.mature * .02 * days; c.turned = towards(c.turned, .1, .16 * days);
  land.coppice = land.coppice.map(age => age + days * .22);                                               // coppice comes again from the stool; cut at about fifteen
}
/** What stands ready to be cut, in kg, off one field. */
export const standing = f => f.crop ? CROPS[f.crop].yield * f.area * (.25 + .75 * f.health) : 0;
export const paddyStage = (land, stage) => paddies.filter(p => land.fields[p.id].stage === stage);
