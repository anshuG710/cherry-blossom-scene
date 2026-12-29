import * as THREE from 'three';
import { ground, riverX, riverWidth, riverSlope, waterAt } from './landscape.js';
import { advancePetal } from './weather.js';
import { shared, extend, translucent, matte, hashGLSL, windGLSL, valleyGLSL, terrain } from './shared.js';
import { build } from './performance.js';
import { shelterPlaces, shelterRoof } from './places.js';

let seed = 41729;
const rand = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
const range = (a, b) => a + (b - a) * rand();

// The loose petal sits in the atlas at column 1 of the lower row.
function petalGeometry(size) {
  const g = new THREE.PlaneGeometry(size, size, 2, build.lite ? 1 : 3).rotateX(-Math.PI / 2), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / size, z = p.getZ(i) / size; p.setY(i, size * (.55 * x * x + .32 * z * z - .06)); uv.setXY(i, .25 + (uv.getX(i) * .76 + .12) * .25, (uv.getY(i) * .80 + .10) * .5); }
  g.computeVertexNormals(); return g;
}
function petalMaterial(atlas) {
  const material = matte({ plain: true, map: atlas, alphaTest: .4, roughness: .55, side: THREE.DoubleSide });
  material.userData.bare = true; extend(material, 'petal-year', { uYear: shared.uYear }, shader => { shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uYear;').replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\nif(uYear.x<.4){float l=dot(diffuseColor.rgb,vec3(.33));diffuseColor.rgb=mix(vec3(.62,.20,.04),vec3(.50,.27,.05),fract(l*17.))*(.4+l);}'); });
  return translucent(material, 1, '#ffc6d4');
}

