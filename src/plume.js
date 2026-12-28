// What the fire sends up: smoke and steam, sparks, glowing splinters and flakes of ash. Each piece has its own weight, speed
// and temperature and is carried by the gas of gas.js while it is over the fire and by the wind after that. There is a fixed
// number of each; whatever is over is used again.
import * as THREE from 'three';
import { build } from './performance.js';
import { shared, hazeFor, hazeGLSL } from './shared.js';
import { glowGLSL, swirlMap } from './flames.js';

const { min, max, exp, sin, cos, sqrt, random } = Math, rise = (x, a, b) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
const each = (g, name, size, count) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(count * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };

const smokeVertex = `attribute vec4 spot,look;varying vec2 at;varying vec4 vLook;varying vec3 vWorld;varying vec4 vAir;varying vec3 vFire;varying float vSize;uniform vec4 uFire;
#define QUICK_FOG
${hazeGLSL}
void main(){at=position.xy;vLook=look;vSize=spot.w;vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),top=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vWorld=spot.xyz+(right*at.x+top*at.y)*spot.w;
 vec3 way=uFire.xyz-spot.xyz;float r2=dot(way,way);vFire=vec3(1.,.44,.15)*uFire.w/(.35+1.9*r2);vAir=hazeAt(vWorld-cameraPosition);gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);}`;
const smokeFragment = `precision highp sampler3D;varying vec2 at;varying vec4 vLook;varying vec3 vWorld;varying vec4 vAir;varying vec3 vFire;varying float vSize;uniform sampler3D swirl;uniform vec3 sky,sun,uSunDir2;uniform float uTime;
// How thick the smoke is at a spot of this puff; neighbours share one flow, so together they are one cloud.
float thickAt(vec3 p,float r){vec3 q=p*.62-vec3(0.,uTime*.16,0.)+vLook.z*.11;vec3 f=texture(swirl,q).xyz-.5;float n=texture(swirl,p*1.35-vec3(0.,uTime*.30,0.)+f*.55).y-.5;
 #ifdef FINE
 n+=(texture(swirl,p*3.1-vec3(0.,uTime*.42,0.)+f*.9).z-.5)*.45;
 #endif
 float d=clamp((1.-r*r)*.95-.25+n*(1.65-.8*vLook.w),0.,1.);return d*(.4+.6*d);}
void main(){float r=length(at);if(r>1.)discard;float d=thickAt(vWorld,r)*smoothstep(1.,.55,r);if(d<.01)discard;
 vec3 n=vec3(at,sqrt(max(0.,1.-r*r)));vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),top=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]),N=normalize(right*n.x+top*n.y+vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2])*n.z);
 // The side towards the light is bright, what lies behind more smoke is not; the fire lights it from below.
 float past=thickAt(vWorld+uSunDir2*vSize*.45,r),shade=exp(-past*1.6),through=pow(max(0.,dot(normalize(vWorld-cameraPosition),uSunDir2)),6.);
 vec3 c=sky*(.78+.22*N.y)+sun*(.30*max(0.,dot(N,uSunDir2)*.6+.4)+.9*through)*shade+vFire*(.55-.45*N.y)*(1.-.5*d);
 c*=mix(vec3(.50,.51,.54),vec3(.92,.94,.97),vLook.y);float a=d*vLook.x*smoothstep(.15,.7,length(vWorld-cameraPosition));gl_FragColor=vec4(c*vAir.a+vAir.rgb,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 gl_FragColor=vec4(gl_FragColor.rgb*a,a);}`;

const bitVertex = `attribute vec4 spot,look;attribute vec3 way;varying vec2 at;varying vec4 vLook;varying float vShare;varying float clear;uniform float uView;
#define QUICK_FOG
${hazeGLSL}
void main(){at=position.xy;vLook=look;vec4 mv=viewMatrix*vec4(spot.xyz,1.);vec3 v=(viewMatrix*vec4(way,0.)).xyz;float far=max(.05,-mv.z),fine=far*1.35/(uView*projectionMatrix[1][1]*.5);
 float wide=max(spot.w,fine);vShare=min(1.,spot.w/fine);vec2 run=v.xy*look.w;float l=length(run);vec2 dir=l>1e-5?run/l:vec2(0.,1.);l=min(l,.16);vShare*=sqrt(wide/(wide+l*.5));
 mv.xy+=dir*position.y*(wide+l*.5)+vec2(dir.y,-dir.x)*position.x*wide;clear=hazeAt(spot.xyz-cameraPosition).a;gl_Position=projectionMatrix*mv;}`;
const bitFragment = `varying vec2 at;varying vec4 vLook;varying float vShare;varying float clear;uniform vec3 sky;uniform vec4 uFire;uniform float bright;
${glowGLSL}
void main(){float r=length(at);if(r>1.)discard;float soft=smoothstep(1.,.35,r);vec3 c=glowAt(vLook.x,.55)*bright*vShare*soft;float a=0.;
 // Ash is a grey flake that has stopped glowing.
 if(vLook.y>.5){a=smoothstep(1.,.6,r)*vShare*vLook.z;c+=(sky*.55+vec3(1.,.47,.17)*uFire.w*.10)*a;}
 gl_FragColor=vec4(c*clear,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 gl_FragColor.a=a;}`;

