// The village on paper: what stands where, who uses it, and which ground is kept for what.
// Pure data and small helpers, with no imports, so the terrain, the shaders, the path finder, the simulation and the
// builders all read the same plan. North (-z) is upstream; the river runs south. A building faces its local +z,
// so angle 0 looks south, PI/2 east, -PI/2 west and PI north.
import { hutPlaces, torii, pagoda } from '../places.js';
import { hillWays } from '../bellhill.js';

const W = -Math.PI / 2, E = Math.PI / 2, N = Math.PI, S = 0;

/** Local (x to the side, z to the front) to world, for anything with x, z and angle. */
export function toWorld(site, lx, lz) {
  const c = Math.cos(site.angle ?? 0), s = Math.sin(site.angle ?? 0);
  return { x: site.x + lx * c + lz * s, z: site.z - lx * s + lz * c };
}
export function toLocal(site, x, z) {
  const c = Math.cos(site.angle ?? 0), s = Math.sin(site.angle ?? 0), dx = x - site.x, dz = z - site.z;
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}
/** A place to be: where to stand, which way to look, and what the body does there. */
const spot = (x, z, turn = 0, pose = 'stand', tag = pose) => ({ x, z, turn, pose, tag });
/** Somewhere to sit: x and z are where the hips rest, `up` how high the seat is over the ground of the site, `edge` how far it reaches
 * in front of the hips. People walk up to the spot before it and let themselves down; `swivel` is for a chair at a desk, sat on sideways. */
const seat = (x, z, turn, up, edge, pose = 'sit', tag = pose, more = {}) => { const way = turn + (more.swivel ?? 0), ahead = more.ahead ?? .38; return { ...spot(x + Math.sin(way) * ahead, z + Math.cos(way) * ahead, turn, pose, tag), seat: { x, z, up, edge, ...more } }; };
const cushion = (x, z, turn, up, tag) => seat(x, z, turn, up, .4, 'floor', tag, { floor: true, ahead: .23 });
const row = (n, from, to, make) => Array.from({ length: n }, (_, i) => make(from + (to - from) * (n > 1 ? i / (n - 1) : .5), i));