/** Petals that leave real branches, ride the wind, then settle on the grass or drift away downstream. */
export function makePetals(scene, assets, trees, tier, flow) {
  const count = build.lite ? 420 : [700, 1600, 2600][tier], restingCount = [900, 2400, 4600][tier], material = petalMaterial(assets.color.blossom);
  const geometry = petalGeometry(.075), flying = new THREE.InstancedMesh(geometry, material, count), resting = new THREE.InstancedMesh(geometry, material, restingCount);
  for (const mesh of [flying, resting]) { mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.layers.set(2); scene.add(mesh); }
  flying.name = 'falling petals'; resting.name = 'resting petals'; resting.count = 0;
  const particles = [], source = new THREE.Vector3(), wind = {}, surface = {}, d = new THREE.Object3D(), color = new THREE.Color(), zero = new THREE.Matrix4().makeScale(0, 0, 0), born = new Float32Array(restingCount); let next = 0;
  function respawn(p, early = false) {
    trees[rand() < .68 ? 0 : 1].source(source, rand());
    Object.assign(p, { x: source.x, y: source.y - .1, z: source.z, age: 0, rest: 0, state: 'air', vx: 0, vy: 0, vz: 0, phase: range(0, 6.28), speed: range(.5, 1.35), size: range(.85, 1.35) });
    (p.tint ||= new THREE.Color()).setRGB(1, range(.86, .98), range(.90, 1)); flying.setColorAt(p.index, p.tint); flying.instanceColor.needsUpdate = true;
    if (early) { p.y -= range(0, source.y - .5); p.x += range(-6, 6); p.z += range(-6, 6); p.y = Math.max(p.y, ground(p.x, p.z) + .3); }
  }
  for (let i = 0; i < count; i++) { const p = { index: i }; respawn(p, true); particles.push(p); }
  function settle(x, y, z, turn, size, tint, time) {
    d.position.set(x, y, z); d.rotation.set(range(-.35, .35), turn, range(-.35, .35)); d.scale.setScalar(size); d.updateMatrix(); resting.setMatrixAt(next, d.matrix); resting.setColorAt(next, tint); born[next] = time;
    next = (next + 1) % restingCount; resting.count = Math.min(resting.count + 1, restingCount); resting.instanceMatrix.needsUpdate = true; resting.instanceColor.needsUpdate = true;
  }
  // The carpet that has already gathered under the crowns before anyone arrives; it lies among the blades.
  for (let i = 0; i < restingCount * .7; i++) { const t = trees[rand() < .7 ? 0 : 1].root.position, a = range(0, 6.28), r = Math.sqrt(rand()) * 11, x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r; if (Math.abs(x - riverX(z)) < riverWidth(z) + .2) continue; settle(x, ground(x, z) + range(.02, .20) * Math.min(1, r / 4), z, range(0, 6.28), range(.85, 1.35), color.setRGB(1, range(.86, .98), range(.90, 1)), range(-90, 0)); }
  const raft = petalRaft(assets.color.blossom, build.lite ? 1500 : [1200, 3200, 6400][tier], flow); scene.add(raft);
  const state = { density: 1 };
  return { flying, resting, raft, material, state, update(dt, time, strength, amount, riverSpeed) {
    flying.count = Math.floor(count * Math.min(1, amount) * state.density);
    for (let i = 0; i < flying.count; i++) {
      const p = particles[i]; surface.water = Math.abs(p.x - riverX(p.z)) < riverWidth(p.z); surface.level = waterAt(p.z); surface.height = surface.water ? surface.level + .025 : Math.max(ground(p.x, p.z) + .05, Math.abs(p.x - riverX(p.z)) < riverWidth(p.z) + 2 ? surface.level + .025 : -9); surface.slope = riverSlope(p.z);
      if (advancePetal(p, dt, time, strength, riverSpeed, surface, wind, amount)) respawn(p);
      if (p.state === 'ground') { settle(p.x, p.y + range(0, .12), p.z, p.phase, p.size, p.tint, time); respawn(p); }
      const air = p.state === 'air'; d.position.set(p.x, air ? p.y : waterAt(p.z) + .025, p.z);
      if (air) d.rotation.set(Math.sin(time * p.speed * 2.1 + p.phase) * 1.2, time * .9 * p.speed + p.phase, Math.cos(time * 1.7 * p.speed + p.phase) * 1.1); else d.rotation.set(0, p.phase + time * .05, 0);
      d.scale.setScalar(p.size * (air ? 1 : Math.max(0, Math.min(1, (32 - p.rest) / 5)))); d.updateMatrix(); flying.setMatrixAt(i, d.matrix);
    }
    raft.geometry.instanceCount = Math.floor(raft.userData.full * Math.min(1, .35 + amount * .7) * state.density);
    flying.instanceMatrix.needsUpdate = true;
    for (let j = 0; j < resting.count; j++) if (time - born[j] > 150) { resting.setMatrixAt(j, zero); born[j] = Infinity; resting.instanceMatrix.needsUpdate = true; }
  } };
}

