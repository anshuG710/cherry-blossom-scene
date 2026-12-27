// The open fire by the river: a ring of stones with a bed of ash, five logs leaning together, two log seats and split wood
// for more. It is cold until somebody lights it (cookout.js); then it lights whatever stands around it, by day or by night.
import * as THREE from 'three';
import { ground } from './landscape.js';
import { hearth, byHearth } from './places.js';
import { logs } from './navigation.js';
import { build } from './performance.js';
import { makeFlames } from './fire.js';
import { shared, extend, hashGLSL } from './shared.js';
import { turned, kit, buildingMaterials, between } from './joinery.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const pole = (a, b, r, tone, sides = 9) => { const way = V(...b).sub(V(...a)), l = way.length(); return turned([[0, 0], [r * .93, 0], [r, .012], [r * .97, l * .5], [r, l - .012], [r * .93, l], [0, l]], sides, tone).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, way.normalize())).translate(...a); };
/** A river stone: a ball, knocked about. */
function stone(w, h, d, seed) {
  const g = new THREE.SphereGeometry(1, build.lite ? 8 : 14, build.lite ? 6 : 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .13 * Math.sin(x * 2.9 + seed) * Math.cos(z * 2.3 + seed * 2) + .08 * Math.sin(y * 4.1 + x * 3 + seed * 3); p.setXYZ(i, x * k * w, y * k * h, z * k * d); }
  g.computeVertexNormals(); return g;
}

