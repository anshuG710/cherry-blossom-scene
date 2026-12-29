import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { riverX, riverWidth, waterAt, lowWater, ground, flood, weir } from './landscape.js';
import { shared, extend, matte, bakedNoise, hazeGLSL, hazeFor, hashGLSL, valleyGLSL } from './shared.js';
import { build } from './performance.js';

const LEVEL = .19, NORTH = -330, SOUTH = 180;
let seed = 7717;
const rand = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };

/** A tileable patch of small waves: many directions, amplitude falling with frequency. */
function waveNormals(size = 256) {
  const waves = Array.from({ length: 44 }, () => { const f = 2 + Math.floor(26 * rand() ** 1.7), a = rand() * Math.PI * 2, x = Math.round(Math.cos(a) * f), y = Math.round(Math.sin(a) * f); return { x, y, p: rand() * 6.283, a: 1 / Math.max(2, Math.hypot(x, y)) ** 1.05 }; });
  const data = new Uint8Array(size * size * 4), turn = 2 * Math.PI / size;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let nx = 0, ny = 0, h = 0; for (const w of waves) { const t = (x * w.x + y * w.y) * turn + w.p, c = Math.cos(t) * w.a; nx += c * w.x; ny += c * w.y; h += Math.sin(t) * w.a; }
    const i = (y * size + x) * 4; data[i] = 128 + nx * 11; data[i + 1] = 128 + ny * 11; data[i + 2] = 128 + h * 60; data[i + 3] = 255;
  }
  const map = new THREE.DataTexture(data, size, size); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4; map.needsUpdate = true; return map;
}
// The surface reaches out over both banks, under the ground as long as the river is low: how far, in metres past the edge.
const BANKS = [.4, .9, 1.6, 2.6];
/** The river's whole length as two sheets that meet at the weir, the upper one as much higher as the weir holds it. */
function ribbon(columns, step, shape) { return mergeGeometries([reach(columns, step, shape, weir.foot - .4, SOUTH, 0), reach(columns, step, shape, NORTH, weir.z + .02, weir.up - weir.down)]); }
function reach(columns, wish, shape, north, south, lift) {
  const verts = [], uv = [], floor = [], index = [], rows = Math.round((south - north) / wish), step = (south - north) / rows, out = shape.banks ? BANKS.length : 0, all = columns + 2 * out, row = all + 1;
  for (let j = 0; j <= rows; j++) { const z = south - j * step, c = riverX(z), w = riverWidth(z);
    for (let i = -out; i <= columns + out; i++) { const past = i < 0 ? -BANKS[-i - 1] : i > columns ? BANKS[i - columns - 1] : 0, s = Math.min(1, Math.max(-1, i / columns * 2 - 1)), x = c + s * w * shape.reach + past; verts.push(x, shape.y(s, z) + lift, z); uv.push(s, z); if (out) floor.push(past ? ground(x, z) : weir.down + lift + .03); }
    if (j < rows) for (let i = 0; i < all; i++) { const a = j * row + i; index.push(a, a + 1, a + row, a + 1, a + row + 1, a + row); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (out) g.setAttribute('bankY', new THREE.Float32BufferAttribute(floor, 1)); g.setIndex(index); g.computeVertexNormals(); return g;
}

// Where a ray bounced off tilted water would land in the mirror picture. The ray is followed for the usual distance to
// the banks and trees, so posts and lanterns bend and stretch on the ripples by the right amount near and far.
const mirrorGLSL = `
uniform mat4 mirrorMatrix;
vec2 mirrorAt(vec3 V,vec2 n){vec3 R=reflect(-V,normalize(vec3(n.x,1.,n.y)));R.y=max(R.y,.015);vec4 m=mirrorMatrix*vec4(vWorld+R*mix(26.,9.,clamp(V.y*1.6,0.,1.)),1.);return clamp(m.xy/max(m.w,.001),.002,.998);}
`;

// Rings where something touched the water: a float, a tail, a drop from a lifted fish. x, z, when, and how hard.
export const STIRS = 8, stirGLSL = `
uniform vec4 uStir[${STIRS}];uniform float uStirred;
vec2 stirred(vec2 p){vec2 sum=vec2(0.);for(int i=0;i<${STIRS};i++){vec4 k=uStir[i];float age=uTime-k.z;if(k.w<=0.||age<0.||age>4.)continue;
 vec2 d=p-k.xy-vec2(0.,age*.20);float r=length(d),back=age*.52+.03-r;if(back<-.05||back>1.2)continue;
 sum+=d/max(r,.03)*sin(back*36.)*smoothstep(-.05,.03,back)*exp(-back*3.2-age*1.05)*k.w/(1.+r*1.2);}return sum;}
`;

// How deep it is at a point of the surface, bed or flooded bank below; and what a flood carries: soil, which hides the bed.
const depthGLSL = `
float floorUnder(float across,float w,float z){float s=min(1.,across/(1.04*w)),low=lowWater(z);return across<w?max(low+.05-1.18*(1.-pow(s,2.6)),low+.03+(across-w)*1.036):vFloor;}
float muddy(){return clamp(uFlood.x*2.8,0.,1.);}
`;
// The same surface from beneath. Straight up, everything above shows through a round window; past 49 degrees from the
// vertical the water turns into a mirror for its own bed. The mirror picture is then taken from just above, looking up.
const belowGLSL = `
vec3 fromBelow(vec3 V,vec2 n,float depth){
 vec3 N=normalize(vec3(n.x,-1.,n.y)),I=-V;float c=clamp(dot(V,N),0.,1.),k=1.-1.777*(1.-c*c),F=k<=0.?1.:.02+.98*pow(1.-sqrt(k),5.);vec3 above=vec3(0.);
 if(F<1.){vec3 T=refract(I,N,1.333);vec2 a=T.xz/max(T.y,.05);float l=length(a);a*=min(1.,2.05/max(l,.001));vec4 m=mirrorMatrix*vec4(vWorld+vec3(a.x,1.,a.y)*9.,1.);above=textureLod(mirror,clamp(m.xy/max(m.w,.001),.002,.998),.5+l*.6).rgb*(1.-.35*muddy());above+=uSunColor*pow(max(dot(normalize(T),uSunDir),0.),700.)*26.;}
 vec3 R=reflect(I,N);float far=depth/max(-R.y,.10);vec2 hit=vWorld.xz+R.xz*far;vec4 w=waterHaze(R*far);
 vec3 stone=vec3(.19,.18,.15)*(.55+.9*vnoise(hit*2.3))*(ambient+uSunColor*.6)*exp(-vec3(.55,.20,.26)*(far+depth)),inside=stone*w.a+w.rgb;
 return mix(above,inside,F);}
`;

// Lay the water over its bed. Light adds up before the film sees it, not after: where the picture is already developed,
// work out what bed and water should look like together, then hand over only the part the bed does not supply itself.
const overBedGLSL = `
    vec4 between=hazeAt(-toEye);surface=surface*between.a+between.rgb*alpha;float shore=smoothstep(-.02,.03,deepness);
    #ifdef TONE_MAPPING
      vec3 under=vec3(.19,.18,.15)*(ambient+uSunColor*.6)*exp(-mix(vec3(1.55,.62,.74),vec3(1.4,1.9,3.1),muddy())*depth*slant)*between.a+between.rgb;
      vec3 both=linearToOutputTexel(vec4(toneMapping(surface+under*(1.-alpha)),1.)).rgb,alone=linearToOutputTexel(vec4(toneMapping(under),1.)).rgb;
      gl_FragColor=vec4(max(both-alone*(1.-alpha),0.),alpha)*shore;
    #else
      gl_FragColor=vec4(surface,alpha)*shore;
    #endif`;

// The light build's water: the same look from half as many texture reads.
const liteWater = `
  varying vec3 vWorld;varying float vAcross,vFloor;uniform sampler2D waves,mirror;uniform float flow,ripple,uTime,uRain;uniform vec3 uSunColor,deep,ambient;uniform float thick;
  ${bakedNoise(hashGLSL)}${valleyGLSL}${hazeGLSL}${mirrorGLSL}${stirGLSL}${depthGLSL}${belowGLSL}
  vec2 dropRings(vec2 p){vec2 q=p*1.9,id=floor(q),h=hash22(id);float t=fract(uTime*(.8+h.x*.5)+h.y);vec2 d=fract(q)-.5-(h-.5)*.4;float r=length(d);return d/max(r,.01)*sin((r-t*.45)*42.)*smoothstep(.10,.0,abs(r-t*.45))*(1.-t)*uRain*1.6;}
  void main(){
    float z=vWorld.z,slope=riverSlope(z),width=riverWidth(z);vec2 stream=vec2(vWorld.x-riverX(z),z);vec3 toEye=cameraPosition-vWorld;float dist=length(toEye);vec3 V=toEye/dist;
    float across=abs(stream.x),s=min(1.,across/(1.06*width)),deepness=vWorld.y-floorUnder(across,width,z);if(deepness<-.04)discard;float shallow=smoothstep(.45,1.,s),mid=vnoise(stream*vec2(.35,.16)+vec2(0.,-flow*.10)),rough=(.055+.15*smoothstep(.45,.85,mid)+.07*ripple+.07*muddy())*(1.-.45*shallow);
    vec4 a=texture2D(waves,stream*.115-vec2(0.,flow*.115)),b=texture2D(waves,stream*mat2(.257,.17,-.17,.257)-vec2(0.,flow*.39));
    vec2 n=(a.xy-.5)*1.35+(b.xy-.5)*1.25;n=vec2(n.x-slope*n.y,n.y+slope*n.x)*rough;if(uRain>.01&&dist<48.)n+=dropRings(vWorld.xz)*.4*smoothstep(48.,10.,dist);if(uStirred>0.&&dist<36.)n+=stirred(vWorld.xz)*smoothstep(36.,14.,dist);
    if(isUnder()){gl_FragColor=vec4(applyHaze(fromBelow(V,n*1.15,max(.05,deepness)),-toEye),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      return;}
    float facing=max(dot(normalize(vec3(n.x,1.,n.y)),V),.02),F=.02+.98*pow(1.-facing,5.);F=mix(F,min(F,.72),rough);
    // Ripples too small to see tilt the water too: look a little steeper and a little shallower, and blend.
    vec2 lean=V.xz/max(length(V.xz),.01)*rough*(.10+min(.16,dist*.004));float lod=clamp(rough*2.+log2(1.+dist*.02)-.5,0.,3.);
    vec3 R=textureLod(mirror,mirrorAt(V,n+lean),lod).rgb*.5+textureLod(mirror,mirrorAt(V,n-lean),lod).rgb*.5;
    float spark=max(dot(reflect(-V,normalize(vec3(n.x*1.6,1.,n.y*1.6))),uSunDir),0.);R+=uSunColor*(pow(spark,420.)*14.+pow(spark,60.)*.25)*smoothstep(.02,.3,dot(R,vec3(.33)));
    float depth=.22+min(.95*(1.-pow(s,2.6))+risen(z,uFlood.x),max(0.,deepness)*1.6+.05),slant=clamp(1./max(.28,V.y*.75+.25),1.,3.6),murk=1.-exp(-depth*slant*thick);vec3 body=deep*(ambient+uSunColor*.35)*murk;
    float lace=a.b*b.b*4.,broken=smoothstep(.62-.12*muddy(),.86,mid)*smoothstep(1.2,1.8,lace)*.42*(.4+ripple+.5*muddy()),lap=smoothstep(.12,.01,deepness+(mid-.5)*.18)*smoothstep(.7,1.35,lace)*.6,foam=clamp(broken+lap,0.,.8);
    vec3 surface=mix(R*F+body*(1.-F),(ambient*.85+uSunColor*.45)*.62,foam);float alpha=mix(F+(1.-F)*murk*.82,1.,foam);
    ${overBedGLSL}
  }`;

export function makeRiver(scene, renderer, assets, stones, tier) {
  const waves = waveNormals(), flow = { value: 0 }, ripple = { value: .55 };
  // The mirror has the shape of the screen: about 500 pixels on the long side for phones, up to 1360 for computers.
  const [long, short] = build.lite ? [512, 304] : [[512, 320], [864, 512], [1360, 768]][tier], tall = innerHeight > innerWidth, target = new THREE.WebGLRenderTarget(tall ? short : long, tall ? long : short, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: tier && !build.lite ? 4 : 0 });
  // The water's colour comes from what lies beneath: a pebble bed, dimmed and greened by depth.
  const bedMaterial = matte({ plain: true, map: assets.color.pebbles, roughness: .9 });
  extend(bedMaterial, 'river bed', { waves: { value: waves }, flow, uTime: shared.uTime, shingleC: { value: assets.color.shingle }, uFlood: shared.uFlood, uDeep: shared.uDeep }, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld;varying float vAcross;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorld=(modelMatrix*vec4(position,1.)).xyz;vAcross=uv.x;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `uniform vec4 uDeep;\n#include <common>\nvarying vec3 vWorld;varying float vAcross;uniform sampler2D waves,shingleC;uniform float flow;uniform float uTime;uniform vec2 uFlood;${hashGLSL}`)
      .replace('#include <map_fragment>', build.lite ? `
        vec3 look=normalize(vWorld-cameraPosition);float depth=max(0.,(vWorld.z<${(weir.z + 1).toFixed(2)}?${weir.up.toFixed(3)}+uFlood.x*.45:${LEVEL}+uFlood.x)-vWorld.y),under=step(cameraPosition.y,uDeep.w),slant=mix(clamp(1./max(.28,-look.y*.75+.25),1.,3.6),.8,under),mud=clamp(uFlood.x*2.8,0.,1.);look*=1.-under;
        vec4 moving=texture2D(waves,(vWorld.xz-vec2(0.,flow))*.21);vec2 wob=(moving.xy-.5)*depth*.42*(1.-under),p=vWorld.xz+wob-look.xz*depth*.25;
        vec3 stones=texture2D(map,p/1.7).rgb;stones=mix(stones,stones*vec3(.62,.72,.38),smoothstep(.45,.8,vnoise(p*.9+17.))*.7);
        float web=1.-abs(texture2D(waves,vWorld.xz*.36+wob*.8+uTime*vec2(.045,-.03)).b-.5)*2.;float caustic=pow(web,14.)*exp(-depth*.7)*smoothstep(.02,.25,depth)*.7*(1.+2.4*under)*(1.-.85*mud);
        diffuseColor.rgb*=stones*(.9+3.*caustic)*exp(-mix(vec3(1.55,.62,.74),vec3(1.4,1.9,3.1),mud)*depth*slant*mix(1.,.55,under));` : `
        vec3 look=normalize(vWorld-cameraPosition);float depth=max(0.,(vWorld.z<${(weir.z + 1).toFixed(2)}?${weir.up.toFixed(3)}+uFlood.x*.45:${LEVEL}+uFlood.x)-vWorld.y),under=step(cameraPosition.y,uDeep.w),slant=mix(clamp(1./max(.28,-look.y*.75+.25),1.,3.6),.8,under),mud=clamp(uFlood.x*2.8,0.,1.);look*=1.-under;
        // The surface above bends the view; approximate with the same moving waves.
        vec2 wob=(texture2D(waves,(vWorld.xz-vec2(0.,flow))*.21).xy-.5)*depth*.42*(1.-under);
        vec2 p=vWorld.xz+wob-look.xz*depth*.25;
        vec3 stones=mix(texture2D(map,p/1.7).rgb,texture2D(shingleC,p/2.3+.3).rgb,smoothstep(.35,.65,vnoise(p*.4)));
        stones=mix(stones,stones*vec3(.62,.72,.38),smoothstep(.45,.8,vnoise(p*.9+17.))*.7);
        vec2 c=vWorld.xz*.36+wob*.8;float t=uTime*.045;
        float web=1.-abs(texture2D(waves,c+vec2(t,-t*.7)).b-.5)*2.;float webB=1.-abs(texture2D(waves,c*1.31-vec2(t*.8,t)).b-.5)*2.;
        float caustic=pow(clamp(web*webB,0.,1.),9.)*exp(-depth*.7)*smoothstep(.02,.25,depth)*(1.+2.4*under)*(1.-.85*mud);
        diffuseColor.rgb*=stones*(.9+3.*caustic)*exp(-mix(vec3(1.55,.62,.74),vec3(1.4,1.9,3.1),mud)*depth*slant*mix(1.,.55,under));`);
  });
  const bed = new THREE.Mesh(ribbon(18, 2, { reach: 1.04, y: s => .24 - 1.18 * (1 - Math.min(1, Math.abs(s)) ** 2.6) }), bedMaterial); bed.receiveShadow = true; bed.name = 'river bed'; bed.layers.set(2); scene.add(bed);

  const uniforms = { ...hazeFor(), waves: { value: waves }, mirror: { value: target.texture }, mirrorMatrix: { value: new THREE.Matrix4() }, flow, ripple, uTime: shared.uTime, uRain: shared.uRain, uSunColor: shared.uSunColor, uNoise: shared.uNoise, uStir: shared.uStir, uStirred: shared.uStirred, uFlood: shared.uFlood, deep: { value: new THREE.Color('#0b2a26') }, thick: { value: .52 }, ambient: { value: new THREE.Color('#8899aa') } };
  const material = new THREE.ShaderMaterial({ name: 'river', transparent: true, premultipliedAlpha: true, depthWrite: true, side: THREE.DoubleSide, forceSinglePass: true, uniforms,
    vertexShader: `attribute float bankY;varying vec3 vWorld;varying float vAcross,vFloor;uniform vec2 uFlood;void main(){vec4 w=modelMatrix*vec4(position,1.);w.y+=uFlood.x*(w.z<${(weir.z + .2).toFixed(2)}?.45:1.);vWorld=w.xyz;vAcross=uv.x;vFloor=bankY;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: build.lite ? liteWater : `
      varying vec3 vWorld;varying float vAcross,vFloor;uniform sampler2D waves,mirror;uniform float flow,ripple,uTime,uRain;uniform vec3 uSunColor,deep,ambient;uniform float thick;
      ${hashGLSL}${valleyGLSL}${hazeGLSL}${mirrorGLSL}${stirGLSL}${depthGLSL}${belowGLSL}
      vec2 dropRings(vec2 p){vec2 sum=vec2(0.);for(int k=0;k<3;k++){vec2 q=p*(1.7+float(k)*.9)+float(k)*17.3;vec2 id=floor(q);vec2 h=hash22(id+float(k)*31.);
        float t=fract(uTime*(.8+h.x*.5)+h.y);vec2 d=fract(q)-.5-(h-.5)*.4;float r=length(d);float w=sin((r-t*.45)*42.)*smoothstep(.10,.0,abs(r-t*.45))*(1.-t)*step(h.x,.25+uRain*.75);sum+=d/max(r,.01)*w;}return sum*uRain;}
      vec2 wave(vec2 p,float s,float speed){vec2 a=(texture2D(waves,p*s-vec2(0.,flow*speed*s)).xy-.5);return a;}
      void main(){
        float z=vWorld.z,slope=riverSlope(z),width=riverWidth(z);vec2 stream=vec2(vWorld.x-riverX(z),z);
        vec3 toEye=cameraPosition-vWorld;float dist=length(toEye);vec3 V=toEye/dist;
        float across=abs(stream.x),s=min(1.,across/(1.06*width)),deepness=vWorld.y-floorUnder(across,width,z);if(deepness<-.04)discard;float shallow=smoothstep(.45,1.,s),mid=vnoise(stream*vec2(.35,.16)+vec2(0.,-flow*.10));
        // Faster, rougher water in the middle and in riffles; glassy pools beside them.
        float rough=(.055+.15*smoothstep(.45,.85,mid)+.07*ripple+.07*muddy())*(1.-.45*shallow);
        vec2 n=wave(stream,.115,1.)*1.2+wave(stream*mat2(.83,.55,-.55,.83),.31,1.25)*.85+wave(stream*mat2(.6,-.8,.8,.6),.83,1.5)*.55*smoothstep(60.,8.,dist);
        n+=wave(stream+vec2(uTime*.12,0.),.047,.6)*.5;n=vec2(n.x-slope*n.y,n.y+slope*n.x)*rough;
        n+=dropRings(vWorld.xz)*.35*smoothstep(48.,10.,dist);if(uStirred>0.)n+=stirred(vWorld.xz)*smoothstep(40.,16.,dist);
        if(isUnder()){gl_FragColor=vec4(applyHaze(fromBelow(V,n*1.15,max(.05,deepness)),-toEye),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      return;}
    vec3 N=normalize(vec3(n.x,1.,n.y));float facing=max(dot(N,V),.02);
        float F=.02+.98*pow(1.-facing,5.);F=mix(F,min(F,.72),rough);
        // Ripples too small to see tilt the water too: look a little steeper and a little shallower, and blend.
        vec2 lean=V.xz/max(length(V.xz),.01)*rough*(.10+min(.16,dist*.004));float lod=clamp(rough*2.4+log2(1.+dist*.02)-.3,0.,4.);
        vec3 R=textureLod(mirror,mirrorAt(V,n),lod).rgb*.4+textureLod(mirror,mirrorAt(V,n+lean*1.2),lod+.3).rgb*.3+textureLod(mirror,mirrorAt(V,n-lean*1.2),lod+.3).rgb*.3;
        vec3 H=reflect(-V,normalize(vec3(n.x*1.6,1.,n.y*1.6)));float glint=pow(max(dot(H,uSunDir),0.),420.)*14.+pow(max(dot(H,uSunDir),0.),60.)*.25;
        R+=uSunColor*glint*smoothstep(.02,.3,dot(R,vec3(.33)));
        float depth=.22+min(.95*(1.-pow(s,2.6))+risen(z,uFlood.x),max(0.,deepness)*1.6+.05),slant=clamp(1./max(.28,V.y*.75+.25),1.,3.6);
        float murk=1.-exp(-depth*slant*thick);vec3 body=deep*(ambient+uSunColor*.35)*murk;
        // Foam: thin lace where the current breaks, and a lapping line at the bank.
        float lace=texture2D(waves,stream*.55-vec2(0.,flow*.55*1.4)).b*texture2D(waves,stream*.21-vec2(.3,flow*.21*1.2)).b*4.;
        float broken=smoothstep(.62-.12*muddy(),.86,mid)*smoothstep(1.35,1.9,lace)*.42*(.4+ripple+.5*muddy());
        float lap=smoothstep(.12,.01,deepness+(vnoise(vWorld.xz*2.7+vec2(0.,-flow*.4))-.5)*.18)*smoothstep(.7,1.35,lace)*.6;
        float foam=clamp(broken+lap,0.,.8);vec3 white=(ambient*.85+uSunColor*.45)*.62;
        vec3 surface=R*F+body*(1.-F);float alpha=F+(1.-F)*murk*.82;
        surface=mix(surface,white,foam);alpha=mix(alpha,1.,foam);
        ${overBedGLSL}
      }` });
  const surface = new THREE.Mesh(ribbon(10, 2, { reach: 1, banks: true, y: () => LEVEL }), material); surface.name = 'river'; surface.renderOrder = 1; surface.layers.set(2); scene.add(surface);

  // Wakes behind the stones standing in the current.
  const wakeMaterial = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...hazeFor(), waves: { value: waves }, flow, ambient: uniforms.ambient, uSunColor: shared.uSunColor, uFlood: shared.uFlood },
    vertexShader: 'varying vec2 vUv;varying vec3 vWorld;uniform vec2 uFlood;void main(){vUv=uv;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);w.y+=uFlood.x;vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec2 vUv;varying vec3 vWorld;uniform sampler2D waves;uniform float flow;uniform vec3 ambient,uSunColor;${hazeGLSL}
      void main(){float down=1.-vUv.y,x=abs(vUv.x-.5);float spread=.10+down*.32;float arm=smoothstep(.075,.0,abs(x-spread))*exp(-down*2.6);float ring=smoothstep(.16,.10,length((vUv-vec2(.5,.86))*vec2(1.,1.)))*.8;
      float n=texture2D(waves,vWorld.xz*.9-vec2(0.,flow*1.1)).b+texture2D(waves,vWorld.xz*2.1-vec2(.4,flow*1.6)).b;
      float a=(arm+ring*step(.5,vUv.y)+exp(-down*4.)*smoothstep(spread,0.,x)*.5)*smoothstep(.85,1.35,n)*.75*smoothstep(0.,.08,down+.02);
      vec3 c=applyHaze((ambient*.85+uSunColor*.45)*.66,vWorld-cameraPosition);gl_FragColor=vec4(c,a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
  const wakes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).rotateY(Math.PI), wakeMaterial, stones.length), d = new THREE.Object3D();
  stones.forEach(({ x, z, r }, i) => { d.position.set(x, lowWater(z) + .012, z + r * 2.0); d.rotation.set(0, Math.atan(.186 * Math.cos(z * .031 + .4) + .1782 * Math.cos(z * .081)), 0); d.scale.set(r * 4.4, 1, r * 5.6); d.updateMatrix(); wakes.setMatrixAt(i, d.matrix); });
  wakes.renderOrder = 2; wakes.layers.set(2); wakes.name = 'wakes'; scene.add(wakes);

  // ── Planar reflection, refreshed only when it needs to be ──
  const eye = new THREE.PerspectiveCamera(), plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4(), at = new THREE.Vector3(), look = new THREE.Vector3(), up = new THREE.Vector3(), rotation = new THREE.Matrix4();
  const last = { position: new THREE.Vector3(1e9, 0, 0), quaternion: new THREE.Quaternion() }; let age = 1e9;
  function reflect(camera, every, prepare, finish, least = 2) {
    const moved = last.position.distanceToSquared(camera.position) > .0009 || 1 - Math.abs(last.quaternion.dot(camera.quaternion)) > 2e-6;
    if (++age < every && !(moved && age >= Math.min(least, every))) return; age = 0; last.position.copy(camera.position); last.quaternion.copy(camera.quaternion);
    camera.updateMatrixWorld();
    at.setFromMatrixPosition(camera.matrixWorld); rotation.extractRotation(camera.matrixWorld); look.set(0, 0, -1).applyMatrix4(rotation).add(at); up.set(0, 1, 0).applyMatrix4(rotation);
    const level = LEVEL + flood.rise, under = at.y < shared.uDeep.value.w;
    if (under) { eye.position.set(at.x, waterAt(at.z) + .05, at.z); eye.up.set(0, 0, -1); eye.lookAt(look.copy(eye.position).setY(99)); eye.near = .04; eye.far = camera.far; eye.updateMatrixWorld(); const t = eye.near * 2.12; eye.projectionMatrix.makePerspective(-t, t, t, -t, eye.near, eye.far); }
    else { eye.position.set(at.x, 2 * level - at.y, at.z); look.y = 2 * level - look.y; eye.up.set(up.x, -up.y, up.z); eye.lookAt(look); eye.near = camera.near; eye.far = camera.far; eye.updateMatrixWorld(); eye.projectionMatrix.copy(camera.projectionMatrix); }
    uniforms.mirrorMatrix.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    // Oblique near plane at the water level, so nothing below the surface leaks into the mirror.
    if (under) eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert(); else {
    plane.set(up.set(0, 1, 0), -level + .04).applyMatrix4(eye.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const p = eye.projectionMatrix; q.set((Math.sign(clip.x) + p.elements[8]) / p.elements[0], (Math.sign(clip.y) + p.elements[9]) / p.elements[5], -1, (1 + p.elements[10]) / p.elements[14]); clip.multiplyScalar(2 / clip.dot(q));
    p.elements[2] = clip.x; p.elements[6] = clip.y; p.elements[10] = clip.z + 1; p.elements[14] = clip.w; eye.projectionMatrixInverse.copy(p).invert(); }
    prepare?.(); const marched = shared.uFogReach.value.w; shared.uFogReach.value.w = 0;                 // the marched fog belongs to the real camera
    const shadows = renderer.shadowMap.autoUpdate, needs = renderer.shadowMap.needsUpdate, previous = renderer.getRenderTarget(), tone = renderer.toneMapping;
    renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false; renderer.toneMapping = THREE.NoToneMapping;
    renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, eye); renderer.setRenderTarget(previous);
    renderer.shadowMap.autoUpdate = shadows; renderer.shadowMap.needsUpdate = needs; renderer.toneMapping = tone; shared.uFogReach.value.w = marched; finish?.();
  }
  let next = 0, calm = 0;
  /** Rings spreading from a touch at x, z. A float settling is about .2, a jumping carp 1. */
  function stir(x, z, strength = .4) { uniforms.uStir.value[next = (next + 1) % STIRS].set(x, z, shared.uTime.value, strength); uniforms.uStirred.value = 1; calm = 4; }
  return { surface, bed, wakes, uniforms, stir, reflect, eye, waves, refresh() { age = 1e9; },
    update(dt, speed, wind) { flow.value += dt * speed * 1.15; ripple.value = wind; if (calm > 0 && (calm -= dt) <= 0) uniforms.uStirred.value = 0; } };
}
