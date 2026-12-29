// Weather as something that happens to the village: fronts come and go by season, and temperature, moisture, wind and
// lightning follow from them. The clock hands out one front after another; everything else is worked out from the front.
import { clamp, smooth, towards } from './random.js';
import { sunHeight, seasonWarmth } from './calendar.js';

// rain mm/h, cloud 0–1, mist 0–1, wind 0–1, storm 0–1
export const FRONTS = {
  clear: { rain: 0, cloud: .15, mist: 0, wind: .35, storm: 0 },
  breezy: { rain: 0, cloud: .35, mist: 0, wind: .8, storm: 0 },
  cloudy: { rain: 0, cloud: .8, mist: .1, wind: .45, storm: 0 },
  mist: { rain: 0, cloud: .6, mist: 1, wind: .12, storm: 0 },
  shower: { rain: 2.2, cloud: .85, mist: .15, wind: .5, storm: 0 },
  rain: { rain: 5, cloud: 1, mist: .3, wind: .5, storm: 0 },
  storm: { rain: 16, cloud: 1, mist: .2, wind: 1, storm: 1 },
  snow: { rain: 1.8, cloud: .95, mist: .35, wind: .3, storm: 0 },
};
// How likely each front is, by season; summer opens with the plum rains.
const ODDS = [
  { clear: 5, breezy: 2, cloudy: 2, mist: 1.6, shower: 2, rain: 1.2, storm: .2 },
  { clear: 5, breezy: 1.4, cloudy: 2, mist: .6, shower: 1.6, rain: 1.6, storm: 1.5 },
  { clear: 5, breezy: 2.2, cloudy: 2, mist: 1.8, shower: 1.4, rain: 1.2, storm: .8 },
  { clear: 4.4, breezy: 2, cloudy: 2.4, mist: .8, shower: .5, rain: .3, snow: 3, storm: 0 },
];
export const newClimate = () => ({ front: 'clear', until: 1440 * 1.35, pinned: null, rain: 0, snowfall: 0, cloud: .15, mist: 0, wind: .35, storm: 0, temperature: 13, humidity: .6, wet: 0, snow: 0, dry: 0, warmth: 0, flash: 0, rained: 0, high: 0 });

function nextFront(w, now, dice) {
  const odds = { ...ODDS[now.season] }; if (now.season === 1 && now.seasonDay < 2) { odds.rain *= 3; odds.shower *= 2; }
  if (w.dry > 2) { odds.shower += w.dry; odds.rain += w.dry; }                                        // no drought lasts for ever in a wet valley
  delete odds[w.front === 'clear' ? '' : w.front]; let roll = dice.next() * Object.values(odds).reduce((a, b) => a + b, 0);
  for (const name in odds) if ((roll -= odds[name]) <= 0) return name; return 'clear';
}
/** `minutes` of weather. `now` comes from calendar.js. */
export function tickClimate(w, now, minutes, dice) {
  if (w.pinned) w.front = w.pinned; else if (now.t >= w.until) { w.front = nextFront(w, now, dice); w.until = now.t + ({ storm: 130, shower: 150, mist: 220 }[w.front] ?? 420) * dice.range(.6, 1.5); }
  const f = FRONTS[w.front], k = 1 - Math.exp(-minutes / 22), ease = (key, goal) => { w[key] += (goal - w[key]) * k; };
  ease('cloud', f.cloud); ease('mist', Math.max(f.mist, smooth(4, 5.6, now.hour) * (1 - smooth(7, 8.6, now.hour)) * w.humidity * (1 - w.wind) * .7)); ease('wind', f.wind); ease('storm', f.storm);
  const sun = Math.max(0, sunHeight(now.turn, now.hour)), season = seasonWarmth(now.turn);
  w.warmth += (sun * (1 - w.cloud * .7) - w.warmth) * (1 - Math.exp(-minutes / 150));                 // the ground answers the sun late
  ease('temperature', season - 4 + w.warmth * 13 - w.cloud * 1.2 - (f.rain ? 2.4 : 0) - (w.front === 'snow' ? 3 : 0));
  const wanted = f.rain * (w.front === 'storm' ? 1 : .9), cold = w.temperature < 1.6 || w.front === 'snow'; ease('rain', cold ? 0 : wanted); ease('snowfall', cold ? wanted : 0);
  if (w.rain < .02) w.rain = 0; if (w.snowfall < .02) w.snowfall = 0;
  ease('humidity', clamp(.52 + w.cloud * .22 + (w.rain ? .22 : 0) + w.mist * .2 - w.warmth * .2));
  const hours = minutes / 60, drying = (.12 + sun * (1 - w.cloud * .8) * .55 + w.wind * .18) * (1.1 - w.humidity) * hours;
  w.wet = clamp(w.wet + w.rain * .32 * hours + (w.snow > .05 && w.temperature > 1 ? .2 * hours : 0) - drying);
  w.snow = clamp(w.snow + w.snowfall * .13 * hours - Math.max(0, w.temperature - .5) * .012 * hours - w.rain * .03 * hours);
  w.dry = w.rain + w.snowfall > .3 ? towards(w.dry, 0, hours * .5) : w.dry + hours / 24; w.rained += (w.rain + w.snowfall) * hours;
  // The river: every slope sheds its rain into it within the half hour, melting snow helps, and it takes the rest of the day to run off.
  { const fed = clamp(1 - Math.exp(-w.rain / 3.2) + (w.snow > .1 && w.temperature > 2 ? .25 : 0)), now = w.high ?? 0; w.high = now + (fed - now) * (1 - Math.exp(-minutes / (fed > now ? 20 : 150))); if (w.high < .002) w.high = 0; }
  // Lightning: in a full storm about one flash every village quarter of an hour.
  w.flash = w.storm > .5 && dice.chance(1 - Math.exp(-minutes * .11 * w.storm)) ? dice.range(.4, 1) : 0;
  return w;
}
/** One word a neighbour would use. */
export const sky = w => w.storm > .5 ? 'thunderstorm' : w.snowfall > .3 ? 'snow' : w.rain > 3 ? 'rain' : w.rain > .3 ? 'showers' : w.mist > .55 ? 'mist' : w.cloud > .65 ? 'overcast' : w.wind > .65 ? 'fresh wind' : w.cloud > .3 ? 'some cloud' : 'clear';
/** What the river does, in a neighbour's words. */
export const river = w => w.high > .8 ? 'in flood' : w.high > .45 ? 'high and brown' : w.high > .15 ? 'up a little' : 'low and clear';
/** How unpleasant it is to be outdoors, 0–1. */
export const harsh = w => clamp(w.rain / 7 + w.snowfall / 6 + w.storm * .6 + Math.max(0, 3 - w.temperature) * .03 + Math.max(0, w.temperature - 31) * .06);

/** Whatever was pinned is over: a new front is on its way within the hour. */
export const clearSpell = (w, now) => { w.until = now.t + 20; };
