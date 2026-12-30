// Every place someone can go to, with a gate that feet can reach and the spots inside it.
import { sites, doorOf, toWorld, paddies, plots, furrows, orchard, pasture, pond, reedbed, hives, compost, woodyard, playground, plaza, stalls, teaStall, teaBenches, racks, banks, taps, pier, parkBenches, hydrants, roadX, waterworks, pati, bigBell, lampRack, spout, shoeStand, ghat, bath } from './plan.js';
import { benchPlaces, torii, secondTree } from '../places.js';
import { canWalk, walkHeight, PIER } from '../navigation.js';
import { ground, riverX, riverWidth } from '../landscape.js';
import { bellHill } from '../places.js';
import { offHill, terrace, plinth, loft, lampStops } from '../bellhill.js';
import { findPath, pathLength } from './paths.js';

const S = 0, N = Math.PI, E = Math.PI / 2, W = -Math.PI / 2;
/** The point on a plot's edge that is quickest to reach from the square. */
function gateOf(plot, from, out = .55) {
  let best = null, least = Infinity;
  for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const t of [-.6, 0, .6]) {
    const p = toWorld(plot, sx ? sx * (plot.w / 2 + out) : t * plot.w / 2, sz ? sz * (plot.d / 2 + out) : t * plot.d / 2); if (!canWalk(p.x, p.z)) continue;
    const path = findPath(from, p), l = path ? pathLength(from, path) + (Math.hypot(path.at(-1).x - p.x, path.at(-1).z - p.z) > .1 ? 50 : 0) : Infinity; if (l < least) { least = l; best = p; }
  }
  return best;
}
const facing = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
const spotsAround = (c, r, n, pose, tag, start = 0) => Array.from({ length: n }, (_, i) => { const a = start + i / n * Math.PI * 2, p = { x: c.x + Math.sin(a) * r, z: c.z + Math.cos(a) * r }; return { ...p, turn: facing(p, c), pose, tag }; });
/** A seat out in the open: hips at (x, z), its top at height y; whoever comes stands `ahead` of it first. */
const sitAt = (x, z, turn, y, edge, pose, tag, more = {}) => { const ahead = more.ahead ?? .38; return { x: x + Math.sin(turn) * ahead, z: z + Math.cos(turn) * ahead, turn, pose, tag, seat: { x, z, turn, y, edge, ...more } }; };
// Where children play: round the sand, beside the swings and the dome, and in twos on the grass.
const PLAY = [[-.5, -4.32, N], [.6, -4.34, N], [1.98, -5.7, W], [-1.9, -.2, .5], [-1.35, .85, .5 + N], [.1, -2.2, E], [1.2, -2.15, W], [.3, .5, 0], [.25, 1.6, N], [-.9, 3.0, W], [.55, 4.5, .9], [1.45, 5.25, .9 + N]];
const grid = (plot, cols, rows, pose, tag) => Array.from({ length: cols * rows }, (_, i) => { const lx = ((i % cols + .5) / cols - .5) * plot.w * .8, lz = ((Math.floor(i / cols) + .5) / rows - .5) * plot.d * .8; return { ...toWorld(plot, lx, lz), turn: (plot.angle ?? 0) + N, pose, tag }; });
const lane = (plot, n, at = null) => Array.from({ length: n }, (_, i) => ({ ...toWorld(plot, (at ? at[i] : ((i + .5) / n - .5) * .84) * plot.w, plot.d * .4), turn: (plot.angle ?? 0) + N, pose: 'hoe', tag: 'row', row: { dx: toWorld({ angle: plot.angle ?? 0, x: 0, z: 0 }, 0, -1).x, dz: toWorld({ angle: plot.angle ?? 0, x: 0, z: 0 }, 0, -1).z, length: plot.d * .8 } }));