// ── Buildings ────────────────────────────────────────────────────────────────
// stuff: what stands on the floor, as [x0, z0, x1, z1], so that people go round it (rooms.js); porch: the same outside the door.
// w: width along the front, d: depth, floor: height of the floor over the ground, open: people are seen inside.
// Public buildings keep a low floor and a ramp, so a wheelchair, a pram or a cane gets in as easily as anyone.
export const sites = {
  store: { name: 'Yorozuya general store', kind: 'shop', gap: [-4.1, 3.4], door: 1.5, x: 33.8, z: .5, angle: S, w: 9, d: 7, floor: .2, open: true, load: .7,
    stuff: [[-4.5, -3.5, 2.8, -2.95], [-4.5, -3, -3.85, 2.5], [-3.1, -.72, -.85, .55], [3.45, -.9, 4.1, .3], [1.25, 1.05, 3.95, 1.95], [3.2, .5, 4, 1.1]], porch: [[-4.05, 3.82, .15, 4.42], [2.7, 3.75, 3.3, 4.35]],
    spots: [spot(2.6, .6, 0, 'stand', 'keeper'), spot(2.4, 2.3, N, 'stand', 'buyer'), spot(1.2, 2.5, N, 'stand', 'buyer'), spot(-1.4, 1.0, W, 'stand', 'buyer'), spot(-2.4, -1, 0, 'reach', 'stock')] },
  workshop: { name: 'Carpentry and smithy', kind: 'works', gap: [-3.4, 3.4], x: 34.5, z: 18.8, angle: N, w: 8, d: 6, floor: .1, open: true, load: 1.6,
    stuff: [[-1.1, -3, 3.6, -2.65], [-3.5, -2.4, -2.6, -2], [2.9, -2.9, 3.6, -1.9], [-3.9, -1.2, -3.1, -.4], [-2.5, -.75, -1.3, .1], [.3, -.8, 3.6, .2], [-4, .8, -3.1, 1.6], [2.8, 1.6, 4, 2.8]],
    spots: [spot(-1.9, .5, N, 'hammer', 'work'), spot(1.7, .7, N, 'saw', 'work'), spot(0, 2.2, 0, 'stand', 'buyer')] },
  hall: { name: 'Community hall', kind: 'hall', gap: [-2.6, 5.4], x: 55, z: 7, angle: W, w: 12, d: 8, ramp: { x: -1.6, wide: 1.7, long: 2.52 }, floor: .28, open: true, load: .5, solar: 7, treads: [{ x: 0, z: 3.42, w: 12, d: 1.28, top: .3625 }, { x: 1.55, z: 4.42, w: 3.5, d: .5, top: .14 }],
    stuff: [[-6, -1.8, -2.6, -1.15], [-3.35, -1.2, -2.65, 1.2], [-1.75, -.05, 4.8, .75], [1.2, -4, 2.4, -3.2], [-6, .4, -5.3, 2.4], [4, -4, 5.9, -3.2], [-6, 2.6, -2.6, 2.85], [4.3, 2.65, 6, 2.85]],
    spots: [spot(-3.9, -.96, N, 'cook', 'cook'), ...row(4, -1.6, 3.8, x => cushion(x, -.55, 0, .355, 'table')), ...row(4, -1.6, 3.8, x => cushion(x, 1.25, N, .355, 'table')), ...[-.35, 2.95, .45, 2.2].map(x => seat(x, 3.88, 0, .3625, .18, 'sit', 'veranda', { roof: true, solid: true }))] },
  clinic: { name: 'Clinic and pharmacy', kind: 'clinic', gap: [-1.1, 1.1], x: 54, z: 21.8, angle: W, w: 9, d: 7, ramp: { x: 0, wide: 1.9, long: 1.62 }, front: 4.62, floor: .18, open: true, load: 1.0, vital: true, solar: 4,
    stuff: [[1.1, -3.5, 4.5, -2.95], [-2.3, -3.5, -.9, -3.3], [-4.2, -2.7, -3.15, -.7], [-3.1, -2.05, -1.8, -1.45], [-2.7, -1.3, -2.15, -.8], [3.9, -2.5, 4.5, -.7], [-4.5, -.5, -3.7, .5], [-4.5, .5, -2.5, .7], [1.3, .3, 4.1, 1.1], [3.5, 2.5, 4.4, 3.3]],
    spots: [spot(-1.75, -.2, 2.36, 'stand', 'doctor'), seat(-1.1, -.9, W, .60, .15, 'sit', 'patient'), spot(2.7, -.2, 0, 'stand', 'nurse'), spot(2.7, 1.5, N, 'stand', 'collect'), ...row(3, -.6, 1.4, x => seat(x, 1.80, 0, .655, .23, 'sit', 'wait'))] },
  school: { name: 'Village school', kind: 'school', gap: [3.5, 5.7], x: 55, z: -13, angle: W, w: 13, d: 7, ramp: { x: 4.6, wide: 2.0, long: 2.52 }, front: 5.52, level: 1.62, floor: .28, open: true, load: .9, solar: 6,
    stuff: [[2.9, -3.5, 6.5, -3], [5.9, -3, 6.5, -.9], [-6.5, -2.2, -4.85, 2.4], ...[-2.4, -.8, .8, 2.4].flatMap(x => [-1.2, .8].map(z => [x - .7, z - .37, x - .16, z + .37])), [-3.1, 2.08, -2.56, 2.82]],
    spots: [spot(-4.7, .1, E, 'teach', 'teacher'), ...[-2.4, -.8, .8, 2.4].flatMap(x => [-1.2, .8].map(z => seat(x + .10, z, W, .69, .18, 'desk', 'desk', { table: .965, swivel: z < 0 ? E : W }))), seat(-2.3, 2.45, W, .69, .18, 'desk', 'desk', { table: .965, swivel: E }), spot(4.9, .2, W, 'stand', 'teacher')] },
  firehouse: { name: 'Volunteer fire station', kind: 'fire', gap: [-2.5, 2.5], x: 50, z: 34.5, angle: W, w: 6, d: 6, floor: .08, open: true, load: .2, vital: true,
    stuff: [[-1.1, -2, 1, 1.2], [-3, -2.6, -2.6, 1.8], [1.7, -3, 3, -2.4], [2, 1.2, 3, 2.6]],
    spots: [spot(-1.6, 2.2, 0, 'stand', 'crew'), spot(0, 2.6, 0, 'stand', 'crew'), spot(1.6, 2.2, 0, 'stand', 'crew')] },
  busstop: { name: 'Bus stop', kind: 'bus', gap: [-1.6, 1.6], x: 44.4, z: 26.4, angle: W, w: 3.4, d: 1.7, floor: .06, open: true, load: .05, treads: [{ x: 0, z: .35, w: 4.6, d: 3.1, top: .06 }],
    spots: [...[-.9, 0, .9].map(x => seat(x, -.44, 0, .505, .21, 'sit', 'wait', { roof: true })), spot(0, 1.5, 0, 'stand', 'wait')] },
  recycling: { name: 'Recycling station', kind: 'waste', gap: [-2.3, 2.3], x: 33.5, z: 42, angle: E, w: 5, d: 3.4, floor: .05, open: true, load: .05,
    spots: [spot(-1.2, 1.4, N, 'reach', 'drop'), spot(1.2, 1.4, N, 'reach', 'drop')] },
  hydro: { name: 'Hydropower station', kind: 'power', gap: [-2.7, 2.7], door: 1.3, x: -9, z: -29.6, angle: W, w: 6.4, d: 4.8, level: .98, floor: .16, open: true, load: .25, vital: true,
    stuff: [[-2.58, -1.23, -1.22, .53], [-1.35, .17, .25, .67], [-.05, -.03, .95, .87], [1.05, -2, 3.05, -1.5], [2.67, .22, 3.09, 1.82]],
    spots: [spot(-1.9, 1.35, N, 'reach', 'work'), spot(.4, 1.55, N, 'reach', 'work'), spot(2.05, -.35, N, 'reach', 'meter')] },
  mill: { name: 'Water mill', kind: 'mill', gap: [-1.1, 1.1], x: .3, z: 29.5, angle: W, w: 6, d: 5, floor: .3, open: true, load: .1, vital: true,
    stuff: [[-2.1, -1.9, -.4, -.3], [-.2, -.7, 1.2, -.5], [.8, -2.1, 1.5, -1.1], [1.8, -1.1, 2.5, -.9], [2, -2.5, 3, -1.9], [-2.9, 1.1, -1, 2.1]],
    spots: [spot(-1.2, 0, N, 'reach', 'work'), spot(1.3, .6, W, 'stand', 'work')] },
  kura: { name: 'Co-op storehouse', kind: 'kura', x: -19.5, z: 25.4, angle: N, w: 6, d: 5, floor: .35, load: .1, treads: [{ x: 0, z: 3.2, w: 2.2, d: .9, top: .25 }],
    spots: [spot(0, 3.3, N, 'reach', 'load'), spot(1.4, 3.3, N, 'reach', 'load')] },
  barn: { name: 'Barn', kind: 'barn', gap: [-1.9, 1.9], x: -38, z: 31, angle: E, w: 10, d: 7, floor: .06, open: true, load: .2, solar: 8,
    stuff: [[-4.8, -3.5, .2, -1.3], [1.1, -2.1, 2.5, -.7], [4.5, -.3, 5, 1.5]],
    spots: [seat(-2.42, -1.08, E, .37, .14, 'milk', 'milk', { ahead: .30, stool: true }), spot(1.4, 1.2, N, 'fork', 'feed'), spot(3.2, 2.4, 0, 'reach', 'load')] },
  coop: { name: 'Hen house', kind: 'coop', x: -29.6, z: 37.6, angle: S, w: 3, d: 2.2, floor: .5, load: .02, spots: [spot(0, 2, N, 'pick', 'eggs'), spot(1.6, 2.4, W, 'sow', 'feed')] },
  tank: { name: 'Spring, sand filter and water tank', kind: 'water', x: 50, z: -46, angle: S, w: 5, d: 5, floor: .3, load: .3, vital: true, spots: [spot(0, 3.4, N, 'reach', 'check')] },
  tower: { name: 'Fire watchtower and radio mast', kind: 'tower', x: 47.6, z: 40.6, angle: W, w: 2.6, d: 2.6, floor: .2, load: .3, vital: true, spots: [spot(0, 2, N, 'stand', 'check')] },
  homeE1: { name: 'House by the lane', kind: 'home', gap: [-2.7, 2.1], x: 34.5, z: -15, angle: S, w: 8.4, d: 6.4, floor: .5, open: true, load: .3, spots: [] },
  homeE2: { name: 'House under the hill', kind: 'home', gap: [-2.7, 2.1], x: 46.5, z: -31, angle: -.45, w: 8, d: 6.2, floor: .5, open: true, load: .3, spots: [] },
  house: { name: 'The old inn', kind: 'home', x: -18, z: -18, angle: .3, w: 9.4, d: 7.4, floor: .56, load: .32, front: 5.4, gate: { x: -17.4, z: -8.7 }, spots: [] },
  temple: { name: 'Pagoda', kind: 'temple', x: pagoda.x, z: pagoda.z, angle: S, w: 7.6, d: 7.6, floor: 1.1, load: .05, front: 5.6, spots: [spot(0, 5.6, N, 'pray', 'pray'), spot(1.3, 6, N, 'pray', 'pray')] },
};
hutPlaces.forEach((h, i) => { sites[`hut${i + 1}`] = { name: ['Mulberry farmhouse', 'Upper farmhouse', 'Pagoda farmhouse', 'Riverside farmhouse', 'Second farmhouse', 'North farmhouse', 'Bell keepers’ house'][i], kind: 'home', ...h, w: 6.6, d: 6.6, core: 2.67, treads: [{ x: 0, z: 2.92, w: 1.35, d: .5, top: .31 }], floor: .43, load: .26, front: 4.3, spots: [] }; });
// The Adhikaris came from the hills of Nepal and live between the river and the lane, near the temple they look after.
sites.homeN = { name: 'House of the temple keepers', kind: 'home', gap: [-2.7, 2.1], x: 14.8, z: -20.6, angle: W, w: 8.4, d: 6.4, floor: .5, open: true, load: .3, spots: [] };
// A Shiva temple in the old way of the Kathmandu valley: brick and carved timber under two tiled roofs, on three stone steps
// that are everybody's bench. It looks west over the river. How it is laid out is below, under "The temple".
sites.mandir = { name: 'Shiva temple', kind: 'mandir', x: 20.5, z: -38, angle: W, w: 9.2, d: 9.2, floor: 1.14, front: 4.9, load: .05, spots: [] };
// What every home shares: the floor around the hearth, bedding, the garden and the step by the door.
for (const site of Object.values(sites)) if (site.kind === 'home') {
  const f = site.d / 2; if (site.open) site.treads = [{ x: -.5, z: f + .61, w: site.w * .72, d: 1.02, top: site.floor - .018 }, { x: -.3, z: f + 1.35, w: 1.4, d: .55, top: .23 }];
  if (site.open) { const e = site.w / 2; site.stuff = [[-.78, -.78, .38, .38], [e - 2.5, -f, e, -f + .85], [-2.8, -f, -1.1, -f + .75], [-3.5, -2.25, -2.3, -1.55], [-e, -.45, -e + .7, 2.1]]; }
  site.spots.push(...(site.open ? [cushion(-1.62, -.2, E, site.floor + .075, 'hearth'), cushion(1.22, -.2, W, site.floor + .075, 'hearth'), cushion(-.2, 1.12, N, site.floor + .075, 'hearth'), cushion(-.2, -1.52, 0, site.floor + .075, 'hearth'), cushion(1.13, 1.23, W - .8, site.floor + .075, 'hearth'), spot(3.19, .94 - f, N, 'cook', 'cook')] : row(5, -1, 1, x => spot(x, 0, 0, 'floor', 'hearth'))),
    site.open ? seat(1.25, f + .92, 0, site.floor - .018, .20, 'sit', 'step', { solid: true }) : seat(-f - .4, f + 1.5, .6, .43, .17, 'sit', 'step', { loose: true }), spot(f + .9, .4, E, 'hang', 'laundry'), site.core ? spot(-f - .55, -.6, W, 'hoe', 'garden') : spot(-f - 2.72, -.6, E, 'hoe', 'garden'));      // beside the beds, not in them
}
/** Where a building is entered, just outside the door. */
const middle = s => s.door ?? (s.gap ? (s.gap[0] + s.gap[1]) / 2 : 0);
export const doorOf = id => { const s = sites[id]; return s.gate ?? toWorld(s, middle(s), (s.front ?? s.d / 2) + (s.kind === 'home' && s.open ? 1.95 : 1)); };
/** One step inside the door. */
export const hallOf = id => { const s = sites[id]; return toWorld(s, middle(s), s.d / 2 - .7); };

