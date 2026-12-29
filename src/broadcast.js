// What is on television. The valley has a station of its own, and nothing on it was filmed yesterday: its cameras stand by the
// river, in the fields and at the temple, and it goes where something is happening just now. Plain rules without a picture, so
// that they can be checked: where a camera stands, what it looks at, and what is written underneath. television.js does the filming.
import { ground } from './landscape.js';
import { flood, paddies, onBath, siteAt } from './village/plan.js';
import { busyWith } from './village/talk.js';
import { isChild } from './village/people.js';
import { clamp } from './village/random.js';

export const STATION = 'Valley TV';
/** What one can turn to. The first follows whatever goes on; the others stay with their subject. */
export const CHANNELS = [
  { id: 'live', name: 'Live from the valley' }, { id: 'river', name: 'River and bridge', stands: ['bridge', 'arch', 'river', 'cherry', 'mill'] },
  { id: 'fields', name: 'From the fields', stands: ['paddies', 'pasture', 'mill'], at: /^(paddy|plot|pasture|orchard|barn|racks|coop|hives|compost)/ }, { id: 'temple', name: 'Temple and pagoda', stands: ['steps', 'ghat', 'temple', 'pagoda', 'bell'], at: /^(mandir|ghat|pati|temple|belltower)/ },
  { id: 'people', name: 'Somebody’s day' },
];

const out = w => w.people.filter(p => !p.hidden && !p.away && p.x !== undefined && !siteAt(p.x, p.z)), near = (w, x, z, r, are = () => true) => out(w).filter(p => Math.hypot(p.x - x, p.z - z) < r && are(p)), dark = w => w.now.hour > 19.6 || w.now.hour < 5;
const count = (n, one, many) => n === 1 ? `One ${one}` : `${['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'][n] ?? n} ${many}`, first = p => p.name.split(' ')[0];
const bloom = w => { const s = w.signs; return s.blossom > .5 ? 'In full blossom.' : s.blossom > .08 ? 'The petals are falling.' : s.autumn > .5 ? 'Its leaves have turned.' : s.leaf > .3 ? 'Green, and full of sparrows.' : w.climate.snow > .3 ? 'Asleep under the snow.' : 'Bare, and waiting for spring.'; };
const level = () => flood.rise > .06 ? `The river stands ${Math.round(flood.rise * 100)} centimetres above its usual mark.` : 'The river keeps to its usual mark.';

