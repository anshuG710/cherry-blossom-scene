import * as THREE from 'three';
import { bellHill } from './places.js';
import { stairs, terrace, treads, tread, landing, hillPosts, offHill, bellAt, TALL } from './bellhill.js';
import { build } from './performance.js';
import { haloCards } from './haloes.js';
import { DRAW } from './village/hourbell.js';
import { timber, slab, turned, sweep, tiledSlope, soffit, ridge, irimoya, lattice, kit, buildingMaterials } from './joinery.js';

// Toki no Kane, the tower of the hour bell. Three storeys of dark boards, each narrower than the one below and each under
// its own skirt of tiles; the topmost is an open loft. In it hangs a bonshō without a clapper, and beside the bell, on two
// ropes, the shumoku: a log that is drawn back and let go against the lotus on the bell's flank.
const LOFT = 8.75, HOOK = LOFT + 3.0, LIP = LOFT + .82, STRIKE = .44, LAMP = [-1.12, HOOK - .42, 1.16];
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

export function makeBellTower(scene, height) {
  const k = kit(), loft = kit(), M = buildingMaterials(), paper = M.paper.clone(), lamp = offHill(LAMP[0] * TALL, LAMP[2] * TALL), glow = { value: 0 }; lamp.y = bellHill.top + terrace.tall + LAMP[1] * TALL; paper.emissive.set('#ff9d45');
  // After dark one paper lamp lights the loft. It is painted by the materials up there, so the valley pays for no other light.
  const lit = (m, color) => { const l = m.clone(), before = m.onBeforeCompile, key = m.customProgramCacheKey(); l.onBeforeCompile = (shader, renderer) => { before(shader, renderer); shader.uniforms.uLoft = glow; shader.fragmentShader = 'uniform float uLoft;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    { vec3 way = (viewMatrix * vec4(${[lamp.x, lamp.y, lamp.z].map(v => v.toFixed(3)).join(',')}, 1.)).xyz + vViewPosition; float d = length(way); totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .56, .24) * uLoft * (.10 + .9 * max(0., dot(normal, way / d))) / (.3 + d * d * .32); }`); }; l.customProgramCacheKey = () => key + ' loft'; if (color) l.color.set(color); return l; };
  const own = { ...M, paper, wood: lit(M.wood), cladding: lit(M.cladding), pale: lit(M.pale), rope: lit(M.rope), bronze: lit(M.bronze, '#554f3a') };
  // The terrace: a battered wall of fitted stones, sunk well into the hilltop, paved, with stairs down towards the village.
  const T = terrace.half / TALL, down = terrace.tall / TALL;
  k.add('stone', turned([[0, -down - 3.6], [T * 1.414 + .5, -down - 3.6], [T * 1.414, -.12], [0, -.12]], 4, .82, false).rotateY(Math.PI / 4)); k.add('stone', slab(T * 2 + .16, .16, T * 2 + .16, 1.05), 0, -.07, 0);
  k.add('stone', slab(6.0, .42, 6.0, .92), 0, .12, 0); for (let i = 0; i < 3; i++) k.add('stone', slab(2.2, .17, .34, 1.1), 0, .06 + i * .0 + (2 - i) * .13, 3.1 + i * .3);

  // Three storeys: half width, height, and the skirt of tiles that covers the head of each.
  const storeys = [{ w: 2.55, y: .33, tall: 3.95, eave: 3.75, rise: .92 }, { w: 2.12, y: 4.75, tall: 2.95, eave: 3.2, rise: .85 }];
  storeys.forEach(({ w, y, tall, eave, rise }, i) => {
    k.add('dark', slab(w * 2 - .3, tall, w * 2 - .3), 0, y + tall / 2, 0);
    for (let side = 0; side < 4; side++) {
      const ry = side * Math.PI / 2, at = (name, g, dx, dy, dz) => { g.translate(dx, dy, dz); g.rotateY(ry); (name === 'paper' ? loft : k).add(name, g, 0, y, 0); }, gate = i === 0 && side % 2 === 0, bay = gate ? 1.0 : i ? .82 : 1.05;
      for (const p of [-1, -bay / w, bay / w]) at('wood', timber(.24, tall, .24, { bevel: .02, tone: .62 }), p * w, tall / 2, w);
      for (const h of [.12, tall * .66, tall - .12]) at('wood', timber(w * 2 + .1, h === tall * .66 ? .14 : .2, .2, { tone: .66 }), 0, h, w + .015);
      for (const s of [-1, 1]) { const from = bay, wide = w - from; at('cladding', slab(wide - .06, tall - .1, .08, .30), s * (from + wide / 2), tall / 2, w - .03); for (let n = 1; n < 4; n++) at('wood', timber(.05, tall - .3, .05, { tone: .55 }), s * (from + wide * n / 4), tall / 2, w + .03); }
      at('cladding', slab(bay * 2, tall * .3, .08, .30), 0, tall * .83, w - .03);
      if (gate) { for (const s of [-1, 1]) { at('wood', timber(.92, tall * .62, .07, { tone: .5 }), s * .5, tall * .33, w - .06); at('black', turned([[0, 0], [.05, .01], [.045, .035], [0, .05]], 8, 1).rotateX(Math.PI / 2), s * .14, tall * .3, w - .01); } }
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
  for (const z of [-.16, .16]) loft.add('wood', timber(L * 2 + .1, .26, .2, { tone: .6 }), 0, HOOK + .16, z); loft.add('wood', turned([[.03, 0], [.03, .34], [0, .34]], 8, .4), 0, HOOK - .16, 0); loft.add('wood', timber(.16, .18, L * 2, { tone: .62 }), 1.05, HOOK + .1, 0);
  const roof = irimoya({ x: 3.05, z: 2.85, eave: LOFT + open + .12, rise: 1.95, gable: 1.35, split: .5, flare: .3, detail: 4, tile: .3, course: .3 }); for (const [name, parts] of Object.entries(roof)) (name === 'tile' ? k : loft).add(name, parts);
  loft.add('paper', turned([[0, 0], [.12, 0], [.17, .1], [.17, .34], [.12, .44], [0, .44]], 12, 1), LAMP[0], LAMP[1] - .22, LAMP[2]); loft.add('wood', turned([[0, 0], [.13, 0], [.13, .03], [0, .03]], 10, .3), LAMP[0], LAMP[1] + .2, LAMP[2]);

  // Two stone lanterns where the stairs come up, and two more where they begin.
  const lantern = () => turned([[0, -.3], [.36, -.3], [.36, .1], [.2, .22], [.13, .34], [.12, 1.0], [.26, 1.14], [.27, 1.22], [.17, 1.24], [.17, 1.5], [.42, 1.56], [.3, 1.72], [.07, 1.82], [.09, 1.92], [0, 2.0]], 6, .95, false);
  for (const p of hillPosts) if (p.front < T * TALL) k.add('stone', lantern(), p.side / TALL, -.02, p.front / TALL);
  const root = new THREE.Group(); root.name = 'bell tower'; root.position.set(bellHill.x, bellHill.top + terrace.tall, bellHill.z); root.rotation.y = bellHill.angle; root.scale.setScalar(TALL); k.build(root, M); const upper = new THREE.Group(); loft.build(upper, own); root.add(upper); scene.add(root);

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
  for (const o of [...steps.children, ...root.children]) if (o.material === M.stone) o.userData.walkSurface = true;

  // What moves: the bell on its loop, and the beam on its ropes.
  const bell = new THREE.Group(), beam = new THREE.Group(), long = 2.15, high = HOOK - LIP - STRIKE; bell.position.set(0, HOOK - .02, 0); beam.position.set(0, HOOK, 0); const hung = new THREE.Group(); hung.position.y = LIP - HOOK + .02; bell.add(hung); bronzeBell().build(hung, own);
  const log = kit(); log.add('pale', turned([[0, 0], [.1, .0], [.112, .04], [.112, long - .04], [.1, long], [0, long]], 12, .8).rotateZ(-Math.PI / 2)); for (const x of [.42, 1.62]) log.add('rope', turned([[.118, 0], [.126, .03], [.118, .06], [.1, .03]], 10, 1).rotateZ(-Math.PI / 2), x - .03, 0, 0);
  const shaft = new THREE.Group(); log.build(shaft, own); beam.add(shaft); const cords = [.42, 1.62].map(x => { const rope = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, 1, 5).translate(0, -.5, 0), own.rope); rope.userData.moving = true; beam.add(rope); rope.position.x = x; return rope; });
  root.add(bell, beam); for (const part of [upper, bell, beam]) part.traverse(o => { o.userData.still = false; });
  const halo = haloCards([{ x: lamp.x, y: lamp.y, z: lamp.z, power: 1, reach: 6, tall: 1, color: [1, .6, .28], glow: 4.2 }], 'bell loft halo'); halo.layers.set(2); halo.visible = false; scene.add(halo);

  const rest = .62, touch = .565; let clock = 0, shine = -1;
  /** `next`: seconds until the coming stroke, `since`: seconds since the last. The log draws back, is let go, and rebounds; the bell answers with a slow sway. */
  function swing(next, since) {
    let out = rest; if (next < DRAW) { const t = 1 - next / DRAW; out = t < .74 ? rest + .62 * (1 - Math.cos(Math.PI * t / .74)) / 2 : touch + (rest + .62 - touch) * Math.cos(Math.PI / 2 * (t - .74) / .26); }
    else if (since < 9) { const e = Math.exp(-since * .55); out = rest + (since < .02 ? touch - rest : Math.abs(Math.sin(since * 2.1)) * .22 * e - (rest - touch) * Math.exp(-since * 6)); }
    const lift = high - Math.sqrt(Math.max(.01, high * high - (out - rest) ** 2)); shaft.position.set(out, -high + lift, 0); for (const rope of cords) { rope.rotation.z = Math.asin(Math.max(-1, Math.min(1, (out - rest) / high))); rope.scale.y = high - .1; rope.position.x = rope.userData.x + rest; }
    bell.rotation.z = since < 40 ? -.012 * Math.sin(since * 2.55) * Math.exp(-since * .13) : 0;
  }
  cords.forEach((rope, i) => { rope.userData.x = [.42, 1.62][i]; });
  swing(Infinity, 1e3); root.updateMatrixWorld(true);
  return {
    root, steps, at: bellAt, haloes: halo,
    /** `ringer`: from hourbell.js. `dark` 0–1, `dusk` 0–1. */
    update(dt, ringer, dusk, dark) { clock += dt; if (ringer) swing(ringer.next, ringer.since); if (Math.abs(dusk - shine) > .004) { shine = dusk; paper.emissiveIntensity = dusk * .95; glow.value = dusk * 1.9; } halo.visible = dark > .01; halo.material.uniforms.shine.value = dark * (build.lite ? .6 : .2) * (1 + Math.sin(clock * 2.1) * .03); },
  };
}
