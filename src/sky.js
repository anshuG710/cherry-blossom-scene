import * as THREE from 'three';
import table from './assets/real/skies.json';
import skylight from './assets/real/lite/skylight.json';
import { shared, hashGLSL, hazeGLSL, hazeFor } from './shared.js';
import { setGrade } from './film.js';
import { build } from './performance.js';

const rad = THREE.MathUtils.degToRad;
// One photographed sky per moment. `azimuth` is measured from straight ahead (-z), positive to the right;
// `lift` raises the photograph's horizon so its glow clears the mountains; `light` is the direct light it implies, `steam` the mist the river breathes out,
// `veil` how little of a low red sun reaches the river bed: the water shows the evening sky instead of glowing stones.
// `tint` and `ease` print the photograph: a colour over all of it, and how gently its brightest
// parts are held back; `deep` keeps the sky overhead blue while the horizon burns.
const MOMENTS = {
  golden: { azimuth: -34, elevation: 14, lift: 8, sun: '#ffbe82', light: 9.5, env: 1.2, exposure: 1.16, air: .0008, steam: 1, tint: [1.02, .95, .98], ease: .22, deep: 1 },
  noon: { azimuth: 142, elevation: 48.2, lift: 2, sun: '#fff1dc', light: 6.2, env: 1.0, exposure: .95, air: .0005, tint: [.80, .93, 1.12], ease: .08 },
  sunset: { azimuth: -9, elevation: 11, lift: 4, sun: '#ff9a5c', light: 7, env: 1.3, exposure: 1.22, air: .0008, steam: .35, veil: 1, tint: [1.02, .92, 1.04], ease: .35, deep: .9 },
  dusk: { azimuth: -9, elevation: 6, lift: 5, sun: '#c98a9a', light: .55, env: 1.5, exposure: 1.8, air: .0010, steam: .7, tint: [.80, .82, 1.40], ease: 1.2 },
  night: { azimuth: -16, elevation: 20, lift: 3, sun: '#a9c4ff', light: .62, env: 1.5, exposure: 2.1, air: .0008, steam: .3, tint: [.34, .62, 1.75], ease: 7 },
  rain: { azimuth: -47, elevation: 42, lift: 3, sun: '#dfe8f2', light: .35, env: 1.25, exposure: 1.05, air: .0058 },
  mist: { azimuth: -47, elevation: 24, lift: 3, sun: '#fff0dc', light: 1.35, env: 1.1, exposure: 1.0, air: .0046 },
};
// Where each moment holds and where it hands over, along the 0–1 time-of-day slider.
const TIMELINE = [[0, 'golden'], [.29, 'golden'], [.41, 'noon'], [.53, 'noon'], [.63, 'sunset'], [.72, 'sunset'], [.81, 'dusk'], [.86, 'dusk'], [.95, 'night'], [1, 'night']];

export function momentAt(day) {
  let i = 0; while (i < TIMELINE.length - 2 && day > TIMELINE[i + 1][0]) i++;
  const [a, from] = TIMELINE[i], [b, to] = TIMELINE[i + 1];
  const t = THREE.MathUtils.clamp((day - a) / (b - a), 0, 1);
  return { from, to, mix: from === to ? 0 : t * t * (3 - 2 * t) };
}
const direction = (azimuth, elevation) => new THREE.Vector3(Math.sin(rad(azimuth)) * Math.cos(rad(elevation)), Math.sin(rad(elevation)), -Math.cos(rad(azimuth)) * Math.cos(rad(elevation)));

