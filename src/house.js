import * as THREE from 'three';
import { daylight } from './weather.js';
import { timber, slab, turned, sweep, tiledSlope, soffit, ridge, irimoya, shoji, lattice, kit, buildingMaterials, between, chance } from './joinery.js';

// A two-storey country house: veranda and paper screens below, latticed windows above, tiled roofs.
// It stands on the footprint that navigation.js keeps walkers out of.
const FLOOR = .56, EAVE = 5.55;

function stoneLantern(scene, materials, x, y, z) {
  const k = kit(), hex = (profile, tone) => turned(profile, 6, tone, false);
  k.add('stone', hex([[0, 0], [.36, 0], [.37, .10], [.28, .17], [.24, .2]], .9), 0, 0, 0);
  k.add('stone', turned([[.13, .18], [.125, .5], [.15, .53], [.125, .56], [.12, .9], [.2, .98]], 14, .95), 0, 0, 0);
  k.add('stone', hex([[.12, .94], [.3, 1.04], [.31, 1.12], [.24, 1.14]], 1), 0, 0, 0);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; k.add('stone', slab(.055, .3, .055), Math.sin(a) * .19, 1.28, Math.cos(a) * .19, a); }
  k.add('glow', turned([[.12, 1.15], [.12, 1.42]], 6, 1, false));
  k.add('stone', hex([[.2, 1.42], [.43, 1.44], [.42, 1.50], [.27, 1.60], [.12, 1.70], [.08, 1.72]], .92));
  k.add('stone', turned([[.07, 1.70], [.10, 1.76], [.09, 1.83], [.03, 1.90], [0, 1.94]], 12, .9));
  const root = new THREE.Group(); root.position.set(x, y, z); root.rotation.y = .4; scene.add(root); k.build(root, materials); return root;
}

