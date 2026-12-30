// Everything at the temple that moves: bells on their hooks, small flames, incense smoke, garlands that come and go with
// what people bring, water from the spout, and the leaf lamps that sail down the river. All of it is read off puja.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { round, strand, paint, box } from './build.js';
import { RACK_PLACES, HOOKS, EAVES, PLACES, HANGING } from './shrine.js';
import { sites, spout, ghat, toWorld, doorOf } from './plan.js';
import { hangBell } from './bells.js';
import { hangRope, ropeSkin } from './rope.js';
import { HAND } from './skeleton.js';
import { sampleWind } from '../weather.js';
import { ground, riverX, riverWidth } from '../landscape.js';
import { walkHeight } from '../navigation.js';
import { waterBy } from '../waters.js';
import { swirlMap } from '../flames.js';
import { makeDhara } from './dhara.js';
import { shared, extend, hazeFor, hazeGLSL, windGLSL } from '../shared.js';
import { build } from '../performance.js';
import { clamp, smooth } from './random.js';

const { sin, cos, PI, hypot, min, max } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lite = build.lite, FOUR = [0, PI / 2, PI, -PI / 2], part = (n, k = .6180339) => (n * k) % 1;
const plain = g => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'color'].includes(k)) q.deleteAttribute(k); return q; }, one = parts => mergeGeometries(parts.flat().map(plain));
const quads = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
const end = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

// ── Flames ───────────────────────────────────────────────────────────────────
/** Lamp flames, each no bigger than a thumb: a clear blue foot, a bright drop, and the light it leaves in the air around it. */
export function makeFlames(parent, most) {
  const g = quads(), each = name => { const a = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; }, spot = each('spot'), look = each('look'); let n = 0;
  const material = new THREE.ShaderMaterial({ name: 'lamp flames', transparent: true, premultipliedAlpha: true, depthWrite: false, uniforms: { ...hazeFor(), uTime: shared.uTime, uWind: shared.uWind, uView: shared.uView, bright: { value: lite ? 2.4 : 9 }, night: { value: 1 } },
    vertexShader: `attribute vec4 spot,look;uniform float uView;varying vec2 at;varying vec4 vLook;varying float clear;varying float lean;
#define QUICK_FOG
${windGLSL}${hazeGLSL}
void main(){vec4 mv=viewMatrix*vec4(spot.xyz,1.);float far=max(.05,-mv.z),fine=far*2.6/(uView*projectionMatrix[1][1]*.5),reach=spot.w*4.,wide=max(reach,fine);
 vec3 blow=(viewMatrix*vec4(windAt(spot.xz),0.)).xyz;lean=clamp(blow.x*.55*look.z+.05*sin(uTime*7.3+look.x*40.)+.03*sin(uTime*17.+look.x*70.),-.9,.9);
 at=position.xy*4.;vLook=vec4(look.x,look.y*sqrt(reach/wide),look.z,far);clear=hazeAt(spot.xyz-cameraPosition).a;
 mv.xy+=position.xy*wide+vec2(0.,spot.w*.5);mv.z+=.02;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform float uTime,bright,night;varying vec2 at;varying vec4 vLook;varying float clear;varying float lean;
void main(){float y=at.y+.5,flick=.86+.10*sin(uTime*11.+vLook.x*50.)+.06*sin(uTime*23.+vLook.x*90.);y/=flick;float x=at.x-lean*y*y*.8,up=clamp(y,0.,1.);
 float wide=.205*pow(up,.42)*pow(1.-up,.62)*1.35,body=smoothstep(wide,wide*.45,abs(x))*step(0.,y)*step(y,1.);
 vec3 c=mix(vec3(1.,.46,.09),vec3(1.,.80,.40),smoothstep(.0,.55,up)*smoothstep(1.05,.5,up)+.2)*body*mix(.45,1.,smoothstep(.12,.42,up))+vec3(.10,.22,1.)*body*smoothstep(.24,.04,up)*.35;
 vec2 d=vec2(x*1.05,at.y);float r=length(d);float halo=max(0.,1.-r/4.);c+=vec3(1.,.43,.11)*halo*halo*(.018+.05/(.35+r*r))*night;
 gl_FragColor=vec4(c*bright*vLook.y*clear,1.);${end}gl_FragColor.a=body*.35*vLook.y;}` });
  material.blending = THREE.CustomBlending; material.blendSrc = THREE.OneFactor; material.blendDst = THREE.OneMinusSrcAlphaFactor;
  const mesh = new THREE.Mesh(g, material); mesh.name = 'lamp flames'; mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.layers.set(2); mesh.layers.enable(3); parent.add(mesh);
  return { mesh, night: material.uniforms.night, begin() { n = 0; }, /** A wick at x, y, z; `size` metres high; `open` how much wind gets at it. */ put(x, y, z, size, seed, power = 1, open = 1) { if (n >= most || power < .02) return; spot.setXYZW(n, x, y, z, size); look.setXYZW(n++, seed, power, open, 0); }, end() { g.instanceCount = n; mesh.visible = n > 0; if (n) spot.needsUpdate = look.needsUpdate = true; }, get count() { return n; } };
}

