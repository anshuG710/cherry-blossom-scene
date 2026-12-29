import * as THREE from 'three';
import { shared, hashGLSL } from './shared.js';
import { filmCurve, gradeUniforms } from './film.js';

const vertexShader = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const depthGLSL = `uniform sampler2D depth;uniform vec2 lens;uniform vec2 range2;
float viewZ(float d){return range2.x*range2.y/(range2.y-d*(range2.y-range2.x));}
vec3 viewAt(vec2 uv){float z=viewZ(texture2D(depth,uv).r);return vec3((uv*2.-1.)*lens*z,-z);}`;

export function makePost(renderer, scene, camera) {
  const quad = new THREE.Mesh(new THREE.BufferGeometry(), null), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  quad.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); quad.geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); quad.frustumCulled = false;
  const stage = new THREE.Scene(); stage.add(quad);
  const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
  const half = options => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, ...options });
  const main = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) });
  const shade = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }), rays = half(), beams = half(), blur = half(), mips = Array.from({ length: 6 }, () => half());
  const lens = { value: new THREE.Vector2() }, range2 = { value: new THREE.Vector2() }, texel = { value: new THREE.Vector2() }, depth = { value: main.depthTexture };
  const settings = { bloom: .3, exposure: 1, saturation: 1, night: 0, rays: .5, ao: 1, murk: 0, blur: 0, focus: 20, grain: 1, heat: null };        // heat: { x, y, z, tall, strength } of a fire whose hot air shimmers

  const occlusion = pass(`varying vec2 vUv;uniform float reach;${depthGLSL}${hashGLSL}
    void main(){vec3 p=viewAt(vUv);float z=-p.z;if(z>95.){gl_FragColor=vec4(1.);return;}
     vec3 n=normalize(cross(dFdx(p),dFdy(p)));float spin=6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
     float R=.55+z*.022,scale=R*reach/z,sum=0.;
     for(int i=0;i<12;i++){float a=(float(i)+.5)/12.,t=a*17.3+spin;vec2 o=vec2(cos(t),sin(t)*lens.x/lens.y)*scale*a;vec3 v=viewAt(vUv+o)-p;float vv=dot(v,v),vn=dot(v,n)-.005-.0016*z-.085*sqrt(vv);sum+=max(0.,vn)/(vv+.03)*max(0.,1.-vv/(R*R));}
     float ao=clamp(1.-sum*R*.50,0.,1.);gl_FragColor=vec4(mix(ao,1.,max(smoothstep(34.,92.,z),smoothstep(3.6,1.2,z))),0.,0.,1.);}`, { depth, lens, range2, reach: { value: 1 } });
  const down = pass(`varying vec2 vUv;uniform sampler2D map;uniform vec2 texel;uniform float first;
    vec3 tap(vec2 o){vec3 c=min(texture2D(map,vUv+o*texel).rgb,vec3(40.));if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.75,2.4,l)/(1.+l*.12);}return c;}
    void main(){vec3 c=tap(vec2(0.))*.125;c+=(tap(vec2(-1.,-1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,1.))+tap(vec2(1.,1.)))*.125;
     c+=(tap(vec2(-2.,0.))+tap(vec2(2.,0.))+tap(vec2(0.,-2.))+tap(vec2(0.,2.)))*.0625;c+=(tap(vec2(-2.,-2.))+tap(vec2(2.,-2.))+tap(vec2(-2.,2.))+tap(vec2(2.,2.)))*.03125;gl_FragColor=vec4(max(c,0.),1.);}`, { map: { value: null }, texel, first: { value: 0 } });
  const rise = pass(`varying vec2 vUv;uniform sampler2D map;uniform sampler2D below;uniform vec2 texel;uniform float keep;
    void main(){vec3 c=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){float w=(2.-abs(float(x)))*(2.-abs(float(y)))/16.;c+=texture2D(below,vUv+vec2(float(x),float(y))*texel).rgb*w;}gl_FragColor=vec4(texture2D(map,vUv).rgb+c*keep,1.);}`, { map: { value: null }, below: { value: null }, texel, keep: { value: .85 } });
  const shaft = pass(`varying vec2 vUv;uniform sampler2D map;uniform sampler2D depth;uniform vec3 sun;
    void main(){vec2 step2=(sun.xy-vUv)/14.;float l=length(step2)*14.;step2*=min(1.,.62/max(l,.001));vec2 uv=vUv;vec3 c=vec3(0.);float w=1.;
     for(int i=0;i<14;i++){vec2 q=clamp(uv,.001,.999);float open=step(.99999,texture2D(depth,q).r);vec3 s=min(texture2D(map,q).rgb,vec3(6.))*open;float near=exp(-dot((q-sun.xy)*vec2(1.6,1.),(q-sun.xy)*vec2(1.6,1.))*7.);c+=s*near*w;w*=.92;uv+=step2;}
     gl_FragColor=vec4(c/9.5*sun.z,1.);}`, { map: { value: main.texture }, depth, sun: { value: new THREE.Vector3() } });
  // A second sweep along the same rays fills the gaps between the first one's samples, so no jitter is needed.
  const comb = pass(`varying vec2 vUv;uniform sampler2D map;uniform vec3 sun;
    void main(){vec2 step2=(sun.xy-vUv)/14.;float l=length(step2)*14.;step2*=min(1.,.62/max(l,.001))/12.;vec3 c=vec3(0.);for(int i=0;i<12;i++)c+=texture2D(map,clamp(vUv+step2*float(i),.001,.999)).rgb;gl_FragColor=vec4(c/12.,1.);}`, { map: { value: null }, sun: shaft.uniforms.sun });
  const bokeh = pass(`varying vec2 vUv;uniform sampler2D map;uniform float aperture;uniform float focus;uniform vec2 texel;${depthGLSL}
    float coc(vec2 uv){float z=viewZ(texture2D(depth,uv).r);return clamp(abs(z-focus)/z*aperture*(z<focus?1.5:1.),0.,1.);}
    void main(){float c0=coc(vUv),z0=viewZ(texture2D(depth,vUv).r);vec3 sum=min(texture2D(map,vUv).rgb,vec3(30.));float total=1.;
     for(int i=1;i<56;i++){float r=sqrt(float(i)/56.),a=float(i)*2.39996;vec2 uv=vUv+vec2(cos(a),sin(a))*r*texel*22.;float c=coc(uv),z=viewZ(texture2D(depth,uv).r);
      float reach=z>z0?min(c,c0*1.6):c;float w=smoothstep(r-.12,r+.12,reach);vec3 s=min(texture2D(map,uv).rgb,vec3(30.));w*=1.+dot(s,vec3(.12));sum+=s*w;total+=w;}
     gl_FragColor=vec4(sum/total,1.);}`, { map: { value: main.texture }, depth, lens, range2, texel, aperture: { value: 0 }, focus: { value: 20 } });
  const finish = pass(`varying vec2 vUv;uniform sampler2D map;uniform sampler2D ao;uniform sampler2D glow;uniform sampler2D shafts;uniform vec2 texel;uniform float bloom,exposure,saturation,time,aoAmount,murk,shaftAmount,grain;${depthGLSL}${hashGLSL}
    uniform float toneMappingExposure;uniform vec4 heat;uniform float heatFar;
    ${'${TONE}'}
    // Film grain from an integer hash: float hashes leave faint columns in clear sky.
    float grains(){uvec3 v=uvec3(uint(gl_FragCoord.x),uint(gl_FragCoord.y),uint(fract(time)*4096.))*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;return (float(v.x>>8u)+float(v.y>>8u))/16777216.-1.;}
    float softAO(){ // depth-aware upsample of the half-resolution occlusion
      float z=viewZ(texture2D(depth,vUv).r),sum=0.,w=0.;for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++){vec2 q=vUv+(vec2(float(x),float(y))+.0)*texel*2.;float k=exp(-abs(viewZ(texture2D(depth,q).r)-z)*(6./(1.+z*.12)))+1e-4;sum+=texture2D(ao,q).r*k;w+=k;}return sum/w;}
    // Hot air is thinner and bends the light: what lies behind the fire wavers in rising streaks, what stands before it does not.
    vec2 through(vec2 uv){if(heat.w<=0.)return uv;vec2 d=(uv-heat.xy)*vec2(lens.x/lens.y,1.)/heat.z;float near=exp(-d.x*d.x*(5.-1.5*d.y))*smoothstep(-1.,-.35,d.y)*smoothstep(1.35,.0,d.y);if(near<.02||viewZ(texture2D(depth,uv).r)<heatFar)return uv;
     vec2 q=vec2(d.x*6.,d.y*2.6-time*2.4);vec2 off=vec2(vnoise(q)+.5*vnoise(q*2.3+7.)-.75,vnoise(q+vec2(31.,4.))+.5*vnoise(q*2.3+19.)-.75)*vec2(lens.y/lens.x,.7)*heat.w*heat.z*near;vec2 to=uv+off;return viewZ(texture2D(depth,to).r)<heatFar?uv:to;}
    void main(){
      vec2 spot=through(vUv);vec3 c=texture2D(map,spot).rgb;
      #ifdef SHARPEN
      vec3 a=texture2D(map,spot+vec2(texel.x,0.)).rgb,b=texture2D(map,spot-vec2(texel.x,0.)).rgb,d=texture2D(map,spot+vec2(0.,texel.y)).rgb,e=texture2D(map,spot-vec2(0.,texel.y)).rgb;
      vec3 lo=min(c,min(min(a,b),min(d,e))),hi=max(c,max(max(a,b),max(d,e)));c=clamp(c+(c-(a+b+d+e)*.25)*.32,lo,hi);
      #endif
      if(aoAmount>0.){float k=mix(1.,softAO(),exp(-viewZ(texture2D(depth,vUv).r)*murk));   // mist in front of a dark corner lights it up again
        float l=dot(c,vec3(.2126,.7152,.0722));k=mix(k,1.,smoothstep(.6,3.,l)*.6);c*=mix(vec3(1.),mix(vec3(.10,.09,.12),vec3(1.),k),aoAmount);}
      c+=texture2D(glow,vUv).rgb*bloom;if(shaftAmount>0.){vec2 q=texel*5.;c+=(texture2D(shafts,vUv).rgb*2.+texture2D(shafts,vUv+q).rgb+texture2D(shafts,vUv-q).rgb+texture2D(shafts,vUv+vec2(q.x,-q.y)).rgb+texture2D(shafts,vUv+vec2(-q.x,q.y)).rgb+texture2D(shafts,vUv+vec2(q.x*1.7,0.)).rgb+texture2D(shafts,vUv-vec2(0.,q.y*1.7)).rgb)*.125*shaftAmount;}
      c=max(c,0.)*exposure;
      c=CustomToneMapping(c);                                    // the film stock: tone curve, grade and vignette (film.js)
      float l=dot(c,vec3(.2126,.7152,.0722));if(saturation!=1.)c=max(mix(vec3(l),c,saturation),0.);
      c=pow(c,vec3(1./2.2));
      c+=grains()*.011*grain*(1.-.6*l);
      gl_FragColor=vec4(clamp(c,0.,1.),1.);}`.replace('${TONE}', filmCurve()),
  { map: { value: main.texture }, ao: { value: shade.texture }, glow: { value: mips[0].texture }, shafts: { value: rays.texture }, depth, lens, range2, texel: { value: new THREE.Vector2() }, bloom: { value: .1 }, exposure: { value: 1 }, saturation: { value: 1 }, ...gradeUniforms, time: { value: 0 }, aoAmount: { value: 1 }, murk: { value: 0 }, shaftAmount: { value: 0 }, grain: { value: 1 }, heat: { value: new THREE.Vector4() }, heatFar: { value: 1 }, toneMappingExposure: { value: 1 } });
  finish.defines = { SHARPEN: 1 };

  // One pixel that answers "how far away is what I am pointing at?" for tap-to-focus.
  const probe = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }), gauge = pass(`varying vec2 vUv;uniform vec2 spot;${depthGLSL}
    void main(){float z=log2(1.+viewZ(texture2D(depth,spot).r))/12.;float hi=floor(z*255.)/255.;gl_FragColor=vec4(hi,fract(z*255.),0.,1.);}`, { depth, lens, range2, spot: { value: new THREE.Vector2() } }), answer = new Uint8Array(4);
  function distanceAt(u, v) { gauge.uniforms.spot.value.set(u, v); draw(gauge, probe); renderer.readRenderTargetPixels(probe, 0, 0, 1, 1, answer); renderer.setRenderTarget(null); return Math.max(.3, 2 ** ((answer[0] + answer[1] / 255) / 255 * 12) - 1); }

  let width = 1, height = 1;
  function setSize(w, h, ratio) {
    width = Math.max(2, Math.floor(w * ratio)); height = Math.max(2, Math.floor(h * ratio));
    main.setSize(width, height); shade.setSize(Math.ceil(width / 2), Math.ceil(height / 2)); rays.setSize(Math.ceil(width / 4), Math.ceil(height / 4)); beams.setSize(rays.width, rays.height); blur.setSize(width, height);
    mips.forEach((m, i) => m.setSize(Math.max(2, width >> i + 1), Math.max(2, height >> i + 1))); finish.uniforms.texel.value.set(1 / width, 1 / height);
  }
  const draw = (material, target) => { quad.material = material; renderer.setRenderTarget(target); renderer.render(stage, flat); };
  const sun = new THREE.Vector3(), ahead = new THREE.Vector3();
  /** `out` is where the finished picture goes; without it, on the screen. */
  function render(time, out = null) {
    const shadows = renderer.shadowMap.autoUpdate;
    renderer.setRenderTarget(main); renderer.clear(); renderer.render(scene, camera);
    renderer.shadowMap.autoUpdate = false;
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / camera.zoom; lens.value.set(t * camera.aspect, t); range2.value.set(camera.near, camera.far);
    if (settings.ao > 0) { occlusion.uniforms.reach.value = .5 / (t * camera.aspect); draw(occlusion, shade); }
    let picture = main.texture;
    if (settings.blur > .001) { bokeh.uniforms.aperture.value = settings.blur; bokeh.uniforms.focus.value = settings.focus; texel.value.set(1 / height * (height / 720), 1 / height * (height / 720)).multiply(new THREE.Vector2(height / width, 1)); draw(bokeh, blur); picture = blur.texture; }
    let source = picture; mips.forEach((m, i) => { down.uniforms.map.value = source; down.uniforms.first.value = i ? 0 : 1; texel.value.set(1 / (i ? mips[i - 1].width : width), 1 / (i ? mips[i - 1].height : height)); draw(down, m); source = m.texture; });
    let below = mips[5].texture; for (let i = 4; i >= 0; i--) { rise.uniforms.map.value = mips[i].texture; rise.uniforms.below.value = below; texel.value.set(1 / mips[i + 1].width, 1 / mips[i + 1].height); const out = scratch(i); draw(rise, out); below = out.texture; }
    finish.uniforms.glow.value = below;
    camera.getWorldDirection(ahead); const facing = ahead.dot(shared.uSunDir.value); sun.copy(shared.uSunDir.value).multiplyScalar(500).add(camera.position).project(camera);
    const visible = facing > 0 ? THREE.MathUtils.smoothstep(facing, .25, .7) : 0; finish.uniforms.shaftAmount.value = settings.rays * visible;
    if (visible * settings.rays > .001) { shaft.uniforms.sun.value.set(sun.x * .5 + .5, sun.y * .5 + .5, 1); draw(shaft, beams); comb.uniforms.map.value = beams.texture; draw(comb, rays); }
    const u = finish.uniforms; u.map.value = picture; u.bloom.value = settings.bloom; u.exposure.value = settings.exposure; u.saturation.value = settings.saturation; u.time.value = time; u.aoAmount.value = settings.ao; u.murk.value = settings.murk; u.grain.value = settings.grain;
    u.heat.value.w = 0; if (settings.heat?.strength > .02) { const { x, y, z, tall, strength } = settings.heat; ahead.set(x, y, z); const far = ahead.distanceTo(camera.position); ahead.project(camera); if (ahead.z < 1 && far < 30) { u.heat.value.set(ahead.x * .5 + .5, ahead.y * .5 + .5, tall / (2 * t * far), .035 * Math.min(1, strength)); u.heatFar.value = Math.max(.2, far - .45); } }
    draw(finish, out); renderer.shadowMap.autoUpdate = shadows;
  }
  const spare = []; function scratch(i) { const m = mips[i]; spare[i] ||= half(); if (spare[i].width !== m.width || spare[i].height !== m.height) spare[i].setSize(m.width, m.height); return spare[i]; }
  return { render, setSize, settings, main, distanceAt };
}
