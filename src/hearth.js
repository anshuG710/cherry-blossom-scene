// The open fire by the river: a ring of stones around ash, embers and a lay of split logs, two log seats, and wood for more.
// combustion.js knows what the wood is doing, gas.js what the hot gas above it does; here both get their looks, and here the
// fire's light, smoke, sparks and heat for the cook are read off them. Nothing flickers unless the gas really does.
import * as THREE from 'three';
import { ground } from './landscape.js';
import { hearth, byHearth } from './places.js';
import { logs as seats } from './navigation.js';
import { build } from './performance.js';
import { shared, extend, hashGLSL } from './shared.js';
import { scan } from './materials.js';
import { turned, kit, buildingMaterials, between } from './joinery.js';
import { makeGas } from './gas.js';
import { makeCombustion, FIREWOOD, onLog } from './combustion.js';
import { makeFlameVolume, glowGLSL } from './flames.js';
import { makePlume } from './plume.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), { smoothstep: rise, lerp } = THREE.MathUtils, STEP = 1 / 30;
const pole = (a, b, r, tone, sides = 9) => { const way = V(...b).sub(V(...a)), l = way.length(); return turned([[0, 0], [r * .93, 0], [r, .012], [r * .97, l * .5], [r, l - .012], [r * .93, l], [0, l]], sides, tone).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, way.normalize())).translate(...a); };
/** A river stone: a ball, knocked about. */
function stone(w, h, d, seed, fine = 1) {
  const g = new THREE.SphereGeometry(1, build.lite ? 10 : 18 * fine | 0, build.lite ? 7 : 12 * fine | 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .13 * Math.sin(x * 2.9 + seed) * Math.cos(z * 2.3 + seed * 2) + .08 * Math.sin(y * 4.1 + x * 3 + seed * 3) + .03 * Math.sin(x * 9 + z * 7 + seed * 5); p.setXYZ(i, x * k * w, y * k * h, z * k * d); }
  g.computeVertexNormals(); return g;
}
/** One piece of firewood as strips along its length: bark all round, or a split face where the axe went through. */
function firewood({ a, b, r, split }, index, seed) {
  const A = V(...a), way = V(...b).sub(A), long = way.length(), Z = way.clone().normalize(), X = V().crossVectors(UP, Z).normalize(), Y = V().crossVectors(Z, X), rows = build.lite ? 7 : 14, round = build.lite ? 9 : 18, cut = .30, open = split ? Math.acos(cut) : 0;
  const position = [], normal = [], uv = [], spine = [], grain = [], order = [], p = V(), n = V(), wobble = (q, t) => 1 + .045 * Math.sin(q * 3 + seed + t * 4) + .035 * Math.sin(q * 5 - seed * 2 + t * 9) + .03 * Math.sin(t * 13 + seed);
  const put = (x, y, t, nx, ny, nz, u, v, kind) => { p.copy(A).addScaledVector(way, t); spine.push(p.x, p.y, p.z, t); p.addScaledVector(X, x).addScaledVector(Y, y); position.push(p.x, p.y, p.z); n.set(0, 0, 0).addScaledVector(X, nx).addScaledVector(Y, ny).addScaledVector(Z, nz).normalize(); normal.push(n.x, n.y, n.z); uv.push(u, v); grain.push(index, kind); return position.length / 3 - 1; };
  const turn = seed * 1.3, rim = (q, t) => { const k = r * wobble(q, t), s = Math.sin(q + turn), c = Math.cos(q + turn); return [c * k, s * k, c, s]; }, strip = (count, at) => { const first = position.length / 3; for (let j = 0; j <= rows; j++) for (let i = 0; i <= count; i++) at(i / count, j / rows); for (let j = 0; j < rows; j++) for (let i = 0; i < count; i++) { const o = first + j * (count + 1) + i, u = o + count + 1; order.push(o, o + 1, u, o + 1, u + 1, u); } };
  strip(round, (s, t) => { const q = open + s * (6.2832 - 2 * open), [x, y, c, d] = rim(q, t); put(x, y, t, c, d, 0, q * r, t * long, 0); });
  if (split) strip(build.lite ? 2 : 5, (s, t) => { const [x0, y0] = rim(6.2832 - open, t), [x1, y1] = rim(open, t), rough = r * .05 * Math.sin(t * 23 + s * 9 + seed) * Math.sin(s * 3.14); const c = Math.cos(turn), d = Math.sin(turn); put(lerp(x0, x1, s) + c * rough, lerp(y0, y1, s) + d * rough, t, c, d, 0, s * r * 2, t * long, 1); });
  for (const end of [0, 1]) { const first = put(0, 0, end, 0, 0, end ? 1 : -1, 0, 0, 2); for (let i = 0; i <= round; i++) { const q = open + i / round * (6.2832 - 2 * open), [x, y] = rim(q, end); put(x * .985, y * .985, end, 0, 0, end ? 1 : -1, x, y, 2); } for (let i = 0; i <= round; i++) { const o = first + 1 + i, u = first + 1 + (i + 1) % (round + 1); end ? order.push(first, o, u) : order.push(first, u, o); } }
  const g = new THREE.BufferGeometry(), set = (name, data, size) => g.setAttribute(name, new THREE.Float32BufferAttribute(data, size)); set('position', position, 3); set('normal', normal, 3); set('uv', uv, 2); set('spine', spine, 4); set('grain', grain, 2); g.setIndex(order); return g;
}
const merge = parts => { const names = Object.keys(parts[0].attributes), g = new THREE.BufferGeometry(), index = []; let base = 0; for (const name of names) { const size = parts[0].attributes[name].itemSize; g.setAttribute(name, new THREE.Float32BufferAttribute(parts.flatMap(q => [...q.attributes[name].array]), size)); } for (const q of parts) { const n = q.attributes.position.count; for (const i of q.index ? q.index.array : Array.from({ length: n }, (_, i) => i)) index.push(i + base); base += n; } g.setIndex(index); return g; };