export function makeHouse(scene, ground) {
  const shelf = buildingMaterials(), house = new THREE.Group(), k = kit();
  // Its own paper and lamp glow, so evening can light the rooms without touching other houses.
  const paper = shelf.paper.clone(); paper.emissive.set('#ffae5a'); const lamp = new THREE.MeshStandardMaterial({ color: '#efe1c6', roughness: .85, emissive: '#ff9c46', emissiveIntensity: 0, vertexColors: true });
  const materials = { ...shelf, paper, lamp, glow: lamp };
  const hx = -18, hz = -18; house.position.set(hx, ground(hx, hz) - .12, hz); house.rotation.y = .3; house.name = 'house';
  const X = 3.95, Z = 3.0, bays = [-X, -X / 2, 0, X / 2, X], post = (x, z, y0, y1, w = .15) => k.add('wood', timber(w, y1 - y0, w), x, (y0 + y1) / 2, z);

  // ── Ground: footing stones, plinth and the shadow under the floor ──
  k.add('stone', slab(X * 2 + .3, .42, Z * 2 + .3, .9), 0, .05, 0); k.add('dark', slab(X * 2, .5, Z * 2), 0, .3, 0);
  for (const x of bays) k.add('stone', turned([[0, 0], [.17, 0], [.18, .08], [.13, .17], [0, .19]], 9, .95), x, .0, 4.18);
  // ── Lower storey ──
  k.add('plaster', slab(X * 2 - .1, 2.9, Z * 2 - .1, .97), 0, 2.0, 0);
  for (const x of bays) for (const z of [-Z, Z]) post(x, z, .2, 3.5); for (const z of [-1, 1]) for (const x of [-X, X]) post(x, z, .2, 3.5);
  for (const z of [-Z, Z]) { k.add('wood', timber(X * 2 + .2, .2, .17), 0, 3.42, z); k.add('wood', timber(X * 2 + .1, .11, .12), 0, 2.42, z); k.add('wood', timber(X * 2 + .15, .16, .18), 0, FLOOR - .05, z); }
  for (const x of [-X, X]) { k.add('wood', timber(.17, .2, Z * 2 + .2), x, 3.42, 0); k.add('wood', timber(.12, .11, Z * 2), x, 2.42, 0); k.add('wood', timber(.18, .16, Z * 2), x, FLOOR - .05, 0); }
  // Three bays of sliding screens behind the veranda, and the entrance in the fourth.
  for (let b = 0; b < 3; b++) for (const s of [0, 1]) { const cx = bays[b] + .08 + (X / 2 - .16) * (s + .5) / 2; shoji(k, cx, FLOOR + .04, Z + .03 + s * .045, (X / 2 - .16) / 2 + .03, 1.78); }
  for (let b = 0; b < 3; b++) { k.add('paper', slab(X / 2 - .2, .42, .006), bays[b] + X / 4, 2.7, Z + .055); for (let i = 1; i < 12; i++) k.add('wood', timber(.012, .42, .018, { bevel: .001 }), bays[b] + .1 + i * (X / 2 - .2) / 12, 2.7, Z + .07); for (const y of [2.5, 2.92]) k.add('wood', timber(X / 2 - .12, .05, .05), bays[b] + X / 4, y, Z + .06); }
  const door = bays[3] + X / 4; lattice(k, door - .42, .3, Z + .06, .88, 2.05, { gap: .06 }); lattice(k, door + .42, .3, Z + .10, .88, 2.05, { gap: .06 }); k.add('paper', slab(1.5, .4, .006), door, 2.7, Z + .05);
  for (let i = 0; i < 9; i++) k.add('wood', timber(.02, .46, .03, { bevel: .001 }), door - .72 + i * .18, 2.7, Z + .07);
  // Noren: three indigo panels stirred a little out of line.
  for (let i = 0; i < 3; i++) { const g = new THREE.PlaneGeometry(.5, .62, 6, 6), p = g.attributes.position; for (let n = 0; n < p.count; n++) p.setZ(n, Math.sin(p.getX(n) * 9 + i * 2) * .025 * (.5 - p.getY(n) / .62)); g.computeVertexNormals(); k.add('cloth', g, door + (i - 1) * .52, 2.02, Z + .23); }
  k.add('wood', timber(1.7, .03, .03), door, 2.33, Z + .23);
  // Side and back walls: charred cedar below, plaster above, a latticed window each.
  for (const s of [-1, 1]) {
    k.add('cladding', slab(.05, 1.45, Z * 2 - .1), s * (X + .03), FLOOR + .74, 0); k.add('wood', timber(.09, .07, Z * 2), s * (X + .05), FLOOR + 1.49, 0);
    lattice(k, s * (X + .07), FLOOR + 1.55, 1.95, 1.5, .85, { ry: s * Math.PI / 2 }); lattice(k, s * (X + .07), FLOOR + 1.55, -1.95, 1.3, .7, { ry: s * Math.PI / 2 });
  }
  k.add('cladding', slab(X * 2 - .1, 1.45, .05), 0, FLOOR + .74, -Z - .03); lattice(k, -1.9, FLOOR + 1.5, -Z - .07, 1.7, .8, { ry: Math.PI }); lattice(k, 1.9, FLOOR + 1.5, -Z - .07, 1.7, .8, { ry: Math.PI });
  // Veranda of long worn boards, and the stone you leave your shoes on.
  const deck = X * 1.5 + .12, deckX = -X + deck / 2 - .06;
  for (let i = 0; i < 9; i++) k.add('grey', timber(deck, .035, .125, { bevel: .004, tone: between(.72, 1.06) }), deckX, FLOOR + .02, Z + .17 + i * .13);
  k.add('wood', timber(deck, .13, .07), deckX, FLOOR - .06, 4.24); k.add('dark', slab(deck, .3, .9), deckX, .3, 3.6);
  for (const x of bays.slice(0, 4)) post(x, 4.18, .15, 2.78, .115); post(X, 4.18, .02, 2.78, .115);
  k.add('wood', timber(X * 2 + .5, .15, .12), 0, 2.84, 4.18); for (const x of bays) k.add('wood', timber(.09, .13, 1.2), x, 2.95, 3.6);
  k.add('stone', slab(1.5, .3, .5, 1.05), -1.0, .12, 4.52); k.add('stone', slab(1.7, .16, 1.1, .95), door, .10, 3.72);
  // Lean-to roof along the front and another at the back.
  for (const [front, out] of [[1, 1.92], [-1, .95]]) {
    const slope = { half: () => X + .55, at: t => [3.92 - (front > 0 ? .98 : .55) * t + (front > 0 ? -.10 : -.04) * Math.sin(Math.PI * t), Z + .02 + out * t] };
    k.add('tile', tiledSlope({ ...slope, tile: .3, course: .27, detail: 5 }), 0, 0, 0, front > 0 ? 0 : Math.PI);
    k.add('wood', soffit({ ...slope, from: .02 }), 0, 0, 0, front > 0 ? 0 : Math.PI);
    k.add('wood', timber(X * 2 + 1.1, .11, .05), 0, slope.at(1)[0] - .06, front * (slope.at(1)[1] - .02));
    k.add('tile', ridge([[-X - .5, 3.95, front * (Z + .1)], [X + .5, 3.95, front * (Z + .1)]], .09, .16));
    for (const s of [-1, 1]) k.add('tile', ridge(Array.from({ length: 5 }, (_, i) => { const [y, z] = slope.at(i / 4); return [s * (X + .5), y + .02, front * z]; }), .08, .13));
  }
  // ── Upper storey ──
  const UX = 3.5, UZ = 2.62;
  k.add('plaster', slab(UX * 2, 2.34, UZ * 2, 1), 0, 4.845, 0);
  for (const x of [-UX, -UX / 3, UX / 3, UX]) for (const z of [-UZ, UZ]) post(x, z, 3.7, 5.6, .14); for (const x of [-UX, UX]) post(x, 0, 3.7, 5.6, .14);
  for (const z of [-UZ, UZ]) for (const y of [3.98, 5.44]) k.add('wood', timber(UX * 2 + .2, .14, .16), 0, y, z); for (const x of [-UX, UX]) for (const y of [3.98, 5.44]) k.add('wood', timber(.16, .14, UZ * 2 + .2), x, y, 0);
  for (const cx of [-UX * 2 / 3, 0, UX * 2 / 3]) {
    const w = UX * 2 / 3 - .22; for (const s of [-1, 1]) shoji(k, cx + s * w / 4, 4.12, UZ + .03 + (s > 0 ? .04 : 0), w / 2 + .02, 1.22, { rows: 5, columns: 3, board: .02 });
    lattice(k, cx, 4.22, -UZ - .07, w * .8, .9, { ry: Math.PI });
  }
  for (const s of [-1, 1]) lattice(k, s * (UX + .07), 4.25, .0, 1.7, .9, { ry: s * Math.PI / 2 });
  // Balustrade outside the upper windows.
  for (const y of [4.12, 4.42, 4.66]) k.add('wood', timber(UX * 2 + .3, y > 4.6 ? .06 : .035, .05), 0, y, UZ + .42); for (let i = 0; i <= 10; i++) k.add('wood', timber(.045, .62, .045), -UX - .1 + i * (UX * 2 + .2) / 10, 4.36, UZ + .42);
  k.add('wood', timber(UX * 2 + .3, .05, .42), 0, 4.03, UZ + .24);
  // ── Main roof ──
  const roof = irimoya({ x: UX + 1.25, z: UZ + 1.28, eave: EAVE, rise: 2.45, gable: 2.85, split: .5, sag: .09, flare: .2, detail: 5, tile: .3, course: .28 });
  for (const [name, parts] of Object.entries(roof)) k.add(name, parts);

  const meshes = k.build(house, materials); scene.add(house); house.updateMatrixWorld(true);

  // Paper lantern by the entrance and a stone lantern in the garden: the only two real lights here.
  const chochin = new THREE.Group(), ribs = []; for (let i = 0; i <= 18; i++) { const t = i / 18; ribs.push([.02 + .15 * Math.sin(Math.PI * (.12 + .76 * t)) ** .7 + (i % 2 ? .006 : 0), t * .46]); }
  const lk = kit(); lk.add('lamp', turned(ribs, 18, 1)); lk.add('black', turned([[.09, -.03], [.095, .02], [.06, .025]], 14)); lk.add('black', turned([[.06, .44], [.095, .445], [.09, .49], [0, .5]], 14)); lk.add('wood', timber(.012, .16, .012), 0, .56, 0); lk.build(chochin, materials, { shadow: false });
  chochin.userData.moves = true; chochin.position.set(door + 1.12, 2.02, 3.75); house.add(chochin);

  // ── Garden ──
  const gx = hx + Math.sin(.3) * 5.8, gz = hz + Math.cos(.3) * 5.8, garden = kit();
  const toro = stoneLantern(scene, materials, gx + 2.6, ground(gx + 2.6, gz + .5) - .05, gz + .5);
  const lamps = [{ x: toro.position.x, y: toro.position.y + 1.35, z: toro.position.z, power: 1.3, reach: 6, tall: 1.6 }], spill = (lx, ly, lz, power, reach) => { const p = house.localToWorld(new THREE.Vector3(lx, ly, lz)); lamps.push({ x: p.x, y: p.y, z: p.z, power, reach, tall: 1.8, color: [1, .60, .28] }); };
  for (const x of [-3, -1, 1]) spill(x, 1.6, 3.9, .75, 5.5); spill(door + .8, 2.1, 4.3, 1.4, 6.5); for (const s of [-1, 1]) spill(s * 4.6, 2, 0, .4, 4);
  // Stepping stones wander from the gate gap to the shoe stone.
  const step = i => { const r = between(.26, .36), g = turned([[0, .055], [r * .82, .05], [r, .02], [r * 1.02, -.08]], 11, between(.85, 1.1)), p = g.attributes.position; for (let n = 0; n < p.count; n++) { const a = Math.atan2(p.getZ(n), p.getX(n)), q = 1 + .11 * Math.sin(a * 2 + i) + .07 * Math.sin(a * 3 + i * 2.3); p.setX(n, p.getX(n) * q * 1.15); p.setZ(n, p.getZ(n) * q); g.attributes.uv.setXY(n, p.getX(n) + i * .7, p.getZ(n) + p.getY(n)); } g.computeVertexNormals(); return g; };
  for (let i = 0; i < 9; i++) { const t = i / 8, x = gx - 1.2 - .5 * t + Math.sin(i * 1.9) * .28, z = gz + 2.9 - t * 4.1; garden.add('stone', step(i), x, ground(x, z) + .035, z, i * 1.3); }
  // Split-bamboo fence (yotsume-gaki) with a gap where the path comes in.
  const corners = [[gx - 4, gz - 1.5], [gx - 4, gz + 2.5], [gx - 1.9, gz + 2.5], null, [gx - .4, gz + 2.5], [gx + 4, gz + 2.5], [gx + 4, gz - 1.5]], cane = (h, r) => { const rings = [], n = Math.max(2, Math.round(h / .22)); for (let i = 0; i < n; i++) { const y = i * h / n; rings.push([r, y], [r * .985, y + h / n * .94], [r * 1.13, y + h / n * .97]); } return turned([...rings, [r, h], [0, h]], 7, between(.75, 1.15)); };
  for (let c = 0; c < corners.length - 1; c++) {
    const a = corners[c], b = corners[c + 1]; if (!a || !b) continue; const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), n = Math.max(2, Math.round(len / .3)), angle = Math.atan2(dx, dz);
    for (let i = 0; i <= n; i++) { const x = a[0] + dx * i / n, z = a[1] + dz * i / n, thick = i % 6 === 0 || i === n; garden.add('bamboo', cane(thick ? .82 : between(.66, .74), thick ? .034 : .017), x, ground(x, z) - .04, z, chance() * 6); if (thick) for (const y of [.2, .42, .62]) garden.add('dark', turned([[.04, -.02], [.045, 0], [.04, .02]], 6, 1), x, ground(x, z) + y, z); }
    for (const y of [.2, .42, .62]) { const pts = Array.from({ length: 7 }, (_, i) => { const x = a[0] + dx * i / 6, z = a[1] + dz * i / 6; return [x + Math.cos(angle) * .03, ground(x, z) + y, z - Math.sin(angle) * .03]; }); garden.add('bamboo', sweep([[-.014, -.014], [.014, -.014], [.014, .014], [-.014, .014]].map(([p, q]) => [p, q]), pts, { tone: between(.85, 1.1) })); }
  }
  const outside = new THREE.Group(); outside.name = 'garden'; scene.add(outside); garden.build(outside, materials);

  return {
    root: house, meshes, lamps,
    update(settings, time) {
      const dusk = THREE.MathUtils.smoothstep(settings.day, .56, .86), night = daylight(settings.day).night, flicker = 1 + Math.sin(time * 3.1) * .025 + Math.sin(time * 7.3) * .012;
      paper.emissiveIntensity = dusk * (.55 + .25 * night); lamp.emissiveIntensity = (.05 + dusk * 2.2) * flicker;
      chochin.rotation.z = Math.sin(time * 1.3) * .03 * (.4 + (settings.wind ?? .5)); chochin.rotation.x = Math.cos(time * 1.07) * .02;
    },
  };
}
