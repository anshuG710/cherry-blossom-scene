// The dhara patra: a copper pot with a hole no wider than a straw, hung over the stone so that water never stops falling on it. Drops
// swell at the hole, let go, and burst on the stone; between them runs a thread as thin as a hair; the stone is always wet and what
// runs down it stands round its foot. A pot that has just been filled drips faster, one that nobody has filled since morning slower,
// but it does not stop (puja.js keeps the last of it back). Whoever pours jal is seen to pour it. All of it is one mesh.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PLACES } from './shrine.js';
import { CROWN, BASIN, girth } from './linga.js';
import { shared } from '../shared.js';
import { build } from '../performance.js';

const F = PLACES.linga[1], { sin, cos, PI, sqrt } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Where a drop lets go, where it lands, and the rim one pours over. */
export const HOLE = PLACES.pot[1] - .004, STONE = F + CROWN, RIM = V(0, PLACES.pot[1] + .30, 0);
/** Seconds: how long a drop swells, how long it falls, and from one drop to the next with the pot empty and full. */
const PULL = 7, DROPS = 3; export const SWELL = .26, FALL = sqrt(2 * (HOLE - STONE) / PULL), every = water => .60 - .28 * water;
/** Drops hanging or falling `t` seconds after the first began to swell: never none for longer than a blink. */
export const inAir = (t, water) => { const gap = every(water); let n = 0; for (let i = 0; i < DROPS; i++) { const s = ((t / (gap * DROPS) + i / DROPS) % 1) * gap * DROPS; if (s > SWELL * .3 && s < SWELL + FALL) n++; } return n; };