// Charcoal breaks into blocks across and along the grain, as on a burnt beam; between them one looks into the glow.
const charGLSL = `${glowGLSL}
vec2 cellsAt(vec2 q){vec2 i=floor(q),f=fract(q);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),d=abs(g+.5+(hash22(i+g)-.5)*.62-f);float l=max(d.x,d.y)*.6+length(d)*.4;if(l<a){b=a;a=l;}else b=min(b,l);}return vec2(a,b-a);}
vec3 bumped(vec3 n,vec3 at,float h,float much){vec3 x=dFdx(at),y=dFdy(at),a=cross(y,n),b=cross(n,x);float d=dot(x,a);vec3 g=sign(d)*(dFdx(h)*a+dFdy(h)*b);return normalize(abs(d)*n-much*g);}`;

export function makeHearth(scene) {
  const base = ground(hearth.x, hearth.z), k = kit(), low = (left, front) => { const p = byHearth(left, front); return { ...p, y: ground(p.x, p.z) }; }, n = 12, floor = (x, z) => ground(x, z), dry = { value: 0 }, wet = { value: 0 }, stain = { value: .35 }, coalHeat = { value: 0 }, coals = { value: 0 }, breath = { value: 0 };
  // Somewhere to sit: two logs, each on a pair of flat stones.
  for (const { at: [left, front], along } of seats) {
    const c = Math.cos(along), s = Math.sin(along), a = low(left + c * .72, front - s * .72), b = low(left - c * .72, front + s * .72), r = .155;
    k.add('wood', pole([a.x, a.y + r + .07, a.z], [b.x, b.y + r + .07, b.z], r, 1.5, build.lite ? 11 : 18));
    for (const t of [.2, .8]) { const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; k.add('stone', stone(.17, .07, .17, t * 9), x, ground(x, z) + .03, z); }
  }
  // Split wood, ready to hand.
  const pile = low(-1.05, -.95); for (let i = 0; i < 7; i++) { const row = i < 4 ? 0 : 1, x = pile.x + (row ? i - 5 : i - 1.5) * .105, y = pile.y + .05 + row * .088; k.add('wood', pole([x, y, pile.z - .24], [x + between(-.02, .02), y, pile.z + .24], .049, between(1.2, 2.1), 5)); }
  k.build(scene, buildingMaterials());
  const fire = new THREE.Group(); fire.position.set(hearth.x, base, hearth.z); fire.name = 'fire'; scene.add(fire);
  const add = (name, g, material) => { const m = new THREE.Mesh(g, material); m.name = name; m.receiveShadow = true; m.castShadow = !build.lite; fire.add(m); return m; };

  // ── The ring ── soot on the side towards the fire, more with every fire; near it wet stones dry first.
  const ring = kit(); for (let i = 0; i < n; i++) {
    const a = i / n * 6.283 + between(-.07, .07), r = between(.50, .54), x = Math.cos(a) * r, z = Math.sin(a) * r, g = stone(between(.115, .150), between(.085, .115), between(.095, .125), i * 1.7).rotateY(-a + Math.PI / 2), p = g.attributes.position, tone = [];
    for (let v = 0; v < p.count; v++) { const inward = -(p.getX(v) * Math.cos(a) + p.getZ(v) * Math.sin(a)) / .12, t = between(.98, 1.02) * (.72 + .3 * ((i * .618) % 1)); tone.push(t, t, rise(inward, -.1, .9)); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(tone, 3)); ring.add('stone', g, x, ground(hearth.x + x, hearth.z + z) - base + .045, z);
  }
  const rock = scan('masonry', { color: new THREE.Color(1.25, 1.5, 1.7), size: 1.3, normal: 1.3, vertexColors: true }); extend(rock, 'hearthstone', { uWetHere: wet, uDry: dry, uStain: stain }, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vSoot;varying vec3 vRock;').replace('#include <color_vertex>', '#include <color_vertex>\nvSoot=vColor.b;vRock=position;vColor.b=vColor.r;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vSoot;varying vec3 vRock;uniform float uWetHere,uDry,uStain;${hashGLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nfloat blot=vnoise(vRock.xz*23.+vRock.y*vec2(19.,-17.)),soot=smoothstep(.10,.85,vSoot+(blot-.5)*.6)*uStain,damp=uWetHere*(1.-uDry*smoothstep(-.2,.7,vSoot+.3+(blot-.5)*.5));
        diffuseColor.rgb*=mix(vec3(1.),vec3(.085,.075,.068),soot);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.17,.15),soot*smoothstep(.62,.85,blot)*.35);diffuseColor.rgb*=1.-.45*damp;`)
      .replace('#include <lights_physical_fragment>', 'roughnessFactor=mix(roughnessFactor,.22,damp*.8);\n#include <lights_physical_fragment>');
  }); add('hearth stones', ring.merge().stone, rock);

  // ── The logs ── what combustion.js says about each reaches the shader as (mass, char, heat, damp).
  const state = makeCombustion(), uLog = { value: state.logs.map(() => new THREE.Vector4(1, 0, 0, .1)) }, uFoot = { value: FIREWOOD.map(l => new THREE.Vector4(...l.a, l.r)) }, lift = { value: FIREWOOD.map(() => 0) }, falling = FIREWOOD.map(() => 0);
  const wood = scan('bark', { color: '#b89f8c', roughness: 1.05, normal: 1.7, size: .42 }); extend(wood, 'firewood', { uLog, uFoot, uLift: lift, uBreath: breath, uTime: shared.uTime }, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 spine;attribute vec2 grain;uniform vec4 uLog[${FIREWOOD.length}],uFoot[${FIREWOOD.length}];uniform float uLift[${FIREWOOD.length}];varying vec4 vLog;varying vec4 vGrain;varying vec3 vSpot;`)
      .replace('#include <begin_vertex>', `int which=int(grain.x+.5);vLog=uLog[which];vec4 foot=uFoot[which];vec3 core=foot.xyz+(spine.xyz-foot.xyz)*(.42+.58*smoothstep(0.,.85,vLog.x));core.y=max(foot.w*.4,core.y*(.30+.70*smoothstep(.10,.60,vLog.x)));
        vec3 out3=position-spine.xyz;float worn=vLog.y*smoothstep(.25,.9,spine.w)*(.10+.10*sin(uv.x*70.+grain.x*3.)*sin(uv.y*55.));vec3 transformed=vLog.x>.001?core+out3*mix(.34,1.,sqrt(vLog.x))*(1.-worn)+vec3(0.,uLift[which],0.):vec3(0.,-.4,0.);vGrain=vec4(uv,spine.w,grain.y);vSpot=transformed;`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vLog,vGrain;varying vec3 vSpot;uniform float uBreath,uTime;float burnt=0.,deep=0.,ember=0.,relief=0.,ashen=0.;${hashGLSL}${charGLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {vec2 g=vGrain.xy;float n1=vnoise(g*38.+vLog.w*7.),n2=vnoise(g*vec2(150.,26.)),n3=vnoise(g*90.+3.);
        // Split faces show pale wood with its fibres, sawn ends the rings.
        if(vGrain.w>.5){float ringy=vGrain.w>1.5?.5+.5*sin(length(g)*620.+n1*5.):n2;diffuseColor.rgb=mix(vec3(.30,.165,.075),vec3(.52,.345,.185),ringy)*(.75+.4*n1);}
        diffuseColor.rgb*=1.-.45*smoothstep(.15,.5,vLog.w);
        // Fire comes from the hot end: scorched brown first, then black and cracked.
        float front=vLog.y*2.3+(vGrain.z-.60)*1.15*smoothstep(0.,.05,vLog.y)+(n1-.5)*.42+(n3-.5)*.12;burnt=smoothstep(.02,.26,front)*smoothstep(.004,.05,vLog.y);float scorch=smoothstep(-.32,.10,front)*smoothstep(.002,.04,vLog.y);
        vec2 q=g*vec2(58.,37.)+(vec2(n1,n3)-.5)*vec2(1.5,1.1)+vLog.w;vec2 c=cellsAt(q);float split3=smoothstep(.34,.66,vnoise(g*vec2(21.,17.)+9.));deep=(1.-smoothstep(.0,.05+.13*split3,c.y))*burnt*(.25+.75*split3);relief=burnt*smoothstep(.0,.24,c.y)*.0042+n3*.0012+n2*.0006*(1.-burnt);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.30,.19,.12),scorch);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.016,.015)*(.7+.9*n3),burnt);
        // White ash settles where charcoal has glowed for long and falls off the edges.
        float up3=normalize(vNormal).y*.5+.5;ashen=burnt*smoothstep(.35,.95,vLog.y)*smoothstep(.40,.75,n1*.6+n3*.4+vLog.y*.12)*(1.-deep)*(.35+.65*vGrain.z);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.385,.37)*(.7+.5*n3),ashen*.72);
        ember=vLog.z*burnt*smoothstep(.10,.80,vGrain.z*.75+vLog.y*.45);}`)
      .replace('#include <lights_physical_fragment>', 'roughnessFactor=mix(roughnessFactor,.72,burnt);normal=bumped(normal,-vViewPosition,relief,.7);\n#include <lights_physical_fragment>')
      .replace('#include <emissivemap_fragment>', `{vec2 g=vGrain.xy;float n=vnoise(g*vec2(24.,15.)+vec2(uTime*.05,0.)),pulse=.80+.35*uBreath*vnoise(g*9.+uTime*vec2(.35,.8));float hot=ember*(.55+.75*n)*(.6+.4*pulse),under=.62+.38*smoothstep(.5,-.6,normalize(vNormal).y),open=deep*(.35+.65*n)+smoothstep(.55,1.05,hot+(vnoise(g*61.)-.5)*.5)*.42*burnt*(1.-ashen*.75);
        totalEmissiveRadiance+=glowAt(700.+760.*hot,.55)*7.5*open*under*smoothstep(.12,.45,ember);}`);
  }); add('firewood', merge(FIREWOOD.map((l, i) => firewood(l, i, i * 2.4 + .7))), wood).frustumCulled = false;

  // ── Ash and embers ── a grey bed with lumps of charcoal in it; how many depends on what has burnt.
  const lumps = [], count = build.lite ? 44 : 104, bedR = .43; for (let i = 0; i < count; i++) { const a = i * 2.39996, r = .29 * Math.sqrt((i + .5) / count), s = between(.010, .027) * (1.25 - r * 1.6), g = new THREE.IcosahedronGeometry(1, build.lite ? 0 : 1), p = g.attributes.position, seed = i * 1.37, x = Math.cos(a) * r, z = Math.sin(a) * r, spine = [], grain = []; for (let v = 0; v < p.count; v++) { const X = p.getX(v), Y = p.getY(v), Z = p.getZ(v), w = 1 + .22 * Math.sin(X * 3 + seed) * Math.cos(Z * 4 + seed * 2) + .12 * Math.sin(Y * 6 + seed); p.setXYZ(v, X * w * s * 1.15 + x, Y * w * s * .8 + .050 - r * .07 + (i % 3) * .008, Z * w * s + z); spine.push(x, .030, z, (i * .618) % 1); grain.push(seed, 1); } g.computeVertexNormals(); g.deleteAttribute('uv'); g.setAttribute('spine', new THREE.Float32BufferAttribute(spine, 4)); g.setAttribute('grain', new THREE.Float32BufferAttribute(grain, 2)); lumps.push(g); }
  { const sides = build.lite ? 22 : 40, rows = build.lite ? 6 : 12, position = [], index = [], spine = [], grain = []; for (let j = 0; j <= rows; j++) for (let i = 0; i <= sides; i++) { const r = bedR * j / rows, a = i / sides * 6.2832, x = Math.cos(a) * r, z = Math.sin(a) * r; position.push(x, .052 * (1 - (r / bedR) ** 2) + .006 * Math.sin(x * 31 + 1) * Math.cos(z * 27) + (j === rows ? -.05 : 0), z); spine.push(x, 0, z, 0); grain.push(0, 0); } for (let j = 0; j < rows; j++) for (let i = 0; i < sides; i++) { const o = j * (sides + 1) + i, u = o + sides + 1; index.push(o, o + 1, u, o + 1, u + 1, u); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setIndex(index); g.computeVertexNormals(); g.setAttribute('spine', new THREE.Float32BufferAttribute(spine, 4)); g.setAttribute('grain', new THREE.Float32BufferAttribute(grain, 2)); lumps.push(g); }
  const bed = extend(new THREE.MeshStandardMaterial({ roughness: 1 }), 'embers', { uHeat: coalHeat, uCoals: coals, uBreath: breath, uWetHere: wet, uDry: dry, uTime: shared.uTime }, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 spine;attribute vec2 grain;uniform float uCoals;varying vec4 vBed;varying vec3 vSpot;')
      .replace('#include <begin_vertex>', 'float there=grain.y>.5?smoothstep(spine.w*.8-.02,spine.w*.8+.14,uCoals*1.1+.12):1.;vec3 transformed=spine.xyz+(position-spine.xyz)*there;vBed=vec4(grain,spine.w,length(spine.xz));vSpot=position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vBed;varying vec3 vSpot;uniform float uHeat,uCoals,uBreath,uTime,uWetHere,uDry;float bn=0.,bm=0.;${hashGLSL}${charGLSL}`)
      .replace('#include <color_fragment>', `vec2 q=vSpot.xz*31.+vSpot.y*vec2(23.,-29.)+vBed.x;bn=vnoise(q);bm=vnoise(q*3.3+5.);float lump=vBed.y,r=length(vSpot.xz);
        float fine=vnoise(vSpot.xz*210.);vec3 grey=mix(vec3(.040,.036,.033),vec3(.235,.226,.215),smoothstep(.30,.86,bn*.40+bm*.30+fine*.30))*mix(.55,1.,smoothstep(.05,.30,r))*mix(1.,.45,smoothstep(.34,.43,r+(bn-.5)*.08)),black=vec3(.017,.015,.014)*(.7+.8*bm);float dusted=smoothstep(.42,.72,bm*.5+bn*.3+normalize(vNormal).y*.0+vBed.z*.25);
        diffuseColor.rgb=mix(grey,mix(black,vec3(.15,.145,.14),dusted*.40),lump)*(1.-.5*uWetHere*(1.-uDry));`)
      .replace('#include <lights_physical_fragment>', 'normal=bumped(normal,-vViewPosition,bn*.004+bm*.0012,1.);\n#include <lights_physical_fragment>')
      .replace('#include <emissivemap_fragment>', `{float r=length(vSpot.xz),core=uHeat*smoothstep(.40,.06,r+(bn-.5)*.10),pulse=.72+uBreath*.55*vnoise(vSpot.xz*7.+uTime*vec2(.30,.45)+vBed.x);
        // Lumps glow through their crust; the ash between them only where it is deep and undisturbed.
        float open=vBed.y>.5?smoothstep(.30,.72,bn*.7+bm*.3+.22*core*pulse):smoothstep(.62,.90,bn*.55+bm*.45+.10*core)*.45;totalEmissiveRadiance+=glowAt(740.+720.*core*pulse+60.*bm,.55)*8.*open*smoothstep(.06,.35,core);}`);
  }); add('embers', merge(lumps), bed).castShadow = false;

  // ── The scorched ground ── soot and trodden ash around the ring, thin at the edges.
  { const sides = build.lite ? 28 : 48, rows = 5, position = [], index = []; for (let j = 0; j <= rows; j++) for (let i = 0; i <= sides; i++) { const r = .36 + 1.0 * j / rows, a = i / sides * 6.2832, x = Math.cos(a) * r, z = Math.sin(a) * r; position.push(x, ground(hearth.x + x, hearth.z + z) - base + .010, z); } for (let j = 0; j < rows; j++) for (let i = 0; i < sides; i++) { const o = j * (sides + 1) + i, u = o + sides + 1; index.push(o, o + 1, u, o + 1, u + 1, u); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setIndex(index); g.computeVertexNormals();
    const scorched = extend(new THREE.MeshStandardMaterial({ roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'scorched', { uStain: stain }, shader => {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPlace2;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlace2=position.xz;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vPlace2;uniform float uStain;${hashGLSL}`).replace('#include <color_fragment>', `float r=length(vPlace2),a1=vnoise(vPlace2*5.+2.),a2=vnoise(vPlace2*34.),a3=vnoise(vPlace2*110.);float dark=smoothstep(1.30,.50,r+(a1-.5)*.6)*(.45+.55*a2),flake=smoothstep(.63,.74,a3*.6+a2*.4)*smoothstep(1.35,.55,r+(a1-.5)*.4);
        diffuseColor=vec4(mix(vec3(.020,.017,.015),vec3(.36,.35,.335),flake),clamp((dark*.80+flake*.75)*uStain,0.,.92));`);
    }); const m = add('scorched ground', g, scorched); m.castShadow = false; m.renderOrder = 1; m.layers.set(2); }

  // ── The air above ──
  const nx = build.lite ? 18 : 26, gas = makeGas({ nx, ny: build.lite ? 31 : 44, nz: nx, h: 1.12 / nx }), middle = [hearth.x, base + .03, hearth.z], flames = makeFlameVolume(scene, gas, middle), plume = makePlume(scene, gas, middle, floor), spot = [0, 0, 0], jets = [], ports = FIREWOOD.map(() => ({ mass: -1, cells: [] }));
  const refit = (i, mass) => { const l = FIREWOOD[i]; ports[i] = { mass, cells: [.22, .42, .62, .80, .97].map(t => { onLog(l, mass, t, spot); return { t, cells: gas.port(spot[0], spot[1] + l.r * .7, spot[2]) }; }) }; }, twigs = [[.05, .02], [-.06, .04], [.0, -.07]].map(([x, z]) => gas.port(x, .06, z)), bedPort = [[.10, .06], [-.09, .10], [.02, -.13]].map(([x, z]) => gas.port(x, .05, z));
  let due = 0, cost = 0, clock = 0, glow = 0, level = 0, far = 5, windX = 0, windZ = 0; const listeners = [], heatAt = {}, light = { x: 0, y: .3, z: 0 }, eye = V();
  /** One moment of the fire. */
  function moment(dt, rain) {
    clock += dt; const air = Math.hypot(windX, windZ); state.step(dt, { rain, air });
    for (const pop of state.pops) { if (pop.log >= 0) onLog(FIREWOOD[pop.log], state.logs[pop.log].mass, pop.t, spot); else { const a = pop.t * 6.283; spot[0] = Math.cos(a) * .12; spot[1] = .05; spot[2] = Math.sin(a) * .12; } plume.burst(...spot, pop.strength); if (pop.log >= 0) jets.push({ port: gas.port(spot[0], spot[1] + .03, spot[2]), left: .18 + .25 * pop.strength, x: Math.random() - .5, z: Math.random() - .5, s: pop.strength }); for (const f of listeners) f(pop.strength, spot); }
    state.logs.forEach((log, i) => {
      if (Math.abs(ports[i].mass - log.mass) > .04) refit(i, log.mass); if (log.gas < .02) return;
      // Gas comes in breaths: through the bark here, out of a crack there.
      const breathe = clock * (2.1 + i * .37); for (const { t, cells } of ports[i].cells) { const puff = .62 + .38 * Math.sin(breathe + t * 5 + i * 2.1) + .25 * Math.sin(breathe * 2.7 + t * 11 + i); gas.release(cells, Math.max(0, log.gas * (.31 - .02 * t) * puff * (1 - .35 * rain)), dt, .52); }
    });
    for (const [i, cells] of twigs.entries()) if (state.twigs > .02) gas.release(cells, state.twigs * (.55 + .25 * Math.sin(clock * 7 + i * 2)), dt, .55); if (state.coalHeat > .15) for (const cells of bedPort) gas.release(cells, .10 * state.coalHeat, dt, .40 * state.coalHeat);
    for (let i = jets.length - 1; i >= 0; i--) { const j = jets[i]; gas.release(j.port, .9 * j.s + .3, dt, .6, j.x * .9, .5, j.z * .9); if ((j.left -= dt) < 0) jets.splice(i, 1); }
    gas.step(dt, windX * .62, windZ * .62);
  }
  return {
    base, state, gas, get level() { return level; }, get burning() { return state.burning; }, light: () => state.light(), tend: () => state.tend(), onPop(f) { listeners.push(f); }, wisp: plume.wisp,
    feed() { const i = state.feed(); lift.value[i] = .34; falling[i] = 0; return i; },
    /** Radiant heat (about 1 beside a lively fire) on a surface at a place that faces `n`; and `touch`, how hot the gas is right there. */
    heatOn(p, nx0, ny0, nz0) {
      const dx = hearth.x + light.x - p.x, dy = middle[1] + light.y - p.y, dz = hearth.z + light.z - p.z, r2 = dx * dx + dy * dy + dz * dz, r = Math.sqrt(r2), facing = Math.max(0, (dx * nx0 + dy * ny0 + dz * nz0) / r * .85 + .15);
      const bx = hearth.x - p.x, by = middle[1] - p.y, bz = hearth.z - p.z, b2 = bx * bx + by * by + bz * bz, below = Math.max(0, (bx * nx0 + by * ny0 + bz * nz0) / Math.sqrt(b2) * .85 + .15), touch = gas.sample(p.x - middle[0], p.y - middle[1], p.z - middle[2], heatAt)?.heat ?? 0;
      return facing * glow * .135 / (.05 + r2) + below * state.coalHeat * .040 / (.05 + b2) + touch * .30;
    },
    /** `day` is how bright the sky is, 0 to 1; `wind` metres a second; `camera` whoever looks. */
    update(dt, { rain = 0, wetness = 0, day = 1, ambient, sunlight, wind, camera }) {
      const lively = state.burning || state.coalHeat > .01 || gas.state.power > .001; far = eye.set(hearth.x, base + .4, hearth.z).distanceTo(camera.position); const u = 1 - Math.exp(-dt * 2.2); windX += (wind.x - windX) * u; windZ += (wind.z - windZ) * u;
      // From across the valley a slower clock does. A very slow device skips moments rather than fall behind.
      const step = STEP * (far > 45 ? 3 : far > 18 ? 2 : cost > 5 ? 1.5 : 1); if (lively) { due = Math.min(due + dt, step * 2.5); let fresh = false; while (due >= step) { due -= step; const start = performance.now(); moment(Math.min(step, .05), rain); cost += (performance.now() - start - cost) * .05; fresh = true; } if (fresh && far < 160) flames.refresh(); }
      // A log that has just been laid on drops into place and stirs up the embers.
      for (let i = 0; i < falling.length; i++) if (lift.value[i] > 0) { falling[i] += 9.8 * dt; lift.value[i] -= falling[i] * dt; if (lift.value[i] <= 0) { lift.value[i] = 0; onLog(FIREWOOD[i], 1, .6, spot); plume.burst(...spot, .8); for (const f of listeners) f(.7, spot); } }
      state.logs.forEach((log, i) => uLog.value[i].set(log.mass, log.char, log.heat, log.wet)); coalHeat.value = state.coalHeat; coals.value = state.coals; stain.value = state.stain; wet.value = wetness; dry.value = state.stones; breath.value += (Math.min(1, .35 + .5 * Math.hypot(windX, windZ)) - breath.value) * Math.min(1, dt * 3);
      const seen = gas.state.power / .20; glow += (Math.min(2.2, seen) - glow) * Math.min(1, dt * 22); level += (Math.min(1, glow) - level) * Math.min(1, dt * 1.6); if (glow < .002) glow = 0; flames.uniforms.bright.value = build.lite ? lerp(1.35, 2.0, day) : lerp(1.9, 3.0, day); flames.update(Math.min(due, STEP), far, cost > 5 ? .75 : 1);
      // The light sits where the flames shine most; with the flames gone the embers still give a little, from low down.
      const m = .35 + .65 * Math.min(1, glow * 2), e = Math.min(1, dt * 14); light.x += (gas.state.x * m - light.x) * e; light.z += (gas.state.z * m - light.z) * e; light.y += (lerp(.10, Math.max(.22, gas.state.y * .8 + .05), Math.min(1, glow * 3)) - light.y) * e;
      shared.uFire.value.set(hearth.x + light.x, middle[1] + light.y, hearth.z + light.z, glow * lerp(.74, .92, day) + state.coalHeat * .10); shared.uRing.value.set(hearth.x, base, hearth.z, .52);
      plume.update(dt, { fire: { level: glow, smoke: state.smoke, steam: state.steam, white: Math.min(1, .15 + 1.4 * state.smoke) }, wind: { x: windX, z: windZ }, ambient, sunlight, camera, clouds: 1 });
    },
  };
}