/** Everything feet cannot go through, indoors and by the shop's door outside it. */
for (const s of Object.values(sites)) s.solid = [...s.stuff ?? [], ...s.porch ?? []];

// ── Working land ─────────────────────────────────────────────────────────────
// Nine paddies step down from the western slope to the river. Each is a small basin behind a grassed bund.
export const paddies = [];
for (const [c, x] of [[0, -57], [1, -46], [2, -35]]) for (const [r, z] of [[0, -8.2], [1, 3.4], [2, 15]]) paddies.push({ id: `paddy${paddies.length + 1}`, name: `Paddy ${'ABC'[c]}${r + 1}`, x, z, angle: 0, w: 10, d: 10.4, level: [2.18, 1.84, 1.42][c] + [.24, .10, 0][r], column: c, row: r });
export const plots = [
  { id: 'plot1', name: 'North kitchen field', x: -9.4, z: 23.6, angle: 0, w: 8, d: 5.6 },
  { id: 'plot2', name: 'Middle kitchen field', x: -9.4, z: 31.2, angle: 0, w: 8, d: 5.6 },
  { id: 'plot3', name: 'South kitchen field', x: -9.4, z: 38.8, angle: 0, w: 8, d: 5.6 },
];
/** Six ridges with furrows between them: how high the soil lies at `x` across a kitchen field, and where one can stand. */
export const ridge = (p, x) => { const k = p.w * .168, u = Math.abs(x + p.w * .42 - Math.max(0, Math.min(5, Math.round((x + p.w * .42) / k))) * k); return u < .3 ? .15 : Math.max(0, .15 - (u - .3) * 2.1); };
export const furrows = [-.336, -.168, .168, .336];
export const orchard = { id: 'orchard', name: 'Persimmon orchard', x: -19.6, z: 38.6, angle: 0, w: 9, d: 12, trees: [-3, 0, 3].flatMap(x => [-4.4, -1.4, 1.6, 4.6].map(z => ({ x: -19.6 + x + (z % 2) * .3, z: 38.6 + z + x * .1 }))) };
export const pasture = { id: 'pasture', name: 'Pasture', x: -52.5, z: 35.6, angle: 0, w: 18, d: 17 };
export const pond = { id: 'pond', name: 'Irrigation pond', x: -55, z: -29, angle: 0, w: 12.5, d: 9.5, rim: 2.74, deep: 1.25 };
/** How far out in the pond's basin a spot lies: 0 in the middle, 1 at the rim. */
export const pondReach = (x, z) => (Math.abs((x - pond.x) / (pond.w / 2 - .3)) ** 3 + Math.abs((z - pond.z) / (pond.d / 2 - .3)) ** 3) ** (1 / 3);
/** Where people stand to fish in it, so no stones or reeds lie before their feet: along the east side and the south. */
export const pondGap = (x, z, wide = 0) => (x > pond.x + 3 && Math.abs(z - pond.z + .3) < 2.5 + wide) || (z > pond.z + 2 && Math.abs(x - pond.x - 3.3) < 1.3 + wide);
export const reedbed = { id: 'reedbed', name: 'Reed bed', x: 26, z: 45, angle: 0, w: 8, d: 10 };
export const hives = [[-14.6, 45.4], [-13.2, 46], [-15.9, 46.2]].map(([x, z]) => ({ x, z }));
export const compost = { x: -34, z: 43.4, angle: 0, w: 5, d: 2.6 };
export const woodyard = { x: -53, z: -47.5, angle: .5, w: 7, d: 5 };
export const playground = { x: 43.9, z: -10.6, angle: 0, w: 7.6, d: 14 };
export const plaza = { x: 43, z: 12, r: 7.6, tree: { x: 43.4, z: 12.2 } };
/** Six places to trade, each kept by one family: three framed stalls by the hall, three low platforms where goods are spread on a mat. */
export const stalls = [
  { id: 'stall0', name: 'Vegetable stall', x: 40.1, z: 3.9, angle: .1, home: 'mori', seller: 'yukimori', sign: '野菜', goods: ['veg', 'honey', 'soy', 'flower'] }, { id: 'stall1', name: 'Fruit, eggs and milk', x: 43.1, z: 3.5, angle: 0, home: 'maeda', seller: 'miumaeda', sign: '果物', goods: ['fruit', 'egg', 'milk', 'veg'] }, { id: 'stall2', name: 'Fish stall', x: 46.1, z: 3.9, angle: -.12, home: 'kato', seller: 'shunkato', sign: '鮮魚', goods: ['fish', 'dried'] },
  { id: 'stall3', name: 'Smith and joiner', x: 39.9, z: 20.5, angle: N + .05, home: 'nishi', seller: 'goronishi', sign: '鍛冶', goods: ['tools', 'craft'], mat: true }, { id: 'stall4', name: 'Bamboo weaver', x: 45.5, z: 20.7, angle: N - .1, home: 'adhikari', seller: 'bishaladhikari', sign: '竹細工', goods: ['craft', 'flower'], mat: true }, { id: 'stall5', name: 'Beans, tofu and pickles', x: 49.3, z: 13.3, angle: W, home: 'hara', seller: 'sachihara', sign: '豆腐・味噌', goods: ['soy', 'veg', 'rice'], mat: true },
];
/** Tea by the bus stop: a clay stove and a counter under a roof, and benches to sit and talk on. */
export const teaStall = { id: 'tea', x: 46.1, z: 25.3, angle: N, w: 3.4, d: 2.6 };
export const teaBenches = [[-1.35, 2.75, E], [1.35, 2.75, W]].map(([x, z, turn]) => ({ ...toWorld(teaStall, x, z), angle: teaStall.angle + turn }));
/** Fish dry here on bamboo racks, in the warm air that the power station has to spare. */
export const racks = { id: 'racks', x: -9.3, z: -25.1, angle: 0, w: 3.6, d: .9 };
/** Where people fish from the bank: along which stretch of water (shoals.js), and on which side. */
export const banks = [{ id: 'bankPool', reach: 'pool', side: 1, z: -41.5, name: 'The bank by the pool' }, { id: 'bankRun', reach: 'run', side: -1, z: -16.5, name: 'The bank by the stony run' }, { id: 'bankBend', reach: 'bend', side: 1, z: 21, name: 'The bank below the bridge' }];
/** Low things that stand in the way of feet. */
export const blocks = [{ ...toWorld(teaStall, 0, .55), angle: teaStall.angle, w: 3.3, d: .9 }, { ...racks, w: 3.7, d: 1 }, ...teaBenches.map(b => ({ ...b, w: 1.9, d: .5 }))];
export const taps = [{ id: 'tapE', x: 37.4, z: 14.6, angle: E }, { id: 'tapW', x: -21.6, z: 9.4, angle: W }];
export const hydrants = [{ x: 47.6, z: 16.4 }, { x: 37.6, z: 8 }, { x: 28, z: -13.6 }, { x: 26.5, z: -46 }, { x: -24.4, z: -24.6 }, { x: -33.6, z: -36.8 }, { x: -18.8, z: -48.6 }];
export const pier = { x: 4.8, z: 39.4, from: 1.6, to: 8.2, end: 8.33, half: .75 };
/** Handcarts, left where the last load came off. */
export const carts = [{ x: 40.3, z: .9, angle: Math.PI }, { x: -30.8, z: 33.6, angle: 2.2 }, { x: -36.2, z: 45.6, angle: 1.1 }];
export const parkBenches = [{ x: 40.1, z: 15.2, angle: 2.3 }, { x: 46.8, z: 14.8, angle: -2.2 }, { x: 46.6, z: 8.8, angle: -.9 }, { x: 39.8, z: 9.4, angle: .8 }, { x: -29.6, z: 21.8, angle: -2 }, { x: 40.4, z: -18, angle: 1.4 }];

