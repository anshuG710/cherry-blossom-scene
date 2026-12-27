// The signs that somebody lives here: hearth smoke, washing on the line, the village bus, produce on market mornings,
// and, when the bell rings, flames, hoses and water. Every one of them is read off the simulation; none runs on its own.
import * as THREE from 'three';
import { kit, settle, raise, box, paint, round, strand, crate, timber, thing } from './build.js';
import { gather, objectMaterial, place } from './objects.js';
import { sites, stalls, hydrants, toWorld } from './plan.js';
import { busAt } from './world.js';
import { ground } from '../landscape.js';
import { shared, extend, windGLSL } from '../shared.js';
import { build } from '../performance.js';
import { clamp, smooth } from './random.js';

const TAU = Math.PI * 2, HOMES = Object.keys(sites).filter(id => sites[id].kind === 'home');
const matrixAt = (x, z, angle) => new THREE.Matrix4().compose(new THREE.Vector3(x, ground(x, z), z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), angle), new THREE.Vector3(1, 1, 1));

/** Where the bus is and how it stands. Coming home it noses into the fire station's yard and backs up to the stop. */
export function busPose({ at, s }) {
  const p = busAt(s), q = busAt(s + .4), south = Math.atan2(q.x - p.x, q.z - p.z); if (at !== 'in' && at !== 'away') return { x: p.x, z: p.z, yaw: south, back: false };
  if (s > 11) return { x: p.x, z: p.z, yaw: south + Math.PI, back: false }; if (s > 8) { const t = (11 - s) / 3; return { x: p.x + 2.1 * t * t, z: p.z, yaw: south + Math.PI * (1 - .5 * t), back: false }; }
  const t = clamp((8 - s) / 3); return { x: p.x + 2.1 * (1 - t) ** 2, z: p.z, yaw: south + Math.PI * .5 * (1 - t), back: s > .1 };
}