export function makeHearth(scene) {
  const base = ground(hearth.x, hearth.z), k = kit(), low = (left, front) => { const p = byHearth(left, front); return { ...p, y: ground(p.x, p.z) }; }, n = 12;
  for (let i = 0; i < n; i++) {
    const a = i / n * 6.283 + between(-.07, .07), r = between(.50, .54), x = hearth.x + Math.cos(a) * r, z = hearth.z + Math.sin(a) * r, g = stone(between(.115, .150), between(.085, .115), between(.095, .125), i * 1.7).rotateY(-a + Math.PI / 2), p = g.attributes.position, tone = [];
    // Soot on the side towards the fire.
    for (let v = 0; v < p.count; v++) { const inward = -(p.getX(v) * Math.cos(a) + p.getZ(v) * Math.sin(a)) / .12, t = THREE.MathUtils.lerp(between(.98, 1.02) * (.72 + .3 * ((i * .618) % 1)), .16, THREE.MathUtils.smoothstep(inward, .1, .9)); tone.push(t, t, t); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(tone, 3)); k.add('stone', g, x, ground(x, z) + .045, z);
  }
  // Somewhere to sit: two logs, each on a pair of flat stones.
  for (const { at: [left, front], along } of logs) {
    const c = Math.cos(along), s = Math.sin(along), a = low(left + c * .72, front - s * .72), b = low(left - c * .72, front + s * .72), r = .155;
    k.add('wood', pole([a.x, a.y + r + .07, a.z], [b.x, b.y + r + .07, b.z], r, 1.5, build.lite ? 11 : 18));
    for (const t of [.2, .8]) { const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; k.add('stone', stone(.17, .07, .17, t * 9), x, ground(x, z) + .03, z); }
  }
  // Split wood, ready to hand.
  const pile = low(-1.05, -.95); for (let i = 0; i < 7; i++) { const row = i < 4 ? 0 : 1, x = pile.x + (row ? i - 5 : i - 1.5) * .105, y = pile.y + .05 + row * .088; k.add('wood', pole([x, y, pile.z - .24], [x + between(-.02, .02), y, pile.z + .24], .049, between(1.2, 2.1), 5)); }
  k.build(scene, buildingMaterials());

  // Ash and logs glow from within: cracks first, then the whole underside.
  const heat = { value: 0 }, coals = extend(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 'coals', { uHeat: heat, uTime: shared.uTime }, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCoal;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCoal=position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vCoal;uniform float uHeat,uTime;${hashGLSL}`)
      .replace('#include <emissivemap_fragment>', `{vec2 q=vCoal.xz*17.+vCoal.y*vec2(9.,-13.);float crack=1.-abs(vnoise(q)*2.-1.),breath=.75+.25*sin(uTime*1.7+vnoise(q*.2)*20.),near=smoothstep(.46,.08,length(vCoal.xz))*smoothstep(.42,.02,vCoal.y);
        totalEmissiveRadiance+=vec3(1.,.17,.02)*uHeat*breath*near*(smoothstep(.72,.98,crack)*2.6+smoothstep(.45,.85,vnoise(q*.6))*.9);}`);
  });
  const pit = kit(); pit.add('coals', turned([[.46, -.05], [.44, .015], [.34, .045], [.18, .065], [0, .07]], 20, 1)); { const g = pit.merge().coals, c = g.attributes.color; for (let i = 0; i < c.count; i++) { const t = .07 + .10 * ((i * .618) % 1); c.setXYZ(i, t, t * .97, t * .94); } pit.ash = g; }
  const fire = new THREE.Group(); fire.position.set(hearth.x, base, hearth.z); fire.name = 'fire'; scene.add(fire); const add = g => { const m = new THREE.Mesh(g, coals); m.name = 'coals'; m.receiveShadow = true; m.castShadow = !build.lite; fire.add(m); return m; }; add(pit.ash);
  const wood = kit(); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + .3, r = .27 + .03 * (i % 2); wood.add('logs', pole([Math.cos(a) * r, .03, Math.sin(a) * r], [Math.cos(a + 2.9) * .045, .31 + .03 * (i % 3), Math.sin(a + 2.9) * .045], .036 + .006 * (i % 3), 1, 8)); }
  { const g = wood.merge().logs, c = g.attributes.color, p = g.attributes.position; for (let i = 0; i < c.count; i++) { const burnt = THREE.MathUtils.smoothstep(Math.hypot(p.getX(i), p.getZ(i)), .10, .27), t = .014 + .075 * burnt ** 2; c.setXYZ(i, t * 1.3, t * .95, t * .7); } add(g); }

  const at = (x, y, z) => [hearth.x + x, base + y, hearth.z + z], flames = makeFlames(scene, [
    { at: at(0, .08, 0), seed: .07, big: .80, smoke: build.lite ? 6 : 10 }, { at: at(0, .30, 0), seed: .41, big: .50, glow: false, flame: false, sparks: build.lite ? 10 : 22 },
    ...[[.11, .03, .53, .58], [-.10, .07, .31, .62], [.02, -.12, .77, .55], [-.03, .11, .93, .50]].map(([x, z, seed, big]) => ({ at: at(x, .05, z), seed, big, glow: false })),
  ], 'open fire'), u = flames.material.uniforms;
  let burning = false, level = 0, flare = 0, age = 0;
  return {
    base, get level() { return level; }, get burning() { return burning; },
    light() { burning = true; age = 0; }, feed() { if (burning) { flare = 1; age = 0; } }, tend() { age = 0; },
    /** Left alone it burns for a few minutes, then sinks into its ashes. `day` is how bright the sky is, 0 to 1. */
    update(dt, time, { rain = 0, day = 1, ambient }) {
      if (burning && (age += dt) > 200) burning = false;
      const goal = burning ? (1 - .35 * rain) * (1 - .45 * THREE.MathUtils.smoothstep(age, 120, 200)) : 0; level += (goal - level) * Math.min(1, dt * (goal > level ? .75 : .30)); if (level < .002 && !burning) level = 0; flare = Math.max(0, flare - dt * .45);
      const flicker = 1 + .13 * Math.sin(time * 11.3) * Math.sin(time * 5.1) + .07 * Math.sin(time * 23.7); flames.visible = level > 0; heat.value = Math.min(1.2, level * 1.25);
      u.burn.value = Math.min(1.15, level * (1 + .35 * flare)); u.heat.value = 1.75 + .25 * day; u.glow.value = level * (.07 + .34 * (1 - day)) * (1 + .5 * flare); u.smoke.value.set(.42 + ambient.r * .5, .42 + ambient.g * .5, .42 + ambient.b * .5, Math.min(1, level * 2) * (.13 + .16 * rain + .10 * flare)); const dim = .25 + .75 * day; u.smoke.value.x *= dim; u.smoke.value.y *= dim; u.smoke.value.z *= dim;
      shared.uFire.value.set(hearth.x, base + .42, hearth.z, level * (1 + .5 * flare) * flicker * (1.7 + .5 * day));
    },
  };
}
