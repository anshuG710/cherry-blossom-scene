// Puts the village on the ground: raises every building and yard as a few merged meshes per quarter, hides small things
// that are too far away to see, hangs the doors, and tells the shaders how brightly each home is lit.
import * as THREE from 'three';
import { contactShadows } from './contact.js';
import { welcome } from './tidings.js';
import { toGuest } from './chatter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sites, toWorld, siteAt, teaStall, POLES, pati, ghat, spout, shrine } from './plan.js';
import { ground } from '../landscape.js';
import { bellLodge } from '../places.js';
import { BUILD } from './houses.js';
import { nandiStone } from './nandi.js';
import { lingaStone, lingaBrass } from './linga.js';
import { shelter, steps, fountain } from './shrine.js';
import { makeYards } from './yard.js';
import { makeFields } from './fields.js';
import { makeSchools } from '../schools.js';
import { makeCrowd } from './crowd.js';
import { makeBeasts } from './beasts.js';
import { makeLife } from './life.js';
import { makeWaterworks } from './waterworks.js';
import { makeTemple } from './mandir.js';
import { gather, objectMaterial, place } from './objects.js';
import { villageMaterials, kit, settle, raise, box, timber, slab, round, turned, paint } from './build.js';
import { shoji } from '../joinery.js';
import { scan } from '../materials.js';
import { shared, extend, hashGLSL } from '../shared.js';
import { build } from '../performance.js';
import { smooth, clamp } from './random.js';

const IDS = Object.keys(sites), INDEX = Object.fromEntries(IDS.map((id, i) => [id, i + 1]));
const quarter = (x, z) => z < -100 ? 'lodge' : x < 12 ? z < -20 ? 'northwest' : 'west' : z < -6 ? 'north' : z < 28 ? 'middle' : 'south';

/** Which floor each quarter metre belongs to. Walls count as belonging too, so a paper window knows its own house. */
function homeMap() {
  const S = 512, H = S + 72, data = new Uint8Array(S * H * 4), far = i => i >= S;
  for (const id of IDS) { const s = id === 'mandir' ? { ...sites[id], w: shrine.room * 2, d: shrine.room * 2, open: true, gap: [-shrine.door, shrine.door] } : sites[id], reach = Math.hypot(s.w, s.d) / 2 + 1, open = s.open && s.gap; for (let j = 0; j < H; j++) { const z = far(j) ? bellLodge.z - 9 + (j - S + .5) / 4 : -76 + (j + .5) / 4; if (Math.abs(z - s.z) > reach + 2) continue; for (let i = 0; i < (far(j) ? 72 : S); i++) { const x = far(j) ? bellLodge.x - 9 + (i + .5) / 4 : -64 + (i + .5) / 4; if (Math.abs(x - s.x) > reach + 2) continue; const c = Math.cos(s.angle), n = Math.sin(s.angle), dx = x - s.x, dz = z - s.z, lx = dx * c - dz * n, lz = dx * n + dz * c, ex = Math.abs(lx) - s.w / 2, ez = Math.abs(lz) - s.d / 2, at = (j * S + i) * 4;
    if (ex < .5 && ez < .5 + (lz > 0 ? 1.2 : 0)) { data[at] = INDEX[id]; data[at + 2] = clamp(ground(s.x, s.z) + s.floor, 0, 15.9) * 16; if (ex < -.12 && ez < -.12) data[at + 1] = 255; }
    // Light falls out through an open front and fades over the first two metres of ground.
    if (open && lz > s.d / 2 - .2 && lz < s.d / 2 + 2.4 && lx > s.gap[0] - .5 && lx < s.gap[1] + .5) { data[at] = INDEX[id]; data[at + 2] = clamp(ground(s.x, s.z) + s.floor, 0, 15.9) * 16; data[at + 1] = Math.max(data[at + 1], 200 * (1 - (lz - s.d / 2) / 2.4)); } } } }
  const map = new THREE.DataTexture(data, S, H); map.magFilter = map.minFilter = THREE.NearestFilter; map.needsUpdate = true; return map;
}