const skyGLSL = `
uniform sampler2D skyA,skyB,skyC,glowA,glowB,glowC;
uniform vec4 frameA;uniform vec4 frameB;uniform vec4 frameC;uniform vec4 printA;uniform vec4 printB;uniform vec4 printC;uniform vec3 blend;uniform vec3 below;uniform float drift;uniform float gain;
// The glow holds true light values; the photograph says how many stops each point differs from it (build-skies.py).
vec3 photo(sampler2D map,sampler2D glow,vec4 f,vec4 print,vec3 d){
 float e=asin(clamp(d.y,-1.,1.))*57.29578;
 e-=f.y*(1.-smoothstep(0.,65.,e));
 float u=fract(.5+(atan(d.x,-d.z)-f.x)/6.2831853+drift*smoothstep(-2.,30.,e));
 vec2 at=vec2(u,clamp((e+7.)/97.,.002,.998));vec3 c=texture2D(glow,at).rgb*exp2((texture2D(map,at).rgb-.5)*4.)*mix(vec3(1.),vec3(.50,.72,1.12),f.z*smoothstep(8.,52.,e));return c*print.rgb/(1.+print.a*dot(c,vec3(.2126,.7152,.0722)));
}
vec3 skyColor(vec3 d){
 vec3 c=vec3(0.);
 if(blend.x>0.)c+=blend.x*photo(skyA,glowA,frameA,printA,d);
 if(blend.y>0.)c+=blend.y*photo(skyB,glowB,frameB,printB,d);
 if(blend.z>0.)c+=blend.z*photo(skyC,glowC,frameC,printC,d);
 return c*gain;
}`;

