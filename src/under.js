// The world below the surface. Whenever the eye is in the river (a dive, or somebody dipping) the air of the valley gives way
// to water: what it takes from the light and gives back of it, shafts of sun that wander with the ripples, specks adrift, and air
// that went down with whoever dived and hurries up again. The surface seen from beneath is river.js, what lies on the bed riverbed.js.
import * as THREE from 'three';
import { riverX, riverWidth, waterAt, flood, FLOOD } from './landscape.js';
import { bedAt } from './riverbed.js';
import { shared, hazeFor, hazeGLSL } from './shared.js';
import { build } from './performance.js';

const { clamp, lerp } = THREE.MathUtils, AWAY = -1e4;
/** Is this spot in the river at all, banks under a flood included? */
export const inRiver = (x, z) => Math.abs(x - riverX(z)) < riverWidth(z) + (flood.rise > .02 ? 1.2 : 0);
/** Metres of water over a point, below zero in the air. */
export const depthOver = p => inRiver(p.x, p.z) ? waterAt(p.z) - p.y : -9;

export function makeUnder(scene, river, { hide = [], sunk = [] } = {}) {
  const lite = build.lite, group = new THREE.Group(); group.name = 'inside the river'; group.visible = false; group.userData.moves = true; scene.add(group);
  const strength = { value: 1 }, light = { value: new THREE.Color(1, 1, 1) }, bent = { value: new THREE.Vector3(0, 1, 0) }, uniforms = { ...hazeFor(), uTime: shared.uTime, waves: { value: river.waves }, light, strength, bent };
  const film = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n', add = (mesh, order) => { mesh.frustumCulled = false; mesh.renderOrder = order; mesh.layers.set(2); group.add(mesh); return mesh; };

  // ── Shafts: each stays where it is in the river while the eye moves past it, and brightens as a ripple gathers the sun above it ──
  const many = lite ? 60 : 170, box = 13, quad = new THREE.InstancedBufferGeometry(), flat = new THREE.PlaneGeometry(1, 1, 1, 6).translate(0, -.5, 0); quad.index = flat.index; for (const k of ['position', 'uv']) quad.setAttribute(k, flat.attributes[k]);
  { const own = new Float32Array(many * 4); for (let i = 0; i < own.length; i++) own[i] = Math.random(); quad.setAttribute('own', new THREE.InstancedBufferAttribute(own, 4)); quad.instanceCount = many; }
  add(new THREE.Mesh(quad, new THREE.ShaderMaterial({ name: 'shafts', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms, vertexShader: `attribute vec4 own;uniform vec3 bent;uniform float uTime;uniform sampler2D waves;uniform vec4 uDeep;varying vec2 vUv;varying float vOn;varying vec3 vWorld;
      void main(){vUv=vec2(uv.x,-position.y);vec2 home=own.xy*${box}.,at=cameraPosition.xz+mod(home-cameraPosition.xz,${box}.)-${(box / 2).toFixed(1)};vec3 top=vec3(at.x,uDeep.w,at.y),axis=-bent;float tall=1.5+own.z*.7;
       vec3 p=top+axis*(-position.y)*tall,side=normalize(cross(axis,normalize(p-cameraPosition)));p+=side*position.x*(.05+.24*own.w*own.w)*(1.+1.3*vUv.y);
       float a=texture2D(waves,home*.043+uTime*vec2(.021,.013)).b,b=texture2D(waves,home*.071-uTime*vec2(.017,.026)).b;float far=length(at-cameraPosition.xz);vOn=smoothstep(.80,1.34,a+b)*(.45+.55*own.z)*smoothstep(${(box / 2).toFixed(1)},3.4,far)*smoothstep(.35,1.1,far);vWorld=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform vec3 light;uniform float strength;varying vec2 vUv;varying float vOn;varying vec3 vWorld;${hazeGLSL}void main(){float x=abs(vUv.x-.5)*2.,a=(1.-x*x);a*=a;a*=(.72+.28*sin(vUv.x*17.+vWorld.x*9.))*smoothstep(0.,.42,vUv.y)*exp(-vUv.y*1.1)*smoothstep(1.,.55,vUv.y);vec4 h=waterHaze(vWorld-cameraPosition);gl_FragColor=vec4(light*(a*vOn*strength*h.a),1.);${film}}` })), 6);

  // ── Specks adrift, and bubbles ──
  const dust = lite ? 220 : 620, specks = new THREE.BufferGeometry(); { const p = new Float32Array(dust * 3), l = new Float32Array(dust); for (let i = 0; i < dust; i++) { p.set([Math.random() * 7, Math.random() * 2.4, Math.random() * 7], i * 3); l[i] = Math.random(); } specks.setAttribute('position', new THREE.BufferAttribute(p, 3)); specks.setAttribute('luck', new THREE.BufferAttribute(l, 1)); }
  add(new THREE.Points(specks, new THREE.ShaderMaterial({ name: 'specks', transparent: true, depthWrite: false, uniforms: { ...uniforms, flow: river.uniforms.flow, uView: shared.uView }, vertexShader: `attribute float luck;uniform float uTime,flow,uView;uniform vec4 uDeep;varying float vA;varying vec3 vWorld;
      void main(){vec3 box=vec3(7.,2.4,7.),p=position+vec3(sin(uTime*.31+luck*40.)*.14,sin(uTime*.23+luck*70.)*.08-uTime*.006*luck,flow*.35);p=mod(p-cameraPosition+box*.5,box)-box*.5+cameraPosition;float d=length(p-cameraPosition);vA=smoothstep(3.4,1.6,d)*smoothstep(.10,.45,d)*(.25+.75*luck)*step(p.y,uDeep.w-.02);vWorld=p;vec4 e=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*e;gl_PointSize=clamp(uView*(.0022+.0045*luck*luck)/max(.1,-e.z),1.,9.);}`,
    fragmentShader: `uniform vec3 light;varying float vA;varying vec3 vWorld;${hazeGLSL}void main(){float r=length(gl_PointCoord-.5);vec4 h=waterHaze(vWorld-cameraPosition);gl_FragColor=vec4((light*.55+uDeep.rgb)*h.a+h.rgb,smoothstep(.5,.1,r)*vA*.5);${film}}` })), 7);
  const most = lite ? 70 : 180, air = { p: new Float32Array(most * 3), size: new Float32Array(most), v: Array.from({ length: most }, () => ({ x: 0, z: 0, up: 0, life: 0, t: 0, r: 0 })) }, foam = new THREE.BufferGeometry(); foam.setAttribute('position', new THREE.BufferAttribute(air.p, 3)); foam.setAttribute('size', new THREE.BufferAttribute(air.size, 1));
  const bubbles = add(new THREE.Points(foam, new THREE.ShaderMaterial({ name: 'bubbles', transparent: true, depthWrite: false, uniforms: { ...uniforms, uView: shared.uView }, vertexShader: 'attribute float size;uniform float uView;varying vec3 vWorld;varying float vOn;void main(){vOn=step(.0001,size);vWorld=position;vec4 e=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*e;gl_PointSize=clamp(uView*2.2*size/max(.06,-e.z),0.,120.)*vOn;}',
    fragmentShader: `uniform vec3 light;varying vec3 vWorld;varying float vOn;${hazeGLSL}void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q);if(r>1.||vOn<.5)discard;float rim=smoothstep(.55,.95,r)*smoothstep(1.,.93,r),top=smoothstep(.34,.0,length(q-vec2(-.30,-.42)));vec4 h=waterHaze(vWorld-cameraPosition);gl_FragColor=vec4((light*.9+uDeep.rgb*2.)*h.a+h.rgb,(rim*.75+top*.9+.07)*h.a);${film}}` })), 8);
  let next = 0, clock = 0;
  /** Air let go at a point: `many` bubbles, spread over `wide` metres. */
  function breathe(x, y, z, count = 20, wide = .2) { for (let i = 0; i < count; i++) { const k = next++ % most, b = air.v[k]; air.p[k * 3] = x + (Math.random() - .5) * wide; air.p[k * 3 + 1] = y + (Math.random() - .5) * wide * .7; air.p[k * 3 + 2] = z + (Math.random() - .5) * wide; b.x = (Math.random() - .5) * .5; b.z = (Math.random() - .5) * .5; b.r = .0035 + .013 * Math.random() ** 2.6; b.up = .22 + b.r * 22; b.life = 1; b.t = Math.random() * 9; } }

  const clear = new THREE.Color('#53ada6'), brown = new THREE.Color('#b58d50'), tint = new THREE.Color(), kept = new Map(), eye = new THREE.Vector3(); let on = false;
  return {
    group, breathe, get on() { return on; },
    /** Before the picture is drawn: is the eye under water, and what does the water look like today? */
    update(dt, camera, { night = 0, day = 1, ambient }) {
      eye.copy(camera.position); const deep = depthOver(eye), now = deep > .012; clock += dt;
      if (now !== on) { on = now; group.visible = on; for (const o of hide) { if (on) { kept.set(o, o.visible); o.visible = false; } else o.visible = kept.get(o) ?? true; } for (const u of sunk) u.value = on ? 1 : 0; river.refresh(); }
      else if (on) for (const o of hide) o.visible = false;
      for (let k = 0, live = false; k < most; k++) { const b = air.v[k], i = k * 3; if (b.life <= 0) { if (air.size[k]) { air.size[k] = 0; live = true; } continue; } b.t += dt * 9; air.p[i] += (b.x + Math.sin(b.t) * .10) * dt; air.p[i + 2] += (b.z + Math.cos(b.t * .8) * .10 + .12) * dt; air.p[i + 1] += b.up * dt; b.x *= 1 - dt * 2; b.z *= 1 - dt * 2; air.size[k] = b.r; if (air.p[i + 1] > waterAt(air.p[i + 2]) - .006) b.life = 0; }
      foam.attributes.position.needsUpdate = foam.attributes.size.needsUpdate = true; if (!on) { shared.uDeep.value.w = AWAY; return; }
      const mud = clamp(flood.rise / FLOOD, 0, 1), sun = shared.uSunColor.value, g = shared.uDeep.value, share = 1 - mud * .12;
      // Water evens out whatever colour the light had.
      tint.copy(clear).lerp(brown, mud * .92); { const r = ambient.r * .85 + sun.r * .6, gr = ambient.g * .85 + sun.g * .6, b = ambient.b * .85 + sun.b * .6, even = (r + gr + b) / 3; tint.r *= lerp(r, even, .6); tint.g *= lerp(gr, even, .6); tint.b *= lerp(b, even, .6); }
      g.set(tint.r * share, tint.g * share, tint.b * share, waterAt(eye.z));
      shared.uSilt.value.set(lerp(.15, .95, mud) + night * .10, (1 - night) * (1 - mud * .8), 0, 0);
      // The sun stands higher under water than above it.
      const s = shared.uSunDir.value, flat2 = Math.hypot(s.x, s.z), low = Math.min(.70, flat2 / 1.333), up = Math.sqrt(1 - low * low); bent.value.set(s.x / (flat2 || 1) * low, up, s.z / (flat2 || 1) * low); light.value.copy(sun).multiplyScalar(.8).lerp(tint, .35); strength.value = .30 * (1 - night) * (1 - mud) * day;
    },
  };
}