function makeBus(parent) {
  const root = new THREE.Group(), W = 1.92; root.name = 'village bus'; parent.add(root);
  const plate = (points, r = .07) => { const s = new THREE.Shape(), n = points.length; points.forEach(([x, y], i) => { const [px, py] = points[(i + n - 1) % n], [qx, qy] = points[(i + 1) % n], a = Math.hypot(px - x, py - y), b = Math.hypot(qx - x, qy - y), k = Math.min(r, a / 2, b / 2), from = [x + (px - x) / a * k, y + (py - y) / a * k], to = [x + (qx - x) / b * k, y + (qy - y) / b * k]; if (!i) s.moveTo(...from); else s.lineTo(...from); s.quadraticCurveTo(x, y, ...to); }); s.closePath(); return s; };
  const PROFILE = [[-2.42, .34], [2.40, .34], [2.50, .72], [2.46, 1.02], [1.98, 2.02], [1.72, 2.22], [-2.30, 2.24], [-2.46, 2.02], [-2.50, .72]], b = .085;
  const hull = new THREE.ExtrudeGeometry(plate(PROFILE, .16), { depth: W - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b * .6, bevelOffset: -b * .6, bevelSegments: 4, curveSegments: 5 }).translate(0, 0, -W / 2 + b).rotateY(-Math.PI / 2);
  // Paint: cream over persimmon, road dust low down.
  { const g = hull, p = g.attributes.position, c = new Float32Array(p.count * 3), cream = new THREE.Color('#e9dfc6'), dust = new THREE.Color('#9b8a6c'), k = new THREE.Color(); for (let i = 0; i < p.count; i++) { k.copy(cream).lerp(dust, smooth(.75, .3, p.getY(i)) * .7); k.toArray(c, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  const coat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .42, clearcoat: .7, clearcoatRoughness: .16 }), pane = new THREE.MeshStandardMaterial({ color: '#0a0f12', roughness: .06, metalness: .1, emissive: '#ffcf94', emissiveIntensity: 0 }), dull = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 }), glow = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .25, emissive: '#ffffff', emissiveIntensity: 0 });
  extend(glow, 'busglow', {}, s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=vColor.rgb;'); });
  const parts = { coat: [hull], pane: [], dull: [], glow: [] }, put = (name, g, x = 0, y = 0, z = 0, ry = 0, rx = 0) => { if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); g.translate(x, y, z); parts[name].push(g); return g; };
  const flat = (pts, r) => new THREE.ShapeGeometry(plate(pts, r), 5);
  for (const side of [-1, 1]) {
    const ry = side * Math.PI / 2, out = side * (W / 2 + .004), f = side; // On the right side the picture runs the other way.
    const windows = side < 0 ? [[-2.2, -1.2], [-1.12, -.12], [-.04, .82], [.98, 1.78]] : [[-2.2, -1.2], [-1.12, -.12], [-.04, .82]];
    for (const [a, c] of windows) put('pane', flat([[-f * a, 1.18], [-f * c, 1.18], [-f * (c > 1.5 ? c - .32 : c), 1.94], [-f * a, 1.94]], .07), out, 0, 0, ry);
    if (side > 0) { put('pane', flat([[-.95, .52], [-1.72, .52], [-1.55, 1.98], [-.95, 1.98]], .05), out + .004, 0, 0, ry); put('dull', box(.02, 1.5, .02, '#2a2c2e'), out, 1.24, 1.33); put('dull', box(.03, .05, 1.9, '#8a8d8e', .02), out + .01, 2.05, .4); }
    put('coat', paint(flat([[-2.44, .60], [2.44, .60], [2.40, .98], [-2.42, .98]], .05), '#b4532f', .02), out - side * .001, 0, 0, ry); put('coat', paint(flat([[-2.43, 1.02], [2.43, 1.02], [2.43, 1.06], [-2.43, 1.06]], .01), '#b4532f', .02), out - side * .001, 0, 0, ry);
    for (const z of [-1.55, 1.5]) { const arch = new THREE.Shape(); arch.absarc(0, .335, .385, 0, Math.PI); arch.lineTo(-.385, .26); arch.lineTo(.385, .26); put('dull', paint(new THREE.ShapeGeometry(arch, 14), '#131415', 0), out + side * .003, 0, z, ry); }
    put('dull', box(.05, .26, .13, '#17191a', .02), side * (W / 2 + .14), 1.52, 2.02); put('dull', strand([[side * (W / 2 - .02), 1.75, 1.9], [side * (W / 2 + .12), 1.7, 2.0], [side * (W / 2 + .14), 1.6, 2.02]], .012, '#17191a'));
    put('glow', paint(new THREE.CylinderGeometry(.095, .095, .05, 18).rotateX(Math.PI / 2), '#fff3da', 0), side * .70, .80, 2.475); put('dull', paint(new THREE.TorusGeometry(.105, .016, 6, 20), '#c9cdce', 0), side * .70, .80, 2.495); put('glow', box(.13, .06, .03, '#ff9a2e', 0), side * .70, .62, 2.46); put('glow', box(.12, .26, .03, '#ff2413', 0), side * .80, .88, -2.50);
  }
  { const a = [2.46, 1.02], c = [1.98, 2.02], lean = Math.atan2(a[0] - c[0], c[1] - a[1]), high = Math.hypot(a[0] - c[0], c[1] - a[1]); put('pane', flat([[-.82, .07], [.82, .07], [.76, high * .80], [-.76, high * .80]], .09), 0, a[1], a[0] + .013, 0, 0); parts.pane.at(-1).translate(0, -a[1], -a[0]).rotateX(-lean).translate(0, a[1], a[0] + .006);
    const board = document.createElement('canvas'); board.width = 256; board.height = 48; const g = board.getContext('2d'); g.fillStyle = '#0b0c0c'; g.fillRect(0, 0, 256, 48); g.fillStyle = '#ffb23e'; g.font = '700 32px "Noto Sans JP","Noto Sans CJK JP","Hiragino Sans",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('山里 ⇄ 町役場', 128, 26); const map = new THREE.CanvasTexture(board); map.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.15, .2), new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: .9, roughness: .3 })); sign.rotation.x = -lean; sign.position.set(0, 1.93, 2.075); root.add(sign); }
  put('pane', flat([[-.78, 1.2], [.78, 1.2], [.72, 1.95], [-.72, 1.95]], .08), 0, 0, -2.503, Math.PI); put('dull', box(1.86, .14, .12, '#2b2d2f', .02), 0, .42, 2.46); put('dull', box(1.86, .14, .12, '#2b2d2f', .02), 0, .42, -2.47); put('dull', box(.34, .17, .01, '#e8eee4', 0), 0, .60, 2.505); put('dull', box(.34, .17, .01, '#e8eee4', 0), .4, .66, -2.52);
  put('dull', box(1.35, .16, 1.3, '#d9dcd6', .02), 0, 2.31, -.9); put('dull', box(1.7, .1, 4.2, '#151617', 0), 0, .3, 0); for (const s of [-1, 1]) put('dull', box(.5, .012, .02, '#111', 0), s * .35, 1.1, 2.46, 0, -.2);
  const strip = g => { const m = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(m.attributes)) if (!['position', 'normal', 'color'].includes(k)) m.deleteAttribute(k); if (!m.attributes.color) paint(m, '#ffffff', 0); return m; }, join = list => { const all = list.map(strip), n = all.reduce((a, g) => a + g.attributes.position.count, 0), g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const out = new Float32Array(n * 3); let at = 0; for (const p of all) { out.set(p.attributes[k].array, at); at += p.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(out, 3)); } return g; };
  for (const [name, material] of Object.entries({ coat, pane, dull, glow })) { const mesh = new THREE.Mesh(join(parts[name]), material); mesh.name = `bus ${name}`; mesh.castShadow = name === 'coat'; mesh.receiveShadow = true; root.add(mesh); }
  const wheel = join([...[-1, 1].flatMap(s => { const x = s * (W / 2 - .10), turned = (profile, color) => round(profile, color, 26).rotateZ(-s * Math.PI / 2).translate(x, 0, 0); return [turned([[.0, -.1], [.30, -.1], [.33, -.07], [.33, .07], [.30, .10], [.215, .10], [.205, .075]], '#1c1d1e'), turned([[0, .03], [.21, .065], [.19, .085], [.07, .05], [.06, .10], [0, .105]], '#c3c6c5'), ...Array.from({ length: 5 }, (_, i) => box(.02, .05, .05, '#45484a', 0).translate(x + s * .075, Math.cos(i / 5 * TAU) * .13, Math.sin(i / 5 * TAU) * .13))]; })]), wheels = [-1.55, 1.5].map(z => { const m = new THREE.Mesh(wheel, dull); m.position.set(0, .33, z); m.castShadow = true; root.add(m); return m; });
  let was = null, roll = 0; const bus = { root, x: 0, z: 0, y: 0, yaw: 0, speed: 0, back: false, here: true, dark: 0,
    update(dt, world, dark, seen) {
      const state = world.bus; bus.here = state.at !== 'away' && !(state.s > 96); root.visible = bus.here && seen; if (!bus.here) { was = null; bus.speed = 0; return; }
      const p = busPose(state), moved = was ? Math.hypot(p.x - was.x, p.z - was.z) : 0; if (was && moved < 3 && dt > 0) { const goal = moved / dt; bus.speed += (goal - bus.speed) * Math.min(1, dt * 6); } else bus.speed = 0; was = p; bus.x = p.x; bus.z = p.z; bus.yaw = p.yaw; bus.back = p.back && bus.speed > .15; roll += (p.back ? -1 : 1) * moved / .33;
      const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), front = ground(p.x + fx * 1.5, p.z + fz * 1.5), rear = ground(p.x - fx * 1.55, p.z - fz * 1.55), left = ground(p.x + fz * .8, p.z - fx * .8), right = ground(p.x - fz * .8, p.z + fx * .8); bus.y = (front + rear) / 2; root.position.set(p.x, bus.y + .015, p.z); root.rotation.set(-Math.atan2(front - rear, 3.05), p.yaw, Math.atan2(left - right, 1.6) * .8, 'YXZ'); for (const w of wheels) w.rotation.x = roll;
      const on = state.at !== 'home' || state.call ? 1 : 0; glow.emissiveIntensity = on * (.25 + dark * 5) + (bus.back ? 1.2 : 0); pane.emissiveIntensity = on * dark * .22;
    } };
  return bus;
}