export function makeSky(scene, renderer, assets) {
  const blank = assets.sky.golden || Object.values(assets.sky)[0];
  const uniforms = {
    skyA: { value: blank.map }, skyB: { value: blank.map }, skyC: { value: blank.map }, glowA: { value: blank.glow }, glowB: { value: blank.glow }, glowC: { value: blank.glow },
    frameA: { value: new THREE.Vector4() }, frameB: { value: new THREE.Vector4() }, frameC: { value: new THREE.Vector4() }, printA: { value: new THREE.Vector4(1, 1, 1, 0) }, printB: { value: new THREE.Vector4(1, 1, 1, 0) }, printC: { value: new THREE.Vector4(1, 1, 1, 0) },
    blend: { value: new THREE.Vector3(1, 0, 0) }, below: { value: new THREE.Color('#5c6650') }, drift: { value: 0 }, gain: { value: 1 },
    ...hazeFor(), disc: { value: new THREE.Color(0, 0, 0) },
    stars: { value: 0 }, uTime: shared.uTime, veil: { value: 0 }, flash: { value: 0 }, pale: { value: new THREE.Color(0, 0, 0) },
  };
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: true, uniforms, name: 'photo sky',
    vertexShader: `varying vec3 vDir;void main(){vDir=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
    fragmentShader: `varying vec3 vDir;${skyGLSL}${hashGLSL}${hazeGLSL}
      uniform vec3 disc;uniform float stars;uniform float uTime;uniform float veil;uniform float flash;uniform vec3 pale;
      void main(){
        vec3 d=normalize(vDir);vec3 c=skyColor(d);
        float mu=dot(d,uSunDir);
        c+=disc*(smoothstep(.99985,.99994,mu)*22.+pow(max(mu,0.),900.)*1.1+pow(max(mu,0.),70.)*.10);
        if(stars>.01&&d.y>0.){                         // faint field stars over the photographed night
          vec2 cell=vec2(atan(d.x,-d.z)*90.,d.y*150.);vec2 id=floor(cell);vec2 h=hash22(id);
          float s=smoothstep(.12,.0,length(fract(cell)-.2-h*.6))*step(.86,hash21(id+7.));
          c+=vec3(.8,.88,1.)*s*stars*smoothstep(.02,.3,d.y)*(.5+.5*sin(uTime*(1.+h.x*2.)+h.y*40.))*.5;}
        // The lowest degrees dissolve into the same air as the hills.
        float facing=pow(clamp(mu*.5+.5,0.,1.),7.);
        c=mix(c,mix(uHaze,uGlow,facing*uAir.w),clamp(veil+smoothstep(.10,-.02,d.y)*.55,0.,1.));
        c+=flash;
        // In thick mist the sky sinks into the same air as the hills in front of it.
        float murk=max(uAir.y-.0014,0.);if(murk>0.){float rise=clamp(d.y*60.,-20.,20.),shape=abs(rise)>.01?(1.-exp(-rise))/rise:1.;c=mix(c,mix(uHaze,uGlow,pow(clamp(dot(d,uSunDir)*.5+.5,0.,1.),7.)*uAir.w),1.-exp(-murk*400.*shape));}
        if(uFogReach.w>.5){vec4 fog=fogAt(d*uFogReach.y*1.2,uFogReach.y*1.2);c=c*fog.a+fog.rgb;}
        // The sun behind mist: a pale coin one can look into, in a wide soft light.
        if(pale.r>0.)c+=pale*(smoothstep(.99968,.99984,mu)*.95+pow(max(mu,0.),420.)*.50+pow(max(mu,0.),36.)*.32);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), material);
  dome.frustumCulled = false; dome.renderOrder = build.lite ? 5 : -10;                       // phones paint the sky last, and only where nothing hides it
  dome.userData.keep = true; scene.add(dome);

  // Image-based light: the same sky over a bounce-coloured ground, prefiltered whenever the moment changes.
  const lightScene = new THREE.Scene();
  const probe = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms,
    vertexShader: 'varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vDir;${skyGLSL}
      void main(){vec3 d=normalize(vDir);vec3 up=min(skyColor(normalize(vec3(d.x,max(d.y,.03),d.z))),vec3(9.));
      gl_FragColor=vec4(mix(up,below,smoothstep(.02,-.18,d.y)),1.);}`,
  })); lightScene.add(probe);
  const pmrem = build.lite ? null : new THREE.PMREMGenerator(renderer), nine = new THREE.LightProbe(); if (build.lite) scene.add(nine);
  const bright = { value: 1 };
  // Phones: the same sky as one small fisheye picture (shared.js, envAt), whose softer copies serve rougher surfaces.
  const unrolled = build.lite ? new THREE.WebGLRenderTarget(128, 128, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }) : null;
  const unroll = unrolled && new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { ...uniforms, uBright: bright }, vertexShader: 'varying vec2 at;void main(){at=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 at;uniform float uBright;${skyGLSL}
      void main(){vec2 q=(at-.5)/.46;float r=dot(q,q);vec3 d=vec3(2.*q.x,1.-r,2.*q.y)/(1.+r);gl_FragColor=vec4(min(skyColor(normalize(vec3(d.x,max(d.y,.03),d.z))),vec3(9.))*uBright,1.);}` })), flat = new THREE.Camera(), unrollStage = new THREE.Scene();
  if (unroll) { unroll.frustumCulled = false; unrollStage.add(unroll); shared.uEnv.value = unrolled.texture; }
  let environment = null, dirty = true, lastKey = '', wait = 0;
  const state = { ready: false, sunColor: new THREE.Color(), intensity: 0, env: 1, exposure: 1, air: .002, direction: new THREE.Vector3(0, 1, 0), night: 0, ambient: new THREE.Color() };
  const tint = new THREE.Color(), glowing = new THREE.Color(), a = new THREE.Vector3(), b = new THREE.Vector3(), work = new THREE.Vector3(), mean = new THREE.Vector3();
  const air = { horizon: new THREE.Vector3(), glow: new THREE.Vector3(), away: new THREE.Vector3(), zenith: new THREE.Vector3() };
  const frame = (target, moment) => target.set(rad(moment.azimuth), moment.lift, moment.deep || 0, 0);
  const printed = (target, moment) => target.set(...(moment.tint || [1, 1, 1]), moment.ease || 0);
  /** The same print for a colour that was measured from the photograph; `by` is the light it is held back by. */
  const print = (v, name, by = v) => { const { tint = [1, 1, 1], ease = 0 } = MOMENTS[name], k = 1 / (1 + ease * (by.x * .2126 + by.y * .7152 + by.z * .0722)); v.x *= tint[0] * k; v.y *= tint[1] * k; v.z *= tint[2] * k; return v; };

  /** `day` 0–1, `weather` {name, amount, sun: how much of the hour's own light still comes through}: which photographs are on the dome, and the light they cast. */
  function set(day, weather = { name: null, amount: 0 }, dawn = 0) {
    // Before sunrise the blue hour runs the other way, straight into the golden morning.
    const { from, to, mix } = dawn > 0 && dawn < 1 ? { from: 'dusk', to: 'golden', mix: dawn * dawn * (3 - 2 * dawn) } : momentAt(day);
    const A = MOMENTS[from], B = MOMENTS[to], C = weather.name && MOMENTS[weather.name], amount = C ? weather.amount : 0;
    const need = [from, to, C && weather.name].filter(Boolean);
    for (const name of need) if (!assets.sky[name]) assets.loadSky(name).then(() => { dirty = true; set(...state.last); }).catch(() => {});
    state.last = [day, weather, dawn];
    const have = name => assets.sky[name] || blank;
    for (const [slot, name] of [['A', from], ['B', to], ...(C ? [['C', weather.name]] : [])]) { uniforms[`sky${slot}`].value = have(name).map; uniforms[`glow${slot}`].value = have(name).glow; }
    frame(uniforms.frameA.value, A); frame(uniforms.frameB.value, B);
    if (C) frame(uniforms.frameC.value, C);
    printed(uniforms.printA.value, A); printed(uniforms.printB.value, B); if (C) printed(uniforms.printC.value, C);
    // A cloudy sky is as bright as the hour allows: dim the overcast photographs after sunset.
    const night = THREE.MathUtils.smoothstep(day, .80, .95), dusk = THREE.MathUtils.smoothstep(day, .60, .84);
    const dim = 1 - .62 * dusk - .34 * night;
    setGrade([[from, (1 - mix) * (1 - amount)], [to, mix * (1 - amount)], [weather.name, amount * (1 - night * .6)], ['night', C ? amount * night * .6 : 0]]);
    state.veil = ((1 - mix) * (A.veil ?? 0) + mix * (B.veil ?? 0)) * (1 - amount);
    state.steam = ((1 - mix) * (A.steam ?? 0) + mix * (B.steam ?? 0)) * (1 - amount * .4);
    // Thin mist keeps some of the hour's colours; under rain clouds nothing is left of them.
    const through = C ? (weather.sun ?? 0) * amount : 0, over = amount * (1 - through * .16), w = uniforms.blend.value.set((1 - mix) * (1 - over), mix * (1 - over), over * dim);
    const lerp3 = (key) => {
      const clear = (1 - mix) * A[key] + mix * B[key]; return C ? clear + (C[key] - clear) * amount : clear;
    };
    state.env = lerp3('env'); state.exposure = lerp3('exposure') * (1 + amount * (dusk * .35 + night * .25)); state.air = lerp3('air'); bright.value = state.env;
    state.intensity = ((1 - mix) * A.light + mix * B.light) * (1 - amount * (1 - (C ? C.light / 5 : 1)));
    state.sunColor.set(A.sun).lerp(tint.set(B.sun), mix); if (C) state.sunColor.lerp(tint.set(C.sun), amount * .6);
    a.copy(direction(A.azimuth, A.elevation)); b.copy(direction(B.azimuth, B.elevation));
    // Travel around the sky instead of cutting through the ground.
    const angle = a.angleTo(b);
    if (mix > 0 && angle > .02) { work.crossVectors(a, b).normalize(); if (work.y > .7) work.negate(); a.applyAxisAngle(work, angle * mix); if (a.y < .1) a.y = .1; }
    state.direction.copy(a).normalize(); state.night = night;
    for (const key of ['horizon', 'glow', 'away', 'zenith']) {
      const v = air[key].set(0, 0, 0);
      v.addScaledVector(print(work.fromArray(table.skies[from][key]), from), w.x).addScaledVector(print(work.fromArray(table.skies[to][key]), to), w.y);
      if (C) v.addScaledVector(print(work.fromArray(table.skies[weather.name][key]), weather.name), w.z);
    }
    shared.uSunDir.value.copy(state.direction);
    // Air colour: the horizon opposite the sun with some zenith blue, warming towards the glow.
    const haze = air.away.clone().lerp(air.zenith, .5); haze.multiply(work.set(.94, 1, 1.10));
    shared.uHaze.value.setRGB(haze.x, haze.y, haze.z);
    const warm = air.horizon.clone().lerp(air.glow, .22); shared.uGlow.value.setRGB(warm.x, warm.y, warm.z);
    // Drops of mist scatter the light onward, so the air shines around the sun and everything before it is a silhouette.
    { const low = (1 - night) * (1 - dusk * .55), much = through * low, bright = haze.x * .3 + haze.y * .6 + haze.z * .1; tint.set(A.sun).lerp(glowing.set(B.sun), mix); const l = tint.r * .3 + tint.g * .6 + tint.b * .1; tint.multiplyScalar(bright / l);
      shared.uGlow.value.lerp(glowing.copy(tint).multiplyScalar(2.1), much * .85); uniforms.pale.value.copy(tint).multiplyScalar(much * much * 3.2); }
    const sky = air.zenith.clone().lerp(air.horizon, .4), sun = state.intensity * Math.max(.12, state.direction.y);
    uniforms.below.value.setRGB(.13 * (sky.x + sun * state.sunColor.r * .32), .145 * (sky.y + sun * state.sunColor.g * .32), .085 * (sky.z + sun * state.sunColor.b * .32));
    state.ambient.setRGB(sky.x, sky.y, sky.z); shared.uEnvLow.value.copy(uniforms.below.value).multiplyScalar(state.env);
    uniforms.stars.value = night * (1 - amount);
    // The photographs hold their own sun or glow; only add a disc where the light has a visible source.
    const shows = mix < .5 ? from : to, visible = shows === 'golden' || shows === 'sunset' ? 1 : shows === 'noon' ? 2.5 : 0;
    uniforms.disc.value.copy(state.sunColor).multiplyScalar(visible * (1 - amount) * .9);
    const key = [from, to, mix.toFixed(2), weather.name, amount.toFixed(2), need.every(n => assets.sky[n])].join();
    if (key !== lastKey) { lastKey = key; dirty = true; }
    // The same sky as nine numbers, measured beforehand (build-lite.py): lights the whole light build, and close-up blossom everywhere.
    for (let i = 0; i < 9; i++) {
      const v = shared.uSky.value[i].set(0, 0, 0), g = uniforms.below.value, k = skylight.below[i]; v.set(g.r * k, g.g * k, g.b * k);
      const part = name => print(work.fromArray(skylight[name][i]), name, mean.fromArray(skylight[name][0]));
      v.addScaledVector(part(from), w.x).addScaledVector(part(to), w.y); if (C) v.addScaledVector(part(weather.name), w.z);
      v.multiplyScalar(state.env); if (build.lite) nine.sh.coefficients[i].copy(v);
    }
    return state;
  }
  function update(dt, wind) {
    uniforms.drift.value = (uniforms.drift.value + dt * (.00012 + wind * .00034)) % 1;
    wait -= dt;
    if (!pmrem && dirty && wait <= 0) {
      const before = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate, due = renderer.shadowMap.needsUpdate; renderer.shadowMap.autoUpdate = renderer.shadowMap.needsUpdate = false;
      renderer.setRenderTarget(unrolled); renderer.render(unrollStage, flat); renderer.setRenderTarget(before); renderer.shadowMap.autoUpdate = auto; renderer.shadowMap.needsUpdate = due; dirty = false; wait = .22; state.ready = true;
    }
    if (pmrem && dirty && wait <= 0) {
      const old = environment; environment = pmrem.fromScene(lightScene, 0, .1, 100);
      scene.environment = environment.texture; old?.dispose(); dirty = false; wait = .22; state.ready = true;
    }
  }
  return { set, update, state, uniforms, dome, material, nine, refresh() { dirty = true; wait = 0; }, prefetch: names => names.forEach(name => assets.loadSky(name).catch(() => {})) };
}
