import * as THREE from 'three';
import { ground } from './landscape.js';
import { torches } from './places.js';
import { build } from './performance.js';
import { shared, hazeFor, hazeGLSL, windGLSL } from './shared.js';
import { sweep, turned, kit, buildingMaterials } from './joinery.js';

// The two torches (mashaal) that stand on either side of the gate: a bound pole, an iron fire basket, and a flame that
// leans with the same wind as everything else. They are cold by day, catch as the sunset ends and burn through the night (`afterDark` in weather.js).
const HEARTH = 1.9;                                            // how high the coals lie above the ground

function makePoles(scene, ember) {
  const k = kit();
  for (const { x, z } of torches) {
    const y = ground(x, z), add = (name, geometry) => k.add(name, geometry, x, y, z);
    add('stone', turned([[.31, -.3], [.30, .02], [.25, .09], [.07, .11]], 16));
    add('wood', turned([[.066, .0], [.062, .9], [.054, 1.76], [0, 1.76]], 12));
    for (const [at, turns] of [[.86, 5], [1.42, 7]]) add('rope', turned([[.05, at], ...Array.from({ length: turns * 2 + 1 }, (_, i) => [i % 2 ? .078 : .064, at + i * .012]), [.05, at + turns * .024]], 12));
    add('black', turned([[.05, 1.62], [.074, 1.64], [.074, 1.70], [.10, 1.75], [.165, 1.84], [.178, 1.92], [.162, 1.92], [.09, 1.79], [0, 1.78]], 18));
    // Iron staves bend outward and hold the fire together; two hoops hold the staves.
    const staves = build.lite ? 6 : 9;
    for (let i = 0; i < staves; i++) {
      const a = i / staves * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      add('black', sweep([[-.011, -.006], [.011, -.006], [.011, .006], [-.011, .006]], [[.150, 1.80], [.186, 1.92], [.206, 2.04], [.226, 2.13], [.252, 2.17]].map(([r, h]) => [c * r, h, s * r])));
    }
    for (const [r, h] of [[.184, 1.90], [.210, 2.05]]) add('black', new THREE.TorusGeometry(r, .010, build.lite ? 4 : 6, build.lite ? 14 : 28).rotateX(Math.PI / 2).translate(0, h, 0));
    add('ember', turned([[.12, 1.84], [.155, 1.90], [.12, 1.955], [.06, 1.985], [0, 1.99]], 10));
  }
  k.build(scene, { ...buildingMaterials(), ember });
}