/** Hanaikada, the flower rafts: blossom that has gathered into drifts on the water and rides the current past the viewer. */
function petalRaft(atlas, count, flow) {
  const LONG = 84, WIDE = .97, size = .082, flat = new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), uv = flat.attributes.uv, g = new THREE.InstancedBufferGeometry(), at = new Float32Array(count * 4);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, .25 + (uv.getX(i) * .76 + .12) * .25, (uv.getY(i) * .80 + .10) * .5);
  g.index = flat.index; for (const k of ['position', 'uv', 'normal']) g.setAttribute(k, flat.attributes[k]);
  // Drifts are long and narrow, thickest in the slack water along both banks; a few petals travel alone.
  const wave = (z, s) => Math.sin(z * 6.2832 / LONG * 9 + s * 4.1) + Math.sin(z * 6.2832 / LONG * 23 - s * 7.3 + 1.7) * .7 + Math.sin(z * 6.2832 / LONG * 41 + s * 15 + .6) * .5;
  for (let i = 0; i < count;) { const z = rand() * LONG, s = rand() * 2 - 1, lone = rand() < .16; if (!lone && wave(z, s) < 1.5 - Math.abs(s) ** 2 * 1.3 - rand() * .5) continue; at.set([z, s * WIDE, rand(), rand()], i * 4); i++; }
  g.setAttribute('afloat', new THREE.InstancedBufferAttribute(at, 4)); g.instanceCount = count;
  const material = petalMaterial(atlas); material.side = THREE.FrontSide; material.color.set('#ffdde7');
  extend(material, 'raft', { flow, uTime: shared.uTime, uFlood: shared.uFlood }, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 afloat;uniform float flow,uTime;${valleyGLSL}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(vec3((afloat.z-.5)*.5,1.,(afloat.w-.5)*.5));')
      .replace('#include <begin_vertex>', `float eyeZ=cameraPosition.z-${(LONG * .32).toFixed(1)},rz=mod(afloat.x+flow*(.92+.10*(1.-abs(afloat.y)))-eyeZ+${(LONG / 2).toFixed(1)},${LONG.toFixed(1)})-${(LONG / 2).toFixed(1)}+eyeZ;
        float s=afloat.y+sin(uTime*.11+afloat.z*6.3+rz*.21)*.035;vec2 mid=vec2(riverX(rz)+s*riverWidth(rz),rz);float turn=afloat.z*6.283+uTime*(afloat.w-.5)*.16,grown=(.75+.6*afloat.w)*smoothstep(${(LONG / 2).toFixed(1)},${(LONG / 2 - 8).toFixed(1)},abs(rz-eyeZ));
        vec3 transformed=vec3(mid.x+(cos(turn)*position.x-sin(turn)*position.z)*grown,waterAt(rz)+.014+.006*sin(uTime*1.3+rz*1.9+s*5.)+afloat.z*.004,mid.y+(sin(turn)*position.x+cos(turn)*position.z)*grown);`);
  });
  const mesh = new THREE.Mesh(g, material); mesh.name = 'petals on the river'; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.layers.set(2); mesh.renderOrder = 3; mesh.userData.full = count; return mesh;
}