/** The fixed cameras: from here to there while the shot lasts, what is looked at, how wide, and what is said about it. `worth` is how much there is to see. */
export const STANDS = {
  cherry: { from: [24.4, 3.2, 26], to: [22.6, 3.4, 23.6], look: [5, 5.7, -8], fov: 40, title: 'The old cherry', line: bloom, worth: w => 1 + 1.2 * w.signs.blossom + .6 * w.signs.autumn },
  bridge: { from: [18.5, 3, 17], to: [17.2, 2.7, 18.6], look: [10.4, 1.6, 9], fov: 44, title: 'The bridge', line: level, worth: w => 1.2 + 6 * flood.rise + .3 * Math.min(3, near(w, 10.4, 9, 9).length) },
  arch: { from: [7.6, 1.12, 20], to: [8.3, 1.18, 17.6], look: [10.2, 1.8, 9], fov: 50, title: 'Under the bridge', line: level, worth: () => .9 + 5 * flood.rise },
  river: { from: [2.8, 1.5, -13], to: [2.2, 1.6, -16.5], look: [1.4, 1.4, -34], fov: 46, title: 'The river above the bridge', line: w => w.climate.rain > .7 ? 'Rain on the water.' : dark(w) ? 'The lanterns are lit along both banks.' : level(w), worth: w => 1 + 4 * flood.rise + (dark(w) ? .5 : 0) },
  mill: { from: [9.6, 1.9, 36.6], to: [8.8, 1.9, 35], look: [.2, 2.4, 29.6], fov: 48, title: 'The water mill', line: w => w.people.some(p => p.at === 'mill' && p.doing) ? 'Somebody is milling rice.' : 'The wheel turns all day long.', worth: w => .8 + (w.people.some(p => p.at === 'mill' && p.doing) ? .6 : 0) },
  steps: { from: [-1.2, 1.5, -26.6], to: [-.4, 1.4, -28], look: [7.4, 1.5, -31.6], fov: 46, title: 'The temple steps', line: w => { const n = w.people.filter(p => p.doing && onBath(p.x, p.z)).length; return n ? `${count(n, 'neighbour is', 'neighbours are')} in the river for a dip.` : flood.rise > .12 ? 'Too much water for bathing today.' : dark(w) ? 'Lamps float down from here at nightfall.' : 'From here the lamps go down the river.'; }, worth: w => 1 + 2.2 * Math.min(2, w.people.filter(p => p.doing && onBath(p.x, p.z)).length) },
  ghat: { from: [1, 2.6, -37.5], to: [1.8, 2.5, -36], look: [8.2, 1.3, -30.6], fov: 48, title: 'By the temple', line: w => near(w, 8, -31.4, 6).length ? `${count(near(w, 8, -31.4, 6).length, 'person', 'people')} at the water.` : 'Nobody at the water just now.', worth: w => .7 + .5 * Math.min(3, near(w, 8, -31.4, 6).length) },
  temple: { from: [9.4, 4.2, -24.5], to: [10.6, 4, -25.4], look: [20.5, 4.2, -38], fov: 50, title: 'The Shiva temple', line: w => { const n = near(w, 18.4, -36.8, 9).length; return n > 1 ? `${count(n, 'person', 'people')} in the courtyard.` : dark(w) ? 'The lamps burn through the evening.' : 'A quiet hour in the courtyard.'; }, worth: w => .9 + .45 * Math.min(5, near(w, 18.4, -36.8, 9).length) },
  pagoda: { from: [-24.5, 4.6, -46], to: [-25.6, 4.8, -46.6], look: [-36.4, 9, -60], fov: 52, title: 'The pagoda', line: 'Five roofs, and one mountain behind them.', worth: w => dark(w) ? .2 : .8 },
  bell: { from: [-30, 9, -128], to: [-29, 9.6, -129.4], look: [-34, 12, -150], fov: 48, title: 'The bell tower', line: w => `It has just gone ${w.now.hour % 12 < 1 ? 'twelve' : ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'][Math.floor(w.now.hour % 12) - 1]}.`, worth: w => (dark(w) ? -.4 : .6) + (w.now.hour % 1 < .2 ? 1.6 : 0) },
  paddies: { from: [-29.4, 5.2, 24], to: [-31.4, 4.9, 22], look: [-46, 1.6, 2], fov: 46, title: 'The paddies', line: w => { const all = paddies.map(p => w.land.fields[p.id]), ripe = all.filter(f => f.stage === 'ripe').length, n = w.people.filter(p => p.doing && /^paddy/.test(p.at ?? '')).length; return ripe ? `The rice is ripe, and ${n ? `${count(n, 'person is', 'people are').toLowerCase()} out cutting it.` : 'tomorrow it is cut.'}` : all.some(f => f.stage === 'racked') ? 'The rice hangs on the racks to dry.' : all.some(f => /grow|green|plant/.test(f.stage)) ? 'The rice stands in water and grows.' : 'The fields are resting.'; }, worth: w => .9 + 2.2 * Math.min(1, paddies.filter(p => w.land.fields[p.id].stage === 'ripe').length) },
  pasture: { from: [-42, 4, 45.6], to: [-43.4, 3.7, 44.4], look: [-53, 1.6, 34], fov: 46, title: 'The pasture', line: w => `${count(w.herd.cows.length, 'cow', 'cows')}, and all of them chewing.`, worth: w => dark(w) ? .3 : .9 },
  square: { from: [27.6, 4.2, 6.4], to: [29.4, 4, 6.8], look: [46, 2.4, 10], fov: 46, title: 'The village square', line: w => w.festival && near(w, 43, 12, 12).length > 5 ? `${w.festival.name}, and everybody is here.` : near(w, 43, 12, 12).length > 2 ? `${count(near(w, 43, 12, 12).length, 'person', 'people')} on the square.` : 'All quiet on the square.', worth: w => 1 + .4 * Math.min(6, near(w, 43, 12, 12).length) },
  playground: { from: [37.6, 3.4, -4.6], to: [38.2, 3.1, -5.6], look: [45.4, 1.5, -12], fov: 50, title: 'The playground', line: w => near(w, 43.9, -10.6, 9, isChild).length ? 'School is out.' : 'Waiting for school to be over.', worth: w => .4 + .9 * Math.min(3, near(w, 43.9, -10.6, 9, isChild).length) },
  inn: { from: [-10.8, 3, -4.6], to: [-11.8, 2.9, -5.2], look: [-18, 3.1, -18], fov: 44, title: 'The old inn', line: 'Somebody in there is watching television.', worth: w => dark(w) ? 1.2 : .7 },
};