/** Whatever was washed this morning, on the bamboo pole by the house, drying in the wind. */
function makeWashing(parent, world) {
  // The poles themselves stand in yard.js: 1.35 m beyond the house, 3.5 m long, 1.9 m up.
  const spots = Object.fromEntries(HOMES.map(id => { const s = sites[id], p = toWorld(s, s.d / 2 + 1.35, .5); return [id, matrixAt(p.x, p.z, s.angle).setPosition(p.x, ground(s.x, s.z), p.z)]; }));
  const cloth = new THREE.MeshStandardMaterial({ roughness: .95, side: THREE.DoubleSide }); extend(cloth, 'washing', { uTime: shared.uTime, uWind: shared.uWind }, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${windGLSL}varying vec2 vWeave;`).replace('#include <beginnormal_vertex>', `vec3 foot=instanceMatrix[3].xyz;float hang=1.-uv.y,swing=foot.x*1.7+foot.z*2.3,push=clamp(uWind,0.,2.);float wave=sin(uTime*(2.1+push)+swing+hang*2.6+position.x*3.)*.10*push+sin(uTime*1.1+swing)*.09*push+.10*push;vec3 objectNormal=normalize(vec3(-cos(uTime*(2.1+push)+swing+hang*2.6+position.x*3.)*.3*push*hang+cos(position.x*17.+swing)*.22,0.,1.));\n#ifdef USE_TANGENT\nvec3 objectTangent=vec3(tangent.xyz);\n#endif`).replace('#include <begin_vertex>', 'vec3 transformed=position;transformed.z+=wave*hang*(.55+hang)*1.3+sin(position.x*17.+swing)*.012*(.4+hang);transformed.y+=wave*wave*hang*.5;vWeave=uv;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vWeave;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=.94+.06*sin(vWeave.y*260.)*sin(vWeave.x*200.);');
  });
  const sheet = (w, h) => new THREE.PlaneGeometry(w, h, 6, 7).translate(0, -h / 2, 0), shaped = (w, h, f) => { const g = sheet(w, h), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * f(-p.getY(i) / h, p.getX(i) / w)); return g; };
  const kinds = { towel: sheet(.36, .74), shirt: shaped(1.0, .70, v => v < .30 ? 1 : .56), trousers: shaped(.44, .96, (v, u) => .86 + v * .18), quilt: sheet(1.25, .95) }, max = HOMES.length * 5, meshes = Object.fromEntries(Object.entries(kinds).map(([k, g]) => { const m = new THREE.InstancedMesh(g, cloth, max); m.count = 0; m.name = `washing ${k}`; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; parent.add(m); return [k, m]; }));
  const DYES = ['#e8e6de', '#3d5372', '#a4453b', '#d5c7a4', '#6d8a78', '#efeee9', '#54606b', '#c98d4e', '#8f9fb4'], SETS = [['shirt', 'towel', 'trousers', 'towel'], ['quilt', 'shirt', 'towel'], ['shirt', 'shirt', 'trousers', 'towel'], ['towel', 'towel', 'shirt', 'trousers']], WIDE = { towel: .42, shirt: 1.02, trousers: .5, quilt: 1.3 }; let shown = '';
  const m = new THREE.Matrix4(), side = new THREE.Matrix4().makeRotationY(Math.PI / 2), tint = new THREE.Color();
  return { update() {
    const key = HOMES.map(id => { const home = world.homes.find(h => h.place === id), l = home && world.laundry[home.id]; return l ? 1 + Math.floor(l.dry * 3) : 0; }).join(''); if (key === shown) return; shown = key; for (const k in meshes) meshes[k].count = 0;
    HOMES.forEach((id, n) => { const home = world.homes.find(h => h.place === id), l = home && world.laundry[home.id]; if (!l || !spots[id]) return; const set = SETS[(n + world.now.day) % 4], long = set.reduce((a, k) => a + WIDE[k], 0), spread = Math.min(1, 3 / long); let u = -long * spread / 2; set.forEach((kind, i) => { const mesh = meshes[kind], at = u + WIDE[kind] * spread / 2; u += WIDE[kind] * spread; m.copy(spots[id]).multiply(side).multiply(place(at, 1.90, 0)); mesh.setMatrixAt(mesh.count, m); mesh.setColorAt(mesh.count++, tint.set(DYES[(n * 3 + i * 5 + world.now.day) % DYES.length]).multiplyScalar(.62 + .38 * clamp(l.dry))); }); });
    for (const k in meshes) { meshes[k].instanceMatrix.needsUpdate = true; if (meshes[k].instanceColor) meshes[k].instanceColor.needsUpdate = true; }
  } };
}

