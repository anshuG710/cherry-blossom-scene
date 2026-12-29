import * as THREE from 'three';
import { bellHill } from './places.js';
import { stairs, terrace, treads, tread, landing, hillPosts, offHill, bellAt, loft as up, ropeGrip, TALL } from './bellhill.js';
import { build } from './performance.js';
import { extend } from './shared.js';
import { haloCards } from './haloes.js';
import { BEAM, beamAt } from './village/hourbell.js';
import { timber, slab, turned, sweep, tiledSlope, soffit, ridge, irimoya, lattice, kit, buildingMaterials } from './joinery.js';

// Toki no Kane, the tower of the hour bell. Three storeys of dark boards, each narrower than the one below and each under
// its own skirt of tiles; the topmost is an open loft. In it hangs a bonshō without a clapper, and beside the bell, on two
// ropes, the shumoku: a log that is drawn back and let go against the lotus on the bell's flank. The keeper goes in at the
// door, climbs a ladder in the dark and draws the log by the rope that hangs from it.
const LOFT = 8.75, HOOK = LOFT + 3.0, LIP = LOFT + .82, STRIKE = .44, PULL = .55, LAMP = [-1.12, HOOK - .42, 1.16];
/** The bell's outline from the lip up, as [radius, height]: thick at the rim, almost straight in the flank, round in the shoulders. */
const BELL = [[.50, .02], [.575, 0], [.585, .05], [.575, .12], [.552, .16], [.545, .44], [.55, .46], [.55, .50], [.54, .52], [.53, .98], [.538, 1.0], [.538, 1.05], [.525, 1.07], [.50, 1.36], [.46, 1.50], [.36, 1.61], [.20, 1.67], [0, 1.69]];
const waistAt = y => { for (let i = 2; i < BELL.length; i++) if (BELL[i][1] >= y) { const [r0, y0] = BELL[i - 1], [r1, y1] = BELL[i]; return r0 + (r1 - r0) * (y - y0) / (y1 - y0 || 1); } return 0; };

/** A bell seen in the world: hung from its dragon loop, with bands, panels, rows of studs and the lotus where it is struck. */
function bronzeBell() {
  const k = kit(), fine = !build.lite, side = (g, a, y, out = 0) => { const r = waistAt(y) + out; k.add('bronze', g, Math.sin(a) * r, y, Math.cos(a) * r, a); };
  k.add('bronze', turned([...BELL, [0, 1.60], [.42, 1.42], [.46, .9], [.47, .14]], fine ? 40 : 30, 1));
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; for (const s of [-1, 1]) side(slab(.022, .9, .02, 1.25), a + s * .045, .56, .002);
    if (fine) for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) side(turned([[0, 0], [.024, 0], [.018, .03], [0, .042]], 6, 1.3).rotateX(Math.PI / 2), i * Math.PI / 2 + (col - 1.5) * .24, 1.12 + row * .075, -.006); }
  for (const a of [Math.PI / 2, -Math.PI / 2]) { side(turned([[0, .03], [.07, .03], [.09, .012], [.105, 0], [0, 0]], 14, 1.45).rotateX(Math.PI / 2), a, STRIKE, -.004); if (fine) for (let i = 0; i < 8; i++) { const b = i * Math.PI / 4; side(turned([[0, 0], [.03, .004], [0, .03]], 5, 1.35).rotateX(Math.PI / 2).translate(Math.cos(b) * .088, Math.sin(b) * .088, 0), a, STRIKE, 0); } }
  k.add('bronze', new THREE.TorusGeometry(.13, .045, fine ? 8 : 5, fine ? 18 : 10, Math.PI).translate(0, 1.66, 0)); return k;
}

/** The rope material multiplies by a colour per point, so whatever is drawn with it alone brings white. */
const dyed = g => g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));