function shape() {
  const parts = [], lite = build.lite, add = (g, who) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); g.setAttribute('who', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(who), 1)); parts.push(g); };
  const turned = (profile, sides) => new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), sides), tube = (rings, sides) => new THREE.CylinderGeometry(1, 1, 1, sides, rings, true);
  for (let i = 0; i < DROPS; i++) { add(turned([[0, -1], [.62, -.78], [1, -.12], [.80, .45], [.34, 1.15], [0, 1.9]], lite ? 7 : 12), i); for (let j = 0; j < 6; j++) add(new THREE.OctahedronGeometry(1, 0), 100 + i * 10 + j); add(new THREE.RingGeometry(.72, 1, lite ? 16 : 28, 1).rotateX(-PI / 2), 200 + i); }
  // The skin of water on the stone, a hair outside it: also in the middle of its flat faces, which lie further in than their corners.
  const sides = lite ? 20 : 36, rows = lite ? 7 : 11, skin = [[girth(.327), .327], ...Array.from({ length: rows }, (_, i) => { const y = .562 + (CROWN - .562) * sin(i / rows * PI / 2); return [girth(y), y]; }), [0, CROWN]].map(([r, y]) => [(r + (r && .0016)) / cos(PI / sides), y + .0016 * Math.max(0, (y - .562) / (CROWN - .562))]);
  add(tube(10, 5), 300); add(turned(skin, sides), 400); add(new THREE.RingGeometry(.170, .374, sides, 1).rotateX(-PI / 2), 401); add(tube(9, 7), 500);
  return mergeGeometries(parts);
}
export function makeDhara(parent, light) {
  const uniforms = { uTime: shared.uTime, uNoise: shared.uNoise, light, phase: { value: 0 }, cycle: { value: 1.4 }, full: { value: .3 }, lamp: { value: .5 }, pour: { value: 0 }, lip: { value: V(0, RIM.y + .1, .2) } };
  const material = new THREE.ShaderMaterial({ name: 'jal', transparent: true, depthWrite: false, uniforms,
    vertexShader: `attribute float who;uniform float uTime,phase,cycle,full,pour;uniform vec3 lip;varying vec3 vNear,vView;varying vec2 vAt;varying float vKind,vOn;
const float HOLE=${HOLE.toFixed(4)},STONE=${STONE.toFixed(4)},SWELL=${SWELL.toFixed(3)},FALL=${FALL.toFixed(4)},PULL=${PULL.toFixed(2)};
float turn(float i){return fract(phase+i/${DROPS}.)*cycle;}
void main(){vec3 p=position,n=normal;vAt=uv;vOn=1.;vKind=0.;
 // From the foot of the stairs a real drop would be less than a dot of the picture: it is drawn as large as it takes to be seen.
 float far=length((modelViewMatrix*vec4(0.,HOLE,0.,1.)).xyz)/projectionMatrix[1][1],big=clamp(far*1.05,1.,3.2);
 if(who<99.){float s=turn(who),d=max(0.,s-SWELL),size=.0118*big*smoothstep(0.,SWELL,s)*step(s,SWELL+FALL);p*=vec3(size*(1.-.25*min(1.,d*3.)),size*(1.+d*2.2),size*(1.-.25*min(1.,d*3.)));p.y+=HOLE-.007*step(d,0.)*s/SWELL-.5*PULL*d*d;}
 else if(who<199.){float i=floor((who-100.)/10.+.01),j=who-100.-i*10.,d=turn(i)-SWELL-FALL,a=j*1.047+i*2.1+floor(phase+i/${DROPS}.)*1.7,on=step(0.,d)*step(d,.30);p*=.0046*big*(1.-d*2.6)*on;p+=vec3(cos(a),0.,sin(a))*(.03+.42*d)*(.7+.3*sin(j*3.))+vec3(0.,STONE+(.62+.2*sin(j*5.))*d-4.2*d*d,0.);}
 else if(who<299.){float d=(turn(who-200.)-SWELL-FALL)/.42,on=step(0.,d)*step(d,1.),r=(.008+.075*sqrt(max(0.,d)))*on;p=vec3(p.x*r,STONE+.004-r*r*4.5,p.z*r);vOn=(1.-d)*on;vKind=1.;}
 else if(who<399.){float k=.5-p.y,y=mix(HOLE,STONE,k),bead=.5+.5*sin(k*24.-uTime*31.);{float w=(.0017+.0021*bead*full)*big;p=vec3(p.x*w,y,p.z*w);}p+=vec3(0.)+vec3(sin(uTime*5.+k*3.),0.,cos(uTime*4.+k*2.))*.0011*k;vOn=.75+.25*full;}
 else if(who<400.5){p.y+=${F.toFixed(4)};vKind=2.;vAt=vec2(atan(p.x,p.z),position.y);}
 else if(who<499.){p.y+=${(F + BASIN + .0065).toFixed(4)};vKind=3.;vAt=position.xz;}
 else{float k=.5-p.y,thin=mix(.0105,.0065,k)*pour;vec3 to=vec3(0.,${RIM.y.toFixed(4)}-.05,.015),c=mix(lip,to,k);c.y=mix(lip.y,to.y,k*k);p=c+vec3(p.x*thin,0.,p.z*thin)*(1.+.25*sin(k*17.-uTime*38.));vOn=step(.02,pour);}
 vec4 mv=modelViewMatrix*vec4(p,1.);vNear=normalize(normalMatrix*n);vView=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform sampler2D uNoise;uniform vec3 light;uniform float uTime,lamp,full;varying vec3 vNear,vView;varying vec2 vAt;varying float vKind,vOn;
void main(){vec3 n=normalize(vNear);float rim=1.-abs(dot(n,vView)),glint=pow(max(0.,dot(n,normalize(vec3(-.35,.75,.55)))),18.);vec3 sky=light*vec3(.92,1.,1.06),warm=vec3(1.,.62,.28)*lamp*.55;vec3 c;float a;
 if(vKind<.5){c=sky*(.72+.95*rim)+warm*.45+(sky*1.6+warm+.25)*glint;a=(.62+.38*rim)*vOn;}
 else if(vKind<1.5){c=sky*1.15+warm*.6;a=.75*vOn;}
 else if(vKind<2.5){// The stone is wet by itself (linga.js); here a few runs of water find their way down it, with a brighter bead now and then.
  float s=texture2D(uNoise,vec2(vAt.x*.036,vAt.y*.012+uTime*.0012)).g,m=texture2D(uNoise,vec2(vAt.x*.036+.4,vAt.y*.09+uTime*.030)).g,run=smoothstep(.60,.74,s),bead=run*smoothstep(.55,.78,m);c=sky*(.55+.75*bead)+warm*.35;a=(.05*run+.26*bead)*(.6+.4*full)+.12*bead*glint;}
 else{float r=length(vAt),m=texture2D(uNoise,vAt*.9+vec2(uTime*.03,0.)).g,wave=sin(r*92.-uTime*9.+m*6.);c=sky*(.60+.35*wave)+warm*.35;a=(.015+.13*max(0.,wave)*smoothstep(.40,.14,r))*smoothstep(.374,.33,r);}
 gl_FragColor=vec4(c,clamp(a,0.,1.));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const mesh = new THREE.Mesh(shape(), material); mesh.name = 'jal'; mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.layers.set(2); parent.add(mesh); let last = 0;
  return { mesh, uniforms, /** `water` how full the pot is, `lamp` how bright the lamps beside it burn, `from` the lip of the vessel that is being emptied into it (in the temple's own axes) or null. */
    update(dt, { water, lamp, from = null, pour = 0 }) { const u = uniforms; u.full.value += (water - u.full.value) * (1 - Math.exp(-dt * 1.5)); u.cycle.value = every(u.full.value) * DROPS; u.phase.value = (u.phase.value + dt / u.cycle.value) % 1024; u.lamp.value = lamp; if (from) u.lip.value.copy(from); last += ((from ? pour : 0) - last) * (1 - Math.exp(-dt * 14)); u.pour.value = last < .02 ? 0 : last; } };
}
