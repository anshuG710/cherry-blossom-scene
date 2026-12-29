// The weir, its falls, and the stonework that takes water from the river to the turbine. The still parts go into the
// village's own piles; what moves is driven by the numbers in plant.js: how much spills, how far the gate stands open,
// how many leaves lie against the racks, how fast the shaft turns and where the needles on the panel point.
import * as THREE from 'three';
import { box, pipe, round, strand, timber, slab, turned, sweep, between, paint, raise } from './build.js';
import { sites, toWorld, weir, waterworks } from './plan.js';
import { ground, riverX, riverWidth, flood } from '../landscape.js';
import { stillWater } from './fields.js';
import { shared, extend, hazeFor, hazeGLSL, hashGLSL } from '../shared.js';
import { build } from '../performance.js';
import { clamp, smooth } from './random.js';

const PI = Math.PI, H2 = PI / 2, west = z => riverX(z) - riverWidth(z), east = z => riverX(z) + riverWidth(z);
/** The face of the weir from the crest down: distance downstream and height, a round shoulder and then a long slope. */
const FACE = [[-.9, 2.40], [-.45, 2.64], [0, weir.sill], [.35, 2.66], [.75, 2.42], [1.2, 2.02], [1.7, 1.50], [2.2, .96], [2.65, .46], [3.0, .10]];
const faceAt = t => { const k = clamp(t) * (FACE.length - 1), i = Math.min(FACE.length - 2, Math.floor(k)), f = k - i; return [FACE[i][0] + (FACE[i + 1][0] - FACE[i][0]) * f, FACE[i][1] + (FACE[i + 1][1] - FACE[i][1]) * f]; };
/** Where the fish pass climbs beside the east bank: nine pools, each a trout's leap above the last. */
const PASS = { w: 1.25, from: -51.9, step: .92, pools: 9 };