export function makeBellTower(scene, height) {
  const k = kit(), loft = kit(), M = buildingMaterials(), paper = M.paper.clone(), lamp = offHill(LAMP[0] * TALL, LAMP[2] * TALL), glow = { value: 0 }, ring = { value: 0 }; lamp.y = bellHill.top + terrace.tall + LAMP[1] * TALL; paper.emissive.set('#ff9d45');
  // After dark one paper lamp lights the loft, and the diyas light the foot of the tower. Both are painted by its own materials, so the valley pays for no other light.
  const lit = (m, color) => { const l = m.clone(); l.onBeforeCompile = m.onBeforeCompile; if (color) l.color.set(color); return extend(l, 'bell tower', { uLoft: glow, uFoot: ring }, shader => { shader.fragmentShader = 'uniform float uLoft,uFoot;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    { vec3 way = (viewMatrix * vec4(${[lamp.x, lamp.y, lamp.z].map(v => v.toFixed(3)).join(',')}, 1.)).xyz + vViewPosition; float d = length(way); totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .56, .24) * uLoft * (.10 + .9 * max(0., dot(normal, way / d))) / (.3 + d * d * .32);
      float high = cameraPosition.y - dot(vViewPosition, viewMatrix[1].xyz) - ${(bellHill.top + terrace.tall).toFixed(2)}; totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .47, .17) * uFoot * step(-.02, high) * exp(-max(high, 0.) * .5) * (.62 - .42 * dot(normal, viewMatrix[1].xyz)); }`); }); };
  const foot = { ...M, wood: lit(M.wood), cladding: lit(M.cladding), stone: lit(M.stone) }, own = { ...foot, paper, pale: lit(M.pale), rope: lit(M.rope), bronze: lit(M.bronze, '#554f3a') };
  // The terrace: a battered wall of fitted stones, sunk well into the hilltop, paved, with stairs down towards the village.
  const T = terrace.half / TALL, down = terrace.tall / TALL;
  k.add('stone', turned([[0, -down - 3.6], [T * 1.414 + .5, -down - 3.6], [T * 1.414, -.12], [0, -.12]], 4, .82, false).rotateY(Math.PI / 4)); k.add('stone', slab(T * 2 + .16, .16, T * 2 + .16, 1.05), 0, -.07, 0);
  k.add('stone', slab(6.0, .42, 6.0, .92), 0, .12, 0); for (let i = 0; i < 3; i++) k.add('stone', slab(2.2, .17, .34, 1.1), 0, .06 + i * .0 + (2 - i) * .13, 3.1 + i * .3);

  const leaves = [];
  // Three storeys: half width, height, and the skirt of tiles that covers the head of each.
  const storeys = [{ w: 2.55, y: .33, tall: 3.95, eave: 3.75, rise: .92 }, { w: 2.12, y: 4.75, tall: 2.95, eave: 3.2, rise: .85 }];
  storeys.forEach(({ w, y, tall, eave, rise }, i) => {
    if (i) k.add('dark', slab(w * 2 - .3, tall, w * 2 - .3), 0, y + tall / 2, 0);
    else {   // behind the door it is hollow: a dark little room, and in it the foot of the ladder
      const h = tall * .66, W = w - .15, back = .5, deep = W - back; k.add('dark', slab(W * 2, tall, W + back), 0, y + tall / 2, (back - W) / 2); k.add('dark', slab(W * 2, tall - h, deep), 0, y + (tall + h) / 2, back + deep / 2); for (const s of [-1, 1]) k.add('dark', slab(W - 1, h, deep), s * (W + 1) / 2, y + h / 2, back + deep / 2);
      k.add('wood', slab(2, .04, deep + .1, .34), 0, y + .02, back + deep / 2); for (const s of [-1, 1]) k.add('wood', timber(.07, h + .3, .07, { tone: .5 }), .32 + s * .24, y + h / 2, back + .22, 0, -.05); for (let n = 0; n < 8; n++) k.add('wood', timber(.46, .05, .05, { tone: .5 }), .32, y + .22 + n * .31, back + .25 - n * .015);
    }
    for (let side = 0; side < 4; side++) {
      const ry = side * Math.PI / 2, at = (name, g, dx, dy, dz) => { g.translate(dx, dy, dz); g.rotateY(ry); (name === 'paper' ? loft : k).add(name, g, 0, y, 0); }, gate = i === 0 && side % 2 === 0, door = gate && !side, bay = gate ? 1.0 : i ? .82 : 1.05;
      for (const p of [-1, -bay / w, bay / w]) at('wood', timber(.24, tall, .24, { bevel: .02, tone: .62 }), p * w, tall / 2, w);
      if (door) for (const s of [-1, 1]) at('wood', timber(w - bay + .05, .2, .2, { tone: .66 }), s * (w + bay + .05) / 2, .12, w + .015);
      for (const h of door ? [tall * .66, tall - .12] : [.12, tall * .66, tall - .12]) at('wood', timber(w * 2 + .1, h === tall * .66 ? .14 : .2, .2, { tone: .66 }), 0, h, w + .015);
      for (const s of [-1, 1]) { const from = bay, wide = w - from; at('cladding', slab(wide - .06, tall - .1, .08, .30), s * (from + wide / 2), tall / 2, w - .03); for (let n = 1; n < 4; n++) at('wood', timber(.05, tall - .3, .05, { tone: .55 }), s * (from + wide * n / 4), tall / 2, w + .03); }
      at('cladding', slab(bay * 2, tall * .3, .08, .30), 0, tall * .83, w - .03);
      if (door) { for (const s of [-1, 1]) { const leaf = kit(), group = new THREE.Group(); leaf.add('wood', timber(.94, tall * .62, .07, { tone: .5 }), -s * .47, tall * .33, 0); for (const h of [.14, .5]) leaf.add('wood', timber(.86, .09, .03, { tone: .4 }), -s * .47, tall * h, .045); leaf.add('black', turned([[0, 0], [.05, .01], [.045, .035], [0, .05]], 8, 1).rotateX(Math.PI / 2), -s * .83, tall * .3, .05); leaf.build(group, foot); group.position.set(s * .98, y, w - .06); group.userData.side = s; leaves.push(group); } }
      else if (gate) { for (const s of [-1, 1]) { at('wood', timber(.92, tall * .62, .07, { tone: .5 }), s * .5, tall * .33, w - .06); at('black', turned([[0, 0], [.05, .01], [.045, .035], [0, .05]], 8, 1).rotateX(Math.PI / 2), s * .14, tall * .3, w - .01); } }
      else { const g = kit(); lattice(g, 0, 0, 0, bay * 2 - .2, tall * .48, { gap: build.lite ? .24 : .13 }); for (const [name, mesh] of Object.entries(g.merge())) at(name, mesh, 0, tall * .16, w + .02); }
      // Brackets, rafters and the skirt of tiles.
      for (const p of [-1, -.34, .34, 1]) for (let b = 0; b < 2; b++) at('wood', timber(.15, .13, .5 + b * .42, { tone: .7 }), p * w, tall + .03 + b * .15, w + .16 + b * .2);
      const inner = storeys[i + 1]?.w ?? 1.78, slope = { half: t => inner + (eave - inner) * t, at: t => [tall + .34 + rise * (1 - t) - .10 * Math.sin(Math.PI * t), inner + (eave - inner) * t], lift: (px, t) => .2 * (Math.min(1, Math.abs(px) / eave)) ** 4 * t * t };
      k.add('tile', tiledSlope({ ...slope, tile: .3, course: .3, detail: 4, ends: false }).rotateY(ry), 0, y, 0); k.add('wood', soffit({ ...slope, from: .25, step: .34, rafter: .08 }).map(g => g.rotateY(ry)), 0, y, 0);
      const hip = Array.from({ length: 7 }, (_, n) => { const t = n / 6, h = slope.half(t); return [h, slope.at(t)[0] + slope.lift(h, t) + .03, slope.at(t)[1]]; }); k.add('tile', ridge(hip, .1, .2).rotateY(ry), 0, y, 0);
    }
  });

  // The loft: four posts, a rail all round, and nothing in the way of the sound.
  const L = 1.74, open = 3.1; loft.add('wood', timber(L * 2 + .5, .16, L * 2 + .5, { wood: 'planks', tone: .7 }), 0, LOFT - .08, 0); loft.add('cladding', slab(L * 2 - .1, .5, L * 2 - .1, .3), 0, LOFT - .38, 0);
  for (let side = 0; side < 4; side++) {
    const ry = side * Math.PI / 2, at = (name, g, dx, dy, dz) => { g.translate(dx, dy, dz); g.rotateY(ry); loft.add(name, g, 0, LOFT, 0); }; at('wood', timber(.24, open, .24, { bevel: .02, tone: .72 }), L, open / 2, L);
    for (const h of [.1, .36, .62]) at('wood', timber(L * 2 + .62, h > .5 ? .085 : .06, .075, { tone: .8 }), 0, h, L + .2); for (let n = 0; n <= 6; n++) at('wood', timber(.06, .6, .06, { tone: .75 }), (n / 3 - 1) * (L + .18), .32, L + .2);
    for (const h of [open - .5, open - .1]) at('wood', timber(L * 2 + .3, .2, .18, { tone: .68 }), 0, h, L); for (const p of [-.55, 0, .55]) at('wood', timber(.07, .3, .07, { tone: .7 }), p * L, open - .3, L); for (const p of [-1, 0, 1]) at('wood', timber(.14, .13, .8, { tone: .7 }), p * L, open + .05, L + .22);
  }
  // Where the ladder comes up: a hatch, dark below, and the two rails standing out of it for the hands.
  { const x = up.ladder[0] / TALL, z = up.ladder[1] / TALL, ahead = z - .34 / TALL; loft.add('dark', slab(.62, .02, .66), x, LOFT + .006, z - .06); for (const s of [-1, 1]) { loft.add('wood', timber(.06, .05, .78, { tone: .6 }), x + s * .34, LOFT + .02, z - .06); loft.add('wood', timber(.62, .05, .06, { tone: .6 }), x, LOFT + .02, z - .06 + s * .36); loft.add('wood', timber(.055, 1.5, .055, { tone: .9 }), x + s * .165, LOFT + .22, ahead); } for (const h of [-.2, .1, .4, .7]) loft.add('wood', timber(.34, .045, .045, { tone: .95 }), x, LOFT + h, ahead); }
  for (const z of [-.16, .16]) loft.add('wood', timber(L * 2 + .1, .26, .2, { tone: .6 }), 0, HOOK + .16, z); loft.add('wood', turned([[.03, 0], [.03, .34], [0, .34]], 8, .4), 0, HOOK - .16, 0); loft.add('wood', timber(.16, .18, L * 2, { tone: .62 }), 1.05, HOOK + .1, 0);
  const roof = irimoya({ x: 3.05, z: 2.85, eave: LOFT + open + .12, rise: 1.95, gable: 1.35, split: .5, flare: .3, detail: 4, tile: .3, course: .3 }); for (const [name, parts] of Object.entries(roof)) (name === 'tile' ? k : loft).add(name, parts);
  loft.add('paper', turned([[0, 0], [.12, 0], [.17, .1], [.17, .34], [.12, .44], [0, .44]], 12, 1), LAMP[0], LAMP[1] - .22, LAMP[2]); loft.add('wood', turned([[0, 0], [.13, 0], [.13, .03], [0, .03]], 10, .3), LAMP[0], LAMP[1] + .2, LAMP[2]);

  // Two stone lanterns where the stairs come up, and two more where they begin.
  const lantern = () => turned([[0, -.3], [.36, -.3], [.36, .1], [.2, .22], [.13, .34], [.12, 1.0], [.26, 1.14], [.27, 1.22], [.17, 1.24], [.17, 1.5], [.42, 1.56], [.3, 1.72], [.07, 1.82], [.09, 1.92], [0, 2.0]], 6, .95, false);
  for (const p of hillPosts) if (p.front < T * TALL) k.add('stone', lantern(), p.side / TALL, -.02, p.front / TALL);
  const root = new THREE.Group(); root.name = 'bell tower'; root.position.set(bellHill.x, bellHill.top + terrace.tall, bellHill.z); root.rotation.y = bellHill.angle; root.scale.setScalar(TALL); k.build(root, foot); const upper = new THREE.Group(); loft.build(upper, own); root.add(upper, ...leaves); scene.add(root);

  // The stairs follow the ground: flat stones between two sloping kerbs, and flagstones before the lowest. Their own group, for they are laid in metres of the valley.
  const way = kit(), rail = [[], []], yaw = bellHill.angle, part = n => (n * .6180339) % 1;
  treads.forEach(({ front, y }, i) => { const p = offHill(0, front); way.add('stone', slab(stairs.half * 2, .5, tread.deep + tread.lap, .86 + .3 * ((front * 7.3) % 1)), p.x, y - .25, p.z, yaw); if (i % 8 === 0 || i === treads.length - 1) rail.forEach((line, side) => { const q = offHill((side ? 1 : -1) * (stairs.half + .1), front); line.push([q.x, y + .1, q.z]); }); });
  for (const line of rail) way.add('stone', sweep([[-.13, -.5], [.13, -.5], [.13, .12], [-.13, .12]], line, { tone: .8 }));
  for (let front = landing.from + .55, row = 0; front < landing.to; front += 1.12, row++) for (let n = row < 4 ? 4 : row < 5 ? 3 : 2, c = 0; c < n; c++) {
    const long = 1.12 - .12 * part(row * 5 + c), p = offHill((c - (n - 1) / 2) * 1.14 + (row % 2 - .5) * .2, front + .08 * (part(row * 3 + c * 7) - .5)), q = offHill(0, front - .5), o = offHill(0, front + .5);
    way.add('stone', slab(1.06, .3, long, .84 + .34 * part(row * 11 + c * 3)).rotateX(Math.atan(height(q.x, q.z) - height(o.x, o.z))), p.x, height(p.x, p.z) + landing.lift - .15, p.z, yaw + .05 * (part(row + c * 9) - .5));
  }
  for (const p of hillPosts) if (p.front > stairs.to) way.add('stone', lantern().scale(TALL, TALL, TALL), p.x, height(p.x, p.z), p.z, yaw);
  const steps = new THREE.Group(); steps.name = 'stairs to the bell'; way.build(steps, M, { shadow: false }); scene.add(steps);          // the hill throws no shadow, so neither do they
  for (const o of [...steps.children, ...root.children]) if (o.material === M.stone || o.material === foot.stone) o.userData.walkSurface = true;

  // What moves: the bell on its loop, and the beam on its ropes.
  const bell = new THREE.Group(), beam = new THREE.Group(), long = 2.15, high = HOOK - LIP - STRIKE; bell.position.set(0, HOOK - .02, 0); beam.position.set(0, HOOK, 0); const hung = new THREE.Group(); hung.position.y = LIP - HOOK + .02; bell.add(hung); bronzeBell().build(hung, own);
  const log = kit(); log.add('pale', turned([[0, 0], [.1, .0], [.112, .04], [.112, long - .04], [.1, long], [0, long]], 12, .8).rotateZ(-Math.PI / 2)); for (const x of [.42, 1.62]) log.add('rope', turned([[.118, 0], [.126, .03], [.118, .06], [.1, .03]], 10, 1).rotateZ(-Math.PI / 2), x - .03, 0, 0);
  log.add('rope', turned([[.118, 0], [.13, .05], [.118, .10], [.1, .05]], 10, .9).rotateZ(-Math.PI / 2), PULL - .05, 0, 0);
  const shaft = new THREE.Group(); log.build(shaft, own); beam.add(shaft);
  // The rope for the hands: from the log down to the grip, and from there to its knotted end.
  const line = [.62, .44].map((long, i) => { const mesh = new THREE.Mesh(dyed(new THREE.CylinderGeometry(.014, i ? .02 : .014, 1, 6).translate(0, -.5, 0)), own.rope); mesh.userData.moving = true; mesh.scale.y = long; root.add(mesh); return mesh; }), knot = new THREE.Mesh(dyed(new THREE.SphereGeometry(.036, 8, 6).scale(1, 1.5, 1)), own.rope); knot.userData.moving = true; root.add(knot); const cords = [.42, 1.62].map(x => { const rope = new THREE.Mesh(dyed(new THREE.CylinderGeometry(.018, .018, 1, 5).translate(0, -.5, 0)), own.rope); rope.userData.moving = true; beam.add(rope); rope.position.x = x; return rope; });
  root.add(bell, beam); for (const part of [upper, bell, beam, ...leaves]) part.traverse(o => { o.userData.still = false; });
  const halo = haloCards([{ x: lamp.x, y: lamp.y, z: lamp.z, power: 1, reach: 6, tall: 1, color: [1, .6, .28], glow: 4.2 }], 'bell loft halo'); halo.layers.set(2); halo.visible = false; scene.add(halo);

  const rest = BEAM.rest, from = new THREE.Vector3(), grip = new THREE.Vector3(), end = new THREE.Vector3(), reach = new THREE.Vector3(), under = new THREE.Vector3(0, -1, 0), hold = {}; let clock = 0, shine = -1, ajar = 0, held = 0;
  /** `next`: seconds until the coming stroke, `since`: seconds since the last. The log draws back, is let go, and rebounds; the bell answers with a slow sway. */
  function swing(next, since) {
    const out = beamAt(next, since);
    const lift = high - Math.sqrt(Math.max(.01, high * high - (out - rest) ** 2)); shaft.position.set(out, -high + lift, 0); for (const rope of cords) { rope.rotation.z = Math.asin(Math.max(-1, Math.min(1, (out - rest) / high))); rope.scale.y = high - .1; rope.position.x = rope.userData.x + rest; }
    bell.rotation.z = since < 40 ? -.012 * Math.sin(since * 2.55) * Math.exp(-since * .13) : 0;
    // The rope: led by the hands, or left to itself, a little behind the log.
    from.set(out + PULL, LOFT + .82 + STRIKE + lift - .11, 0); const g = ropeGrip(out, hold), idle = Math.sin(clock * 1.9) * .015 + (since < 9 ? Math.sin(since * 2.1 - .5) * .09 * Math.exp(-since * .4) : 0); grip.set(from.x + idle, from.y - .24, 0).lerp(reach.set(g.side / TALL, LOFT + g.up / TALL, g.front / TALL), held);
    line[0].position.copy(from); reach.subVectors(grip, from); line[0].scale.y = reach.length(); line[0].quaternion.setFromUnitVectors(under, reach.normalize()); line[1].position.copy(grip); end.set(idle * 1.4 + held * .03, -line[1].scale.y, 0); line[1].quaternion.setFromUnitVectors(under, reach.copy(end).normalize()); knot.position.copy(grip).add(end);
  }
  cords.forEach((rope, i) => { rope.userData.x = [.42, 1.62][i]; });
  swing(Infinity, 1e3); root.updateMatrixWorld(true);
  return {
    root, steps, leaves, at: bellAt, haloes: halo,
    /** `ringer`: from hourbell.js. `dark` 0–1, `dusk` 0–1. `keeper`: is somebody going in or out at the `door`, are there hands on the `rope`? `lamps` 0–1: how many diyas burn. */
    update(dt, ringer, dusk, dark, keeper = {}) { clock += dt; const ease = (v, to, rate) => v + (to - v) * (1 - Math.exp(-dt * rate)); held = ease(held, keeper.rope ? 1 : 0, 5); ajar = ease(ajar, keeper.door ? 1 : 0, 3); for (const leaf of leaves) leaf.rotation.y = leaf.userData.side * ajar * 1.5; if (ringer) swing(ringer.next, ringer.since); if (Math.abs(dusk - shine) > .004) { shine = dusk; paper.emissiveIntensity = dusk * .95; glow.value = dusk * 1.9; } ring.value = dark * (keeper.lamps ?? 0) * 3.2; halo.visible = dark > .01; halo.material.uniforms.shine.value = dark * (build.lite ? .6 : .2) * (1 + Math.sin(clock * 2.1) * .03); },
  };
}
