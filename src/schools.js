// The living fish of the valley, seen: schools of sweetfish, cherry trout and char in the river and carp in the pond. Where
// a school stands and how many swim in it comes from the shoals the village fishes (village/shoals.js), so a stretch fished
// hard looks empty and a rested one fills again. Near the surface they rise to insects, and they bolt from a careless foot.
import * as THREE from 'three';
import { troutGeometry, troutMaterial } from './trout.js';
import { REACHES, SPECIES, whoBites, prospect, caught, byKind } from './village/shoals.js';
import { LENGTHS, weigh } from './angling.js';
import { RIVERSIDE, PONDSIDE, waterBy } from './waters.js';
import { riverX, riverWidth } from './landscape.js';
import { build } from './performance.js';

const { clamp } = THREE.MathUtils, { sin, cos, atan2, hypot, random, PI } = Math, turnTo = d => atan2(sin(d), cos(d));
// kilos one drawn fish stands for, the most drawn, how far apart a school spreads, how high it swims (0 bed, 1 surface), pace, and where across the river it likes to be.
const WAYS = {
  ayu: { kg: 3.0, most: 16, wide: 1.5, high: .5, pace: .55, across: [.30, .72] }, yamame: { kg: 3.6, most: 11, wide: 2.0, high: .60, pace: .65, across: [0, .5] },
  iwana: { kg: 3.8, most: 8, wide: 1.9, high: .30, pace: .42, across: [0, .4] }, carp: { kg: 2.3, most: 9, wide: 2.0, high: .80, pace: .30, across: [0, .6] },
};
export function makeSchools(scene, world, river) {
  const lite = build.lite, share = lite ? .45 : 1, SPARE = 8, cap = Object.values(WAYS).reduce((n, w) => n + Math.ceil(w.most * share), 0) + SPARE, geometry = troutGeometry(true), kind = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3), state = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
  geometry.setAttribute('kind', kind); geometry.setAttribute('state', state); const mesh = new THREE.InstancedMesh(geometry, troutMaterial(), cap); mesh.name = 'schools of fish'; mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; scene.add(mesh);
  const spot = { x: 0, y: 0, z: 0 }, schools = Object.entries(WAYS).map(([id, way]) => ({ id, way, at: world.wild.shoals[id].at, water: id === 'carp' ? PONDSIDE : RIVERSIDE, x: 0, z: 0, aim: { x: 0, z: 0 }, wait: 0, near: false, fish: [] }));
  const guests = [];                                              // fish on somebody's line: whoever holds them moves them
  const home = (s, z0 = REACHES[s.at].z ?? 0) => { if (s.water === PONDSIDE) { const a = random() * 6.28, r = random() * .62; spot.x = REACHES_POND.x + cos(a) * r * 5.2; spot.z = REACHES_POND.z + sin(a) * r * 3.8; } else { spot.z = z0 + (random() - .5) * 9; const [a, b] = s.way.across; spot.x = riverX(spot.z) + riverWidth(spot.z) * (a + (b - a) * random()) * (random() < .5 ? -1 : 1); } s.water.inside(spot, 1.1); return spot; };
  const REACHES_POND = { x: -55, z: -29 };
  const fishOf = s => { const [least, most] = LENGTHS[SPECIES[s.id].kind], a = random() * 6.28, r = random() * s.way.wide, f = { x: s.x + cos(a) * r, y: 0, z: s.z + sin(a) * r, h: s.water.upstream(s.z) ?? random() * 6.28, v: 0, ox: cos(a) * r, oz: sin(a) * r, next: random() * 6, fear: 0, fx: 0, fz: 0, rise: 0, cm: least + (most - least) * (random() + random()) / 2, seed: random(), vig: .5, pitch: 0, gone: 0 }; s.water.inside(f, .4); f.y = s.water.bed(f.x, f.z) + .25; return f; };
  const settle = s => { home(s); s.x = s.aim.x = spot.x; s.z = s.aim.z = spot.z; s.fish.length = 0; };
  schools.forEach(settle);

  const m = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0), none = new THREE.Vector3(), ahead = new THREE.Vector3(), size = new THREE.Vector3(), at = new THREE.Vector3(), q = new THREE.Quaternion(), tip = new THREE.Quaternion(), long = new THREE.Vector3(0, 0, 1); let n = 0;
  function draw(x, y, z, h, pitch, roll, cm, species, seed, vig) { if (n >= cap) return; ahead.set(sin(h) * cos(pitch), sin(pitch), cos(h) * cos(pitch)); q.setFromRotationMatrix(m.lookAt(ahead, none, up)); if (roll) q.multiply(tip.setFromAxisAngle(long, roll)); const k = cm / 106, deep = species === 7 ? 1.34 : 1; mesh.setMatrixAt(n, m.compose(at.set(x, y, z), q, size.set(k * deep, k * deep, k))); kind.setXYZ(n, species, seed, clamp(vig, .15, 1)); state.setXYZW(n++, 0, 0, 0, 0); }

  let clock = 0; const last = { x: 0, z: 0 };
  function update(dt, camera, visitor = null) {
    PONDSIDE.fill = world.works.pond; n = 0; clock += dt; const eye = camera.position, { climate, now, wild } = world, reach = lite ? 26 : 46, step = Math.min(dt, .05), pace = visitor && dt > 0 ? Math.min(6, hypot(visitor.x - last.x, visitor.z - last.z) / dt) : 0; if (visitor) { last.x = visitor.x; last.z = visitor.z; }
    const cold = climate.ice > .6;
    for (const s of schools) {
      const shoal = wild.shoals[s.id], way = s.way, seen = hypot(eye.x - s.x, eye.z - s.z) < reach + (s.near ? 4 : 0); if (shoal.at !== s.at) { const over = (REACHES[s.at].z < -52) !== (REACHES[shoal.at].z < -52); s.at = shoal.at; if (!seen || over) settle(s); else s.wait = 0; } s.near = seen; if (!seen) continue;
      const want = Math.round(Math.min(way.most, shoal.n / way.kg) * share); while (s.fish.length < want) s.fish.push(fishOf(s)); if (s.fish.length > want) { const i = s.fish.findIndex(f => !f.gone); if (i >= 0) s.fish.splice(i, 1); }
      // The school drifts from place to place along its stretch.
      if ((s.wait -= dt) < 0) { s.wait = 7 + random() * 14; home(s); s.aim.x = spot.x; s.aim.z = spot.z; } { const dx = s.aim.x - s.x, dz = s.aim.z - s.z, d = hypot(dx, dz), v = Math.min(d, step * (d > 12 ? 1.6 : way.pace * .8)); if (d > .01) { s.x += dx / d * v; s.z += dz / d * v; } }
      const hungry = SPECIES[s.id].eats(now.hour, climate.temperature, wild.insects), flies = clamp(wild.insects * hungry * (climate.rain > .6 ? .2 : 1), 0, 1);
      for (const f of s.fish) {
        if (f.gone > 0) { if ((f.gone -= dt) <= 0) Object.assign(f, fishOf(s)); continue; }
        if ((f.next -= dt) < 0) { f.next = 2.5 + random() * 6; const a = random() * 6.28, r = Math.sqrt(random()) * way.wide; f.ox = cos(a) * r; f.oz = sin(a) * r; if (!f.rise && (s.id === 'yamame' || s.id === 'carp') && random() < flies * .34) f.rise = .001; }
        // Somebody at the edge: the nearer and the faster they come, the harder it bolts. Standing still, they are forgotten.
        if (visitor && pace > .4) { const dx = f.x - visitor.x, dz = f.z - visitor.z, d = hypot(dx, dz); if (d < 1.2 + pace * .9 && f.fear < .4) { f.fear = 1; f.fx = dx / d; f.fz = dz / d; for (const o of s.fish) if (o !== f && !o.gone && hypot(o.x - f.x, o.z - f.z) < 1.4 && o.fear < .3) { o.fear = .8; o.fx = f.fx + (random() - .5) * .8; o.fz = f.fz + (random() - .5) * .8; } if (random() < .3) river.stir(f.x, f.z, .35); } } f.fear = Math.max(0, f.fear - dt * .55);
        let tx = s.x + f.ox - f.x, tz = s.z + f.oz - f.z, d = hypot(tx, tz), sx = 0, sz = 0, ax = 0, az = 0, k = 0; for (const o of s.fish) { if (o === f || o.gone) continue; const dx = f.x - o.x, dz = f.z - o.z, l = hypot(dx, dz) + 1e-3; if (l < .34) { sx += dx / l * (.34 - l) * 5; sz += dz / l * (.34 - l) * 5; } else if (l < 1.3 && o.v > .1) { ax += sin(o.h) * o.v; az += cos(o.h) * o.v; k++; } }
        const hold = d < .3 && f.fear < .1 && !f.rise, face = s.water.upstream(f.z), go = f.fear > .1 ? .5 + 2.2 * f.fear : hold ? 0 : Math.min(way.pace * (cold ? .4 : 1) * (d > 3 ? 2.4 : 1), .12 + d * .7); let vx = tx / (d + 1e-3) * go, vz = tz / (d + 1e-3) * go; if (f.fear > .1) { vx = f.fx * go; vz = f.fz * go; } if (k) { vx += ax / k * .22; vz += az / k * .22; } vx += sx; vz += sz;
        const speed = hypot(vx, vz), course = speed > .12 ? atan2(vx, vz) : face ?? f.h + sin(clock * .3 + f.seed * 40) * .4, off = turnTo(course - f.h); f.h += clamp(off, -1.2, 1.2) * Math.min(1, step * (2.2 + f.fear * 6)); f.v += (speed * Math.max(.1, cos(off)) - f.v) * Math.min(1, step * 5); f.x += sin(f.h) * f.v * step + sx * step * .5; f.z += cos(f.h) * f.v * step + sz * step * .5;
        // In a current a fish that stands still slips from side to side.
        if (face !== null && f.v < .15) f.x += sin(clock * 1.1 + f.seed * 30) * .035 * step; s.water.inside(f, .35);
        const bed = s.water.bed(f.x, f.z), level = s.water.level(f.x, f.z), depth = level - bed, tall = f.cm / 106 * .09; let y = bed + clamp(depth * clamp(way.high + (f.seed - .5) * .3 - f.fear * .4 - (cold ? .4 : 0), 0, 1), tall + .02, Math.max(tall + .02, depth - tall - .05));
        if (f.rise) { f.rise += dt; if (f.rise < 1.1) y = level - .015; else if (f.rise < 1.2) { river.stir(f.x + sin(f.h) * .1, f.z + cos(f.h) * .1, s.id === 'carp' ? .5 : .32); api.onRise?.(f.x, level, f.z); f.rise = 1.3; } else if (f.rise > 2) f.rise = 0; }
        const dy = clamp(y - f.y, -.6, .6) * Math.min(1, step * (f.rise ? 3.4 : 1.5)); f.y += dy; f.pitch += (clamp(dy / step * 1.4, -.6, .6) - f.pitch) * Math.min(1, step * 5); f.vig += (clamp((face !== null ? .34 : .20) + f.v * .8, 0, 1) - f.vig) * Math.min(1, step * 4);
        draw(f.x, f.y, f.z, f.h, f.pitch, 0, f.cm, SPECIES[s.id].kind, f.seed, f.vig);
      }
    }
    for (const g of guests) if (g.shown) draw(g.x, g.y, g.z, g.h, g.pitch, g.roll, g.cm, g.kind, g.seed, g.vig);
    mesh.visible = n > 0; mesh.count = n; if (n) mesh.instanceMatrix.needsUpdate = kind.needsUpdate = state.needsUpdate = true;
  }
  /** One fish leaves its school for a while: the nearest to `x, z`. Returns where it was, or null when none is near. */
  function lend(id, x, z, long = 60) { const s = schools.find(o => o.id === id); let best = null, near = 13; if (s?.near) for (const f of s.fish) if (!f.gone) { const d = hypot(f.x - x, f.z - z); if (d < near) { near = d; best = f; } } if (best) best.gone = long; return best && { x: best.x, y: best.y, z: best.z, h: best.h, cm: best.cm }; }
  const api = {
    mesh, schools, update, lend, onRise: null,
    /** A fish somebody else moves: on a villager's line. */
    guest() { const g = { x: 0, y: 0, z: 0, h: 0, pitch: 0, roll: 0, cm: 25, kind: 4, seed: random(), vig: 1, shown: false }; guests.push(g); if (guests.length > SPARE) guests.shift(); return g; },
    /** What the visitor's bait brings at x, z: by who is about and hungry. Null when nothing stirs. */
    bites(x, z, lucky = false) { const reach = waterBy(x, z).reach(z), { wild, now, climate } = world, go = prospect(wild, reach, now, climate); if (!lucky && random() > .35 + go * 2.2) return null; const id = whoBites(wild, reach, now, climate, random()); if (!id) return null; const { kind } = SPECIES[id], [least, most] = LENGTHS[kind], from = lend(id, x, z, 90); return { kind, length: Math.round(from?.cm ?? least + (most - least) * (random() + random()) / 2), from }; },
    /** Into the visitor's pail: one fewer for the village and for the river. */
    kept(kind, cm, x, z) { caught(world.wild, byKind(kind), weigh(cm, kind), waterBy(x, z).reach(z)); }, eager: (x, z) => .6 + .8 * prospect(world.wild, waterBy(x, z).reach(z), world.now, world.climate),
    /** A word of advice for whoever is about to cast. */
    advice(x, z) {
      const reach = waterBy(x, z).reach(z), { wild, now, climate } = world, here = prospect(wild, reach, now, climate); if (here > .3) { const id = Object.keys(wild.shoals).filter(i => wild.shoals[i].at === reach).sort((a, b) => SPECIES[b].eats(now.hour, climate.temperature, wild.insects) - SPECIES[a].eats(now.hour, climate.temperature, wild.insects))[0]; return id ? `The ${SPECIES[id].name} are feeding here.` : ''; }
      const best = Object.keys(REACHES).filter(r => r !== 'upper').map(r => [r, prospect(wild, r, now, climate)]).sort((a, b) => b[1] - a[1])[0]; return best[1] > here + .15 ? `Not much is feeding here now. Better luck by ${REACHES[best[0]].name}.` : 'The fish are resting. Dawn, midday and dusk are the hours to come back.';
    },
  };
  return api;
}