// ── Water power ──────────────────────────────────────────────────────────────
// A stone weir holds the river back. Above it the water stands high enough to be led along the west bank, past a rack
// and a settling basin, down a stone canal to the forebay; a steel pipe drops it from there into the turbine.
/** `up` and `down` are the river's levels above and below the weir, z its crest; the face slopes down to `foot`. */
export const weir = { z: -51.6, foot: -48.6, up: 2.9, down: .19, sill: 2.72 };
/** How far the river has come up with the rain, in metres below the weir; at the very most `FLOOD`. The climate keeps it as a share (climate.high), the picture sets it. */
export const FLOOD = .36, flood = { rise: 0 };
/** The river on a dry day: what its bed and banks are measured from. */
export const lowWater = z => z < weir.z + .2 ? weir.up : weir.down;
/** Where the surface stands now. Held back above the weir it rises less, for there it spreads. */
export const waterAt = z => lowWater(z) + flood.rise * (z < weir.z + .2 ? .45 : 1);
/** Stonework that carries water beside the river: inner width across, and the water's height where it matters. */
export const waterworks = {
  intake: { x: -4.55, z: -53.4, angle: E, w: 1.3, d: 2.4, water: 2.88 },
  basin: { x: -7.1, z: -50.9, angle: 0, w: 2.2, d: 7, water: 2.86 },
  canal: { width: .95, water: [2.85, 2.76], line: [[-7.2, -47.4], [-7.9, -44.4], [-8.7, -41.6]] },
  forebay: { x: -9, z: -39.4, angle: 0, w: 2.7, d: 4.2, water: 2.75 },
  penstock: { x: -8.66, from: [-37.2, 1.98], to: [-32.9, 1.32], r: .36 },
  tailrace: { x: -5.6, z: -31.5, w: 1.35 },
};
const WALL = .26;
/** The same as plain boxes of ground that nobody can stand on. */
export const waterBoxes = [
  { ...waterworks.basin, w: waterworks.basin.w + WALL * 2, d: waterworks.basin.d + WALL * 2 }, { ...waterworks.forebay, w: waterworks.forebay.w + WALL * 2, d: waterworks.forebay.d + WALL * 2 },
  ...waterworks.canal.line.slice(1).map(([bx, bz], i) => { const [ax, az] = waterworks.canal.line[i]; return { x: (ax + bx) / 2, z: (az + bz) / 2, angle: Math.atan2(bx - ax, bz - az), w: waterworks.canal.width + WALL * 2, d: Math.hypot(bx - ax, bz - az) + .3 }; }),
  { x: waterworks.penstock.x, z: -35.1, angle: 0, w: 1.0, d: 4.6 },
];
/** Wooden poles that carry the lines, and which of them are joined. The first of the second row stands by the powerhouse. */
export const POLES = [[-5.4, 33.2], [-14.8, 29.4], [-24.4, 29.8], [-31.6, 27.2], [16.6, 33.4], [28.4, 35.4], [37.6, 34.6], [38, 24.6], [37.4, 16.8], [46.4, 1.6], [42.4, -1.7], [48.6, -20.6], [47.8, -36.4], [46.2, 27.8], [44.6, 40],
  [-13.8, -34.2], [-20.6, -42.6], [-23, -26.8], [-22.8, -10.6], [-23.6, 5], [-22.6, 17.6], [13.4, -28.4], [18.8, -45.8], [23.4, -13.4], [27, -30], [27.4, -44.2]].map(([x, z]) => ({ x, z }));