/** Everything that stands still. `add(material, geometry)` puts it in the village's piles. */
export function buildWaterworks(add) {
  const wall = (points, w, h, tone = 1) => add('stone', sweep([[-w / 2, -h], [w / 2, -h], [w / 2, 0], [-w / 2, 0]], points, { tone })), cap = (points, w = .5) => add('stone', sweep([[-w / 2, 0], [w / 2, 0], [w / 2, .1], [-w / 2, .1]], points, { tone: 1.25 }));
  const both = (points, w, h) => { wall(points, w, h); cap(points, w + .1); };
  // ── The weir: a rounded body of fitted stone right across the river ──
  { const z = weir.z, l = west(z) - .7, r = east(z) + .7; add('stone', sweep([[-.9, -1.2], [3.2, -1.2], [3.0, .06], ...FACE.slice(1, -1).reverse().map(([a, b]) => [a, b - .04]), [-.9, 2.34]], [[l, 0, z], [(l + r) / 2, 0, z], [r, 0, z]], { tone: .82 })); }
  // Its shoulders on either bank, stepping down with the river; the west one leaves a mouth for the intake.
  const I = waterworks.intake, mouth = [I.z - I.w / 2, I.z + I.w / 2];
  for (const [side, runs] of [[west, [[-56.2, mouth[0], 3.24, 3.24], [mouth[1], -51.2, 3.24, 3.24], [-51.2, -48.9, 3.24, 2.3], [-48.9, -46.2, 1.8, .95]]], [east, [[-56.2, -51.2, 3.24, 3.24], [-51.2, -48.9, 3.24, 2.5], [-48.9, -45.2, 1.9, .9]]]]) for (const [a, b, ya, yb] of runs) both([0, .5, 1].map(t => { const z = a + (b - a) * t; return [side(z) + (side === west ? -.18 : .18), ya + (yb - ya) * t, z]; }), .5, 3.6);
  // ── The fish pass ──
  { const e = z => east(z) - .15, y = i => 2.62 - i * .3; const line = Array.from({ length: PASS.pools + 1 }, (_, i) => { const z = PASS.from + i * PASS.step; return [e(z) - PASS.w, y(i) + .3, z]; }); add('stone', sweep([[-.13, -3], [.13, -3], [.13, 0], [-.13, 0]], line, { tone: 1.05 })); for (let i = 0; i < PASS.pools; i++) { const z = PASS.from + i * PASS.step; add('stone', slab(PASS.w, 2.4, .16, 1).translate(e(z) - PASS.w / 2, y(i) + .02 - 1.2, z)); add('stone', slab(PASS.w, .5, PASS.step, .7).translate(e(z) - PASS.w / 2, y(i) - .62, z + PASS.step / 2)); } }
  // ── Intake: piers, a coarse rack leaning into the current, the gate's frame ──
  { const x0 = west(I.z) + .1, x1 = I.x - I.d / 2 - .1; for (const z of mouth) both([[x1, 3.12, z + (z < I.z ? -.13 : .13)], [x0 + .12, 3.12, z + (z < I.z ? -.13 : .13)]], .26, 2.4); for (let i = 0; i < 9; i++) { const z = mouth[0] + .08 + i * (I.w - .16) / 8; add('metal', strand([[x0 + .42, 1.5, z], [x0 - .06, 3.2, z]], .022, '#3a3f40', 5)); } for (const [dx, y] of [[.0, 3.14], [.26, 2.3]]) add('metal', box(.05, .05, I.w, '#33383a').translate(x0 + dx, y, I.z)); add('pale', timber(.42, .05, I.w + .7).translate(x0 - .42, 3.24, I.z));
    const g = I.x - .35; for (const z of mouth) add('wood', timber(.16, 2.6, .16).translate(g, 3.3, z + (z < I.z ? -.05 : .05))); add('wood', timber(.2, .18, I.w + .5).translate(g, 4.62, I.z)); }
  // ── Settling basin: long and still, so the sand sinks before the canal ──
  const tank = ({ x, z, w, d }, top, deep) => { for (const s of [-1, 1]) { both([[x + s * (w / 2 + .13), top, z - d / 2 - .26], [x + s * (w / 2 + .13), top, z + d / 2 + .26]], .26, deep); both([[x - w / 2, top, z + s * (d / 2 + .13)], [x + w / 2, top, z + s * (d / 2 + .13)]], .26, deep); } add('stone', slab(w, .1, d, .55).translate(x, top - deep + .1, z)); };
  const B = waterworks.basin; tank(B, 3.0, 1.0); add('grey', timber(.05, .5, B.d * .62).translate(B.x + .1, B.water + .02, B.z + .4)); for (const s of [-1, 0, 1]) add('pale', timber(B.w + .7, .05, .24).translate(B.x, 3.12, B.z + 2.5 + s * .26));     // a baffle, and planks to cross by
  // ── Canal on its dry-stone bank ──
  const C = waterworks.canal, line = C.line.map(([x, z], i) => [x, 2.98 - i * .045, z]), k = C.width / 2 + .13; for (const s of [-1, 1]) both(line.map(([x, y, z], i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]); return [x + (b[2] - a[2]) / l * k * s, y, z - (b[0] - a[0]) / l * k * s]; }), .26, 1.6); add('stone', sweep([[-C.width / 2, -.1], [C.width / 2, -.1], [C.width / 2, 0], [-C.width / 2, 0]], line.map(([x, y, z]) => [x, y - .62, z]), { tone: .55 }));
  // ── Forebay with its fine rack, and the chute that carries what is left over back to the river ──
  const F = waterworks.forebay; tank(F, 2.9, 2.4); { const z = F.z + .9; for (let i = 0; i < 17; i++) { const x = F.x - F.w / 2 + .1 + i * (F.w - .2) / 16; add('metal', strand([[x, 1.6, z + .35], [x, 2.98, z - .1]], .013, '#4a5050', 4)); } add('metal', box(F.w, .05, .06, '#33383a').translate(F.x, 2.98, z - .1)); add('pale', timber(F.w + .6, .06, .5).translate(F.x, 3.03, z + .5)); for (const x of [-1, 1]) add('metal', strand([[F.x + x * 1.45, 2.9, z + .8], [F.x + x * 1.45, 3.75, z + .8]], .02, '#6d7371', 5)); add('metal', strand([[F.x - 1.45, 3.75, z + .8], [F.x + 1.45, 3.75, z + .8]], .018, '#6d7371', 5)); }
  for (const s of [-1, 1]) both(CHUTE.map(([x, y]) => [x, y + .24, CHUTE_Z + s * .5]), .2, 1.7); add('stone', sweep([[-.42, -.3], [.42, -.3], [.42, 0], [-.42, 0]], CHUTE.map(([x, y]) => [x, y - .06, CHUTE_Z]), { tone: .7 }));
  // ── Penstock: steel pipe on saddles, a vent so it cannot be sucked flat, an anchor block at the bend ──
  { const P = waterworks.penstock, [z0, y0] = P.from, [z1, y1] = P.to, tube = (points, r, color) => add('paint', strand(points, r, color, build.lite ? 9 : 16)); tube([[P.x, y0, z0 - .3], [P.x, y0, z0], [P.x, y1, z1], [P.x, y1, z1 + 1.2]], P.r, '#3c4744'); for (const t of [.02, .33, .66, .98]) { const z = z0 + (z1 - z0) * t, y = y0 + (y1 - y0) * t; add('paint', round([[P.r, -.05], [P.r + .1, -.05], [P.r + .1, .05], [P.r, .05]], '#2f3937', 18).rotateX(H2).translate(P.x, y, z)); } for (const t of [.22, .55]) { const z = z0 + (z1 - z0) * t, y = y0 + (y1 - y0) * t, g = ground(P.x, z); add('concrete', slab(1.0, y - g + .3, .4, 1).translate(P.x, (y + g) / 2 - .32, z)); } add('concrete', slab(1.25, 1.5, .8, 1).translate(P.x, .95, z1 + .02)); add('metal', strand([[P.x, y0 + .3, z0 + .35], [P.x, 3.35, z0 + .35], [P.x, 3.5, z0 + .5], [P.x, 3.35, z0 + .66]], .045, '#7b8583', 8)); }
  // ── Tailrace: an arch in the bank where the water comes home ──
  { const T = waterworks.tailrace, x = west(T.z) - .12; add('stone', slab(.4, 1.9, T.w + 1.6, 1).translate(x, .12, T.z)); add('dark', sweep(ARCH(T.w), [[x + .195, .1, T.z], [x + .215, .1, T.z]])); for (let i = 0; i < 9; i++) { const a = PI * i / 8, r = T.w / 2 + .12; add('stone', slab(.09, .2, .27, 1.3).rotateX(-a + H2).translate(x + .22, .12 + Math.sin(a) * r, T.z + Math.cos(a) * r)); } cap([[x, 1.07, T.z - T.w / 2 - .8], [x, 1.07, T.z + T.w / 2 + .8]], .56); for (const s of [-1, 1]) both([[x + .1, .5, T.z + s * (T.w / 2 + .3)], [x + 1.1, .28, T.z + s * (T.w / 2 + .55)]], .3, 1.6); }
  // ── The transformer on the first pole: from here the lines go out to every house ──
  { const p = { x: -13.8, z: -34.2 }, y = ground(p.x, p.z); for (const s of [-1, 1]) { add('metal', round([[0, 0], [.26, .02], [.28, .1], [.28, .78], [.2, .86], [0, .88]], '#6f7b78', 14).translate(p.x + s * .42, y + 4.6, p.z)); for (const q of [-.1, .1]) add('paint', round([[0, 0], [.03, 0], [.045, .06], [.03, .1], [.045, .14], [0, .18]], '#8c4a33', 7).translate(p.x + s * .42 + q, y + 5.46, p.z)); } add('wood', timber(1.5, .12, .34).translate(p.x, y + 4.54, p.z)); add('metal', box(.5, .7, .28, '#8a9490').translate(p.x + .22, y + 1.5, p.z)); add('metal', strand([[p.x + .16, y + 1.8, p.z], [p.x + .16, y + 4.6, p.z]], .025, '#59605e', 5)); }
}
const ARCH = w => { const r = w / 2, side = Array.from({ length: 9 }, (_, i) => { const a = PI * i / 8; return [Math.cos(a) * r, Math.sin(a) * r]; }); return [[-r, -.8], [r, -.8], ...side]; };
const CHUTE_Z = -40.7, CHUTE = [[-7.42, 2.7], [-6.9, 2.62], [-6.3, 2.0], [-5.6, 1.3], [-4.95, .72], [-4.35, .26]];