/** `at`: the middle of the ash; `gas`: gas.js, asked for the flow over the fire. */
export function makePlume(scene, gas, at, floor) {
  const PUFFS = build.lite ? 18 : 34, BITS = build.lite ? 30 : 72, swirl = { value: swirlMap() }, sky = { value: new THREE.Color() }, sun = { value: new THREE.Color() }, flow = {};
  const puffs = Array.from({ length: PUFFS }, () => ({ age: 1, life: 0 })), bits = Array.from({ length: BITS }, () => ({ kind: 0, life: 0, age: 1 })), order = puffs.map((_, i) => i);
  const sg = quad(), sSpot = each(sg, 'spot', 4, PUFFS), sLook = each(sg, 'look', 4, PUFFS), bg = quad(), bSpot = each(bg, 'spot', 4, BITS), bLook = each(bg, 'look', 4, BITS), bWay = each(bg, 'way', 3, BITS);
  const mesh = (g, name, vertexShader, fragmentShader, uniforms, renderOrder) => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ name, vertexShader, fragmentShader, uniforms: { ...hazeFor(), uTime: shared.uTime, uFire: shared.uFire, sky, sun, uSunDir2: shared.uSunDir, swirl, ...uniforms }, defines: build.lite ? {} : { FINE: 1 }, transparent: true, premultipliedAlpha: true, depthWrite: false })); m.name = name; m.layers.set(2); m.frustumCulled = false; m.renderOrder = renderOrder; m.visible = false; scene.add(m); return m; };
  const smoke = mesh(sg, 'smoke', smokeVertex, smokeFragment, {}, 3), dust = mesh(bg, 'sparks', bitVertex, bitFragment, { uView: shared.uView, bright: { value: build.lite ? 7 : 42 } }, 5); let puffDue = 0, steamDue = 0, ashDue = 1, emberDue = 1;
  const free = pool => pool.find(b => b.age >= b.life);

  /** A burst of sparks out of a log, some of them heavy splinters that drop beside the fire. */
  function burst(x, y, z, strength, n = Math.round((build.lite ? 1.5 : 2.5) + strength * (build.lite ? 6 : 13))) {
    for (let i = 0; i < n; i++) { const b = free(bits); if (!b) return; const a = random() * 6.283, heavy = random() < .10 + .10 * strength, out = heavy ? .3 + 1.1 * strength * random() : .3 + 3 * strength * random();
      Object.assign(b, { kind: heavy ? 1 : 0, x: at[0] + x, y: at[1] + y, z: at[2] + z, vx: cos(a) * out, vy: heavy ? .8 + 1.7 * random() * (.5 + strength) : 1.6 + 3 * random(), vz: sin(a) * out, hot: heavy ? 1500 + 200 * random() : 1550 + 350 * random(), age: 0, life: heavy ? 2.2 + 1.6 * random() : .9 + 2.9 * random() ** 1.5, size: heavy ? .0032 + .0022 * random() : .0011 + .0013 * random(), drag: heavy ? 1.6 : 15 + 22 * random(), cool: heavy ? .16 : .09 + .24 * random(), seed: random() * 40 }); }
  }
  /** A single thin wisp, as from a fish on its skewer. */
  function wisp(x, y, z, dense, white) { const b = free(puffs); if (b) Object.assign(b, { x, y, z, vx: 0, vy: .5, vz: 0, age: 0, life: 1.3 + .8 * random(), size: .035, grow: .11, dense, white, seed: random() * 9 }); }
  return {
    smoke, dust, burst, wisp,
    get alive() { return bits.filter(b => b.age < b.life).length; },
    update(dt, { fire, wind, ambient, sunlight, camera, clouds = 1 }) {
      sky.value.copy(ambient); sun.value.copy(sunlight); const top = max(.35, gas.state.tall), wx = wind.x, wz = wind.z, breeze = Math.hypot(wx, wz);
      // Smoke leaves the flames where they end; steam leaves wet wood and wet stones.
      const make = (steam, dense) => { const b = free(puffs); if (!b) return; const a = random() * 6.283, r = steam ? .25 + .3 * random() : .07 * random(); Object.assign(b, { x: at[0] + (steam ? 0 : gas.state.x) + cos(a) * r, y: at[1] + (steam ? .10 + .25 * random() : top * (.62 + .25 * random())), z: at[2] + (steam ? 0 : gas.state.z) + sin(a) * r, vx: wx * .3, vy: steam ? .55 : 1.25, vz: wz * .3, age: 0, life: steam ? 1.5 + random() : (build.lite ? 4.2 : 5.2) + 1.6 * random(), size: steam ? .10 : .11, grow: steam ? .26 : .19 + .07 * random(), dense, white: steam ? 1 : fire.white, seed: random() * 9 }); };
      puffDue -= dt * clouds; if (puffDue < 0 && fire.smoke > .03) { puffDue = build.lite ? .32 : .20; make(false, fire.smoke); } steamDue -= dt; if (steamDue < 0 && fire.steam > .05) { steamDue = .16 / max(.12, fire.steam); make(true, min(.55, .22 + .4 * fire.steam)); }
      let shown = 0; for (const b of puffs) { if (b.age >= b.life) continue; b.age += dt; const k = min(1, dt * .75), t = b.age; b.vx += (wx * (.55 + .45 * rise(b.y - at[1], .3, 2.5)) + .16 * sin(t * 1.9 + b.seed * 5) - b.vx) * k; b.vz += (wz * (.55 + .45 * rise(b.y - at[1], .3, 2.5)) + .16 * cos(t * 1.6 + b.seed * 7) - b.vz) * k; b.vy += (.42 - b.vy) * min(1, dt * .55); b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.size += dt * b.grow * (1 + .5 * breeze) / sqrt(1 + t * .35); shown++; }
      smoke.visible = shown > 0; if (shown) { const c = camera.position, far = b => b.age < b.life ? (b.x - c.x) ** 2 + (b.y - c.y) ** 2 + (b.z - c.z) ** 2 : -1; order.sort((i, j) => far(puffs[j]) - far(puffs[i])); let n = 0; for (const i of order) { const b = puffs[i]; if (b.age >= b.life) continue; const life = b.age / b.life; sSpot.setXYZW(n, b.x, b.y, b.z, b.size); sLook.setXYZW(n, b.dense * rise(life, 0, .14) * (1 - life) ** 1.5 * min(1, .11 / b.size) ** .35, b.white, b.seed, life); n++; } sg.instanceCount = n; sSpot.needsUpdate = sLook.needsUpdate = true; }

      // Now and then a single ember lets go and rides up with the hot air.
      emberDue -= dt; if (emberDue < 0 && fire.level > .2) { emberDue = (build.lite ? .9 : .5) * (.3 + 1.4 * random()) / fire.level; const a = random() * 6.283, r = .15 * random(); burst(cos(a) * r, .12 + .2 * random(), sin(a) * r, 0, 1); }
      ashDue -= dt; if (ashDue < 0 && fire.level > .15) { ashDue = (build.lite ? 1.1 : .5) / fire.level * (.5 + random()); const b = free(bits), a = random() * 6.283, r = .16 * random(); if (b) Object.assign(b, { kind: 2, x: at[0] + cos(a) * r, y: at[1] + .25, z: at[2] + sin(a) * r, vx: 0, vy: 1, vz: 0, hot: 1150 + 150 * random(), age: 0, life: 4 + 3 * random(), size: .0022 + .0022 * random(), drag: 17, cool: .8, seed: random() * 40 }); }
      let n = 0; for (const b of bits) {
        if (b.age >= b.life) continue; b.age += dt; const X = b.x - at[0], Y = b.y - at[1], Z = b.z - at[2]; let gx = wx, gy = 0, gz = wz; const inside = gas.sample(X, Y, Z, flow);
        if (inside) { gx = flow.x; gy = flow.y; gz = flow.z; } else if (Y > .5) { const lean = Math.hypot(X - wx * .5 * Y, Z - wz * .5 * Y) / (.25 + .16 * Y); gy = 1.5 * exp(-lean * lean) * exp(-Y * .16) * fire.level; }
        const t = b.age, flutter = b.kind === 2 ? 1.1 : .55; gx += flutter * sin(t * 5.3 + b.seed) * .5 + flutter * .3 * sin(t * 11 + b.seed * 3); gz += flutter * cos(t * 4.7 + b.seed * 2) * .5; const k = 1 - exp(-dt * b.drag); b.vx += (gx - b.vx) * k; b.vz += (gz - b.vz) * k; b.vy += (gy - 9.8 / b.drag * (b.kind === 2 ? .8 : 1) - b.vy) * k; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        const ground = floor(b.x, b.z) + .006; if (b.y < ground) { b.y = ground; b.vy = b.kind === 1 && b.vy < -.8 ? -b.vy * .22 : 0; b.vx *= .3; b.vz *= .3; if (b.kind === 0) b.life = min(b.life, b.age + .3); } b.hot -= (b.hot - 300) * b.cool * dt * (1 + .4 * breeze);
        const life = b.age / b.life, twinkle = 1 + .05 * sin(t * 31 + b.seed) * sin(t * 13 + b.seed * 5); bSpot.setXYZW(n, b.x, b.y, b.z, b.size * (b.kind === 2 ? 1 + .4 * sin(t * 7 + b.seed) : 1)); bLook.setXYZW(n, b.hot * twinkle, b.kind === 2 ? 1 : 0, (1 - life) * min(1, b.age * 2), b.kind === 2 ? 0 : .016); bWay.setXYZ(n, b.vx, b.vy, b.vz); n++;
      }
      dust.visible = n > 0; bg.instanceCount = n; if (n) bSpot.needsUpdate = bLook.needsUpdate = bWay.needsUpdate = true;
    },
  };
}