export const LINES = [[0, 1], [1, 2], [2, 3], [0, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [7, 13], [6, 14], [15, 16], [15, 17], [17, 18], [18, 19], [19, 20], [20, 2], [15, 21], [21, 24], [24, 25], [25, 22], [21, 23], [23, 10]];
/** Which pole feeds which building. */
export const DROPS = [[1, 'kura'], [3, 'barn'], [8, 'workshop'], [9, 'store'], [9, 'hall'], [10, 'homeE1'], [10, 'school'], [12, 'homeE2'], [12, 'tank'], [13, 'clinic'], [6, 'firehouse'], [14, 'tower'], [14, 'recycling'], [0, 'mill'], [15, 'hydro'], [16, 'hut3'], [16, 'hut2'], [17, 'hut1'], [18, 'house'], [22, 'hut6'], [22, 'hut5'], [23, 'hut4'], [21, 'homeN'], [21, 'mandir']];

// ── The temple ───────────────────────────────────────────────────────────────
/** A paved court on one level. Everything in it is laid out from the temple: x to its side (south), z out of its door (west). */
export const court = { x: 18.35, z: -36.85, angle: 0, w: 14.9, d: 15.3, level: 1.72, rise: .05 };
export const inCourt = (x, z, grow = 0) => Math.abs(x - court.x) < court.w / 2 + grow && Math.abs(z - court.z) < court.d / 2 + grow;
/** Three steps all round (half width, height), stairs in front, an open gallery behind carved posts, and the small brick room of the god. */
export const shrine = { tiers: [[4.6, .42], [3.95, .78], [3.3, 1.14]], stair: { wide: 2.2, long: 1.7 }, posts: 2.95, middle: 1.08, room: 1.45, door: .52 };
const inFront = (x, z, w, d, turn = 0) => ({ ...toWorld(sites.mandir, x, z), angle: W + turn, w, d, lx: x, lz: z });
export const nandi = inFront(0, 7.55, .95, 1.75);
export const bigBell = { ...inFront(-3.5, 6.1, 2.0, .55), high: 2.45, r: .33 };
export const lampRack = inFront(3.5, 6.1, 2.0, .62);
export const trident = inFront(-1.75, 5.85, .6, .6), censer = inFront(1.75, 5.85, .6, .6);
/** What a building is called in the middle of a sentence. */
export const called = id => /^(Shiva|Yorozuya)/.test(sites[id].name) ? sites[id].name : sites[id].name.toLowerCase();
/** A carved stone spout for washing hands and feet, fed by the spring. */
export const spout = inFront(-5.75, 3.4, 1.3, 1.9);
/** The rack where shoes wait while their people are in the temple: open boards beside the front corner, `across` pairs on each of its shelves. */
export const shoeStand = { ...inFront(5.65, 4.95, 2.0, .38), across: 7, shelves: 3, first: .13, rise: .30 };
/** Where pair number `i` stands, in the temple's own axes: over its court, toes to whoever comes for it. */
export const shoePlace = i => ({ x: shoeStand.lx + ((i % shoeStand.across + .5) / shoeStand.across - .5) * (shoeStand.w - .12), y: shoeStand.first + (shoeStand.shelves - 1 - Math.floor(i / shoeStand.across)) * shoeStand.rise, z: shoeStand.lz + .02 });
/** On the gallery or in the room of the god, where nobody wears shoes. The steps up to it are still outside. */
export const inTemple = (x, z) => { const p = toLocal(sites.mandir, x, z); return Math.max(Math.abs(p.x), Math.abs(p.z)) < shrine.tiers[2][0]; };
/** The rest shelter: a platform under a roof where people sit out the rain, and sing in the evening. */
export const pati = { x: 19.4, z: -30.7, angle: N, w: 4.8, d: 2.2, floor: .42 };
/** Stone steps down into the river. They fall .6 for every metre from `x` towards the water. */
export const ghat = { x: 8.0, z: -31.4, half: 1.7, to: 4.7, last: 5.6, foot: 3.8, top: court.level + court.rise, fall: .6, rise: .18, landing: 10.9 };
export const onGhat = (x, z) => Math.abs(z - ghat.z) < ghat.half && x > ghat.to && x < ghat.landing;
export const ghatHeight = x => ghat.top - Math.max(0, ghat.x - x) * ghat.fall;
/** Where one bathes: from the last dry step (`dry`) down under water and a little way out over the bed. Nobody walks here who has not come for it. */
export const bath = { from: 2.7, dry: 6.05, half: 1.5 };
export const onBath = (x, z) => x > bath.from && x <= ghat.last && Math.abs(z - ghat.z) < bath.half;
/** Height of the temple's floor over its court, from its own axes. */
export function shrineFloor(x, z) { const r = Math.max(Math.abs(x), Math.abs(z)), [, , [top, F]] = shrine.tiers; if (z > top - .02 && z < top + shrine.stair.long && Math.abs(x) < shrine.stair.wide / 2) return F * (1 - Math.max(0, z - top) / shrine.stair.long); for (let i = 2; i >= 0; i--) if (r < shrine.tiers[i][0]) return shrine.tiers[i][1]; return 0; }
/** Where feet may go on it: up the stairs, round the gallery, and one step in at the door. */
export function shrineOpen(x, z) {
  const ax = Math.abs(x), r = Math.max(ax, Math.abs(z)), { posts, middle, room, stair } = shrine; if (z > 2.6 && ax < stair.wide / 2 - .22) return true; if (r > posts + .12) return r > shrine.tiers[0][0] + .15;
  if (ax < .34 && z > .55 && z < room + .3) return true; if (r < room + .22) return false;
  for (const [a, b] of [[posts, posts], [posts, middle], [middle, posts]]) if (Math.abs(ax - a) < .3 && Math.abs(Math.abs(z) - b) < .3) return false; return true;
}
/** Solid things in the court. */
export const courtBoxes = [nandi, bigBell, lampRack, trident, censer, spout, shoeStand, { ...pati }];

// ── Ways ─────────────────────────────────────────────────────────────────────
// Feet choose the ways here, not a ruler: each is a loose line that joins doors, water, work and company.
const jog = (points, sway = .5) => points.flatMap((p, i) => { const q = points[i + 1]; if (!q) return [p]; const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 4)), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return Array.from({ length: n }, (_, k) => { const t = k / n, off = Math.sin(t * Math.PI) * sway * Math.sin(p[0] * 1.7 + p[1]); return [p[0] + (q[0] - p[0]) * t - (q[1] - p[1]) / l * off, p[1] + (q[1] - p[1]) * t + (q[0] - p[0]) / l * off]; }); });
/** The bus road goes on down the valley after the plan ends; shaders.js in shared.js knows the same curve. */
export const roadX = z => 41.6 - 5.5 * Math.sin((z - 50) * .035);
export const ways = [
  { width: 2.5, line: jog([[23.4, 8.6], [30, 9.2], [37, 10.4]], .3) },                                   // main street
  { width: 3.1, line: jog([[43, 18.5], [40.6, 27], [40, 38], [41.6, 50]], .4) },                         // bus road
  { width: 1.7, line: jog([[42.4, 6], [41.8, -2.6]]) }, { width: 1.2, line: jog([[39.4, -10], [36.8, -10.4], [34.4, -10.6]], .2) }, { width: 1.5, line: jog([[41.8, -2.6], [43.8, -3.4]]) }, { width: 1.3, line: jog([[41.8, -2.6], [39.4, -10], [39.6, -18], [40.8, -22], [44.6, -26.2]], .3) },
  { width: 1.8, line: [[48.6, 7], [50.6, 7]] }, { width: 1.8, line: jog([[46.6, 18], [50, 21.8]]) }, { width: 1.6, line: jog([[48, 1], [49.4, -4.4], [48.8, -8.4]]) },
  { width: 2.4, line: jog([[40.4, 33], [46, 34.5]], .2) }, { width: 1.4, line: jog([[40.2, 42], [36, 42]]) }, { width: .9, line: jog([[38.6, 45], [34, 47.6], [30.6, 45]]) }, { width: 1, line: jog([[46, 38], [45.6, 40.6]]) },
  { width: 1.1, line: jog([[24.4, 24], [27.4, 30], [33, 33], [40, 33]], .8) }, { width: 1.1, line: jog([[34.5, 14.8], [34.6, 10.4]]) },
  { width: .9, line: jog([[46.6, -27], [52, -34], [50, -42.4]], .8) },
  { width: 1.2, line: jog([[-7, 14], [-5, 20], [-3.6, 29.5], [-3.4, 38.6], [1.6, 39.4]], .4) }, { width: .9, line: jog([[-4.4, 27.4], [-14.4, 27.4]]) }, { width: .9, line: jog([[-4, 35], [-14.6, 35], [-14.8, 44]], .2) },
  { width: 1.3, line: jog([[-28.2, 23], [-30.6, 30], [-33, 31]]) }, { width: 1.1, line: jog([[-30.6, 30], [-33.2, 38.6], [-33.8, 41.4]]) }, { width: 1, line: jog([[-32.4, 35], [-29.6, 40]], .1) },
  { width: .8, line: jog([[-23.6, 9.2], [-29.4, 9.2]], .2) }, { width: .7, line: [[-29.5, -14.4], [-29.5, 21]] }, { width: .55, line: [[-29.5, 9.2], [-62, 9.2]] }, { width: .55, line: [[-29.5, -2.4], [-62, -2.4]] }, { width: .55, line: [[-40.5, -14], [-40.5, 20.8]] },
  { width: 1, line: jog([[-28.6, -14], [-29.5, -13]], .1) }, { width: .9, line: jog([[-32.6, -26], [-41, -25], [-48, -26.6]], .8) }, { width: 1, line: jog([[-39.4, -38], [-46, -42], [-50.6, -45]], .8) }, { width: 1, line: jog([[-26, -50], [-32, -52.6], [-36, -54.4]]) },
  { width: 1.2, line: jog([[10.4, -21], [10.4, -15], [14.6, -9.8], [20.9, -6.6]], .4) }, { width: 1.3, line: jog([[10.4, -21], [10.3, -26], [11.4, -29.6]], .2) },          // from the keepers' house to the temple, and to the road
  { width: 1.3, line: jog([[-25.2, -29.4], [-18, -30.8], [-12.9, -28.4]]) }, { width: .9, line: jog([[-13, -29.6], [-12.2, -38.6], [-10.6, -46.4], [-9.8, -55], [-5, -55.9]], .3) },          // to the powerhouse, and on along the canal
  ...hillWays,                                                                                           // up the valley to the bell
];
/** How far outside a paddy's bund a spot is; below zero is in the paddy. The bund runs along zero, round at the corners. */
export const offBund = (p, x, z) => { const a = Math.abs(x - p.x) - p.w / 2 + .33, b = Math.abs(z - p.z) - p.d / 2 + .33; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - .45; };
/** The block of ground the paddies take up, bunds and all: x and z from, to. */
export const PADDY_BLOCK = [-63.4, -28.6, -25.6, 24.4];
/** Stone-lined channels carry pond water past the paddies and what is left back to the river: x, z and the height of the water. */
export const channels = [
  { width: .52, line: [[-55, -23.4, 2.55], [-55, -21, 2.54], [-51.5, -17.6, 2.52], [-51.5, -4, 2.49], [-51.5, -.6, 2.36], [-51.5, 7.4, 2.34], [-51.5, 11, 2.25], [-51.5, 20.2, 2.22]] },
  { width: .46, line: [[-51.5, 20.2, 2.22], [-50.6, 20.9, 1.62], [-40.4, 21.4, 1.56], [-39.4, 21.4, 1.38], [-32.6, 21.4, 1.32]] }];