// The deer shelters keep the rain out: 1 beneath their roofs, 0 elsewhere.
const f = v => v.toFixed(4), dryGLSL = `float dryAt(vec3 p){float dry=0.;vec2 q;${shelterPlaces.map(s => `q=p.xz-vec2(${f(s.x)},${f(s.z)});q=abs(vec2(q.x*${f(Math.cos(s.angle))}-q.y*${f(Math.sin(s.angle))},q.x*${f(Math.sin(s.angle))}+q.y*${f(Math.cos(s.angle))}));dry=max(dry,step(q.x,${f(shelterRoof.x)})*step(q.y,${f(shelterRoof.z)})*step(p.y,${f(ground(s.x, s.z) + 3.7)}-q.y*.76));`).join('')}return dry;}
`;
/** Weather you can see in the air: a wrapped volume of rain, splashes, and gusts thick with blossom. All motion is on the GPU. */
export function makeWeatherAir(scene, assets, tier) {
  // Phones draw fewer drops and petals, but gather them ahead of the viewer, so the air looks just as full.
  const near = build.lite, veil = near ? { box: 'vec3(17.,13.,17.)', fade: 'inside(p-eye,box)', alpha: '.40' } : { box: 'vec3(38.,22.,38.)', fade: 'smoothstep(19.,8.,d)', alpha: '.30' };
  const gale = near ? { box: 'vec3(18.,12.,18.)', fade: 'inside(p-eye,box)', most: 2400 } : { box: 'vec3(46.,20.,46.)', fade: 'smoothstep(23.,17.,d)', most: [1400, 4200, 8500][tier] };
  const amounts = { rain: { value: 0 }, storm: { value: 0 }, snow: { value: 0 } }, eye = { value: new THREE.Vector3() }, light = { value: new THREE.Color(1, 1, 1) };
  const instanced = (base, count, ranked) => { const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k of ['position', 'uv', 'normal']) g.setAttribute(k, base.attributes[k]); const a = new Float32Array(count * 4); for (let i = 0; i < a.length; i++) a[i] = i % 4 === 3 && ranked ? (i >> 2) / count : rand(); g.setAttribute('seed4', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = count; return g; };
  const base = { uTime: shared.uTime, uWind: shared.uWind, uDrift: shared.uDrift, uFallen: shared.uFallen, uView: shared.uView, eye, light };
  const common = `attribute vec4 seed4;uniform vec3 eye,uDrift,uFallen;${windGLSL}${dryGLSL}
    float inside(vec3 q,vec3 box){vec3 rim=smoothstep(.5,.36,abs(q)/box);return rim.x*rim.y*rim.z;}
`;
  const rain = new THREE.Mesh(instanced(new THREE.PlaneGeometry(1, 1), [2600, 6500, 12000][tier]), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...base, amount: amounts.rain }, side: THREE.DoubleSide,
    vertexShader: `${common}uniform float amount,uView;varying vec2 vUv;varying float vFade;void main(){vUv=uv;
      vec3 box=${veil.box};vec3 fall=normalize(windAt(vec2(0.))*.34+vec3(0.,-1.,0.));float speed=15.+seed4.w*5.;
      vec3 p=seed4.xyz*box+uFallen*speed;p=mod(p-eye+box*.5,box)-box*.5+eye;
      vec3 toEye=cameraPosition-p;float d=length(toEye);vec3 side=normalize(cross(fall,toEye));float on=step(seed4.w,amount)*(1.-dryAt(p));
      float wide=.0045+.0009*d,drawn=max(wide,1.5*d/uView);                          // never thinner than a pixel, only fainter
      p+=side*position.x*drawn*on+fall*position.y*(.42+.35*seed4.w)*on;vFade=${veil.fade}*smoothstep(.6,2.2,d)*on*(.45+.55*wide/drawn);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform vec3 light;varying vec2 vUv;varying float vFade;void main(){float a=smoothstep(.5,.1,abs(vUv.x-.5))*smoothstep(0.,.25,vUv.y)*smoothstep(1.,.6,vUv.y);gl_FragColor=vec4(light*1.15,a*vFade*${veil.alpha});
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` }));
  // Snow: soft flakes that drift and turn on their way down, thick near the eye.
  const flakes = new THREE.Mesh(instanced(new THREE.PlaneGeometry(1, 1), near ? 2200 : [2600, 6000, 11000][tier]), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...base, amount: amounts.snow },
    vertexShader: `${common}uniform float amount,uView;varying vec2 vUv;varying float vFade;void main(){vUv=uv;vec3 box=${near ? 'vec3(17.,12.,17.)' : 'vec3(34.,20.,34.)'};float slow=.75+seed4.w*.6;
      vec3 p=seed4.xyz*box+vec3(uDrift.x*1.4,-uTime*slow*1.1,uDrift.z*1.4)+vec3(sin(uTime*.9*slow+seed4.y*50.),0.,cos(uTime*.8*slow+seed4.x*50.))*.35;p=mod(p-eye+box*.5,box)-box*.5+eye;float d=distance(p,cameraPosition),on=step(seed4.w,amount*1.02),wide=(.010+.012*fract(seed4.w*61.)),drawn=max(wide,1.8*d/uView);
      vec4 v=viewMatrix*vec4(p,1.);v.xy+=position.xy*drawn*on;vFade=on*smoothstep(.4,1.4,d)*inside(p-eye,box)*min(1.,.35+.65*wide*wide/(drawn*drawn));gl_Position=projectionMatrix*v;}`,
    fragmentShader: `uniform vec3 light;varying vec2 vUv;varying float vFade;void main(){float r=length(vUv-.5)*2.;gl_FragColor=vec4(light*1.9+.02,smoothstep(1.,.35,r)*vFade*.92);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); flakes.name = 'snowflakes';
  const splash = new THREE.Mesh(instanced(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), [500, 1400, 2600][tier]), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...base, ...terrain, amount: amounts.rain },
    vertexShader: `${common}${hashGLSL}${valleyGLSL}uniform float amount;varying vec2 vUv;varying float vLife;void main(){vUv=uv;float beat=uTime*(1.7+seed4.w)+seed4.z*9.;vLife=fract(beat);vec2 h=hash22(seed4.xy*91.+floor(beat)*.37);
      vec2 p2=eye.xz+(h-.5)*${near ? '17.' : '30.'};float by=bankAt(p2),y=max(by<2.?waterAt(p2.y)+.01:-9.,by<0.?-9.:groundAt(p2)+.02);vec3 p=vec3(p2.x,y,p2.y);vec3 toEye=cameraPosition-p;vec3 side=normalize(vec3(toEye.z,0.,-toEye.x));float s=(.05+.09*vLife)*step(seed4.w,amount)*(1.-dryAt(p));
      p+=side*position.x*s*1.5+vec3(0.,position.y*s,0.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform vec3 light;varying vec2 vUv;varying float vLife;void main(){vec2 q=vec2(abs(vUv.x-.5)*2.,vUv.y);float arc=smoothstep(.16,.0,abs(q.y-(.15+.85*q.x*(1.2-q.x*.5))*(.55+.45*vLife)))*step(.12,q.x);float drops=step(.55,fract(sin(floor(q.x*7.)*37.)*91.));gl_FragColor=vec4(light*1.2,arc*(.35+.65*drops)*(1.-vLife)*.42);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` }));
  // Petals the wind carries through the picture: a few on any day, a blizzard (hanami-fubuki) in the petal storm.
  const flurryMaterial = petalMaterial(assets.color.blossom);
  extend(flurryMaterial, 'flurry', { ...base, amount: amounts.storm }, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${common}uniform float amount;
      mat3 tumble(vec3 a){vec3 s=sin(a),c=cos(a);return mat3(c.y*c.z,c.y*s.z,-s.y,s.x*s.y*c.z-c.x*s.z,s.x*s.y*s.z+c.x*c.z,s.x*c.y,c.x*s.y*c.z+s.x*s.z,c.x*s.y*s.z-s.x*c.z,c.x*c.y);}mat3 spin;`)
      .replace('#include <beginnormal_vertex>', 'spin=tumble(vec3(uTime*(2.+fract(seed4.w*97.)*3.)+seed4.x*40.,uTime*(1.+seed4.y*2.)+seed4.z*40.,sin(uTime*1.7+seed4.y*30.)*1.4));vec3 objectNormal=spin*normal;')
      .replace('#include <begin_vertex>', `vec3 box=${gale.box};
        vec3 p=seed4.xyz*box+vec3(uDrift.x*3.1,-(1.2+fract(seed4.w*97.)*.7)*uTime,uDrift.z*3.1);p+=vec3(sin(uTime*1.3+seed4.w*50.+p.y*.7),sin(uTime*.9+seed4.x*50.)*.6,cos(uTime*1.1+seed4.z*50.+p.x*.4))*.8;
        p=mod(p-eye+box*.5,box)-box*.5+eye;float d=distance(p,cameraPosition);vec3 transformed=p+spin*position*(.9+.6*fract(seed4.w*53.))*step(seed4.w,amount)*smoothstep(1.1,2.6,d)*${gale.fade};`);
  });
  const most = gale.most, flurry = new THREE.Mesh(instanced(petalGeometry(.075), most, true), flurryMaterial);
  for (const mesh of [rain, splash, flurry, flakes]) { mesh.frustumCulled = false; mesh.layers.set(2); mesh.visible = false; scene.add(mesh); } rain.renderOrder = splash.renderOrder = flakes.renderOrder = 5;
  return { rain, splash, flurry, flakes, update(camera, target, sky) {
    eye.value.copy(camera.position); if (target) { const d = near ? Math.min(7.5, camera.position.distanceTo(target)) : Math.min(16, camera.position.distanceTo(target) * .5); eye.value.lerp(target, d / Math.max(1, camera.position.distanceTo(target))); }
    rain.visible = splash.visible = amounts.rain.value > .01; flakes.visible = amounts.snow.value > .01; flurry.visible = amounts.storm.value > .004; flurry.geometry.instanceCount = Math.min(most, Math.ceil(most * amounts.storm.value) + 1); if (sky) light.value.copy(sky);
  }, set(rainAmount, stormAmount, snowAmount = 0) { amounts.snow.value = snowAmount; amounts.rain.value = rainAmount; amounts.storm.value = stormAmount; } };
}