/** What the three stalls have out, crate by crate as the stock goes down. */
function makeMarket(parent, world) {
  const BINS = [['#d8b34a', '#5f8a3f', '#7a3f61'], ['#c4572e', '#c4682e', '#c4572e'], ['#cdb77e', '#8fae58', '#cdb77e']], bins = []; stalls.forEach((s, i) => BINS[i].forEach((crop, j) => { const k = kit(), group = new THREE.Group(), m = matrixAt(s.x, s.z, s.angle), y = ground(s.x, s.z), piles = {}; crate(k, -.76 + j * .76, .81, .1, .66, .2, .44, crop); thing(k, 'basket', -.6 + j * .62, 0, 1.0 - (j % 2) * .1, j * 2, 1.1); settle(k, piles, m, y); raise(group, piles, { name: 'produce', still: false }); if (k.things?.length) { const mesh = new THREE.Mesh(gather(k.things.map(t => ({ name: t.name, matrix: m.clone().multiply(place(t.x, t.y, t.z, t.ry, t.scale, t.rx, t.rz)), base: -9 })), build.lite), objectMaterial()); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); } group.visible = false; group.name = 'market stall goods'; parent.add(group); bins.push({ group, i, j }); }));
  return { update() { const stock = world.market.stock.stalls ?? {}, open = [stock.veg ?? 0, stock.fruit ?? 0, stock.soy ?? 0]; for (const { group, i, j } of bins) group.visible = open[i] > .4 + j * 7; } };
}