let table = null;
/** id → { gate, spots, name, indoor, wade }, worked out once. */
export function places() {
  if (table) return table; const t = {}, square = { x: plaza.x, z: plaza.z + 4 }, add = (id, name, gate, spots, more = {}) => { t[id] = { id, name, gate, spots, ...more }; };
  for (const id in sites) if (id !== 'mandir') {
    const s = sites[id], spots = s.spots.map(p => ({ ...toWorld(s, p.x, p.z), turn: s.angle + p.turn, pose: p.pose, tag: p.tag, seat: p.seat && { ...p.seat, ...toWorld(s, p.seat.x, p.seat.z), turn: s.angle + p.turn, y: (p.seat.loose ? ground(toWorld(s, p.seat.x, p.seat.z).x, toWorld(s, p.seat.x, p.seat.z).z) : ground(s.x, s.z)) + p.seat.up, table: p.seat.table && ground(s.x, s.z) + p.seat.table }, out: Math.abs(p.x) > s.w / 2 || Math.abs(p.z) > s.d / 2 }));
    add(id, s.name, doorOf(id), spots, { site: s, indoor: true, open: !!s.open, angle: s.angle });
    // Homes with paper doors shut are not looked into: people inside them are simply at home.
    if (s.kind === 'home' && !s.open) for (const p of spots) if (!p.out) p.hidden = true;
    if (s.front) for (const p of spots) p.via = true;
  }
  t.store.spots.push({ ...toWorld(sites.store, 3.6, -2.6), turn: 0, pose: 'floor', tag: 'hearth', hidden: true }); t.store.home = true;
  for (const f of paddies) add(f.id, f.name, gateOf(f, square), lane(f, 5), { field: f, wade: true });
  for (const f of plots) add(f.id, f.name, gateOf(f, square), lane(f, 4, furrows), { field: f });
  const around = (x, z) => ({ x, z });
  add('orchard', orchard.name, gateOf(orchard, square), orchard.trees.map(p => ({ x: p.x + .75, z: p.z + .4, turn: facing({ x: p.x + .75, z: p.z + .4 }, p), pose: 'pick', tag: 'tree' })));
  add('pasture', pasture.name, toWorld(pasture, pasture.w / 2 + .8, -4.4), [{ ...toWorld(pasture, 6.4, -4.2), turn: W, pose: 'sow', tag: 'feed' }, { ...toWorld(pasture, 3, -2), turn: W, pose: 'scythe', tag: 'mow' }, { ...toWorld(pasture, 4.6, 3.4), turn: N, pose: 'scythe', tag: 'mow' }]);
  add('pond', pond.name, gateOf(pond, square, 1), [{ x: pond.x, z: pond.z + pond.d / 2 + .7, turn: N, pose: 'reach', tag: 'sluice' }, { x: pond.x + 3, z: pond.z + pond.d / 2 + .8, turn: N, pose: 'stand', tag: 'look' }, ...[-1.6, 1].map(z => ({ x: pond.x + pond.w / 2 + .75, z: pond.z + z, turn: W, pose: 'fish', tag: 'fish' }))], { reach: 'pond' });
  add('reedbed', reedbed.name, gateOf(reedbed, square, .7), [{ ...toWorld(reedbed, reedbed.w / 2 + .5, 1), turn: W, pose: 'scythe', tag: 'work' }, { ...toWorld(reedbed, reedbed.w / 2 + .5, -2), turn: W, pose: 'reach', tag: 'work' }]);
  add('hives', 'Bee hives', { x: hives[0].x, z: hives[0].z - 1.7 }, [{ x: hives[0].x - .1, z: hives[0].z - 1, turn: S, pose: 'reach', tag: 'work' }]);
  add('compost', 'Compost bays', toWorld(compost, 0, compost.d / 2 + 1), [{ ...toWorld(compost, -1.4, compost.d / 2 + .5), turn: N, pose: 'fork', tag: 'work' }, { ...toWorld(compost, 1.2, compost.d / 2 + .5), turn: N, pose: 'fork', tag: 'work' }]);
  add('woodyard', 'Coppice woodyard', gateOf(woodyard, square, .6), [{ ...toWorld(woodyard, -1.2, .6), turn: woodyard.angle + N, pose: 'hammer', tag: 'work' }, { ...toWorld(woodyard, 1.6, .9), turn: woodyard.angle + N, pose: 'saw', tag: 'work' }, { ...toWorld(woodyard, 0, 2), turn: woodyard.angle, pose: 'reach', tag: 'load' }]);
  add('playground', 'Playground', { x: playground.x, z: playground.z + playground.d / 2 + .8 }, [...PLAY.map(([x, z, turn]) => ({ ...toWorld(playground, x, z), turn, pose: 'play', tag: 'play' })), { x: playground.x - 4.4, z: playground.z + 5.6, turn: E, pose: 'stand', tag: 'watch' }]);
  add('plaza', 'The square', { x: plaza.x, z: plaza.z + 4.4 }, [...[0, .25, 1.6, 1.86, 3.1, 3.36, -1.5].flatMap(a => spotsAround(plaza, 4, 1, 'stand', 'chat', a)), ...spotsAround(plaza, 5.6, 20, 'exercise', 'gather', .1).filter(p => [[.6, 0], [-.6, 0], [0, .6], [0, -.6]].every(([a, b]) => canWalk(p.x + a, p.z + b))), ...spotsAround(plaza, 2.85, 13, 'dance', 'ring')]);
  for (const s of stalls) add(s.id, s.name, toWorld(s, 0, 1.9), [{ ...toWorld(s, 0, s.mat ? -.9 : -1.0), turn: s.angle, pose: s.mat ? 'floor' : 'stand', tag: 'seller' }, { ...toWorld(s, -.5, 1.05), turn: s.angle + N, pose: 'stand', tag: 'buyer' }, { ...toWorld(s, .6, 1.15), turn: s.angle + N, pose: 'stand', tag: 'buyer' }], { stall: s, angle: s.angle });
  add('tea', 'Maya’s tea stall', toWorld(teaStall, 0, 3.2), [{ ...toWorld(teaStall, .3, -.35), turn: teaStall.angle, pose: 'cook', tag: 'keeper' }, { ...toWorld(teaStall, 0, 1.55), turn: teaStall.angle + N, pose: 'stand', tag: 'buyer' }, ...teaBenches.flatMap(b => [-.5, .5].map(o => sitAt(b.x + Math.cos(b.angle) * o, b.z - Math.sin(b.angle) * o, b.angle, ground(teaStall.x, teaStall.z) + .4525, .195, 'sit', 'cup'))), ...[-.7, .7].map(x => ({ ...toWorld(teaStall, x, 4), turn: teaStall.angle + N, pose: 'stand', tag: 'cup' }))], { angle: teaStall.angle });
  add('racks', 'The fish racks', { x: racks.x, z: racks.z + 1.9 }, [-.9, .9].map(x => ({ x: racks.x + x, z: racks.z + 1.0, turn: N, pose: 'hang', tag: 'rack' })));
  for (const b of banks) { const at = z => ({ x: riverX(z) + b.side * (riverWidth(z) + .62), z }), away = { x: at(b.z).x + b.side * 1.6, z: b.z }; add(b.id, b.name, away, [-1.4, 1.4].map(o => { const p = at(b.z + o); let k = 0; while (!canWalk(p.x, p.z) && k++ < 12) p.x += b.side * .1; return { ...p, turn: -b.side * E, pose: 'fish', tag: 'fish' }; }), { reach: b.reach }); }
  for (const p of taps) { const front = toWorld(p, 0, .8); add(p.id, p.id === 'tapE' ? 'Drinking fountain by the square' : 'Drinking fountain by the west lane', toWorld(p, 0, 1.4), [{ ...front, turn: p.angle + N, pose: 'reach', tag: 'drink' }]); }
  add('pier', 'Fishing pier', { x: pier.from + .3, z: pier.z }, [sitAt(pier.end - .24, pier.z + .1, E, PIER, .24, 'fish', 'fish', { ahead: 0, ledge: true }), { x: pier.to - 2.6, z: pier.z - pier.half + .34, turn: N, pose: 'fish', tag: 'fish' }], { reach: 'pier' });
  { const { intake, basin, forebay } = waterworks; add('intake', 'The weir and its intake', { x: -9.6, z: -55.2 }, [{ x: intake.x + .5, z: intake.z - 1.5, turn: .35, pose: 'rake', tag: 'rack' }, { x: basin.x - 2, z: basin.z + 1.4, turn: E, pose: 'fork', tag: 'silt' }, { x: basin.x - 2, z: basin.z - 1.2, turn: E, pose: 'fork', tag: 'silt' }, { x: basin.x - 2, z: basin.z - 3, turn: E, pose: 'hoe', tag: 'silt' }, { x: -6.2, z: -55.6, turn: 1.2, pose: 'stand', tag: 'look' }]);
    add('forebay', 'The forebay', { x: forebay.x - 2.9, z: forebay.z + .4 }, [{ x: forebay.x - 1.95, z: forebay.z + 1.1, turn: E, pose: 'rake', tag: 'rack' }, { x: forebay.x - 1.95, z: forebay.z - .9, turn: E, pose: 'reach', tag: 'gate' }, { x: -10.1, z: -43.6, turn: E, pose: 'fork', tag: 'silt' }, { x: -9.3, z: -45.9, turn: E, pose: 'fork', tag: 'silt' }]); }
  // The Shiva temple: before the door, round the gallery, out in the court, and along the lowest step, which is a bench for everybody.
  { const M = sites.mandir, put = (x, z, turn, pose, tag, more) => ({ ...toWorld(M, x, z), turn: M.angle + turn, pose, tag, ...more }), foot = toWorld(M, 0, 5.55), rest = (x, z, turn) => { const p = toWorld(M, x, z); return sitAt(p.x, p.z, M.angle + turn, walkHeight(p.x, p.z), .18, 'sit', 'sit', { ahead: .40, solid: true }); }, out = (x, z) => toWorld(M, x, z), ends = { dx: out(1, 0).x - out(0, 0).x, dz: out(1, 0).z - out(0, 0).z };
    add('mandir', M.name, foot, [...[[-.78, 2.12], [.78, 2.12], [-.62, 2.82]].map(([x, z]) => put(x, z, N, 'pray', 'pray')), ...[-1.85, 1.85].map(x => put(x, 2.24, N, 'pray', 'round')), put(0, .78, N, 'pour', 'altar', { kept: true }), put(1.32, 1.76, -1.05, 'bless', 'bless', { kept: true }), put(-1.25, 5.3, N, 'sweep', 'sweep', { kept: true, row: { ...ends, length: 2.5 } }), ...[[-1, 5.5], [-.34, 5.62], [.34, 5.62], [1, 5.5], [-1.02, 6.3], [1.02, 6.3], [-2.4, 5.5], [2.4, 5.5], [-2.3, 6.5], [2.3, 6.5]].map(([x, z]) => put(x, z, N, 'stand', 'aarti')),
      // Where visitors kneel, best first: right before the door, and beside it only when somebody kneels there already. The village leaves the middle to them.
      ...[0, .78, -.78].map(x => put(x, 2.16, Math.atan2(-x, -1.6), 'pray', 'kneel', { kept: true })),
      // One step in at the door and to the side, within reach of the copper pot: whoever brings jal pours it there, and those outside still see the stone.
      put(-.28, .68, Math.atan2(.28, -.68), 'jal', 'jal', { kept: true })], { angle: M.angle });
    add('shoes', 'The shoe stand', out(shoeStand.lx, shoeStand.lz + 1.7), [-.32, .32, -.96, .96].map(x => put(shoeStand.lx + x, shoeStand.lz + .56, N, 'stand', 'pair')), { angle: M.angle });
    add('ghanta', 'The temple bell', out(bigBell.lx, bigBell.lz + 1.9), [put(bigBell.lx, bigBell.lz + .68, N, 'ring', 'bell')], { angle: M.angle }); add('diyo', 'The lamp stand', out(lampRack.lx, lampRack.lz + 1.9), [-.5, .5].map(x => put(lampRack.lx + x, lampRack.lz + .74, N, 'offer', 'lamp')), { angle: M.angle });
    add('hiti', 'The stone spout', out(spout.lx, 5.6), [put(spout.lx, spout.lz + spout.d / 2 + .3, N, 'wash', 'drink')], { angle: M.angle });
    add('pethi', 'The temple steps', out(2.5, 5.45), [...[2.15, 2.85, 3.55, 4.2].flatMap(x => [rest(-x, 4.42, S), rest(x, 4.42, S)]), ...[-3.1, -2.4, -.9, -.2, 1.3, 2].map(z => rest(4.42, z, E)), ...[-.6, .1, 1.6, 2.3].map(z => rest(-4.42, z, W))], { angle: M.angle });
    const under = (x, z, pose, tag, edge, more) => { const p = toWorld(pati, x, z); return sitAt(p.x, p.z, pati.angle, walkHeight(p.x, p.z), edge, pose, tag, { roof: true, ...more }); }; add('pati', 'The rest shelter', toWorld(pati, 0, 1.75), [...[[0, -.42], [-.85, -.36], [.85, -.36], [-1.65, -.05], [1.65, -.05]].map(([x, z]) => under(x, z, 'floor', 'sing', .4, { floor: true, ahead: .23 })), ...[-1.75, -1.05, 1.05, 1.75].map(x => under(x, pati.d / 2 - .16, 'sit', 'listen', .20, { ahead: .40, solid: true }))], { angle: pati.angle });
    const steps = (x, z, pose, tag) => ({ x, z, turn: W, pose, tag }); add('ghat', 'The steps to the river', { x: 9.9, z: ghat.z }, [steps(5.86, ghat.z + .35, 'scoop', 'draw'), steps(5.86, ghat.z - .5, 'scoop', 'float'), steps(5.86, ghat.z + 1.2, 'scoop', 'float'), steps(5.9, ghat.z - 1.25, 'scoop', 'float'), steps(7.95, ghat.z - .6, 'stand', 'look'), steps(7.95, ghat.z + .6, 'stand', 'look'),
      // In the river itself, looking back to the temple and the morning sun: waist-deep for the grown-ups, two steps nearer the bank for children, and the place in the middle for a visitor.
      ...[[3.50, -1.16, 'bathe'], [3.70, 1.16, 'bathe'], [3.10, -.42, 'bathe'], [4.40, .40, 'splash'], [3.20, .36, 'dip']].map(([x, z, tag]) => ({ x, z: ghat.z + z, turn: E + z * .16, pose: tag === 'splash' ? 'splash' : 'dubki', tag, bath: true, kept: true, through: [{ x: bath.dry, z: ghat.z + z }] })),
      // On the dry steps, to the side of everybody's way: here clothes are changed, and lie folded by the wall until their owner is back. The last place is a visitor's.
      ...[[6.55, -1], [6.55, 1], [7.25, -1], [7.25, 1]].map(([x, s], i) => ({ x, z: ghat.z + s * 1.12, turn: s > 0 ? S : N, pose: 'undress', tag: i < 3 ? 'robe' : 'guestrobe', kept: true, lies: { x, z: ghat.z + s * 1.5 } }))]); }
  // The bell of the hours: a door that swallows whoever goes in, the loft over it with the rope, and the terrace all round.
  { const up = (side, front, turn, pose, tag, more) => ({ ...offHill(side, front), turn: bellHill.angle + turn, pose, tag, ...more }), aloft = { aloft: loft.y }, level = bellHill.top + terrace.tall, mat = offHill(...loft.mat), edge = (side, front, turn) => { const p = offHill(side, front); return sitAt(p.x, p.z, bellHill.angle + turn, level + plinth.top, .18, 'sit', 'sit', { ahead: .48, solid: true }); }, along = offHill(1, 0);
    add('belltower', 'The bell of the hours', offHill(0, 5.45), [up(0, 2, S, 'stand', 'inside', { hidden: true, through: [offHill(0, 5.1), offHill(0, 3.7)] }), up(...loft.ladder, N, 'rung', 'ladder', aloft), up(...loft.rope, W, 'toll', 'rope', aloft), up(...loft.lookout, S, 'stand', 'lookout', aloft), { ...sitAt(mat.x, mat.z, bellHill.angle, loft.y + .03, .4, 'floor', 'mat', { floor: true, ahead: .22, bare: true }), ...aloft },
      up(0, 5.5, N, 'stand', 'head'), up(-2.6, 5.12, E, 'sweep', 'sweep', { row: { dx: along.x - bellHill.x, dz: along.z - bellHill.z, length: 5.2 } }), up(4.9, -4.2, S, 'sweep', 'sweep', { row: { dx: Math.sin(bellHill.angle), dz: Math.cos(bellHill.angle), length: 8.4 } }), { ...edge(-2.25, 3.6, S), tag: 'pair' }, { ...edge(-3.05, 3.6, S), tag: 'pair' }, edge(2.35, 3.6, S), edge(3.6, 1.6, E), edge(3.6, -.9, E), up(-3.4, 5.6, S, 'stand', 'look'), up(3.4, 5.6, S, 'stand', 'look'), up(5.6, 0, E, 'stand', 'look'),
      ...lampStops.map((s, i) => ({ x: s.x, z: s.z, turn: s.turn, pose: 'kindle', tag: `diya${i}`, kept: true }))], { angle: bellHill.angle }); }
  add('torii', 'Shrine gate', { x: torii.x, z: torii.z + 2.2 }, [{ x: torii.x - .5, z: torii.z + 1.4, turn: N, pose: 'pray', tag: 'pray' }, { x: torii.x + .6, z: torii.z + 1.7, turn: N, pose: 'pray', tag: 'pray' }]);
  parkBenches.forEach((b, i) => { const s = Math.sin(b.angle), c = Math.cos(b.angle); add(`seat${i}`, 'A bench', { x: b.x + s * 1, z: b.z + c * 1 }, [-.42, .42].map(o => sitAt(b.x + c * o - s * .08, b.z - s * o - c * .08, b.angle, ground(b.x, b.z) + .458, .24, 'sit', 'sit'))); });
  add('blossoms', 'Under the river cherry', { x: secondTree.x - 2.6, z: secondTree.z + 1 }, [{ x: secondTree.x - 2.4, z: secondTree.z + 1.2, turn: E, pose: 'stand', tag: 'look' }, { x: secondTree.x - 2.7, z: secondTree.z, turn: E, pose: 'stand', tag: 'look' }]);
  add('bridge', 'The bridge', { x: 11.3, z: 9.6 }, [{ x: 10.4, z: 8.1, turn: N, pose: 'stand', tag: 'look' }, { x: 11.6, z: 8.1, turn: N, pose: 'stand', tag: 'look' }, { x: 9.6, z: 10, turn: S, pose: 'stand', tag: 'look' }]);
  hydrants.forEach((h, i) => add(`hydrant${i}`, 'A hydrant', around(h.x + .8, h.z + .3), [{ x: h.x + .75, z: h.z + .2, turn: W, pose: 'reach', tag: 'work' }]));
  add('road', 'The road out of the valley', { x: roadX(48) - 1.9, z: 48 }, [{ x: roadX(48) - 1.9, z: 48, turn: S, pose: 'stand', tag: 'look' }]);
  return table = t;
}