/** Slabs over the channels, where a bank between paddies meets them. */
export const slabs = [[-51.5, -2.4, 0], [-51.5, 9.2, 0], [-46, 21.12, E], [-40.5, 21.4, E], [-35, 21.4, E], [-32.4, 21.4, E]].map(([x, z, angle]) => ({ x, z, angle, w: 1.15, d: .8 }));

// ── Ground kept level ────────────────────────────────────────────────────────
// Every building stands on a cut-and-filled terrace, as farmhouses on a slope do. Without a level the pad takes the mean height.
const pad = (s, extra = 1.1, soft = 3) => ({ x: s.x, z: s.z, angle: s.angle ?? 0, w: s.w + extra * 2, d: s.d + extra * 2, soft, level: s.level });
export const terraces = [
  ...['store', 'workshop', 'hall', 'clinic', 'school', 'firehouse', 'recycling', 'mill', 'kura', 'barn', 'coop', 'tank', 'tower', 'homeE1', 'homeE2', 'homeN'].map(id => pad(sites[id], id === 'mill' ? .5 : 1.2)), pad(sites.hydro, 1, 2.6),
  { x: -7.1, z: -50.9, angle: 0, w: 3.4, d: 8.2, soft: 1.5, level: 2.5 }, { x: -7.7, z: -45, angle: -.22, w: 2.6, d: 6.4, soft: 1.6, level: 2.42 },          // a shelf for the settling basin and the canal
  { x: -11.7, z: -39.5, angle: 0, w: 1.7, d: 4.4, soft: 1.5, level: 2.1 },                               // an earth bank to work the forebay from
  { x: plaza.x, z: plaza.z, angle: 0, w: 15, d: 15, soft: 5, level: 1.62 }, pad(racks, .9, 2), { ...toWorld(teaStall, 0, 1), angle: teaStall.angle, w: 5.4, d: 6, soft: 2.5, level: 1.6 }, pad(playground, .4, 4), pad(sites.busstop, 1.4),
  { ...toWorld(sites.school, sites.school.ramp.x, sites.school.d / 2 + sites.school.ramp.long / 2), angle: sites.school.angle, w: 3.4, d: sites.school.ramp.long + .7, soft: 1.8, level: 1.6 },          // level ground where the school's ramp comes down
  { x: court.x, z: court.z, angle: 0, w: court.w - .2, d: court.d + .4, soft: 2.3, level: court.level }, { x: 9.6, z: ghat.z, angle: 0, w: 2.8, d: 3.7, soft: 1.2, level: court.level },
  ...paddies.map(p => ({ ...pad(p, .25, 1.6), level: p.level - .12 })), ...plots.map(p => pad(p, .3, 2)), pad(orchard, .5, 5), { ...pad(pasture, .5, 6), gentle: .55 },
  { ...pad(pond, .2, 3.2), level: pond.rim }, { ...pad(reedbed, .3, 2.6), level: 1.0 }, pad(woodyard, .5, 4), pad(compost, .5, 2),
];