/** Smoke, flames and hose water. One shader each; `power` per source, set from who has a fire lit. */
function makeSmoke(parent, sources, light) {
  const PUFFS = build.lite ? 14 : 26, FIRE = sources.length, all = FIRE + 1, n = all * PUFFS + (build.lite ? 40 : 110), from = new Float32Array(n * 4), seed = new Float32Array(n * 4), power = new Float32Array(all), base = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k of ['position', 'uv']) g.setAttribute(k, base.attributes[k]);
  for (let i = 0; i < n; i++) { const s = Math.min(FIRE, Math.floor(i / PUFFS)); from[i * 4 + 3] = s; if (s < FIRE) { from[i * 4] = sources[s].x; from[i * 4 + 1] = sources[s].y; from[i * 4 + 2] = sources[s].z; } for (let k = 0; k < 4; k++) seed[i * 4 + k] = Math.random(); seed[i * 4] = (i % PUFFS + Math.random() * .6) / PUFFS; }
  const where = new THREE.InstancedBufferAttribute(from, 4); g.setAttribute('where', where); g.setAttribute('seed4', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = n;
  const uPower = { value: power }, uHeat = { value: 0 }, uniforms = { uTime: shared.uTime, uWind: shared.uWind, uNoise: shared.uNoise, light, uPower, uHeat };
  const smoke = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms, vertexShader: `attribute vec4 where,seed4;uniform float uPower[${all}];uniform float uHeat;${windGLSL}varying vec2 vUv;varying vec4 vPuff;
    void main(){int k=int(where.w+.5);bool fire=k==${FIRE};float p=uPower[k],speed=fire?.16:.085,life=fract(uTime*speed*(.85+.3*seed4.y)+seed4.x+seed4.z);
      vec3 wind=windAt(where.xz);float blow=length(wind.xz);vec3 at=where.xyz;float up=(fire?9.+9.*uHeat:6.)*(1.-exp(-life*2.1));
      at+=vec3(seed4.y-.5,0.,seed4.w-.5)*(fire?3.4:.16);at.y+=up/(1.+blow*.55);at.xz+=wind.xz*life*life*(fire?7.:6.5)+wind.xz*life*1.5;at.xz+=vec2(sin(uTime*.7+seed4.w*30.+life*5.),cos(uTime*.6+seed4.y*30.+life*4.))*life*(fire?1.:.45);
      float size=(fire?1.3+life*4.8:.22+life*1.9)*(.8+.4*seed4.w);vec4 v=viewMatrix*vec4(at,1.);float turn=seed4.w*6.28+(seed4.y-.5)*life*2.4,c=cos(turn),s=sin(turn);v.xy+=mat2(c,s,-s,c)*position.xy*size;
      vUv=uv;float near=smoothstep(.6,3.,-v.z);vPuff=vec4(p*smoothstep(0.,.10,life)*pow(1.-life,1.5)*near*(fire?1.15:1.05),life,seed4.y,fire?1.:0.);gl_Position=projectionMatrix*v;if(p<.01)gl_Position=vec4(2.);}`,
    fragmentShader: `uniform sampler2D uNoise;uniform vec3 light;uniform float uTime,uHeat;varying vec2 vUv;varying vec4 vPuff;void main(){vec2 q=vUv*2.-1.;float r=dot(q,q);if(r>1.)discard;float n=texture2D(uNoise,vUv*.030+vPuff.z*7.+uTime*.0011).g*.62+texture2D(uNoise,vUv*.075-vPuff.z*5.-uTime*.002).g*.38;float body=(1.-r)*smoothstep(.16+vPuff.y*.16,.56,n+.14*(1.-r));
      vec3 tone=mix(vec3(.60,.62,.66),vec3(.62,.61,.60),vPuff.y),soot=vec3(.12,.11,.10);tone=mix(tone,mix(soot,tone,.25+.5*vPuff.y),vPuff.w*uHeat);vec3 c=light*tone*(1.05+.5*q.y*.4)*1.25+vec3(1.6,.5,.12)*vPuff.w*uHeat*exp(-vPuff.y*7.)*.8;gl_FragColor=vec4(c,body*vPuff.x);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); smoke.name = 'smoke'; smoke.frustumCulled = false; smoke.renderOrder = 4; smoke.layers.set(2); parent.add(smoke);
  // Flames: tongues over the burning roof, brighter than anything else around, so the bloom takes them.
  const FL = build.lite ? 40 : 90, f = new THREE.InstancedBufferGeometry(); f.index = base.index; for (const k of ['position', 'uv']) f.setAttribute(k, base.attributes[k]); const fs = new Float32Array(FL * 4).map(() => Math.random()); f.setAttribute('seed4', new THREE.InstancedBufferAttribute(fs, 4)); f.instanceCount = FL; const seat = { value: new THREE.Vector4() }, burn = { value: 0 };
  const flames = new THREE.Mesh(f, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uTime: shared.uTime, uNoise: shared.uNoise, seat, burn }, vertexShader: `attribute vec4 seed4;uniform float uTime,burn;uniform vec4 seat;varying vec2 vUv;varying vec3 vF;void main(){vUv=uv;float life=fract(uTime*(.9+seed4.z*.7)+seed4.x),on=step(seed4.w,burn*1.1);vec2 spot=(seed4.xy-.5)*seat.w*(.35+.65*burn);float ridge=1.-abs(spot.x)/seat.w;vec3 at=seat.xyz+vec3(spot.x,(ridge-1.)*2.2+life*1.5*burn,spot.y);vec4 v=viewMatrix*vec4(at,1.);float h=(1.1+1.5*seed4.z)*(.4+burn);v.xy+=vec2(position.x*h*.55,(position.y+.5)*h);vF=vec3(on*(1.-life)*smoothstep(0.,.15,life),seed4.z,life);gl_Position=projectionMatrix*v;if(on<.5)gl_Position=vec4(2.);}`,
    fragmentShader: `uniform sampler2D uNoise;uniform float uTime;varying vec2 vUv;varying vec3 vF;void main(){vec2 q=vec2(vUv.x*2.-1.,vUv.y);float n=texture2D(uNoise,vec2(vUv.x*.35+vF.y*9.,vUv.y*.3-uTime*.55+vF.y*3.)).g;q.x+=(n-.5)*1.1*vUv.y;float w=(1.-vUv.y)*(.35+.65*smoothstep(0.,.25,vUv.y));float a=smoothstep(w,w*.35,abs(q.x))*smoothstep(1.,.35,vUv.y+n*.35);vec3 c=mix(vec3(1.3,.20,.015),vec3(2.1,.98,.20),a*(1.-vUv.y));gl_FragColor=vec4(c*a*vF.x,a*vF.x*.8);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); flames.name = 'flames'; flames.frustumCulled = false; flames.renderOrder = 6; flames.layers.set(2); flames.visible = false; parent.add(flames);
  // Hoses: water in an arc from every nozzle to the roof, and the canvas hose back to the hydrant.
  const D = build.lite ? 90 : 220, w = new THREE.InstancedBufferGeometry(); w.index = base.index; for (const k of ['position', 'uv']) w.setAttribute(k, base.attributes[k]); const ws = new Float32Array(D * 4 * 4).map((_, i) => i % 4 === 3 ? Math.floor(i / 4 / D) : Math.random()); w.setAttribute('seed4', new THREE.InstancedBufferAttribute(ws, 4)); w.instanceCount = D * 4; const a = { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, z = { value: Array.from({ length: 4 }, () => new THREE.Vector3()) };
  const water = new THREE.Mesh(w, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { uTime: shared.uTime, light, a, z }, vertexShader: `attribute vec4 seed4;uniform float uTime;uniform vec4 a[4];uniform vec3 z[4];varying vec2 vUv;varying float vW;void main(){int k=int(seed4.w+.5);vec3 s=a[k].xyz,e=z[k];float far=distance(s,e),T=.55+far*.045,t=fract(uTime/T+seed4.x),tt=t*T;vec3 v0=(e-s)/T+vec3(0.,4.9*T,0.),spread=(seed4.xyz-.5)*vec3(1.,.7,1.)*t*t*1.5;vec3 at=s+v0*tt-vec3(0.,4.9*tt*tt,0.)+spread,go=v0-vec3(0.,9.8*tt,0.);vec4 v=viewMatrix*vec4(at,1.);vec2 way=(viewMatrix*vec4(go,0.)).xy;way/=max(length(way),.001);float reach=.55*(1.-t*.5),wide=.035+t*.10;v.xy+=way*position.y*reach+vec2(-way.y,way.x)*position.x*wide;vUv=uv;vW=a[k].w*(1.-.6*t);gl_Position=projectionMatrix*v;if(a[k].w<.01)gl_Position=vec4(2.);}`,
    fragmentShader: `uniform vec3 light;varying vec2 vUv;varying float vW;void main(){vec2 q=vUv*2.-1.;float s=max(0.,1.-q.x*q.x)*max(0.,1.-q.y*q.y);gl_FragColor=vec4(light*1.5+.03,s*.42*vW);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); water.name = 'hose water'; water.frustumCulled = false; water.renderOrder = 5; water.layers.set(2); water.visible = false; parent.add(water);
  const SEG = 26, hose = new THREE.InstancedMesh(new THREE.CylinderGeometry(.034, .034, 1, 7).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#c9bd98', roughness: .85 }), SEG * 4); hose.name = 'fire hose'; hose.count = 0; hose.castShadow = true; hose.frustumCulled = false; parent.add(hose); let laid = '';
  const one = new THREE.Matrix4(), p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), fwd = new THREE.Vector3(0, 0, 1), dir = new THREE.Vector3();
  const layHoses = (hydrant, jets) => { const key = jets.map(j => `${j.x.toFixed(1)},${j.z.toFixed(1)}`).join(';'); if (key === laid) return; laid = key; let n = 0; jets.forEach((j, k) => { const h = hydrants[hydrant], line = i => { const t = i / SEG, bend = Math.sin(t * Math.PI * (2 + k)) * (.5 + k * .25) * Math.sin(t * Math.PI), dx = j.x - h.x, dz = j.z - h.z, l = Math.hypot(dx, dz) || 1, x = h.x + dx * t - dz / l * bend, zz = h.z + dz * t + dx / l * bend; return [x, ground(x, zz) + .035 + (t > .9 ? (t - .9) * 10 * .95 : t < .05 ? (.05 - t) * 20 * .5 : 0), zz]; }; for (let i = 0; i < SEG; i++) { p0.set(...line(i)); p1.set(...line(i + 1)); dir.subVectors(p1, p0); const long = dir.length(); one.compose(p0.add(p1).multiplyScalar(.5), q.setFromUnitVectors(fwd, dir.normalize()), s.set(1, 1, long * 1.04)); hose.setMatrixAt(n++, one); } }); hose.count = n; hose.instanceMatrix.needsUpdate = true; };
  const api = { power, FIRE, burn: 0, update(dt, world, roof) {
    const fire = world.fire, seen = fire && !fire.drill, goal = seen ? clamp(fire.heat) : 0; burn.value += (goal - burn.value) * Math.min(1, dt * .8); uHeat.value = burn.value; flames.visible = burn.value > .02;
    if (fire) { const s = sites[fire.at], y = ground(s.x, s.z) + roof(fire.at); if (from[(FIRE * PUFFS) * 4 + 1] !== y || from[(FIRE * PUFFS) * 4] !== s.x) { for (let i = FIRE * PUFFS; i < n; i++) { from[i * 4] = s.x; from[i * 4 + 1] = y; from[i * 4 + 2] = s.z; } where.needsUpdate = true; } seat.value.set(s.x, y - .4, s.z, Math.min(s.w, s.d) * .9); }
    power[FIRE] += ((fire ? fire.drill ? .35 : .5 + fire.heat * .5 : 0) - power[FIRE]) * Math.min(1, dt * .5);
    const jets = fire ? world.people.filter(p => p.pose === 'hose' && p.doing && !p.moving).slice(0, 4) : []; water.visible = jets.length > 0; for (let k = 0; k < 4; k++) { const p = jets[k]; if (!p) { a.value[k].w = 0; continue; } const site = sites[fire.at], y = ground(site.x, site.z) + roof(fire.at) + .35; a.value[k].set(p.x + Math.sin(p.turn) * .55, ground(p.x, p.z) + 1.25, p.z + Math.cos(p.turn) * .55, Math.min(1, a.value[k].w + dt * 1.5)); z.value[k].set(site.x + Math.sin(k * 2.1 + shared.uTime.value * .5) * 1.4, y, site.z + Math.cos(k * 1.7 + shared.uTime.value * .4) * 1.2); }
    if (jets.length) layHoses(+fire.hydrant.slice(7), jets); else if (hose.count && !fire) { hose.count = 0; laid = ''; } api.burn = burn.value;
  } };
  return api;
}

/** Everything above together. `roofs(id)` tells how high a building stands; `light` is the colour smoke takes. */
export function makeLife(parent, world, chimneys, roof) {
  const root = new THREE.Group(); root.name = 'signs of life'; parent.add(root); const light = { value: new THREE.Color(1, 1, 1) };
  const thatch = HOMES.filter(id => !chimneys.some(c => c.id === id)).map(id => { const s = sites[id]; return { id, x: s.x, y: ground(s.x, s.z) + roof(id) - .25, z: s.z, thatch: true }; }), sources = [...chimneys, ...thatch], smoke = makeSmoke(root, sources, light), bus = makeBus(root), washing = makeWashing(root, world), market = makeMarket(root, world); let slow = 9;
  return { root, bus, light, smoke, sources, update(dt, camera, dark, tone) {
    if (tone) light.value.copy(tone); const { now, climate, present } = world, meal = Math.max(smooth(5.8, 6.4, now.hour) * (1 - smooth(7.4, 8, now.hour)), smooth(16.8, 17.6, now.hour) * (1 - smooth(19.2, 20, now.hour)));
    sources.forEach((s, i) => { const in1 = Math.min(1, (present[s.id] ?? 0)), of = s.of, goal = of === 'forge' ? world.people.some(p => p.at === 'workshop' && p.doing && p.pose === 'hammer') ? 1 : in1 * .15 : of === 'hall' ? world.people.some(p => p.at === 'hall' && p.pose === 'cook') ? .8 : 0 : in1 * Math.max(meal * .75, smooth(11, 2, climate.temperature) * .8) * (s.thatch ? .75 : 1) * (now.hour > 5 && now.hour < 22.8 ? 1 : .2); smoke.power[i] += (goal - smoke.power[i]) * Math.min(1, dt * .25); });
    smoke.update(dt, world, roof); bus.update(dt, world, dark, camera.position.distanceTo(bus.root.position) < 260); if ((slow += dt) > .5) { slow = 0; washing.update(); market.update(); }
  } };
}