/** Who makes the best picture, and why: whoever is hard at work, in company or in the water before whoever is only on the way somewhere. */
export function castOf(w, where = null) {
  return out(w).filter(p => !where || where.test(p.at ?? '')).map(p => ({ p, worth: (p.doing ? 1.2 : .5) + (/scythe|bind|rack|plant|hammer|saw|split|dubki|splash|scoop|cook|milk|toll|dance|play/.test(p.pose ?? '') && p.doing ? 1.6 : 0) + (p.at === 'pier' || p.pose === 'fish' ? .5 : 0) + (isChild(p) ? .3 : 0) + (p.plan?.kind === 'sleep' ? -1 : 0) - (dark(w) && p.z < -70 && !p.doing ? 2 : 0) }));   // nobody films the unlit stairs to the bell at night
}
const portrait = (w, p) => ({ id: p.id, who: p.id, title: `${p.name}, ${p.age}`, line: `${busyWith(w, p).replace(/^on the way: (at home|in the bath|asleep|eating at home|having a drink at home|at breakfast)$/i, 'on the way home').replace(/^./, c => c.toUpperCase())}.`, long: 13, fov: 36 });
const stand = (w, id) => { const s = STANDS[id]; return { id, title: s.title, line: (typeof s.line === 'function' ? s.line(w) : s.line).replace(/^./, c => c.toUpperCase()), from: s.from, to: s.to, look: s.look, fov: s.fov, long: 11 }; };

/** The next shot on this channel, never the same one twice running. `seen` lists what was on lately, newest first; `roll()` is a number from 0 to 1; `can(id)` is false for somebody no camera gets a clear view of. */
export function nextShot(w, channel, seen = [], roll = Math.random, can = () => true) {
  const c = CHANNELS.find(c => c.id === channel) ?? CHANNELS[0], stale = id => { const i = seen.indexOf(id); return i < 0 ? 0 : i ? 2.6 / (1 + i * .55) : 9; }, wantsWho = c.id === 'people' || (c.id === 'live' || c.at) && seen.length > 0 && !w.people.some(p => p.id === seen[0]), pool = [];
  if (c.id === 'people' || wantsWho) for (const { p, worth } of castOf(w, c.id === 'people' ? null : c.at)) if (worth > .3 && p.id !== seen[0] && can(p.id)) pool.push({ who: p, score: worth - stale(p.id) + roll() * .9 });
  // At night, with everybody indoors, there is still the river to look at.
  if (!pool.length) for (const id of c.stands ?? Object.keys(STANDS)) pool.push({ id, score: STANDS[id].worth(w) - stale(id) + roll() * .7 });
  const best = pool.reduce((a, b) => b.score > a.score ? b : a); return best.who ? portrait(w, best.who) : stand(w, best.id);
}

/** What the weather looks like, in two words. */
export const skyWord = c => c.storm > .4 ? 'Thunderstorm' : c.snowfall > .1 ? 'Snow' : c.rain > 2.5 ? 'Heavy rain' : c.rain > .2 ? 'Rain' : c.mist > .4 ? 'Mist' : c.cloud > .72 ? 'Cloudy' : c.cloud > .4 ? 'Some cloud' : 'Clear';
/** The line that runs along the bottom now and then: what the village tells itself, and what the sky is up to. */
export function ticker(w, n = 0) {
  const c = w.climate, h = Math.floor(w.now.hour), m = Math.floor(w.now.minute % 60 / 10) * 10, lines = [`${w.now.date}, ${h}:${String(m).padStart(2, '0')}. ${skyWord(c)}, ${Math.round(c.temperature)} degrees.`, ...(flood.rise > .06 ? [`${level()} Please mind the steps.`] : []), ...w.news.slice(0, 4).map(n => n.text)]; return lines[n % lines.length];
}

/** Where a camera could stand to show somebody: a little to the side of where they look, never inside a wall, and with nothing in between. `clear(from, to)` feels for walls. */
export function viewOf(p, clear = () => true, roll = Math.random) {
  const start = (roll() < .5 ? 1 : -1) * (.45 + roll() * .4), y = p.y ?? ground(p.x, p.z), head = { x: p.x, y: y + 1.15, z: p.z };
  for (const far of [4.4, 3.4]) for (const off of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.3, -2.3, 3.1]) { const a = (p.turn ?? 0) + start + off, x = p.x + Math.sin(a) * far, z = p.z + Math.cos(a) * far; if (siteAt(x, z)) continue; const at = { x, y: Math.max(ground(x, z), y - .6) + 1.55, z }; if (at.y - head.y < 2.2 && clear(head, at)) return { dx: x - p.x, dy: at.y - y, dz: z - p.z }; }
  return null;
}
export const share = (t, long) => clamp(t / long);