/** Bare earth that grass takes over where it is not trodden: green in summer, straw in winter. */
function earthMaterial() {
  const m = scan('soil', { color: new THREE.Color(1.05, .96, .82), size: 2.2, normal: 1, vertexColors: true }); return extend(m, 'earth', { uSeason: shared.uSeason, uWet: shared.uWet }, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot;varying vec3 vFacing;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot=(modelMatrix*vec4(position,1.)).xyz;vFacing=normal;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSpot;varying vec3 vFacing;uniform vec4 uSeason;uniform float uWet;${hashGLSL}`).replace('#include <color_fragment>', '#include <color_fragment>\nfloat turfy=smoothstep(.30,.62,vnoise(vSpot.xz*2.3)*.6+vnoise(vSpot.xz*9.)*.4+vFacing.y*.1)*step(.74,vColor.r);vec3 herb=mix(vec3(.20,.17,.08),mix(vec3(.060,.105,.022),vec3(.13,.19,.045),vnoise(vSpot.xz*17.)),uSeason.y);diffuseColor.rgb=mix(diffuseColor.rgb,herb,turfy*.9)*(1.-.4*uWet);');
  });
}

/** The sun does not care what a wall is made of: one bare shape for a whole quarter casts the shadows of all its materials. */
function oneShade(walls, q) {
  const kinds = {}; for (const w of walls) if (w.castShadow) { (kinds[w.material.side] ??= []).push(w); w.castShadow = false; }
  return Object.entries(kinds).map(([side, list]) => {
    const total = list.reduce((n, w) => n + w.geometry.attributes.position.count, 0), at = new Float32Array(total * 3), index = []; let from = 0;
    for (const { geometry: g } of list) { const p = g.attributes.position, n = g.index?.count ?? p.count; at.set(p.array.length === p.count * 3 ? p.array : Float32Array.from({ length: p.count * 3 }, (_, i) => p.getComponent(Math.floor(i / 3), i % 3)), from * 3); for (let i = 0; i < n; i++) index.push(from + (g.index ? g.index.getX(i) : i)); from += p.count; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setIndex(index); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: Number(side) })); m.name = `shade ${q}`; m.castShadow = true; m.raycast = () => {}; return m;
  });
}
export function makeVillage(scene, tier, world, river) {
  const root = new THREE.Group(); root.name = 'village'; scene.add(root);
  const materials = Object.assign(villageMaterials(), { nandi: nandiStone(), linga: lingaStone(), naga: lingaBrass(), earth: earthMaterial(), bark: scan('bark', { color: '#a99a90', roughness: 1.05, normal: 1.6, vertexColors: true }), wire: new THREE.MeshBasicMaterial({ color: '#16181b' }), streetlight: new THREE.MeshStandardMaterial({ color: '#fff0d2', emissive: '#ffbf78', emissiveIntensity: 0, vertexColors: true, roughness: .3 }) }); materials.wire.name = 'wire';
  materials.lit = materials.paper.clone(); materials.lit.name = 'lit'; materials.lit.emissive.set('#000000'); materials.lit.userData = { homeGlow: true };
  shared.uHomeMap.value = homeMap();
  const coarse = {}, fine = {}, things = {}, rests = {}, lamps = [], doors = [], smoke = [], pools = [], info = {}, matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const at = ({ x, z, angle = 0, rim }, make, s = null) => { const c = kit(), f = kit(), y = rim ?? ground(x, z), out = make(c, f, s); matrix.compose(new THREE.Vector3(x, y, z), turn.setFromAxisAngle(up, angle), new THREE.Vector3(1, 1, 1)); settle(c, coarse[quarter(x, z)] ??= {}, matrix, y); const cell = `${Math.round(x / 17)},${Math.round(z / 17)}`; settle(f, fine[cell] ??= {}, matrix, y);
    for (const k of [c, f]) for (const t of k.things ?? []) { const m = matrix.clone().multiply(place(t.x, t.y, t.z, t.ry, t.scale, t.rx, t.rz)), px = m.elements[12], pz = m.elements[14]; (things[`${Math.round(px / 15)},${Math.round(pz / 15)}`] ??= []).push({ name: t.name, matrix: m, base: s && Math.abs(t.x) < s.w / 2 && Math.abs(t.z) < s.d / 2 ? -9 : ground(px, pz), tint: t.tint, light: t.light, low: t.low }); }
    for (const k of [c, f]) for (const r of k.rests ?? []) { const p = new THREE.Vector3(r.x, 0, r.z).applyMatrix4(matrix), co = Math.cos(angle + r.ry), si = Math.sin(angle + r.ry); (rests[`${Math.round(p.x / 15)},${Math.round(p.z / 15)}`] ??= []).push({ x: p.x, z: p.z, ax: co * r.w / 2, az: -si * r.w / 2, bx: si * r.d / 2, bz: co * r.d / 2, dark: r.dark }); } return out; };
  for (const id of IDS) {
    if (!BUILD[id]) continue; const s = sites[id], y = ground(s.x, s.z), made = at(s, BUILD[id], s); info[id] = made;
    for (const d of made.doors) doors.push({ ...d, id, site: s, y, open: 0 }); for (const [lx, ly, lz, power, reach] of made.lamps) { const p = toWorld(s, lx, lz); lamps.push({ x: p.x, y: y + ly, z: p.z, power, reach, tall: 2, color: [1, .66, .36] }); }
    if (made.smoke) { const [lx, ly, lz, of] = made.smoke, p = toWorld(s, lx, lz); smoke.push({ x: p.x, y: y + ly, z: p.z, id, of }); } if (made.pool) pools.push({ ...made.pool, ...toWorld(s, made.pool.x, made.pool.z), y: y + made.pool.y });
  }
  at(pati, shelter); at({ x: ghat.x, z: ghat.z, rim: 0 }, steps); at(spout, fountain);
  const strewn = {}, yards = makeYards(at, { world: strewn }); lamps.push(...yards.lamps); { const p = toWorld(teaStall, -1.18, .5); smoke.push({ x: p.x, y: ground(teaStall.x, teaStall.z) + 2.75, z: p.z, id: 'tea', of: 'tea' }); }
  for (const name in strewn) for (const g of strewn[name]) { g.computeBoundingSphere(); const { x, z } = g.boundingSphere.center, q = coarse[quarter(x, z)] ??= {}; if (!g.attributes.base) g.setAttribute('base', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(ground(x, z)), 1)); (q[name] ??= []).push(g); }
  const shades = new THREE.Group(); shades.name = 'shades'; shades.visible = false; root.add(shades);
  for (const q in coarse) { const walls = raise(root, coarse[q], { name: `village ${q}` }); if (tier) shades.add(...oneShade(walls, q)); }
  const near = Object.entries(fine).filter(([, piles]) => Object.keys(piles).length).map(([cell, piles]) => { const group = new THREE.Group(), meshes = raise(group, piles, { name: 'household', shadow: tier === 2, still: false }), sphere = new THREE.Sphere(), one = new THREE.Box3(); meshes.forEach(m => one.expandByObject(m)); one.getBoundingSphere(sphere); group.name = `near things ${cell}`; root.add(group); return { group, sphere }; });

  // Scanned things, cell by cell: all of them close by, a light copy of the bigger ones from there to the middle distance.
  const scans = Object.entries(things).map(([cell, list]) => { const make = (geometry, name) => { const mesh = new THREE.Mesh(geometry, objectMaterial()); mesh.name = `${name} ${cell}`; mesh.castShadow = tier > 0; mesh.receiveShadow = true; geometry.computeBoundingSphere(); mesh.visible = false; root.add(mesh); return mesh; }, big = list.filter(t => !t.light && !t.low), light = list.filter(t => t.light || t.low), afar = list.filter(t => !t.light); const parts = [big.length && gather(big, build.lite), light.length && gather(light, true)].filter(Boolean), close = make(parts.length > 1 ? mergeGeometries(parts) : parts[0], 'things'), away = afar.length ? make(gather(afar, true), 'far things') : null; const patches = contactShadows(list, rests[cell]); if (patches) close.add(patches); return { close, away, sphere: close.geometry.boundingSphere }; });
  // ── Doors ──
  const leaf = {}, unit = { shoji: k => shoji(k, 0, 0, 0, 1, 2.1, { columns: 3, rows: 6, board: .4 }), glass: k => { for (const s of [-1, 1]) k.add('wood', timber(.06, 2.1, .04), s * .47, 1.05, 0); for (const y of [.05, .75, 2.05]) k.add('wood', timber(1, .09, .04), 0, y, 0); k.add('wood', slab(.9, .62, .02), 0, .4, 0); k.add('glass', slab(.9, 1.25, .01), 0, 1.4, 0); }, boards: k => { for (let i = 0; i < 5; i++) k.add('cladding', slab(.195, 2.1, .04, .8 + (i * .37 % .4)), -.4 + i * .2, 1.05, 0); for (const y of [.4, 1.7]) k.add('wood', timber(.96, .12, .03), 0, y, .035); }, red: k => { k.add('paint', box(1, 2.1, .04, '#a3261c', .02), 0, 1.05, 0); for (let i = 1; i < 4; i++) k.add('paint', box(.96, .03, .02, '#7d1b14'), 0, i * .52, .03); k.add('glass', slab(.7, .4, .05), 0, 1.65, 0); } };
  for (const d of doors) for (let i = 0; i < d.panels; i++) (leaf[d.kind] ??= []).push({ d, i });
  const hung = []; for (const kind in leaf) { const k = kit(); unit[kind](k); const piles = k.merge(); for (const name in piles) { const g = piles[name]; g.setAttribute('base', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1)); const mesh = new THREE.InstancedMesh(g, name === 'paper' ? materials.lit : materials[name], leaf[kind].length); mesh.name = `doors ${kind}`; mesh.castShadow = name !== 'glass'; mesh.receiveShadow = true; mesh.frustumCulled = false; root.add(mesh); hung.push({ mesh, list: leaf[kind] }); } }
  const hinge = new THREE.Object3D();
  function hangDoors() { for (const { mesh, list } of hung) { list.forEach(({ d, i }, n) => { const w = (d.x1 - d.x0) / d.panels, half = d.panels / 2, left = i < half, shut = d.x0 + (i + .5) * w, wide = d.x1 - d.x0 > 3, stack = left ? i : d.panels - 1 - i, open = left ? (wide ? d.x0 + w * .5 : d.x0 - w * .52) + stack * w * .1 * (wide ? 1 : -1) : (wide ? d.x1 - w * .5 : d.x1 + w * .52) - stack * w * .1 * (wide ? 1 : -1), e = d.open * d.open * (3 - 2 * d.open), p = toWorld(d.site, shut + (open - shut) * e, d.z + .1 + (i % 2) * .05 + stack * .012); hinge.position.set(p.x, d.y + d.F + .02, p.z); hinge.rotation.set(0, d.site.angle, 0); hinge.scale.set(w * 1.02, d.high / 2.1, 1); hinge.updateMatrix(); mesh.setMatrixAt(n, hinge.matrix); }); mesh.instanceMatrix.needsUpdate = true; } }

  // ── The water wheel ──
  const wheel = new THREE.Group(), mill = info.mill.wheel; { const k = kit(), R = mill.r; for (const s of [-.32, .32]) { for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * Math.PI * 2; k.add('grey', timber(R * .42, .2, .05).rotateZ(a + Math.PI / 2).translate(Math.cos(a) * R * .97, Math.sin(a) * R * .97, s)); } for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; k.add('grey', timber(R * .98, .09, .06).rotateZ(a).translate(Math.cos(a) * R * .49, Math.sin(a) * R * .49, s)); } } for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; k.add('grey', slab(.3, .03, .62, .8).rotateZ(a + .5).translate(Math.cos(a) * R * .95, Math.sin(a) * R * .95, 0)); } k.add('wood', turned([[0, -.5], [.13, -.5], [.13, .5], [0, .5]], 10).rotateX(Math.PI / 2)); const piles = k.merge(); for (const n in piles) piles[n].setAttribute('base', new THREE.BufferAttribute(new Float32Array(piles[n].attributes.position.count).fill(-3), 1)); raise(wheel, Object.fromEntries(Object.entries(piles).map(([n, g]) => [n, [g]])), { name: 'water wheel', still: false }); const p = toWorld(sites.mill, mill.x, mill.z); wheel.position.set(p.x, ground(sites.mill.x, sites.mill.z) + mill.y, p.z); wheel.rotation.y = sites.mill.angle; wheel.userData.moves = true; root.add(wheel); }
  const spin = new THREE.Group(); spin.add(...wheel.children); wheel.add(spin);

  const fields = makeFields(root); for (const p of pools) { const mesh = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.d).rotateX(-Math.PI / 2), fields.water); mesh.position.set(p.x, p.y, p.z); mesh.rotation.y = 0; mesh.name = 'filter bed'; root.add(mesh); }
  if (build.lite) scene.traverse(o => { if (o.name.startsWith?.('village ')) o.castShadow = o.castShadow && !/wire|glass/.test(o.name); });

  const crowd = makeCrowd(root, world, tier), beasts = makeBeasts(root, world, tier);
  crowd.herd = beasts; beasts.folk = crowd.actors;
  const life = makeLife(root, world, smoke, id => info[id]?.tall ?? (sites[id].kind === 'home' ? 6.6 : 5));
  // Whoever is walked up to says something, unless they are in the middle of a talk. Not everybody at once.
  let spoke = -9; crowd.onGreet = p => { if (p.chat || crowd.clock - spoke < 5) return false; const line = welcome(world, p); if (!line) return false; spoke = crowd.clock; toGuest(world, p, line); return true; };
  const schools = makeSchools(root, world, river), anglers = crowd.anglers; anglers.water = { schools, river }; crowd.bathers.river = river;
  const waterworks = makeWaterworks(root, world, river), temple = makeTemple(root, world, crowd, river, { info, water: fields.water, light: life.light }), lit = shared.uHomeLit.value;
  function showScans(eye) { for (const s of scans) { const d = eye.distanceTo(s.sphere.center) - s.sphere.radius, here = d < (s.close.visible ? 17 : 14) * (build.lite ? .55 : 1); s.close.visible = here; if (s.away) s.away.visible = !here && d < (build.lite ? 34 : 78); } } let doorsStill = false, mirrored = false;
  /** Each frame: `dt` seconds, `dark` how far lamps are on, `eye` the camera. */
  function update(dt, dark, camera, visitor = null, tone = null) {
    const eye = camera.position;
    const { works, present, now, climate } = world; if (!mirrored) for (const { group, sphere } of near) group.visible = eye.distanceTo(sphere.center) - sphere.radius < (group.visible ? 34 : 30) * (build.lite ? .6 : 1); if (!mirrored) showScans(eye);
    IDS.forEach(id => { const s = sites[id], here = present[id] ?? 0, up = s.kind === 'home' ? now.hour > 5.2 && now.hour < 22.6 : s.vital ? true : now.hour > 6.5 && now.hour < 21.6, own = id === 'store' && now.hour > 18 && now.hour < 22.4, day = s.open && here && up ? .16 + climate.cloud * .16 : 0, night = dark * (here && up ? 1 : own ? .8 : s.kind === 'home' && !up ? .06 : s.vital || id === 'busstop' ? .3 : .02), goal = id === 'mandir' ? Math.min(1, world.mandir.lamp * 3) * (.30 + dark * .45) + (world.mandir.aarti ? .22 : 0) : works.on[id] * Math.max(day, night) * (s.kind === 'home' ? .85 : 1); lit[INDEX[id]] += (goal - lit[INDEX[id]]) * Math.min(1, dt * 1.6); });
    materials.streetlight.emissiveIntensity = dark * 4.5 * (works.lamps ?? 1);
    let moved = !doorsStill; for (const d of doors) { const s = d.site, busy = world.people.some(p => !p.away && !p.hidden && Math.abs(p.x - s.x) < 9 && Math.abs(p.z - s.z) < 9 && nearDoor(d, p)) || (visitor && nearDoor(d, visitor)), here = present[d.id] ?? 0, airy = climate.temperature > (s.kind === 'home' ? 13 : 9) && climate.rain < 1 && !climate.snowfall && climate.storm < .3, hours = now.hour > (s.kind === 'home' ? 6.6 : 7.6) && now.hour < 18.3, goal = busy || (here && airy && hours) || (d.id === 'firehouse' && world.fire?.known) || (d.id === 'barn' && now.hour > 5.5 && now.hour < 18.5 && climate.storm < .5) || (d.id === 'store' && here && hours) ? 1 : 0; if (Math.abs(goal - d.open) > .001) { d.open = clamp(d.open + Math.sign(goal - d.open) * dt * 1.1); moved = true; } }
    if (moved) { hangDoors(); doorsStill = true; } spin.rotation.z -= dt * (.35 + works.flow * .5) * (1 - world.wild.debris * .6) * (climate.temperature < -3 ? .3 : 1);
    waterworks.update(dt, camera); fields.update(world); crowd.update(dt, camera, visitor, dark); temple.update(dt, camera, dark); schools.update(dt, camera, visitor); beasts.update(dt, camera, visitor, dark); life.update(dt, camera, dark, tone); if (life.smoke.burn > .02) lit[INDEX[world.fire?.at ?? 'barn']] = Math.max(lit[INDEX[world.fire?.at ?? 'barn']], life.smoke.burn * (2.2 + Math.sin(shared.uTime.value * 13) * .5 + Math.sin(shared.uTime.value * 7.3) * .5));
  }
  const nearDoor = (d, p) => { const s = d.site, c = Math.cos(s.angle), n = Math.sin(s.angle), dx = p.x - s.x, dz = p.z - s.z, lx = dx * c - dz * n, lz = dx * n + dz * c; return lx > d.x0 - .4 && lx < d.x1 + .4 && Math.abs(lz - d.z) < 1.5; };
  return { root, shades, crowd, beasts, life, schools, anglers, temple, lamps, solid: [...near.flatMap(n => n.group.children), ...scans.map(s => s.close)].filter(m => m?.isMesh), smoke, info, doors, fields, near, wheel, waterworks, update, materials, poles: POLES,
    /** Buildings the camera should rise over: x, z, reach, height. */
    roofs: IDS.filter(id => BUILD[id] && sites[id].kind !== 'bus' && sites[id].kind !== 'waste').map(id => [sites[id].x, sites[id].z, Math.hypot(sites[id].w, sites[id].d) / 2 + 1.6, info[id].tall + 1.6]),
    mirror(on) { mirrored = on; for (const { group } of near) if (on) { group.userData.was = group.visible; group.visible = false; } else group.visible = group.userData.was ?? group.visible; for (const s of scans) for (const m of [s.close, s.away]) if (m) { if (on) { m.userData.was = m.visible; m.visible = false; } else m.visible = m.userData.was ?? m.visible; } fields.mirror(on); crowd.mirror(on); beasts.mirror(on); life.market.root.visible = !on && life.market.near; if (on) schools.mesh.userData.was = schools.mesh.visible; schools.mesh.visible = !on && schools.mesh.userData.was; temple.mirror(on); } };
}
export const siteIndex = INDEX; export { siteAt, smooth };