// ── Incense ──────────────────────────────────────────────────────────────────
/** A thread of smoke that rises straight, then loses its way. The view goes through it in short steps, so it has depth and thins out in the wind. */
function makeSmoke(parent, places, light) {
  const g = quads(), count = places.length, spot = new THREE.InstancedBufferAttribute(new Float32Array(places.flat()), 4), power = new THREE.InstancedBufferAttribute(new Float32Array(count), 1); power.setUsage(THREE.DynamicDrawUsage); g.setAttribute('spot', spot); g.setAttribute('power', power); g.instanceCount = count;
  const lean = { value: new THREE.Vector2() }, lamp = { value: 0 }, material = new THREE.ShaderMaterial({ name: 'incense', transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide, defines: lite ? { STEPS: 7 } : { STEPS: 18, FINE: 1 }, uniforms: { ...hazeFor(), uTime: shared.uTime, swirl: { value: swirlMap() }, light, lean, lamp },
    vertexShader: `attribute vec4 spot;attribute float power;varying vec3 vWorld;varying vec4 vAir;flat varying vec4 vSpot;flat varying float vPower;
#define QUICK_FOG
${hazeGLSL}
void main(){vec3 to=cameraPosition-spot.xyz;to.y=0.;vec3 side=normalize(cross(vec3(0.,1.,0.),to+vec3(1e-4,0.,0.)));vec3 p=spot.xyz+side*position.x*1.35+vec3(0.,(position.y*.5+.5)*spot.w,0.);vWorld=p;vSpot=spot;vPower=power;vAir=hazeAt(p-cameraPosition);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);if(power<.01)gl_Position=vec4(2.);}`,
    fragmentShader: `precision highp sampler3D;uniform sampler3D swirl;uniform vec3 light,uSunDir;uniform vec2 lean;uniform float uTime,lamp;varying vec3 vWorld;varying vec4 vAir;flat varying vec4 vSpot;flat varying float vPower;
float looseAt(float y){return smoothstep(.10,1.25,y);}
float smokeAt(vec3 p){float y=p.y;if(y<0.)return 0.;float loose=looseAt(y),seed=vSpot.x*3.7+vSpot.z;vec2 mid=lean*(y*y/(.7+y))+loose*.13*vec2(sin(y*4.6-uTime*1.9+seed),cos(y*3.9-uTime*1.5+seed*2.));vec2 q=p.xz-mid;
 vec3 n=texture(swirl,vec3(q.x*.9,y*.42-uTime*.20,q.y*.9)+seed).xyz-.5;q+=n.xz*.62*loose;float torn=n.y*2.4;
 #ifdef FINE
 vec3 m=texture(swirl,vec3(q.x*2.6,y*1.15-uTime*.42,q.y*2.6)+seed*.7).xyz-.5;q+=m.xz*.20*loose;torn+=m.y*2.;
 #endif
 float r=.011+.17*loose+.03*y;return exp(-dot(q,q)/(r*r))*mix(1.,clamp(.55+torn,0.,1.7),loose)*(.034/(r+.012))*(1.-smoothstep(.5,1.,y/vSpot.w));}
void main(){vec3 way=normalize(vWorld-cameraPosition),p0=vWorld-vSpot.xyz;float y=p0.y,loose=looseAt(y),R=.045+.62*loose,n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))+uTime*3.));
 vec2 mid=lean*(y*y/(.7+y));float flat2=max(.05,dot(way.xz,way.xz)),t0=dot(mid-p0.xz,way.xz)/flat2;if(length(p0.xz+way.xz*t0-mid)>R*1.5)discard;R/=sqrt(flat2);
 float ds=2.*R/float(STEPS),left=1.;vec3 c=vec3(0.);for(int i=0;i<STEPS;i++){vec3 p=p0+way*(t0-R+(float(i)+n)*ds);float d=smokeAt(p);if(d<.002)continue;float a=1.-exp(-d*ds*15.*vPower),lit=1.;
 #ifdef FINE
 lit=exp(-smokeAt(p+uSunDir*.12)*2.4);
 #endif
 c+=left*a*(light*(.62+.75*lit)+vec3(1.,.47,.17)*lamp*(.10+.5*exp(-p.y*1.6)));left*=1.-a;}
 float a=(1.-left)*smoothstep(.25,.9,length(vWorld-cameraPosition));if(a<.004)discard;c*=a/max(1.-left,1e-4);
 gl_FragColor=vec4(c/a*vAir.a+vAir.rgb,1.);${end}gl_FragColor=vec4(gl_FragColor.rgb*a,a);}` });
  const mesh = new THREE.Mesh(g, material); mesh.name = 'incense'; mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.layers.set(2); parent.add(mesh);
  return { mesh, lean: lean.value, lamp, set(i, v) { if (Math.abs(power.array[i] - v) < .004) return; power.array[i] = v; power.needsUpdate = true; mesh.visible = power.array.some(p => p > .01); } };
}