// ── What nobody walks or grows through ───────────────────────────────────────
const inside = (s, x, z, grow = 0) => { const p = toLocal(s, x, z); return Math.abs(p.x) < s.w / 2 + grow && Math.abs(p.z) < s.d / 2 + grow; };
/** Which building covers this spot, if any. */
export function siteAt(x, z, grow = 0) { for (const id in sites) if (inside(sites[id], x, z, grow)) return id; return null; }
export const fields = [...paddies, ...plots];
export const fieldAt = (x, z, grow = 0) => fields.find(f => inside(f, x, z, grow)) ?? null;
const wayAt = (x, z, grow) => ways.some(({ line, width }) => { for (let i = 1; i < line.length; i++) { const [ax, az] = line[i - 1], [bx, bz] = line[i], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - ax - dx * t, z - az - dz * t) < width / 2 + grow) return true; } return false; });
/** Is the village using this ground? Wild trees and boulders ask before they settle. */
export function taken(x, z, grow = 1) {
  return !!siteAt(x, z, grow) || !!fieldAt(x, z, grow) || [orchard, pasture, pond, reedbed, compost, woodyard, playground, racks, ...stalls.map(q => ({ ...q, w: 2.6, d: 3 })), { ...teaStall, w: 4, d: 6 }, court, { x: 7.8, z: ghat.z, angle: 0, w: 6.4, d: 3.8 }, ...waterBoxes].some(s => inside(s, x, z, grow)) || Math.hypot(x - plaza.x, z - plaza.z) < plaza.r + grow || wayAt(x, z, grow * .8) || (z > 44 && Math.abs(x - roadX(z)) < 2 + grow)
    || channels.some(c => c.line.some(([a, b], i) => { const q = c.line[i + 1]; if (!q) return false; const t = Math.max(0, Math.min(1, ((x - a) * (q[0] - a) + (z - b) * (q[1] - b)) / ((q[0] - a) ** 2 + (q[1] - b) ** 2))); return Math.hypot(x - a - (q[0] - a) * t, z - b - (q[1] - b) * t) < grow + .3; }));
}
export { torii };