/** A strip of running water: `rows` of points from the top down, `across` metres wide along `side`. */
function strip(line, columns, edge) { const p = [], uv = [], index = [], n = columns + 1; let run = 0; line.forEach((q, j) => { if (j) run += Math.hypot(q[0] - line[j - 1][0], q[1] - line[j - 1][1], q[2] - line[j - 1][2]); const [a, b] = edge(q, j); for (let i = 0; i < n; i++) { const t = i / columns; p.push(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t); uv.push(t, run); } if (j) for (let i = 0; i < columns; i++) { const e = (j - 1) * n + i; index.push(e, e + n, e + 1, e + 1, e + n, e + n + 1); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals(); return g; }

/** Falling and broken water. `how`: x how much there is, y how white it starts, z how fast it runs, w how long the sheet is. */
function runningWater(river, how) {
  return new THREE.ShaderMaterial({ name: 'running water', transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...hazeFor(), waves: { value: river.waves }, uTime: shared.uTime, uSunColor: shared.uSunColor, uNoise: shared.uNoise, uFlood: shared.uFlood, ambient: river.uniforms.ambient, deep: river.uniforms.deep, how: { value: how } },
    vertexShader: `uniform float uTime;uniform vec4 how;uniform vec2 uFlood;varying vec2 vUv;varying vec3 vWorld;varying vec3 vN;varying float vWide;void main(){vUv=uv;vec3 p=position;float down=uv.y/how.w;p+=normal*(.05+.07*sin(uv.y*7.-uTime*9.*how.z+uv.x*23.)*sin(uv.x*61.+uTime*2.))*smoothstep(.1,1.,down)*min(1.,how.x);vec4 w=modelMatrix*vec4(p,1.);w.y+=uFlood.x*mix(1.,.45,smoothstep(.6,2.4,w.y));vWorld=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec2 vUv;varying vec3 vWorld;varying vec3 vN;uniform sampler2D waves;uniform float uTime;uniform vec4 how;uniform vec3 uSunColor,ambient,deep;${hazeGLSL}
      void main(){
        float down=vUv.y/how.w,t=uTime*how.z,x=vWorld.x+vWorld.z*.31;
        // Threads of water stretch as they fall: the same pattern, pulled long, at three widths and speeds.
        float a=texture2D(waves,vec2(x*.62,vUv.y*.085-t*.40)).b,b=texture2D(waves,vec2(x*1.45+.3,vUv.y*.19-t*.86)).b,c=texture2D(waves,vec2(x*3.3+.7,vUv.y*.42-t*1.5)).b;
        float thread=a*.45+b*.33+c*.22,white=smoothstep(.62-.34*down-.22*how.y,.80-.20*down,thread+.05*how.x);
        vec3 V=normalize(cameraPosition-vWorld);vec2 tilt=(texture2D(waves,vec2(x*.9,vUv.y*.3-t*.7)).xy-.5);vec3 N=normalize(vN+vec3(tilt.x,.2*tilt.y,tilt.y)*.7);
        float sheen=pow(1.-max(dot(N,V),0.),4.),spark=pow(max(dot(reflect(-V,N),uSunDir),0.),70.)*(1.-white*.5);
        vec3 glass=deep*(ambient+uSunColor*.4)*1.3+ambient*(.10+.55*sheen),foam=(ambient*.95+uSunColor*(.20+.45*max(dot(N,uSunDir),0.)))*(.60+.30*thread);
        vec3 color=mix(glass,foam,white)+uSunColor*spark*1.1;
        float there=smoothstep(0.,.14,how.x)*smoothstep(1.02-how.x*1.3,1.08-how.x*.9,.35+thread*.9),edge=smoothstep(0.,.03,vUv.x)*smoothstep(1.,.97,vUv.x),alpha=there*edge*mix(.58+.3*sheen,.94,white)*smoothstep(1.,.86,down);
        gl_FragColor=vec4(applyHaze(color,vWorld-cameraPosition),alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
}
/** White water that lies flat on the river below a fall and is carried off. */
function boil(river, how) {
  return new THREE.ShaderMaterial({ name: 'white water', transparent: true, depthWrite: false, uniforms: { ...hazeFor(), waves: { value: river.waves }, uTime: shared.uTime, uSunColor: shared.uSunColor, uFlood: shared.uFlood, ambient: river.uniforms.ambient, how: { value: how } },
    vertexShader: 'uniform float uTime;uniform vec4 how;uniform vec2 uFlood;varying vec2 vUv;varying vec3 vWorld;void main(){vUv=uv;vec3 p=position;float near=exp(-uv.y*3.2);p.y+=near*how.x*(.05+.10*sin(p.x*3.1+uTime*5.3)*sin(p.z*3.7-uTime*4.1));vec4 w=modelMatrix*vec4(p,1.);w.y+=uFlood.x;vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec2 vUv;varying vec3 vWorld;uniform sampler2D waves;uniform float uTime;uniform vec4 how;uniform vec3 uSunColor,ambient;${hazeGLSL}
      void main(){float d=vUv.y;vec2 p=vWorld.xz;float t=uTime*how.z;
        float a=texture2D(waves,p*.33-vec2(t*.02,t*.22)).b,b=texture2D(waves,p*.81+vec2(t*.05,-t*.38)).b,c=texture2D(waves,p*2.1-vec2(t*.07,t*.55)).b,n=a*.4+b*.35+c*.25;
        float reach=clamp(how.x,0.,1.6)*.55,mass=exp(-d*(3.4-reach*1.5)),lace=smoothstep(.74-mass*.62,.90-mass*.42,n),edge=smoothstep(0.,.05,vUv.x)*smoothstep(1.,.95,vUv.x);
        float alpha=lace*(.25+.75*mass)*smoothstep(1.,.75,d)*edge*smoothstep(0.,.12,how.x);vec3 color=(ambient*.95+uSunColor*.52)*(.52+.42*n);
        gl_FragColor=vec4(applyHaze(color,vWorld-cameraPosition),alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
}
/** Drops thrown up at the foot, and the fine mist that hangs over them. Every speck lives by the clock alone. */
function spray(river, how, spots) {
  const n = spots.length, position = new Float32Array(n * 3), luck = new Float32Array(n * 4); spots.forEach((s, i) => { position.set([s.x, s.y, s.z], i * 3); luck.set([Math.random(), Math.random(), Math.random(), s.mist ? 1 : 0], i * 4); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(position, 3)); g.setAttribute('luck', new THREE.BufferAttribute(luck, 4)); g.computeBoundingSphere(); g.boundingSphere.radius += 3;
  const m = new THREE.ShaderMaterial({ name: 'spray', transparent: true, depthWrite: false, uniforms: { ...hazeFor(), uTime: shared.uTime, uSunColor: shared.uSunColor, uWind: shared.uWind, uFlood: shared.uFlood, ambient: river.uniforms.ambient, how: { value: how }, uTall: { value: 900 } },
    vertexShader: `attribute vec4 luck;uniform float uTime,uTall,uWind;uniform vec2 uFlood;uniform vec4 how;varying float vA;varying vec3 vWorld;varying float vMist;
      void main(){float mist=luck.w,life=mix(.75,4.2,mist)*(.7+.6*luck.y),age=fract(uTime/life+luck.x),s=age*life;vec3 p=position;float push=(.6+luck.z)*min(1.3,.4+how.x*.7);
        vec3 fly=vec3((luck.y-.5)*1.5,2.7*push,.4+1.5*luck.x)*s-vec3(0.,4.9*s*s,0.),drift=vec3((luck.y-.5)*.5+uWind*.35,.42*push,.45)*s;p+=mix(fly,drift,mist);
        vMist=mist;vA=mix(smoothstep(0.,.1,age)*smoothstep(1.,.6,age),smoothstep(0.,.25,age)*smoothstep(1.,.3,age)*.13,mist)*step(luck.z,how.x*1.1)*step(.2,p.y+1.);vec4 w=modelMatrix*vec4(p,1.);w.y+=uFlood.x;vWorld=w.xyz;vec4 e=viewMatrix*w;gl_Position=projectionMatrix*e;gl_PointSize=min(180.,uTall*mix(.028+.035*luck.y,(1.0+1.1*luck.y)*(.6+.8*age),mist)/max(.4,-e.z));}`,
    fragmentShader: `varying float vA;varying vec3 vWorld;varying float vMist;uniform vec3 uSunColor,ambient;${hazeGLSL}
      void main(){vec2 q=gl_PointCoord-.5;float r=length(q),soft=mix(smoothstep(.5,.15,r),exp(-r*r*13.)*smoothstep(.5,.35,r),vMist);if(soft*vA<.004)discard;vec3 toward=normalize(vWorld-cameraPosition);float glow=.35+.9*pow(max(dot(toward,uSunDir),0.),6.);
        gl_FragColor=vec4(applyHaze((ambient*.9+uSunColor*.5*glow),vWorld-cameraPosition),soft*vA);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const points = new THREE.Points(g, m); points.name = 'spray'; points.renderOrder = 4; return points;
}

/** What moves: water, gate, leaves, shaft and needles. */
export function makeWaterworks(parent, world, river, stand) {
  const root = new THREE.Group(); root.name = 'waterworks'; root.userData.moves = true; parent.add(root); const show = (g, m, order = 3, name = m.name) => { const mesh = new THREE.Mesh(g, m); mesh.renderOrder = order; mesh.name = name; root.add(mesh); return mesh; };
  // The falls over the weir, and the white water below it.
  const fall = new THREE.Vector4(1, .1, 1.2, 4), rows = build.lite ? 12 : 22, face = Array.from({ length: rows }, (_, i) => { const [d, y] = faceAt(.12 + .88 * i / (rows - 1)); return [0, y + .10 - .05 * i / rows, weir.z + d]; });
  const sheet = strip(face, build.lite ? 24 : 60, ([, y, z]) => [[west(z) + .02, y, z], [east(z) - .15 - PASS.w, y, z]]); fall.w = sheet.attributes.uv.getY(sheet.attributes.uv.count - 1); show(sheet, runningWater(river, fall));
  const apron = (x0, x1, z, long, y = .215) => { const g = new THREE.PlaneGeometry(1, 1, build.lite ? 12 : 30, build.lite ? 10 : 24), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const u = uv.getX(i), v = 1 - uv.getY(i), at = z + v * long; p.setXYZ(i, x0(at) + (x1(at) - x0(at)) * u, y, at); uv.setXY(i, u, v); } g.computeVertexNormals(); return g; };
  const froth = new THREE.Vector4(1, 0, 1, 1); show(apron(z => west(z) + .05, z => east(z) - .05, weir.foot - .45, 8.5), boil(river, froth), 2);
  // Fish pass: a thread of water from pool to pool, always running.
  const steady = new THREE.Vector4(.9, .15, .8, 1), pools = [], small = []; for (let i = 0; i < PASS.pools; i++) { const z = PASS.from + i * PASS.step, x = east(z) - .15 - PASS.w / 2, y = 2.62 - i * .3; pools.push(new THREE.PlaneGeometry(PASS.w - .1, PASS.step).rotateX(-H2).translate(x, y - .02, z + PASS.step / 2)); small.push([x, y, z]); }
  const step = strip([[0, .32, -.02], [0, .30, .08], [0, .16, .17], [0, -.03, .22]], 6, ([, y, z]) => [[-.42, y, z], [.42, y, z]]), falls = new THREE.InstancedMesh(step, runningWater(river, steady), small.length); steady.w = .5; const at = new THREE.Matrix4(); small.forEach(([x, y, z], i) => falls.setMatrixAt(i, at.makeTranslation(x, y, z))); falls.material.uniforms.uFlood = { value: new THREE.Vector2() }; falls.material.vertexShader = falls.material.vertexShader.replaceAll('modelMatrix*vec4(p,1.)', 'modelMatrix*instanceMatrix*vec4(p,1.)'); falls.renderOrder = 3; falls.name = 'fish pass'; root.add(falls);
  // Quiet water in the intake, the basin, the canal and the forebay. It slides along as fast as the gate lets it.
  const run = { value: 0 }, quiet = stillWater(run), { intake: I, basin: B, canal: C, forebay: F } = waterworks, flat = (x, z, w, d, y) => new THREE.PlaneGeometry(w, d).rotateX(-H2).translate(x, y, z);
  const water = [...pools, flat((west(I.z) + I.x - I.d / 2) / 2 - .05, I.z, west(I.z) - I.x + I.d / 2 + .7, I.w, I.water), flat(B.x, B.z, B.w, B.d, B.water), flat(F.x, F.z, F.w, F.d, F.water), sweep([[C.width / 2, 0], [-C.width / 2, 0]], [[B.x, C.water[0], B.z + B.d / 2 - .1], ...C.line.map(([x, z], i) => [x, C.water[0] + (C.water[1] - C.water[0]) * i / (C.line.length - 1), z]), [F.x, C.water[1], F.z - F.d / 2 + .1]], { closed: false })];
  for (const mesh of raise(root, { glass: water.map(g => paint(g, '#ffffff', 0)) }, { name: 'channel water', shadow: false, still: false })) { mesh.material = quiet; mesh.renderOrder = 1; }
  // What the turbine cannot take leaves over the chute; what it has used comes out below.
  const spill = new THREE.Vector4(.2, .35, 1, 5), chute = strip(CHUTE.flatMap((q, i) => i ? [[(q[0] + CHUTE[i - 1][0]) / 2, (q[1] + CHUTE[i - 1][1]) / 2], q] : [q]).map(([x, y]) => [x, y, CHUTE_Z]), 8, ([x, y, z]) => [[x, y, z + .4], [x, y, z - .4]]); spill.w = chute.attributes.uv.getY(chute.attributes.uv.count - 1) + .2; show(chute, runningWater(river, spill)).material.uniforms.uFlood = { value: new THREE.Vector2() };
  const T = waterworks.tailrace, home = new THREE.Vector4(1, .7, 1.1, 1), out = west(T.z), race = new THREE.PlaneGeometry(1, 1, 14, 12), rp = race.attributes.position, ru = race.attributes.uv; for (let i = 0; i < rp.count; i++) { const u = ru.getX(i), v = 1 - ru.getY(i); rp.setXYZ(i, out + .02 + v * 4.4, .30 - .08 * Math.min(1, v * 2.4), T.z + (u - .5) * T.w * (.95 + v * 1.5) + v * v * 2.2); ru.setXY(i, u, v); } race.computeVertexNormals(); show(race, boil(river, home), 2);
  // Spray at the foot of the falls.
  const count = build.lite ? 160 : 620, specks = Array.from({ length: count }, (_, i) => { const z = weir.foot - .35 + Math.random() * .7, mist = i % 7 === 0; return { x: west(z) + .3 + Math.random() * (east(z) - west(z) - 1.9), y: .2, z: z + (mist ? Math.random() * 1.6 : 0), mist }; }), drops = spray(river, fall, specks); root.add(drops);

  // The gate rises on its screw; leaves pile up in front of the racks.
  const gate = new THREE.Group(), wheel = new THREE.Group(); raise(gate, { pale: [timber(.07, .3, I.w - .06).translate(0, .15, 0), timber(.07, .3, I.w - .06).translate(0, .46, 0), timber(.07, .3, I.w - .06).translate(0, .77, 0)], metal: [strand([[0, .9, 0], [0, 2.9, 0]], .03, '#565d5c', 6), box(.09, .06, I.w - .2, '#454b4a').translate(0, .3, 0), box(.09, .06, I.w - .2, '#454b4a').translate(0, .7, 0)] }, { name: 'sluice gate', still: false }); raise(wheel, { paint: [paint(new THREE.TorusGeometry(.26, .022, 6, 22).rotateX(H2), '#a3352a'), ...[0, 1].map(i => box(.5, .03, .04, '#a3352a').rotateY(i * H2)), pipe(.04, .1, '#3d4343', 8)] }, { name: 'gate wheel', still: false }); gate.position.set(I.x - .35, 2.0, I.z); wheel.position.set(I.x - .35, 4.78, I.z); root.add(gate, wheel);
  const heapOf = (w, seed) => { const parts = []; for (let i = 0; i < (build.lite ? 26 : 70); i++) { const a = (i * .618 + seed) % 1, b = (i * .377 + seed * 2) % 1; parts.push(box(.05 + .09 * b, .012, .05 + .06 * a, ['#6b4a24', '#8a5a26', '#4f4a24', '#a06a3a', '#c79aa0'][i % 5], .2).rotateX((a - .5) * 1.1).rotateY(i).translate((a - .5) * w, .03 + b * .1 + .06 * Math.sin(a * 9), (b - .5) * .55)); } for (let i = 0; i < 5; i++) parts.push(strand([[-w * .4 + i * w * .18, .05, -.2], [-w * .3 + i * w * .2, .12, .25]], .012, '#4a3626', 4)); const g = new THREE.Group(); raise(g, { soft: parts }, { name: 'leaves', still: false }); root.add(g); return g; };
  const coarse = heapOf(I.w - .1, .1); coarse.position.set(west(I.z) + .28, weir.up - .02, I.z); coarse.rotation.y = H2; const fine = heapOf(F.w - .2, .5); fine.position.set(F.x, F.water - .02, F.z + .62);

  // ── In the powerhouse: shaft, flywheel, belt, generator, needles and lamps ──
  const site = sites.hydro, hall = new THREE.Group(), y0 = ground(site.x, site.z) + site.floor; hall.position.set(site.x, y0, site.z); hall.rotation.y = site.angle; root.add(hall); const A = [-1.9, .82, .42], G = [.45, .72, .42];   // the turbine's shaft and the generator's, both running across the room
  const spinner = (piles, [x, y, z]) => { const g = new THREE.Group(); raise(g, piles, { name: 'shaft', still: false }); g.position.set(x, y, z); hall.add(g); return g; };
  const spokes = (r, n, w, color) => [paint(new THREE.TorusGeometry(r, w, 8, 30), color), ...Array.from({ length: n }, (_, i) => box(r * 2, w * 1.3, w * .8, color).rotateZ(i / n * PI)), pipe(.05, .22, '#50585a', 10).rotateX(H2).translate(0, 0, -.11)];
  const big = spinner({ metal: spokes(.62, 3, .055, '#5a6563') }, A), fan = spinner({ metal: [...spokes(.2, 2, .03, '#6c7674'), ...Array.from({ length: 6 }, (_, i) => box(.05, .2, .012, '#9aa3a1').rotateX(.5).translate(0, .11, 0).rotateZ(i / 6 * PI * 2).translate(0, 0, .28))] }, G);
  // The belt, as marks running round two pulleys.
  const loop = t => { const R = .62, r = .2, dx = G[0] - A[0], dy = G[1] - A[1], l = Math.hypot(dx, dy), arc = PI * R, brc = PI * r, all = 2 * l + arc + brc; let s = ((t % 1) + 1) % 1 * all; if (s < l) return [A[0] + dx * s / l, A[1] + dy * s / l + R + (r - R) * s / l]; s -= l; if (s < brc) { const a = H2 - s / r; return [G[0] + Math.cos(a) * r, G[1] + Math.sin(a) * r]; } s -= brc; if (s < l) return [G[0] - dx * s / l, G[1] - dy * s / l - r - (R - r) * s / l]; s -= l; const a = -H2 - s / R; return [A[0] + Math.cos(a) * R, A[1] + Math.sin(a) * R]; };
  const beltLine = Array.from({ length: 49 }, (_, i) => { const [x, y] = loop(i / 48); return [x, y, A[2]]; }), belt = new THREE.Group(); raise(belt, { dark: [strip(beltLine, 1, ([x, y, z]) => [[x, y, z - .07], [x, y, z + .07]])].map(g => paint(g, '#2a211a', 0)) }, { name: 'belt', still: false }); hall.add(belt); belt.children[0].material = new THREE.MeshStandardMaterial({ color: '#33291f', roughness: .8, side: THREE.DoubleSide });
  const mark = new THREE.InstancedMesh(new THREE.BoxGeometry(.05, .012, .13), new THREE.MeshStandardMaterial({ color: '#8d7a5c', roughness: .9 }), 6); mark.name = 'belt marks'; mark.frustumCulled = false; hall.add(mark);
  // Three dials: kilowatts, volts and cycles; a green lamp and a red one; the ballast heaters glow with what nobody uses.
  const needles = [-.42, 0, .42].map(x => { const n = new THREE.Mesh(new THREE.BoxGeometry(.012, .1, .006).translate(0, .042, 0), new THREE.MeshBasicMaterial({ color: '#b3231a' })); n.position.set(2.05 + x, 1.52, -1.49); hall.add(n); return n; }), bulb = (x, color) => { const m = new THREE.Mesh(new THREE.SphereGeometry(.032, 10, 8), new THREE.MeshStandardMaterial({ color: '#222', emissive: color, emissiveIntensity: 0, roughness: .3 })); m.position.set(2.05 + x, 1.24, -1.485); hall.add(m); return m; }, go = bulb(-.12, '#3dff6a'), halt = bulb(.12, '#ff3524');
  const glow = new THREE.MeshStandardMaterial({ color: '#4a3a34', emissive: '#ff4a12', emissiveIntensity: 0, roughness: .6 }), bars = new THREE.InstancedMesh(new THREE.CylinderGeometry(.016, .016, 1.1, 7).rotateZ(H2), glow, 5); for (let i = 0; i < 5; i++) bars.setMatrixAt(i, at.makeTranslation(-.4, 1.62 + i * .1, -2.12)); bars.name = 'ballast heaters'; hall.add(bars);

  const place = new THREE.Object3D(); let turned2 = 0, slid = 0, opened = 1, shown = 0; const state = { x: riverX(weir.foot), y: 1.0, z: weir.foot, hall: { x: site.x, y: y0 + 1, z: site.z }, roar: 0 };
  return { root, state, update(dt, camera) {
    const q = world.works.plant, frost = world.climate.temperature < -8 ? .5 : 1, w = q.turns / 380; shown += (clamp(q.spill / 2.6, .12, 1.5) - shown) * Math.min(1, dt * .4); fall.x = shown * frost; fall.y = .1 + .5 * clamp(shown - .7); froth.x = .35 + shown; spill.x += (clamp(q.over * 1.6, 0, 1.2) - spill.x) * Math.min(1, dt * .5); home.x += ((q.running ? .35 + q.pass : 0) - home.x) * Math.min(1, dt * .5); run.value += dt * (.1 + q.take * .9); state.roar = shown;
    opened += (clamp(q.gate * (q.running ? 1 : .55)) - opened) * Math.min(1, dt * .3); gate.position.y = 1.95 + opened * .95; wheel.rotation.y = opened * 40; coarse.scale.set(1, .3 + world.wild.debris * 2.2, .25 + world.wild.debris * 1.5); coarse.visible = world.wild.debris > .04; coarse.position.y = weir.up - .02 + flood.rise * .45; fine.scale.set(1, .3 + q.fine * 1.8, .2 + q.fine * 1.3); fine.visible = q.fine > .04;
    const near = camera.position.distanceToSquared(hall.position) < 900; hall.visible = near; drops.visible = camera.position.distanceToSquared(drops.geometry.boundingSphere.center) < 6400; drops.material.uniforms.uTall.value = innerHeight * Math.min(2, devicePixelRatio || 1) * 1.1;
    if (!near) return; turned2 -= dt * w * 9; big.rotation.z = turned2; fan.rotation.z = turned2 * 3.1; slid = (slid - turned2 * 0 + dt * w * .9) % 1; for (let i = 0; i < 6; i++) { const s = slid + i / 6, [x, y] = loop(s), [x2, y2] = loop(s + .01); place.position.set(x, y, A[2]); place.rotation.set(0, 0, Math.atan2(y2 - y, x2 - x)); place.updateMatrix(); mark.setMatrixAt(i, place.matrix); } mark.instanceMatrix.needsUpdate = true;
    const jitter = Math.sin(shared.uTime.value * 9) * .008, dial = v => (1 - 2 * clamp(v)) * 1.9 / 2 + jitter * w; needles[0].rotation.z = dial(q.power / 18); needles[1].rotation.z = dial(q.running ? q.hertz / 100 + .24 : 0); needles[2].rotation.z = dial((q.hertz - 44) / 12); go.material.emissiveIntensity = q.running ? 2.2 : .05; halt.material.emissiveIntensity = q.running ? .05 : 1.4 + 1.2 * Math.sin(shared.uTime.value * 6); glow.emissiveIntensity = 2.6 * smooth(.3, 7, q.dump);
  } };
}
