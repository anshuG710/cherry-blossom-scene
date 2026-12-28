// A bamboo rod that bends, a wooden reel, a line that sags and tightens, a painted float, and the hands that hold them.
import * as THREE from 'three';
import { build } from './performance.js';
import { shared } from './shared.js';
import { fuse } from './lite.js';
import { haloCards } from './haloes.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, step = THREE.MathUtils.smoothstep;
export const WATER = .19;                                      // the river's level (river.js)

/** A round, tapering stroke through `points`, closed at both ends. */
export function tube(points, radii, sides = 8) {
  const position = [], index = [], p = points.map(a => V(...a)), along = V(), x = V(), y = V(), n = p.length;
  const ring = (centre, r) => { for (let i = 0; i < sides; i++) { const a = i / sides * Math.PI * 2; position.push(centre.x + (x.x * Math.cos(a) + y.x * Math.sin(a)) * r, centre.y + (x.y * Math.cos(a) + y.y * Math.sin(a)) * r, centre.z + (x.z * Math.cos(a) + y.z * Math.sin(a)) * r); } };
  for (let k = 0; k < n; k++) {
    along.subVectors(p[Math.min(k + 1, n - 1)], p[Math.max(k - 1, 0)]).normalize(); if (!k) x.set(Math.abs(along.x) < .8 ? 1 : 0, 0, Math.abs(along.x) < .8 ? 0 : 1); x.addScaledVector(along, -x.dot(along)).normalize(); y.crossVectors(along, x);
    if (!k) for (const [back, r] of [[.92, .02], [.70, .66]]) ring(p[0].clone().addScaledVector(along, -radii[0] * back), radii[0] * r);
    ring(p[k], radii[k]); if (k === n - 1) for (const [on, r] of [[.70, .66], [.92, .02]]) ring(p[k].clone().addScaledVector(along, radii[k] * on), radii[k] * r);
  }
  for (let k = 0, rings = n + 4; k < rings - 1; k++) for (let i = 0; i < sides; i++) { const a = k * sides + i, b = k * sides + (i + 1) % sides; index.push(a, b, a + sides, b, b + sides, a + sides); }
  return { position, index };
}
/** Geometry in the visitor's own skin (creatures.js reads `rest` and `paint`). */
export function hand(...parts) {
  const position = [], index = []; for (const part of parts) { const first = position.length / 3; for (const v of part.position) position.push(v); for (const i of part.index) index.push(first + i); }
  const n = position.length / 3, g = new THREE.BufferGeometry(), rest = new Float32Array(n * 3), paint = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { rest[i * 3] = .27 + position[i * 3]; rest[i * 3 + 1] = .85 + position[i * 3 + 1]; rest[i * 3 + 2] = position[i * 3 + 2]; paint.set([209, 164, 142, 40], i * 4); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('rest', new THREE.BufferAttribute(rest, 3)); g.setAttribute('paint', new THREE.BufferAttribute(paint, 4, true)); g.setIndex(index); g.computeVertexNormals(); return g;
}
// The wrist of a closed hand, seen from the middle of its grip: the rod runs along z towards the tip, the fist hangs under y.
export const WRIST = side => V(side * .020, .076, -.050);
/** A closed hand around a stick of radius `r`; side -1 is the right hand. Fingers go under the stick and come up on the inside. */
export function fist(side, r) {
  const parts = [], at = (angle, R, z) => [side * -Math.cos(angle) * -R, Math.sin(angle) * R, z], w = WRIST(side), sides = build.lite ? 7 : 10;
  for (let k = 0; k < 4; k++) {
    const z = .031 - .0205 * k, thick = .0098 - .0007 * Math.abs(k - 1.2), R = r + thick * .92, reach = [3.75, 4.0, 3.95, 3.5][k], points = [], radii = [];
    for (let i = 0; i <= 8; i++) { const t = i / 8, a = .35 - t * reach; points.push(at(a, R * (1 + .10 * Math.sin(t * Math.PI * 3) ** 2), z - .004 * t)); radii.push(thick * (1.06 - .24 * t)); }
    parts.push(tube(points, radii, sides));
    const knuckle = at(.42, R + .003, z); parts.push(tube([[w.x * .9, w.y * .93, w.z * .82 + z * .42], [(w.x + knuckle[0]) / 2 + side * .006, (w.y + knuckle[1]) / 2, (w.z + z) / 2 + z * .3], knuckle], [.0155, .0135, .0118], sides));
  }
  parts.push(tube([[w.x * .7, w.y * .82, w.z * .8], [side * -.002, r + .024, -.012], [side * -.006, r + .0125, .024], [side * -.007, r + .0085, .052]], [.0165, .0150, .0112, .0088], sides), tube([[w.x, w.y, w.z], [w.x * .9, w.y * .72, w.z * .5]], [.0245, .0225], sides + 2));
  return hand(...parts);
}

// ── The rod ──────────────────────────────────────────────────────────────────
const BUTT = -.36, LENGTH = 3.15, FORE = .34, REEL = .155, NODES = Array.from({ length: 11 }, (_, i) => .62 + i * (.265 - i * .003)), RINGS = [.95, 1.45, 1.92, 2.34, 2.68, 2.94, LENGTH - .01];
const thick = s => (s < .06 ? .0165 : s < .20 ? .0135 : s < .47 ? .0160 : .0126 * (1 - (s - .47) / (LENGTH - .47)) ** .82 + .0021) * (NODES.some(n => Math.abs(n - s) < .004) ? 1.16 : 1);
function paintRod(s, c) {
  const wrap = Math.min(...RINGS.map(r => Math.abs(r - s)));
  if (s < .06 || (s >= .20 && s < .47)) return c.setRGB(.040, .026, .018).multiplyScalar(1 + .5 * Math.sin(s * 900));       // urushi over wound rattan
  if (s < .20) return c.setRGB(.30, .11, .035); if (wrap < .022) return c.setRGB(.34, .022, .018);                            // silk whippings
  const node = Math.min(...NODES.map(n => Math.abs(n - s))); return c.setRGB(.56, .33, .115).lerp(new THREE.Color(.13, .055, .018), step(node, .012, .002) * .85).multiplyScalar(.80 + .26 * step(node, .0, .13));
}
function makeRod() {
  const marks = [BUTT, BUTT + .012, -.2, -.05, .058, .062, .13, .198, .202, .33, .468, .472]; for (const n of NODES) if (n < LENGTH - .03) marks.push(n - .013, n - .003, n + .003, n + .013); for (const r of RINGS) marks.push(r - .024, r - .021, Math.min(LENGTH - .001, r + .021), Math.min(LENGTH, r + .024));
  const S = [...new Set(marks.map(v => +v.toFixed(4)))].filter(v => v <= LENGTH).sort((a, b) => a - b); if (S.at(-1) < LENGTH) S.push(LENGTH);
  const sides = build.lite ? 6 : 9, row = sides + 1, position = new Float32Array(S.length * row * 3), normal = new Float32Array(position.length), color = [], index = [], c = new THREE.Color();
  S.forEach((s, j) => { paintRod(s, c); for (let i = 0; i <= sides; i++) color.push(c.r, c.g, c.b); if (j) for (let i = 0; i < sides; i++) { const a = (j - 1) * row + i, b = a + row; index.push(a, a + 1, b, a + 1, b + 1, b); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(normal, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); g.setIndex(index);
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .34 })); mesh.frustumCulled = false; mesh.name = 'bamboo rod'; mesh.castShadow = !build.lite;
  const eyes = RINGS.map(() => V()), dir = V(), at = V(), x = V(), y = V(), radii = S.map(thick);
  /** `x0` and `d` span the straight grip; `bend` is how far the tip has given way, across the rod. */
  function shape(grip, d, x0, bend) {
    at.copy(grip).addScaledVector(d, BUTT); let eye = 0;
    for (let j = 0; j < S.length; j++) {
      const s = S[j], u = Math.max(0, (s - .47) / (LENGTH - .47)); dir.copy(d).addScaledVector(bend, .16 * u + .84 * u ** 2.1).normalize(); if (j) at.addScaledVector(dir, s - S[j - 1]);
      x.copy(x0).addScaledVector(dir, -x0.dot(dir)).normalize(); y.crossVectors(dir, x);
      for (let i = 0; i <= sides; i++) { const a = i / sides * Math.PI * 2, cos = Math.cos(a), sin = Math.sin(a), k = (j * row + i) * 3, nx = x.x * cos + y.x * sin, ny = x.y * cos + y.y * sin, nz = x.z * cos + y.z * sin; normal[k] = nx; normal[k + 1] = ny; normal[k + 2] = nz; position[k] = at.x + nx * radii[j]; position[k + 1] = at.y + ny * radii[j]; position[k + 2] = at.z + nz * radii[j]; }
      while (eye < RINGS.length && s >= RINGS[eye] - .0211) { eyes[eye].copy(at).addScaledVector(y, -radii[j] - .009); eye++; }
    }
    eyes.at(-1).copy(at); g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
  }
  return { mesh, eyes, shape };
}
const lathe = (profile, sides, tints) => { const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides), color = []; for (let i = 0; i <= sides; i++) for (const t of tints) color.push(...t); g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); return g; };