// ── The spout ────────────────────────────────────────────────────────────────
/** A finger-thick stream that bends and breaks up on its way down, and the rings it makes where it lands. */
function makeSpout(parent, light, water) {
  const root = new THREE.Group(); root.name = 'spout water'; root.position.set(PLACES.spout[0], 0, 0); parent.add(root); const Z = spout.lz - spout.d / 2, y0 = PLACES.spout[1] + .045, y1 = .27, z0 = Z + .67, fall = Math.sqrt(2 * (y0 - y1) / 9.81), RINGS = 12, SIDES = 6, p = [], way = [], ix = [];
  for (let i = 0; i <= RINGS; i++) for (let j = 0; j <= SIDES; j++) { const t = i / RINGS * fall, a = j / SIDES * PI * 2, r = .019 - .006 * Math.min(1, i / 4) + .004 * i / RINGS; p.push(cos(a) * r, y0 - 4.905 * t * t, z0 + .42 * t + sin(a) * r); way.push(j / SIDES, i / RINGS); } for (let i = 0; i < RINGS; i++) for (let j = 0; j < SIDES; j++) { const a = i * (SIDES + 1) + j; ix.push(a, a + SIDES + 1, a + 1, a + 1, a + SIDES + 1, a + SIDES + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(way, 2)); g.setIndex(ix); g.computeVertexNormals(); const uniforms = { uTime: shared.uTime, uNoise: shared.uNoise, light };
  const stream = new THREE.Mesh(g, new THREE.ShaderMaterial({ name: 'spout', transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms, vertexShader: 'uniform float uTime;varying vec2 vUv;varying float edge;void main(){vUv=uv;vec3 q=position;float loose=uv.y*uv.y;q.xz+=normal.xz*.010*loose*sin(uTime*21.+uv.y*30.+uv.x*12.);vec4 mv=modelViewMatrix*vec4(q,1.);edge=1.-abs(normalize(normalMatrix*normal).z);gl_Position=projectionMatrix*mv;}',
    fragmentShader: `uniform sampler2D uNoise;uniform float uTime;uniform vec3 light;varying vec2 vUv;varying float edge;void main(){float n=texture2D(uNoise,vec2(vUv.x*.12,sqrt(vUv.y)*.10-uTime*.16)).g,m=texture2D(uNoise,vec2(vUv.x*.3+.4,sqrt(vUv.y)*.22-uTime*.30)).g;float white=smoothstep(.45,.8,n*.6+m*.5+vUv.y*.18);gl_FragColor=vec4(light*(.55+1.1*white+.7*edge),mix(.32,.85,white)*(.6+.4*edge)*smoothstep(1.02,.9,vUv.y+m*.12));${end}}` })); stream.name = 'spout stream'; stream.renderOrder = 3; stream.layers.set(2); root.add(stream);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(spout.w - .26, spout.d - .62).rotateX(-PI / 2), water); pool.position.set(0, .235, spout.lz + .06); pool.name = 'spout basin'; root.add(pool);
  const rings = new THREE.Mesh(new THREE.PlaneGeometry(.62, .62).rotateX(-PI / 2), new THREE.ShaderMaterial({ name: 'spout rings', transparent: true, depthWrite: false, uniforms, vertexShader: 'varying vec2 at;void main(){at=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform sampler2D uNoise;uniform float uTime;uniform vec3 light;varying vec2 at;void main(){float r=length(at);if(r>1.)discard;float n=texture2D(uNoise,at*.06+uTime*.05).g,wave=sin(r*26.-uTime*13.+n*5.),foam=smoothstep(.34,.0,r)*smoothstep(.35,.7,n+.25*(1.-r));gl_FragColor=vec4(light*1.3,(max(0.,wave)*.20+foam*.7)*smoothstep(1.,.25,r));${end}}` })); rings.position.set(0, .245, z0 + .42 * fall); rings.renderOrder = 2; rings.layers.set(2); rings.name = 'spout rings'; root.add(rings); return root;
}

// ── All of it ────────────────────────────────────────────────────────────────
const BRASS = '#c08a38', DARK = '#6d4c22';
const bellShape = (r, sides) => [round([[0, 0], [r * .2, -.01], [r * .5, -r * .18], [r * .66, -r * .42], [r * .72, -r * .95], [r * .84, -r * 1.35], [r * 1.02, -r * 1.55], [r, -r * 1.6], [r * .92, -r * 1.56], [r * .74, -r * 1.3], [r * .62, -r * .9], [r * .55, -r * .45], [0, -r * .28]], BRASS, sides), ...[[.70, .5], [.735, .62], [.86, 1.36]].map(([w, y]) => paint(new THREE.TorusGeometry(r * w, r * .022, 5, sides).rotateX(PI / 2).translate(0, -r * y, 0), DARK))];
const bloom = () => { const g = round([[0, -.5], [.62, -.42], [1, -.05], [.88, .28], [.5, .5], [0, .44]], '#ffffff', 7), c = g.attributes.color, p = g.attributes.position; for (let i = 0; i < c.count; i++) { const k = .55 + .45 * smooth(.2, 1, hypot(p.getX(i), p.getZ(i))) + ((i * 7) % 3) * .05; c.setXYZ(i, k, k, k); } return g; };
/** Points along a string of flowers that hangs between two nails. */
const swag = (a, b, drop, n) => Array.from({ length: n }, (_, i) => { const t = (i + .5) / n; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - drop * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; });

export function makeTemple(parent, world, crowd, river, { info = {}, water, light }) {
  const M = sites.mandir, base = ground(M.x, M.z), root = new THREE.Group(), open = new THREE.Group(); root.name = 'temple, moving'; root.position.set(M.x, base, M.z); root.rotation.y = M.angle; root.updateMatrixWorld(true); open.name = 'temple lights'; parent.add(root, open);
  const out = (x, y, z, into = V()) => into.set(x, y, z).applyMatrix4(root.matrixWorld), brass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .30, metalness: .92, side: THREE.DoubleSide }), leafy = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, side: THREE.DoubleSide });
  const flames = makeFlames(open, lite ? 130 : 260), smoke = makeSmoke(open, [[...out(...PLACES.censer).toArray(), 3.1], [...out(.58, PLACES.linga[1] + .1, .42).toArray(), 1.75]], light), events = [], heard = (name, p, force, size = 1) => { if (events.length > 15) events.shift(); events.push({ name, x: p.x, y: p.y, z: p.z, force, size }); };
  makeSpout(root, light, water);

  // The bells one rings by hand.
  function hook([x, y, z], r, long, how) {
    const swinging = new THREE.Group(), tongue = new THREE.Group(), move = hangBell(how), at = out(x, y, z); swinging.position.set(x, y, z); tongue.position.set(x, y, z); root.add(swinging, tongue); const shell = new THREE.Mesh(one([bellShape(r, lite ? 14 : 28).map(g => g.translate(0, -r * .42, 0)), paint(new THREE.TorusGeometry(r * .2, r * .055, 6, 14).translate(0, -r * .22, 0), DARK), strand([[0, 0, 0], [0, -r * .12, 0]], r * .05, DARK, 5)]), brass); shell.castShadow = !lite; shell.name = 'temple bell'; swinging.add(shell);
    const low = r * 2.02; tongue.add(new THREE.Mesh(one([strand([[0, -r * .6, 0], [0, -low + r * .1, 0]], r * .035, DARK, 5), round([[0, -low - r * .12], [r * .1, -low - r * .08], [r * .13, -low], [r * .07, -low + r * .13], [0, -low + r * .16]], '#4a3a26', 9)]), brass)); const rope = long ? hangRope() : null, skin = rope && ropeSkin(rope, { lite }); if (skin) root.add(skin.mesh);
    const from = V(), to = V(), pull = { wind: null, tug: 0, hands: [] };
    /** `hands`: where on the rope somebody's hands are. `air`: the wind out here, in the temple's axes. `neck` and `end` say where a hand finds the rope. */
    return { move, at, held: null, wait: 0, r, step(dt, wind, air, hands) { const strokes = move.still && !move.state.left && Math.abs(wind) < .02 ? [] : move.swing(dt, wind); for (const s of strokes) heard(r > .2 ? 'ghanta' : 'ghanti', at, clamp(s / 2.6, .1, 1.2), r); swinging.rotation.x = -move.state.at; tongue.rotation.x = -move.state.tip;
      if (rope) { const t = move.state.tip; from.set(x, y - cos(t) * low, z + sin(t) * low); to.set(x, from.y - long * cos(t * .5), from.z + long * sin(t * .5) + .12 * (this.held || this.guest ? 1 : 0)); this.end = to; this.neck = from; pull.wind = air; pull.hands = hands; pull.tug = move.state.left > 0 && !hands.length ? 1 : 0; rope.move(dt, from, pull); skin.lay(); } } };
  }
  /** Lights in the hands of the visitor. */ const held = [];
  const big = hook(HOOKS.big, .33, .62, {}), pair = ['left', 'right'].map(k => hook(HOOKS[k], .115, 0, { body: .15, tongue: .17, gap: .42, share: .12, drag: .8 })); const ends = V(), back = new THREE.Matrix4(), grips = [V(), V()], onRope = [], gust = {}, air = { x: 0, z: 0 };

  // Rows of little bells under every roof, each with a leaf below it for the wind to catch.
  const small = one([round([[0, 0], [.012, -.004], [.022, -.02], [.026, -.045], [.036, -.062], [.033, -.063], [.02, -.04], [0, -.02]], BRASS, lite ? 5 : 8).translate(0, -.03, 0), strand([[0, .02, 0], [0, -.12, 0]], .0028, DARK, 3), lite ? [] : [paint(new THREE.CircleGeometry(.026, 7).scale(.85, 1.25, 1).translate(0, -.145, 0), '#a8813c')]]);
  const chime = extend(brass.clone(), 'chimes', { uTime: shared.uTime, uWind: shared.uWind }, s => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${/uniform float uTime/.test(s.vertexShader) ? '' : windGLSL}`).replace('#include <begin_vertex>', `vec3 transformed=position;{vec4 w=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);float seed=fract(w.x*7.31+w.z*3.17),gust=length(windAt(w.xz)),far=.05+gust*.55,a=far*sin(uTime*(6.4+seed*2.6)+seed*41.),b=far*.7*sin(uTime*(5.1+seed*2.)+seed*17.);if(position.y<-.1){a*=1.35;b*=1.35;}transformed.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*transformed.yz;transformed.xy=mat2(cos(b),sin(b),-sin(b),cos(b))*transformed.xy;}`); });
  const row = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), size = V(1, 1, 1), up = V(0, 1, 0), v = V(); for (const [half, y, n] of EAVES) for (const turn of FOUR) for (let i = 0; i < n; i += lite ? 2 : 1) { v.set(-half + (i + .5) * half * 2 / n, y, half).applyAxisAngle(up, turn); row.push(new THREE.Matrix4().compose(v.clone(), q.setFromAxisAngle(up, turn), size)); }
  const eaves = new THREE.InstancedMesh(small, chime, row.length); eaves.name = 'eave bells'; row.forEach((r, i) => eaves.setMatrixAt(i, r)); eaves.computeBoundingSphere(); root.add(eaves);

  // Marigolds: what is hung up depends on how fresh the flowers are.
  const F = PLACES.linga[1], [nx, ny, nz] = PLACES.nandi, DOOR = F + 1.98, strings = [
    Array.from({ length: 30 }, (_, i) => { const a = i / 30 * PI * 2; return [sin(a) * .185, F + .44 - .05 * cos(a), cos(a) * .185]; }), swag([-1.02, DOOR, 1.62], [0, DOOR + .02, 1.64], .2, 27), swag([0, DOOR + .02, 1.64], [1.02, DOOR, 1.62], .2, 27), Array.from({ length: 36 }, (_, i) => { const a = i / 36 * PI * 2; return [nx + sin(a) * .235, ny + .37 - cos(a) * .19, nz - .42 - cos(a) * .16]; }),
    swag([-1.0, DOOR, 1.62], [-1.04, DOOR - .75, 1.62], 0, 19), swag([1.0, DOOR, 1.62], [1.04, DOOR - .75, 1.62], 0, 19), swag([-2.86, F + 1.9, 3.12], [-1.12, F + 1.9, 3.12], .24, 44), swag([1.12, F + 1.9, 3.12], [2.86, F + 1.9, 3.12], .24, 44), Array.from({ length: 16 }, (_, i) => [sin(i * 2.4) * (.10 + .02 * i), F + .345, cos(i * 2.4) * (.10 + .02 * i)]), Array.from({ length: 14 }, (_, i) => [sin(i * 2.4) * (.04 + .035 * i), F + .085, 1.62 + cos(i * 2.4) * (.02 + .01 * i)]),
  ], heads = strings.flatMap((s, k) => s.map((p, i) => ({ p, k, tone: (i + k) % 9 === 0 ? '#a02a1e' : (Math.floor(i / 3) + k) % 2 ? '#e67d10' : '#f0a81c' }))), flower = bloom(), petal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, emissive: '#2a1000', emissiveIntensity: .35 });
  const garland = new THREE.InstancedMesh(flower, petal, heads.length); garland.name = 'garlands'; const tone = new THREE.Color(); garland.frustumCulled = false; root.add(garland); let hung = -1;
  function hang(k) { const n = Math.round(clamp(k * 1.25) * strings.length); if (n === hung) return; hung = n; let i = 0; for (const h of heads) { if (h.k >= n) continue; const s = .025 + part(i, .37) * .005; m.compose(v.set(...h.p), q.setFromAxisAngle(up, i), size.set(s, s * .8, s)); garland.setMatrixAt(i, m); garland.setColorAt(i++, tone.set(h.tone)); } size.set(1, 1, 1); garland.count = i; garland.visible = i > 0; garland.instanceMatrix.needsUpdate = true; if (garland.instanceColor) garland.instanceColor.needsUpdate = true; }

  // Tihar: a row of clay lamps before every door that has set them out, and flowers over it.
  const clay = one([round([[0, 0], [.028, 0], [.046, .02], [.05, .028], [.043, .026], [.02, .012], [0, .012]], '#a4583a', 10)]), steps = new THREE.InstancedMesh(clay, leafy, 120); steps.name = 'door lamps'; steps.count = 0; steps.frustumCulled = false; open.add(steps); const mala = new THREE.InstancedMesh(flower, petal, 330); mala.name = 'door flowers'; mala.count = 0; mala.frustumCulled = false; open.add(mala); let doors = [], known = '';
  function setDoors(k) {
    const lit = world.homes.filter(h => world.t - (k.doors[h.id] ?? -9999) < 600), key = lit.map(h => h.id).join(); if (key === known) return; known = key; doors = []; let n = 0; for (const h of lit) {
      const s = sites[h.place], d = info[h.place]?.doors?.[0], gate = doorOf(h.place), c = cos(s.angle), a = sin(s.angle), dx = gate.x - s.x, dz = gate.z - s.z, lx = dx * c - dz * a, lz = dx * a + dz * c, half = d ? min(2.4, (d.x1 - d.x0) / 2 + .25) : 1.1, mid = d ? (d.x0 + d.x1) / 2 : lx, front = d ? d.z + .62 : lz - .35;
      for (let i = 0; i < 9; i++) { const side = i < 4 ? -1 : 1, e = (i % 4) * .30 + .62, p = toWorld(s, i === 8 ? mid + half + .25 : mid + side * min(half + .9, e + half * .35), front + .10 * (i % 2)); doors.push({ x: p.x, y: walkHeight(p.x, p.z) + .004, z: p.z, seed: part(n * 9 + i), id: h.id }); }
      if (d) { const y = ground(s.x, s.z) + d.F + d.high + .02, w = d.x1 - d.x0, loops = max(1, Math.round(w / 1.6)); for (let l = 0; l < loops; l++) for (const [x, yy, z] of swag([d.x0 + w * l / loops, y, d.z + .22], [d.x0 + w * (l + 1) / loops, y, d.z + .22], .22, 11)) { const i = mala.count = min(329, n++ ? mala.count : 0); const p = toWorld(s, x, z); size.setScalar(.034); m.compose(v.set(p.x, yy, p.z), q.setFromAxisAngle(up, i), size); mala.setMatrixAt(i, m); mala.setColorAt(i, tone.set(i % 2 ? '#e67d10' : '#f0a81c')); mala.count = i + 1; } }
    }
    size.set(1, 1, 1); if (!lit.length) mala.count = 0; steps.count = min(120, doors.length); doors.slice(0, 120).forEach((d, i) => { m.makeTranslation(d.x, d.y, d.z); steps.setMatrixAt(i, m); }); steps.visible = steps.count > 0; mala.visible = mala.count > 0; steps.instanceMatrix.needsUpdate = mala.instanceMatrix.needsUpdate = true; if (mala.instanceColor) mala.instanceColor.needsUpdate = true;
  }

  // Lamps in a cup of leaves, on the river.
  const leaf = one([round([[0, 0], [.05, .004], [.085, .03], [.10, .055], [.094, .052], [.048, .012], [0, .010]], '#4f7038', 9).scale(1.25, 1, .85), round([[0, 0], [.02, 0], [.03, .014], [0, .012]], '#a4583a', 8).translate(.01, .014, 0), ...[[-.055, .02], [.06, .028], [.0, -.045], [-.02, .05]].map(([x, z], i) => paint(flower.clone().scale(.019, .015, .019), ['#e67d10', '#f0a81c', '#c22e24', '#e67d10'][i]).translate(x, .028, z))]), boats = new THREE.InstancedMesh(leaf, leafy, 48); boats.name = 'floating lamps'; boats.count = 0; boats.frustumCulled = false; open.add(boats);
  /** Where lamp `b` is `s` seconds after it was set down: it turns by the steps for a moment, then the current has it. */
  const sail = (b, s) => { const j = part(b.n), z = ghat.z - .9 + 2 * part(b.n, .381) + (.22 + .07 * j) * max(0, s - 5 * (1 - Math.exp(-s / 5))), mid = riverX(z) + riverWidth(z) * (-.35 + .8 * part(b.n, .737)) * .9, near = 1 - Math.exp(-s / 26); return [5.1 - .3 * j + (mid - 5.1) * near + .10 * sin(s * .31 + j * 9), z + .06 * sin(s * .43 + j * 5)]; };

  // Water from the copper pot over the stone. It never stops (dhara.js).
  const dhara = makeDhara(root, light), lip = V();

  let rung = world.mandir.rung, clock = 0, mirrored = false; const asked = new Set(), eye = V();
  return {
    root, events, flames, held, big, pair, eaves, smoke, dhara, /** `{ lip, pours }` while the visitor or a friend empties a vessel into the pot. */ poured: null, garland, boats, sail,
    /** Hide what a reflection does not need. */ mirror(on) { mirrored = on; eaves.visible = garland.visible = !on; if (!on && garland.count === 0) garland.visible = false; },
    /** Somebody pulls a bell: the visitor, or a person the simulation put there. */ ring(which = 'big', strength = 1) { (which === 'big' ? big : pair[which === 'left' ? 0 : 1]).move.pull(strength); },
    get swinging() { return !big.move.still; },
    update(dt, camera, dark) {
      clock += dt; const k = world.mandir, far = eye.copy(camera.position).distanceTo(root.position), wind = world.climate.wind; root.visible = far < (lite ? 62 : 120); eaves.visible = !mirrored && far < (lite ? 30 : 62);
      // Bells: a hand at the rope keeps time with the swing.
      const at = crowd.actors.find(a => a.p.at === 'ghanta' && a.p.pose === 'ring' && a.p.doing && a.base === 'ring'), young = at && at.size < .8; if (at) { if (big.held !== at.p.id) { big.held = at.p.id; big.wait = .35; } if ((big.wait -= dt) < 0) { big.wait = 1.36; big.move.pull(young ? .82 : 1); } at.tug = clamp(big.move.state.left / .2); if (big.end) { ends.lerpVectors(big.neck, big.end, .72).applyMatrix4(root.matrixWorld).applyMatrix4(back.copy(at.root).invert()); (at.grip ??= V()).copy(ends); } } else big.held = null;
      if (k.rung !== rung) { rung = k.rung; if (['visitor', 'friend'].includes(k.last?.by)) this.ring(k.last.bell === 'hand' ? 'big' : k.last.bell); }
      for (const a of crowd.actors) { const p = a.p, here = p.at === 'mandir' && p.doing && !p.moving && p.pose === 'pray'; if (here && !asked.has(p.id)) { asked.add(p.id); if (!p.wheels && a.near < 70) pair[p.n % 2].move.pull(.9); } else if (!here) asked.delete(p.id); }
      if (root.visible) { const sway = wind * .5 * sin(clock * 1.7) * sin(clock * .43), hands = big.guest ? 1 : at?.drawn ? 2 : 0, near = onRope.length ? .5 : .16; onRope.length = 0;
        // Hands take the rope once they have reached it, not on their way up from the hips, and then keep it while the bell swings.
        for (let i = 0; i < hands; i++) { const h = grips[i]; if (big.guest) h.copy(big.guest); else h.fromArray(at.P, HAND[i]).applyMatrix4(at.root); root.worldToLocal(h); const u = clamp((big.neck?.y - h.y) / (big.neck?.y - big.end?.y)); if (!big.end || ends.lerpVectors(big.neck, big.end, u).distanceTo(h) > near) break; onRope.push(h); }
        sampleWind(shared.uTime.value, M.x, M.z, shared.uWind.value, gust); const c = cos(M.angle), s = sin(M.angle); air.x = gust.x * c - gust.z * s; air.z = gust.x * s + gust.z * c; big.step(dt, sway * .15, air, onRope); for (const b of pair) b.step(dt, sway * .9); hang(k.flowers); }
      // Smoke leans with the wind; the lamps light it from below after dark.
      smoke.lean.set(cos(clock * .23 + sin(clock * .17) * .65), sin(clock * .23 + sin(clock * .17) * .65)).multiplyScalar(min(.55, .06 + wind * .42)); smoke.lamp.value = dark * (.25 + k.rack / 30 * .75); const wet = 1 - clamp(world.climate.rain * 1.4); smoke.set(0, far < 45 ? clamp(.10 + k.incense) * (k.woken === world.now.day || k.incense > 0 ? 1 : .2) * wet : 0); smoke.set(1, far < 26 ? k.incense * .6 : 0);
      const pours = this.poured ?? crowd.actors.find(a => a.pours > 0 && a.lip && a.base === 'jal'); dhara.mesh.visible = root.visible && !mirrored && far < (lite ? 18 : 26); dhara.update(dt, { water: k.water, lamp: k.lamp * (.35 + .65 * dark), from: pours ? root.worldToLocal(lip.copy(pours.lip)) : null, pour: pours?.pours ?? 0 });

      // Flames, wherever they are now.
      flames.begin(); flames.night.value = .22 + .78 * dark; if (far < 260) {
        for (let i = 0; i < k.rack; i++) { const n = (i * 7) % 30, [x, y, z] = RACK_PLACES[n]; out(x, y, z + .03, v); flames.put(v.x, v.y, v.z, .042, part(n), 1, .8); } if (k.lamp > .04) { for (const p of [PLACES.lamp, PLACES.lamp2]) { out(...p, v); flames.put(v.x, v.y, v.z, .06 + .015 * k.lamp, part(p[0] * 7 + 9), .5 + .5 * k.lamp, .15); } if (dark > .15) HANGING.forEach(([x, y, z], i) => { out(x, y, z, v); flames.put(v.x, v.y, v.z, .05, .3 + i * .41, dark, .5); }); }
        if (k.incense > .05) { out(...PLACES.censer, v); flames.put(v.x, v.y - .10, v.z, .03, .77, k.incense * .5, .6); }
      }
      for (const a of crowd.actors) if (a.fire?.length && a.lit === crowd.clock) a.fire.forEach((f, i) => flames.put(f.x, f.y, f.z, a.fire.length > 1 ? .05 : .04, part(i + a.row), 1, .6));
      held.forEach((f, i) => flames.put(f.x, f.y, f.z, .045, part(i + 71), 1, .6)); setDoors(k); for (const d of doors) flames.put(d.x, d.y + .026, d.z, .045, d.seed, .35 + .65 * max(dark, .3), .7);
      let n = 0; for (const b of k.afloat) { const minutes = world.t - b.t, s = minutes * 2, stay = 105 + 50 * part(b.n, .27); if (n >= 48 || minutes < 0 || minutes > 158) continue; const [x, z] = sail(b, s), y = waterBy(0, 0).level(x, z) - .012 + .008 * sin(clock * 1.9 + b.n), low = minutes > 150 ? (minutes - 150) * .008 : 0; q.setFromAxisAngle(up, b.n + s * .05); m.compose(v.set(x, y - low, z), q, size.set(1, 1, 1)); boats.setMatrixAt(n++, m); if (minutes < stay) flames.put(x, y + .032, z, .046, part(b.n, .53), smooth(0, .3, s) * (1 - smooth(stay - 4, stay, minutes)), .7); }
      boats.count = n; boats.visible = n > 0; if (n) boats.instanceMatrix.needsUpdate = true; flames.end();
    },
  };
}
