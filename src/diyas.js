import * as THREE from 'three';
import { diyas, terrace } from './bellhill.js';
import { bellHill } from './places.js';
import { build } from './performance.js';
import { hazeFor, shared } from './shared.js';
import { makeFlames } from './village/mandir.js';
import { burning } from './village/bellkeepers.js';

// The lamps round the tower of the hour bell, as one sees them: fifty thumb-pressed bowls of clay with oil and a wick, the
// flames on them (seen from the valley they are drawn a little larger, or fifty lamps would be lost), and the light each leaves on the stones. Which of them burn is the village's business (bellkeepers.js).
const { sin, cos, exp, min, max } = Math, WICK = [.044, .040], part = n => (n * .6180339 + .13) % 1, C = cos(bellHill.angle).toFixed(5), S = sin(bellHill.angle).toFixed(5);

/** A bowl of clay, pinched to a lip where the wick lies. It stands on y = 0 and its lip points along +z. */
function bowl() {
  const g = new THREE.LatheGeometry([[0, 0], [.028, 0], [.034, .006], [.060, .032], [.0665, .038], [.0625, .039], [.056, .033], [0, .030]].map(([x, y]) => new THREE.Vector2(x, y)), build.lite ? 12 : 20), p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z), at = Math.atan2(x, z), lip = r > .04 ? exp(-at * at * 7) * (r - .04) / .026 : 0; p.setXYZ(i, x * (1 - lip * .25), y + lip * .004, z * (1 + lip * .34));
    const oil = r < .058 && y > .028; c.set(oil ? [.20, .10, .03] : [.62 + .10 * sin(at * 5), .30, .17], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}

/** `world` says which lamps burn. */
export function makeDiyas(scene, world) {
  const root = new THREE.Group(), count = diyas.length, turn = diyas.map((l, i) => Math.atan2(l.side, l.front) + bellHill.angle + (part(i) - .5) * .9); root.name = 'diyas round the bell'; scene.add(root);
  const clay = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82 }), bowls = new THREE.InstancedMesh(bowl(), clay, count), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1.25, 1.25, 1.25);
  diyas.forEach((l, i) => bowls.setMatrixAt(i, m.compose(new THREE.Vector3(l.x, l.y, l.z), q.setFromAxisAngle(up, turn[i]), one))); bowls.name = 'diyas'; bowls.receiveShadow = true; bowls.computeBoundingSphere(); root.add(bowls);
  // What a flame leaves on the stones: a round of warm light, bright close by and gone after a good step. It ends with the stones: at the edge of the terrace, and on the small steps before the door sooner.
  const g = new THREE.InstancedBufferGeometry(), spot = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4), low = diyas[0].y + .001; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3)); g.setIndex([0, 2, 1, 0, 3, 2]); g.setAttribute('spot', spot); spot.setUsage(THREE.DynamicDrawUsage); g.instanceCount = 0;
  const light = new THREE.ShaderMaterial({ name: 'light of the diyas', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { ...hazeFor(), uTime: shared.uTime, shine: { value: 0 } },
    vertexShader: `attribute vec4 spot;varying vec2 at;varying float power;varying vec2 place;uniform float uTime;void main(){at=position.xz;float wide=spot.y>${(low + .02).toFixed(3)}?.42:1.15;power=spot.w*(.93+.07*sin(uTime*(7.+fract(spot.x*3.7)*5.)+spot.z*9.));vec3 p=spot.xyz+position*wide;vec2 d=p.xz-vec2(${bellHill.x.toFixed(3)},${bellHill.z.toFixed(3)});place=vec2(d.x*${C}-d.y*${S},d.x*${S}+d.y*${C});gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec2 at;varying float power;varying vec2 place;uniform float shine;void main(){float r=dot(at,at);if(r>1.||max(abs(place.x),abs(place.y))>${(terrace.half + .08).toFixed(2)})discard;float l=(.032/(.032+r)+.10)*(1.-r)*(1.-r);gl_FragColor=vec4(vec3(1.,.50,.17)*l*power*shine,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
  const pools = new THREE.Mesh(g, light); pools.name = 'light of the diyas'; pools.frustumCulled = false; pools.renderOrder = 2; pools.layers.set(2); pools.visible = false; root.add(pools);
  const flames = makeFlames(root, count), power = new Float32Array(count), glow = diyas.map((l, i) => ({ x: l.x + sin(turn[i]) * WICK[0] * 1.7, y: l.y + WICK[1] * 1.25, z: l.z + cos(turn[i]) * WICK[0] * 1.7 })), middle = new THREE.Vector3(bellHill.x, diyas[0].y, bellHill.z); let fresh = true;
  return {
    root, flames, /** 0–1: how much of the ring burns. */ get share() { return power.reduce((n, p) => n + p, 0) / count; }, get lit() { return power.reduce((n, p) => n + (p > .5 ? 1 : 0), 0); },
    /** `dark` 0–1. A fresh wick takes a breath to burn up, and one without oil sinks and is out. */
    update(dt, dark, camera) {
      const far = camera.position.distanceTo(middle), wind = world.climate.wind; bowls.visible = far < (build.lite ? 70 : 150); let any = 0;
      for (let i = 0; i < count; i++) { const to = burning(world, i) ? 1 : 0; power[i] = fresh ? to : power[i] + (to - power[i]) * (1 - exp(-dt * (to ? 1.6 : .9))); if (power[i] < .02 && !to) power[i] = 0; any = max(any, power[i]); } fresh = false;
      flames.begin(); if (any) { flames.night.value = .22 + .78 * dark; glow.forEach((f, i) => flames.put(f.x, f.y, f.z, .055 * max(1, far / 75) * (.5 + .5 * power[i]), part(i), power[i], min(1, .5 + wind * .4))); } flames.end();
      let n = 0; const near = any && dark > .03 && far < 260; if (near) diyas.forEach((l, i) => { if (power[i] > .02) spot.setXYZW(n++, l.x, l.y + .012, l.z, power[i]); }); g.instanceCount = n; pools.visible = n > 0; light.uniforms.shine.value = dark * .26; if (n) spot.needsUpdate = true;
    },
  };
}