/** Everything that is held, thrown or laid down. `avatar` is the visitor from listener.js. */
export function makeTackle(scene, avatar) {
  let brim = WATER;
  const gear = new THREE.Group(), handle = new THREE.Group(), own = new THREE.Group(); avatar.root.add(gear); gear.add(handle); scene.add(own); gear.visible = own.visible = false;
  const rod = makeRod(); gear.add(rod.mesh); const shade = !build.lite, mesh = (geometry, material, parent, name) => { const m = new THREE.Mesh(geometry, material); m.castShadow = shade; m.name = name; parent.add(m); return m; };
  // A centre-pin reel turned from cherry wood, with a brass rim and two knobs.
  const painted = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .12 }), wood = [.16, .055, .024], brass = [.46, .29, .085], dark = [.03, .02, .016];
  const reel = new THREE.Group(); reel.position.set(.004, -.064, REEL); handle.add(reel); const drum = new THREE.Group(); reel.add(drum);
  mesh(lathe([[0, -.017], [.040, -.017], [.046, -.015], [.047, -.012], [.028, -.009], [.028, .009], [.047, .012], [.047, .016], [.044, .018], [.034, .019], [.010, .0185], [.009, .024], [0, .025]], build.lite ? 18 : 32, [wood, wood, brass, brass, dark, dark, brass, brass, wood, wood, wood, brass, brass]).rotateZ(-Math.PI / 2), painted, drum, 'reel');
  for (const s of [-1, 1]) mesh(lathe([[0, 0], [.004, 0], [.0045, .006], [.0075, .010], [.0065, .020], [.0075, .027], [0, .029]], 10, [brass, brass, brass, dark, dark, dark, dark]).rotateZ(-Math.PI / 2).translate(.019, s * .034, 0), painted, drum, 'reel');
  fuse(drum); mesh(new THREE.BoxGeometry(.008, .040, .016).translate(-.021, .028, 0), new THREE.MeshStandardMaterial({ color: '#8d6a2c', metalness: .8, roughness: .35 }), reel, 'reel');
  // Two hands on the grip, and a left one for the crank.
  const right = mesh(fist(-1, .0165), avatar.skin, handle, 'hand'), left = mesh(fist(1, .0160), avatar.skin, gear, 'hand'), eyes = new THREE.InstancedMesh(new THREE.TorusGeometry(.0075, .0013, 5, 10), new THREE.MeshStandardMaterial({ color: '#a98a4a', metalness: .85, roughness: .3 }), RINGS.length); eyes.frustumCulled = false; gear.add(eyes);
  // A forked stick in the bank carries the rod while both hands are busy.
  const rest = new THREE.Group(); own.add(rest); { const bamboo = new THREE.MeshStandardMaterial({ color: '#7a5a2c', roughness: .6 }); mesh(new THREE.CylinderGeometry(.011, .013, .62, 7).translate(0, .13, 0), bamboo, rest, 'rod rest'); for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(.006, .009, .10, 6).rotateZ(-s * .62).translate(s * .029, .475, 0), bamboo, rest, 'rod rest'); fuse(rest); }
  // The float: stem, lacquered body, and a banded tip that stands out of the water. Its origin lies at the waterline.
  const red = [.80, .045, .02], yellow = [.86, .56, .04], black = [.02, .018, .016], body = [.20, .035, .018], gold = [.55, .34, .08];
  const glow = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .30, emissive: '#ffffff', emissiveIntensity: 0 }); glow.onBeforeCompile = shader => { shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance=step(.5,diffuseColor.r)*(diffuseColor.rgb*.1+vec3(.72,1.,.34)*totalEmissiveRadiance);'); }; glow.userData.shaderKey = 'float'; glow.customProgramCacheKey = () => glow.userData.shaderKey;
  const bands = [[.0060, .034, red], [.0058, .062, red], [.0058, .0625, black], [.0055, .073, black], [.0055, .0735, yellow], [.0052, .102, yellow], [.0052, .1025, black], [.0049, .113, black], [.0049, .1135, red], [.0050, .150, red], [.0062, .154, red], [.0055, .162, red], [0, .165, red]];
  const profile = [[0, -.205, dark], [.0022, -.20, dark], [.0024, -.13, dark], [.0060, -.118, gold], [.0135, -.088, body], [.0185, -.048, body], [.0185, -.022, body], [.0190, -.0215, gold], [.0182, -.014, gold], [.0180, -.0135, body], [.0130, .012, body], [.0062, .030, gold], ...bands];
  const float = mesh(lathe(profile.map(([r, y]) => [r, y]), build.lite ? 10 : 18, profile.map(p => p[2])), glow, own, 'float'); float.scale.setScalar(1.35);
  const crown = Math.max(...profile.map(p => p[1])), halo = haloCards([{ x: 0, y: crown, z: 0, color: [.72, 1, .34], glow: .17 }], 'float glow'); halo.material.vertexShader = halo.material.vertexShader.replace('viewMatrix*', 'modelViewMatrix*'); float.add(halo);
  // Reel, rings, tip, open air, float, hook.
  const CURVE = 26, POINTS = 1 + RINGS.length + CURVE + 5, line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(POINTS * 3), 3)), new THREE.LineBasicMaterial({ transparent: true, opacity: .62 })); line.frustumCulled = false; line.renderOrder = 5; line.name = 'fishing line'; own.add(line);
  // Drops thrown up by a float, a tail or a lifted fish.
  const DROPS = build.lite ? 56 : 120, drops = { p: new Float32Array(DROPS * 3), v: new Float32Array(DROPS * 3), size: new Float32Array(DROPS), life: new Float32Array(DROPS), next: 0, live: 0 };
  const spray = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(drops.p, 3)).setAttribute('size', new THREE.BufferAttribute(drops.size, 1)), new THREE.ShaderMaterial({ name: 'drops', transparent: true, depthWrite: false, uniforms: { tint: { value: new THREE.Color() }, uView: shared.uView },
    vertexShader: 'attribute float size;uniform float uView;varying float fade;void main(){vec4 p=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;float px=size*projectionMatrix[1][1]*uView*.5/max(.1,-p.z);fade=min(1.,px/1.6);gl_PointSize=max(1.6,px);if(size<=0.)gl_Position=vec4(2.,2.,2.,1.);}',
    fragmentShader: 'uniform vec3 tint;varying float fade;void main(){vec2 q=gl_PointCoord-.5;float r=length(q);if(r>.5)discard;float lit=.55+1.1*smoothstep(.24,.0,length(q+vec2(.12,.14)))+.5*smoothstep(.3,.5,r);gl_FragColor=vec4(tint*lit,fade*smoothstep(.5,.38,r)*.85);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); spray.frustumCulled = false; spray.renderOrder = 6; spray.name = 'drops'; own.add(spray);

  const d = V(0, .5, .8), x0 = V(1, 0, 0), y0 = V(), last = V(), bend = V(), speed = V(), pull = V(), want = V(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), qLeft = new THREE.Quaternion(), one = V(1, 1, 1), tip = V(), a = V(), b = V(), wrists = [V(), V()], up = V(0, 1, 0);
  const ROLL = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), .34), UNROLL = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -.30), CRANK = new THREE.Quaternion(); right.quaternion.copy(ROLL);
  { const z = V(-1, 0, 0), y = V(.30, .55, -.78).normalize(); y.addScaledVector(z, -y.dot(z)).normalize(); CRANK.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z)); }
  let first = true;
  return {
    gear, own, float, rest, tip, wrists, handle, bend, spray, get eyes() { return rod.eyes; },
    show(on) { gear.visible = own.visible = on; right.visible = left.visible = on; avatar.grip(on); first = true; if (!on) { drops.life.fill(0); drops.size.fill(0); } },
    hold(on) { right.visible = left.visible = on; avatar.grip(on); },
    /**
     * Rod in the visitor's own space: `grip` is the right hand, `aim` the straight part's direction, `load` 0 to 1.3 how hard
     * the line pulls towards `toward` (world). `reeling` 0 to 1 moves the left hand to the crank, `turned` is the drum's angle.
     */
    pose(dt, grip, aim, toward, load, reeling, turned) {
      last.copy(d); d.copy(aim).normalize(); x0.set(1, 0, 0).addScaledVector(d, -d.x).normalize(); y0.crossVectors(d, x0);
      handle.position.copy(grip); handle.quaternion.setFromRotationMatrix(m.makeBasis(x0, y0, d)); drum.rotation.x = turned; avatar.root.updateWorldMatrix(true, false);
      // The tip is a spring: it bows towards the load, drags behind a swing, and quivers when let go.
      avatar.root.worldToLocal(pull.copy(toward)).sub(tip.lengthSq() ? avatar.root.worldToLocal(a.copy(tip)) : grip).normalize(); want.copy(pull).addScaledVector(d, -pull.dot(d)).multiplyScalar(load * 1.55); want.y -= .035 * Math.hypot(d.x, d.z);
      if (first) { bend.copy(want); speed.set(0, 0, 0); last.copy(d); first = false; } bend.addScaledVector(last.sub(d), .62);
      for (let i = 0, h = dt / 3; i < 3; i++) { speed.addScaledVector(b.subVectors(want, bend), 330 * h).multiplyScalar(Math.exp(-h * (5.5 + load * 9))); bend.addScaledVector(speed, h); } bend.clampLength(0, 1.75);
      rod.shape(grip, d, x0, bend); rod.eyes.forEach((e, i) => { eyes.setMatrixAt(i, m.compose(i === rod.eyes.length - 1 ? b.copy(e) : e, q.setFromUnitVectors(up.set(0, 0, 1), b.copy(d).addScaledVector(bend, i / 7).normalize()), one)); }); up.set(0, 1, 0); eyes.instanceMatrix.needsUpdate = true;
      gear.updateWorldMatrix(true, true); gear.localToWorld(tip.copy(rod.eyes.at(-1)));
      // Where the wrists have to be for the closed hands to sit on the cork and on the knob.
      wrists[0].copy(WRIST(-1)).applyQuaternion(ROLL).applyQuaternion(handle.quaternion).add(grip); const k = step(reeling, 0, 1), knob = b.set(.043, -.064 + Math.cos(turned) * .034, REEL + Math.sin(turned) * .034);
      a.set(0, 0, FORE).lerp(knob, k); qLeft.copy(UNROLL).slerp(CRANK, k); left.position.copy(a).applyQuaternion(handle.quaternion).add(grip); left.quaternion.copy(handle.quaternion).multiply(qLeft); wrists[1].copy(WRIST(1)).applyQuaternion(left.quaternion).add(left.position);
    },
    /** Hands follow the arms when a goal lies out of reach, so a wrist never tears. */
    follow(gap) { right.position.copy(gap[0]).applyQuaternion(q.copy(handle.quaternion).invert()); left.position.add(gap[1]); },
    /** Line from the reel through the rings to the tip, sagging to `mid` (the float) with `spare` metres to give, then on to `hook` or straight down. */
    string(mid, spare, hook, drift, floor, shown = true) {
      const at = line.geometry.attributes.position; let n = 0; const put = p => at.setXYZ(n++, p.x, p.y, p.z); put(handle.localToWorld(a.set(.004, -.030, REEL + .02))); for (const e of rod.eyes) put(gear.localToWorld(a.copy(e)));
      const far = tip.distanceTo(mid), sag = Math.min(Math.sqrt(Math.max(0, .375 * far * spare)), 1.4 + far * .1); for (let i = 1; i <= CURVE; i++) { const t = i / CURVE, k = 4 * t * (1 - t); a.lerpVectors(tip, mid, t); a.y -= sag * k; a.x += drift.x * k * sag * .5; a.z += drift.z * k * sag * .5; a.y = Math.max(a.y, Math.min(floor(a.x, a.z), a.y + sag * k + .02)); put(a); }
      for (let i = 1; i <= 5; i++) { if (hook) a.lerpVectors(mid, hook, i / 5); else { a.copy(mid); a.y -= .10 * i; } put(shown ? a : mid); }
      at.needsUpdate = true;
    },
    /** Throw up `count` drops from a point. */
    splash(x, y, z, count, force = 1, spread = .1) { for (let i = 0; i < count; i++) { const k = drops.next = (drops.next + 1) % DROPS, a = Math.random() * 6.283, out = Math.random() ** .6; drops.p.set([x + Math.cos(a) * spread * out, y, z + Math.sin(a) * spread * out], k * 3); drops.v.set([Math.cos(a) * out * 1.1 * force, (1.0 + Math.random() * 1.9) * force, Math.sin(a) * out * 1.1 * force], k * 3); drops.life[k] = 1.6; drops.size[k] = .008 + .017 * Math.random() ** 2; } drops.live = 1.7; },
    /** How high the water stands where this rod is used. */
    level(y) { brim = y; },
    drip(p) { const k = drops.next = (drops.next + 1) % DROPS; drops.p.set([p.x, p.y, p.z], k * 3); drops.v.set([0, -.1, 0], k * 3); drops.life[k] = 1.2; drops.size[k] = .010; drops.live = 1.3; },
    drops(dt, landed) {
      spray.visible = drops.live > 0; if (!spray.visible) return; drops.live -= dt;
      for (let k = 0; k < DROPS; k++) { if (drops.life[k] <= 0) continue; drops.life[k] -= dt; const i = k * 3; drops.v[i + 1] -= 9.8 * dt; for (let j = 0; j < 3; j++) drops.p[i + j] += drops.v[i + j] * dt; if (drops.life[k] <= 0 || drops.p[i + 1] < brim) { if (drops.p[i + 1] < brim && drops.size[k] > .02) landed?.(drops.p[i], drops.p[i + 2]); drops.life[k] = 0; drops.size[k] = 0; } }
      spray.geometry.attributes.position.needsUpdate = spray.geometry.attributes.size.needsUpdate = true;
    },
    /** Line and drops take the colour of the hour; after dark the float's tip glows, as night anglers' floats do. */
    light(ambient, sun, night) { line.material.color.setRGB(Math.min(1, ambient.r * .85 + sun.r * .4), Math.min(1, ambient.g * .85 + sun.g * .4), Math.min(1, ambient.b * .85 + sun.b * .4)); spray.material.uniforms.tint.value.setRGB(ambient.r * .8 + sun.r * .35, ambient.g * .8 + sun.g * .35, ambient.b * .8 + sun.b * .35); glow.emissiveIntensity = night * 2.2;
      halo.visible = night > .02; halo.material.uniforms.shine.value = night * .9 * THREE.MathUtils.clamp((float.position.y + crown * 1.2 - brim) / .06, .3, 1); },
  };
}