const vertexShader = `attribute vec2 corner;attribute vec3 kind;varying vec2 at;varying vec2 what;varying float clear;varying float beat;
#define QUICK_FOG
${hazeGLSL}${windGLSL}
uniform sampler2D uNoise;uniform float burn;float grain(vec2 p){return textureLod(uNoise,p/64.,0.).r;}
void main(){
 at=corner;what=kind.xy;float seed=kind.y,big=kind.z;vec3 p=position,wind=windAt(p.xz)*vec3(1.,0.,1.);
 vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),top=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
 clear=hazeAt(p-cameraPosition).a;beat=.74+.52*grain(vec2(uTime*3.1+seed*9.,seed*5.))+.18*(grain(vec2(uTime*9.7,seed*17.))-.5);
 if(kind.x<.5){                                                 // the flame: upright, but never edge-on when seen from above
  vec3 up=normalize(mix(vec3(0.,1.,0.),top,.35));
  p+=big*(right*corner.x*.36*mix(.45,1.,burn)+(up*corner.y*1.02*(.86+.16*beat)+wind*.30*pow(corner.y,1.6))*mix(.2,1.,burn));
 }else if(kind.x<1.5)p+=vec3(0.,.34,0.)+wind*.08+(right*corner.x+top*corner.y)*1.9*big;   // the glow around it
 else if(kind.x<2.5){                                           // sparks: each rises, swirls, shrinks and goes out
  float life=fract(uTime*(.30+.22*fract(seed*7.3))+seed*3.7),a=seed*40.+life*5.;at.y=life;
  p+=vec3(cos(a),0.,sin(a))*(.05+.16*life)*big+vec3(0.,.25+life*1.55*big,0.)+wind*.75*pow(life,1.4)+(right*corner.x+top*corner.y)*.011*big*(1.-life*.7);
  beat=smoothstep(0.,.08,life)*pow(1.-life,1.5)*smoothstep(.4,1.,burn);
 }else{                                                         // smoke: thin veils that widen as they climb and drift off
  float life=fract(uTime*.085+seed),a=seed*50.+life*2.2;beat=smoothstep(0.,.16,life)*pow(1.-life,1.4);
  p+=vec3(cos(a),0.,sin(a))*(.06+.30*life)+vec3(0.,.45+life*3.6,0.)+wind*1.9*pow(life,1.3)+(right*corner.x+top*corner.y)*(.16+.80*life);
 }
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const fragmentShader = `varying vec2 at;varying vec2 what;varying float clear;varying float beat;uniform float uTime,burn,heat,glow;uniform vec4 smoke;
uniform sampler2D uNoise;float grain(vec2 p){return textureLod(uNoise,p/64.,0.).r;}
void main(){
 if(what.x>.5&&what.x<1.5){float r=length(at);gl_FragColor=vec4(vec3(1.,.47,.17)*glow*beat*clear*exp(-r*r*7.)*pow(max(0.,1.-r),2.),0.);return;}
 vec3 c;float cover=0.;
 if(what.x>2.5){float r=length(at),veil=grain(at*1.3+vec2(what.y*37.,uTime*-.12))*.65+grain(at*3.4-vec2(what.y*11.,uTime*.2))*.35;cover=beat*smoke.a*smoothstep(1.,.0,r)*smoothstep(.20,.95,veil);c=smoke.rgb*cover;}
 else if(what.x>1.5)c=vec3(1.,.42,.10)*heat*1.5*beat;
 else{
  // Hot gas climbs and tears: slow broad swings at the bottom, quick small ones towards the tip.
  float y=at.y,seed=what.y*31.,rise=uTime*1.55+seed;
  float broad=grain(vec2(at.x*1.1+seed,y*1.9-rise)),fine=grain(vec2(at.x*2.9-seed,y*4.3-rise*1.9)),torn=grain(vec2(at.x*6.5+seed,y*8.-rise*3.));
  float x=at.x+((broad-.5)*1.5+(fine-.5)*.8)*smoothstep(.04,.95,y),tall=y/(.70+.30*beat);
  float wide=.70*pow(max(1.-tall,0.),.8)*(.62+.38*smoothstep(0.,.22,tall))+.0001,inside=1.-abs(x)/wide;
  float body=smoothstep(.0,.42,inside+(torn-.5)*1.5*y)*step(tall,1.)*smoothstep(0.,.05,y);
  float hot=clamp(body*(.35+.75*smoothstep(.0,.9,inside))*(1.12-.75*y),0.,1.);
  c=mix(vec3(.80,.07,.008),vec3(1.,.27,.025),smoothstep(.08,.42,hot));c=mix(c,vec3(1.,.60,.17),smoothstep(.40,.86,hot));
  body*=smoothstep(0.,.2,burn);c*=body*(.35+1.35*hot*hot+.35*hot)*heat;cover=body*(.30+.45*hot);
 }
 gl_FragColor=vec4(c*clear,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 gl_FragColor.a=cover;
}`;

/** `roots`: where flames stand: x y z, a seed, how `big`, and which of flame, glow, sparks and smoke rise there. */
export function makeFlames(scene, roots, name = 'torch fire') {
  const position = [], corner = [], kind = [], index = [], rows = 8;
  const quad = (root, type, seed, low, steps, big) => {
    const first = position.length / 3;
    for (let i = 0; i <= steps; i++) for (const side of [-1, 1]) { position.push(...root); corner.push(side, low + (1 - low) * i / steps); kind.push(type, seed, big); }
    for (let i = 0; i < steps; i++) { const a = first + i * 2; index.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  };
  for (const { at, seed, big = 1, glow = true, flame = true, sparks = 0, smoke = 0 } of roots) {
    for (let i = 0; i < smoke; i++) quad(at, 3, (i / smoke + seed) % 1, -1, 1, big);
    if (glow) quad(at, 1, seed, -1, 1, big); if (flame) quad(at, 0, seed, 0, rows, big);
    for (let i = 0; i < sparks; i++) quad(at, 2, (i * .618 + seed) % 1, -1, 1, big);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('corner', new THREE.Float32BufferAttribute(corner, 2)); g.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 3)); g.setIndex(index);
  g.computeBoundingSphere(); g.boundingSphere.radius += 3;
  // Bright gas adds its light and hides a little of what is behind it, so a flame still shows against an evening sky.
  const material = new THREE.ShaderMaterial({ name: 'torch fire', vertexShader, fragmentShader, transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { ...hazeFor(), uTime: shared.uTime, uWind: shared.uWind, uNoise: shared.uNoise, burn: { value: 0 }, heat: { value: 1.9 }, glow: { value: 0 }, smoke: { value: new THREE.Vector4() } } });
  const mesh = new THREE.Mesh(g, material); mesh.name = name; mesh.layers.set(2); mesh.renderOrder = 4; mesh.visible = false; scene.add(mesh);
  return mesh;
}

export function makeTorches(scene) {
  const ember = new THREE.MeshStandardMaterial({ color: '#1c1512', emissive: '#ff3c0a', emissiveIntensity: 0, roughness: 1, vertexColors: true });
  makePoles(scene, ember); const flames = makeFlames(scene, torches.map(({ x, z }, n) => ({ at: [x, ground(x, z) + HEARTH, z], seed: .19 + n * .43, sparks: build.lite ? 9 : 18 }))), { burn, glow } = flames.material.uniforms;
  return {
    lamps: torches.map(({ x, z }) => ({ x, y: ground(x, z) + HEARTH + .3, z, afterDark: true, power: .85, reach: 9, tall: 2.6, color: [1, .50, .19] })),
    /** `dark`: 0 by day, 1 at night. */
    update(dark, time) {
      flames.visible = dark > .01; burn.value = dark; glow.value = dark * (build.lite ? .5 : .34);
      ember.emissiveIntensity = dark * .45 * (1 + Math.sin(time * 3.7) * .14 + Math.sin(time * 9.1) * .08);
    },
  };
}
