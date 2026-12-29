import * as THREE from 'three';
import { ground, earth, riverX, riverWidth } from './landscape.js';
import { hutPlaces, benchPlaces, torii, torches, hearth, pagoda, secondTree, shelterPlaces, eastRoad, bellHill, bellLodge } from './places.js';
import { shared, extend, matte, leafGLSL, leafUniforms, leafEnd, valleyGLSL, layoutGLSL, layout, hashGLSL, windGLSL, seasonGLSL } from './shared.js';
import { build } from './performance.js';
import { hillAt, withHill, woodsAt, offHill, offTrail, farFloor } from './bellhill.js';
import { sites, ways, plaza, paddies, plots, channels, playground, compost, woodyard, pond, reedbed, pasture, stalls, teaStall, racks, toWorld, taps, taken, waterBoxes, court, ghat, PADDY_BLOCK } from './village/plan.js';

// Baked by scripts/realism/build-mountains.py: keep these in step with it.
const SIZE = 1228.8, CX = 0, CZ = -90;
const smooth = THREE.MathUtils.smoothstep;
let seed = 90713;
const rand = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
const range = (a, b) => a + (b - a) * rand();

function pixels(image) {
  const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height;
  const context = canvas.getContext('2d', { willReadFrequently: true }); context.drawImage(image, 0, 0);
  return context.getImageData(0, 0, image.width, image.height).data;
}
/** Bilinear terrain heights on the CPU, for placing meshes and trees. */
export function heightField(image) {
  const N = image.width, data = pixels(image), code = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = ((N - 1 - j) * N + i) * 4; code[j * N + i] = (data[k] * 256 + data[k + 1]) / 65535 * 264 - 8; }
  return (x, z) => {
    const u = THREE.MathUtils.clamp(((x - CX) / SIZE + .5) * N - .5, 0, N - 1.001), v = THREE.MathUtils.clamp(((z - CZ) / SIZE + .5) * N - .5, 0, N - 1.001);
    const i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, a = j * N + i;
    return (code[a] * (1 - s) + code[a + 1] * s) * (1 - t) + (code[a + N] * (1 - s) + code[a + N + 1] * s) * t;
  };
}

// ── Ground plan ──────────────────────────────────────────────────────────────
/** Paint where grass grows (red), feet have worn the earth bare (green) and petals drift (blue). */
export function groundPlan() {
  const canvas = document.createElement('canvas'), S = 512; canvas.width = canvas.height = S;
  const c = canvas.getContext('2d', { willReadFrequently: true }), k = S / 128, X = x => (x + 64) * k, Z = z => (z + 76) * k;
  const layer = (draw, blur) => {
    c.save(); c.clearRect(0, 0, S, S); c.fillStyle = '#000'; c.fillRect(0, 0, S, S); c.filter = `blur(${blur}px)`; c.fillStyle = c.strokeStyle = '#fff'; c.lineCap = c.lineJoin = 'round'; draw(); c.restore();
    return c.getImageData(0, 0, S, S).data;
  };
  const disc = (x, z, r, a = 1) => { c.globalAlpha = a; c.beginPath(); c.arc(X(x), Z(z), r * k, 0, 7); c.fill(); c.globalAlpha = 1; };
  const pad = (x, z, w, d, angle) => { c.save(); c.translate(X(x), Z(z)); c.rotate(-angle); c.fillRect(-w / 2 * k, -d / 2 * k, w * k, d * k); c.restore(); };
  const line = (points, w) => { c.lineWidth = w * k; c.beginPath(); points.forEach(([x, z], i) => c[i ? 'lineTo' : 'moveTo'](X(x), Z(z))); c.stroke(); };
  const garden = [-18 + Math.sin(.3) * 5.8, -18 + Math.cos(.3) * 5.8], bridgeX = riverX(9), reach = riverWidth(9) + 4;
  const left = [], right = []; for (let z = 24; z >= -56; z -= 2) { left.push([-26 + Math.sin((20 - z) / 1.8 * .22) * 3, z]); right.push([eastRoad(z), z]); }
  const roads = () => {
    line(left, 1.15); line(right, 1.25);
    line([[bridgeX - reach, 9], [-6.6, 11.4], [torii.x, torii.z], [-8.2, 16], [-14, 18], left[2]], 1.5); line([[bridgeX + reach, 9], [18, 8.6], right[8]], 1.4);
    line([[-6.6, 11], [-7.6, 4], [-6.6, -2.4]], .75); line([garden, [-21, -9], left[14]], .8);
    for (const h of hutPlaces) if (h !== bellLodge) { const f = [h.x + Math.sin(h.angle) * 4.4, h.z + Math.cos(h.angle) * 4.4], side = h.x < 0 ? left : right; line([f, side.reduce((a, b) => Math.hypot(a[0] - f[0], a[1] - f[1]) < Math.hypot(b[0] - f[0], b[1] - f[1]) ? a : b)], .8); }
    for (const way of ways) line(way.line, way.width * .8);
    disc(plaza.x, plaza.z, plaza.r - 1.1);
  };
  // The village's own ground: floors, tilled beds and trampled yards. The green stays wherever nobody has a reason to tread.
  const village = () => {
    for (const s of Object.values(sites)) if (!hutPlaces.some(h => h.x === s.x) && s.kind !== 'temple') pad(s.x, s.z, s.w + .5, s.d + .5, s.angle);
    for (const p of [...paddies, ...plots, pond]) pad(p.x, p.z, p.w - .4, p.d - .4, 0); for (const b of channels) line(b.line, b.width + .5);
    pad(compost.x, compost.z, compost.w, compost.d, 0); pad(woodyard.x, woodyard.z, woodyard.w * .8, woodyard.d * .7, woodyard.angle); pad(reedbed.x, reedbed.z, reedbed.w - 1, reedbed.d - 1, 0);
    for (const b of waterBoxes) pad(b.x, b.z, b.w, b.d, b.angle); pad(court.x, court.z, court.w + .5, court.d + .5, 0); pad((ghat.to + ghat.landing) / 2 - .4, ghat.z, ghat.landing - ghat.to + 1.4, ghat.half * 2 + .7, 0); for (const s of stalls) { const c = toWorld(s, 0, .6); pad(c.x, c.z, 2.9, 2.6, s.angle); } { const c = toWorld(teaStall, 0, 1.2); pad(c.x, c.z, 4.6, 4.4, teaStall.angle); } { const c = toWorld(sites.busstop, 0, .35); pad(c.x, c.z, sites.busstop.w + 1.4, sites.busstop.d + 1.6, sites.busstop.angle); } pad(racks.x, racks.z + .6, 3.6, 2, 0); for (const t of taps) disc(t.x, t.z, 1.1);
    c.globalAlpha = .62; pad(playground.x + 1.6, playground.z + 1, 6.4, 9, 0); c.globalAlpha = 1; disc(sites.barn.x + 5, sites.barn.z, 2.6, .8); disc(pasture.x + 8, pasture.z - 4.4, 2.2, .7); disc(sites.coop.x + .4, sites.coop.z + 2.6, 2.4, .8);
  };
  const built = () => {
    pad(-18, -18, 9.4, 7.4, .3); for (const h of hutPlaces) pad(h.x, h.z, 6.6, 6.6, h.angle); pad(pagoda.x, pagoda.z, 7.6, 7.6, 0); for (const s of shelterPlaces) pad(s.x, s.z, 5.2, 3.4, s.angle);
    for (const b of benchPlaces) pad(b.x + Math.sin(b.angle) * .35, b.z + Math.cos(b.angle) * .35, 3.1, 1.7, b.angle);
    disc(-2, -3, 1.5); disc(secondTree.x, secondTree.z, 1.15); for (const s of [-1, 1]) disc(torii.x + s * torii.span, torii.z, .5); for (const t of torches) disc(t.x, t.z, .5); disc(hearth.x, hearth.z, 1.7);
  };
  const worn = layer(() => { roads(); built(); village(); }, 2.2);
  const kept = layer(() => { roads(); built(); village(); pad(garden[0], garden[1] + .5, 8.2, 4.2, 0); disc(-2, -3, 3, .6); disc(-2, -3, 6.5, .35); disc(secondTree.x, secondTree.z, 4.5, .35); }, 1.4);
  const petals = layer(() => { for (const [x, z, r] of [[-1.3, -3.3, 9], [secondTree.x - .5, secondTree.z + .3, 6.5]]) { disc(x, z, r * 1.5, .16); disc(x, z, r * 1.15, .3); disc(x, z, r * .8, .45); disc(x + 2.4, z + 1, r * .5, .3); } }, 9);
  const out = new Uint8Array(S * S * 4);
  for (let i = 0; i < S * S; i++) { out[i * 4] = 255 - kept[i * 4]; out[i * 4 + 1] = worn[i * 4]; out[i * 4 + 2] = petals[i * 4]; out[i * 4 + 3] = 255; }
  const map = new THREE.DataTexture(out, S, S); map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.needsUpdate = true;
  layout.uLayout.value = map;
  const at = (x, z, channel) => out[(THREE.MathUtils.clamp(Math.floor(Z(z)), 0, S - 1) * S + THREE.MathUtils.clamp(Math.floor(X(x)), 0, S - 1)) * 4 + channel] / 255;
  return { map, grass: (x, z) => at(x, z, 0), worn: (x, z) => at(x, z, 1) };
}

// ── Shared ground shading ────────────────────────────────────────────────────
const wetGLSL = `
uniform float uWet;uniform float uRain;uniform float uTime;
// Expanding rings from raindrops, as a small normal offset.
vec2 dropRings(vec2 p){vec2 sum=vec2(0.);for(int k=0;k<2;k++){vec2 q=p*(k==0?2.6:3.7)+float(k)*17.3;vec2 id=floor(q);vec2 h=hash22(id+float(k)*31.);
 float t=fract(uTime*(.9+h.x*.5)+h.y);vec2 d=fract(q)-.5-(h-.5)*.5;float r=length(d);float w=sin((r-t*.45)*48.)*smoothstep(.09,.0,abs(r-t*.45))*(1.-t)*step(h.x,.25+uRain*.75);sum+=d/max(r,.01)*w;}return sum*uRain;}
`;
const scatterGLSL = `
// Loose petals lying on the ground: hashed notched ovals near the eye, their average colour far away.
uniform float uPetals;
vec4 petalScatter(vec2 p,float amount){
 vec2 foot=vec2(length(dFdx(p)),length(dFdy(p)));float fine=sqrt(foot.x*foot.y);float a=0.;vec3 c=vec3(0.);
 for(int k=0;k<3;k++){float s=k==0?11.:k==1?14.5:19.;vec2 q=mat2(.8,.6,-.6,.8)*p*s+float(k)*13.7;vec2 id=floor(q);vec2 h=hash22(id+float(k)*57.),g=hash22(id*1.7+9.);
  vec2 d=fract(q)-.5-(h-.5)*.44;float r=g.x*6.283;d=mat2(cos(r),sin(r),-sin(r),cos(r))*d;
  float notch=.055*smoothstep(.09,.0,abs(d.x))*step(0.,d.y);float e=length(d*vec2(1.55+g.y*.9,1.))+notch;
  float on=step(g.y,amount*1.15)*smoothstep(.27,.27-.02-fine*s*.7,e);
  vec3 tone=mix(vec3(.90,.68,.75),vec3(.94,.80,.84),h.y)*(.80+.35*smoothstep(.3,-.2,d.y));
  c=mix(c,tone,on);a=max(a,on);}
 float far=smoothstep(.022,.07,fine);
 return vec4(mix(c,vec3(.88,.70,.75),far),mix(a,min(.58,amount*.55),far));
}`;

// Light build: the same ground from a third of the texture reads. One look at the baked noise gives four scales of it,
// and a material is only read where it shows.
const liteValley = `
  vec2 p=vWorld.xz;vec4 plan=layoutAt(p);float inside=smoothstep(63.8,61.8,abs(p.x))*smoothstep(-76.,-68.,p.y)*smoothstep(52.,44.,p.y);plan=mix(beyondPlan(p),plan,inside);
  vec4 wide=texture2D(uNoise,p*.00172),close=texture2D(uNoise,p*.0164+.13),tiny=texture2D(uNoise,TURN*p*.057);
  float eye=length(vWorld-cameraPosition),broad=wide.r,mid=close.b,fine=close.g,pick=smoothstep(.35,.65,close.a),bank=bankAt(p);vec2 uv=p/2.4;
  vec3 grass=mix(texture2D(meadowC,uv).rgb,texture2D(meadowC,TURN*uv*.77+.37).rgb,pick);
  float dry=smoothstep(.3,.8,broad*.6+mid*.5),lum=dot(grass,vec3(.3,.6,.1));grass=mix(vec3(lum),grass,.45)*mix(vec3(.80,1.36,.30),vec3(1.16,1.38,.36),dry)*(.86+.34*broad)*mix(.92,1.08,smoothstep(20.,90.,eye));grass*=.35+.65*lum/.178;   // deepen the photo's own shadows in place of a relief map
  float grainy=max(length(dFdx(p)),length(dFdy(p))),f3=smoothstep(.55,.14,grainy),f7=smoothstep(.24,.06,grainy);
  float clumps=.5+(close.r-.5)*.55+(tiny.r-.5)*.45*f3+(tiny.g-.5)*.40*f7;grass*=mix(vec3(1.),vec3(.80,.91,.69)*(.56+.88*clumps),smoothstep(10.,40.,eye)*.9);
  float worn=smoothstep(.30,.62,plan.g+(fine-.5)*.34+(mid-.5)*.2),leafy=smoothstep(.55,.75,mid*.6+broad*.35+(1.-plan.r)*.55)*.75*(1.-worn),gravel=smoothstep(.55,-.35,bank-1.15-(mid-.5)*1.7-(fine-.5)*.5);
  grass=grassNow(grass,mid);vec3 ground=grass;
  if(leafy>.01)ground=mix(ground,texture2D(turfC,p/2.9).rgb*vec3(1.05,1.02,.86),leafy);
  if(worn>.01)ground=mix(ground,texture2D(soilC,p/2.2).rgb*vec3(1.10,1.0,.86),worn);
  if(gravel>.01)ground=mix(ground,texture2D(shingleC,p/1.9).rgb,gravel);
  float lap=smoothstep(.75,.02,bank+(fine-.5)*.25),hollow=smoothstep(.56,.80,1.-mid*.62-fine*.30+worn*.05+gravel*.1);puddle=uWet*hollow*smoothstep(.45,1.,uWet)*(1.-smoothstep(.0,.4,-bank))*(.35+.65*max(worn,.25));
  lap=max(lap,smoothstep(.17,.03,vWorld.y-lowWater(p.y)-risen(p.y,uFlood.y)+(fine-.5)*.10)*step(bank,4.)*smoothstep(.0,.04,uFlood.y));damp=max(lap,uWet*.85);ground*=mix(1.,.50,damp);
  float fallen=clamp(plan.b*(.18+1.05*smoothstep(.22,.78,mid*.5+fine*.32+tiny.g*.18)),0.,1.)*uPetals;
  if(fallen>.01){vec4 petals=petalScatter(p,fallen);ground=mix(ground,mix(petals.rgb,vec3(.55,.20,.05)*petals.g*1.6,step(uYear.x,.4))*mix(1.,.86,damp),petals.a*(1.-puddle*.4));}
  ground*=1.-.55*puddle;bumps=(vec2(tiny.r,tiny.g)-.5)*.26*f7+(vec2(close.r,close.g)-.5)*.10*f3;splatRough=1.;
  // Close by, the photographed relief of whichever ground shows most: grass, trodden soil or river stones.
  if(eye<24.){float lod=max(0.,log2(grainy*230.));vec3 relief=gravel>.5?textureLod(shingleN,p/1.9,lod).rgb:max(worn,leafy*.7)>.5?textureLod(soilN,p/2.2,lod).rgb:textureLod(meadowN,uv,lod).rgb;
   float nearby=smoothstep(24.,11.,eye);bumps=bumps*(1.-.6*nearby)+(relief.xy*2.-1.)*1.15*nearby;splatRough=mix(1.,relief.z,.7*nearby);}
  splatRough=mix(splatRough,.42,damp*.7);splatRough=mix(splatRough,.04,puddle);bumps*=1.-puddle;diffuseColor.rgb*=ground;`;
const MASKED = 'vec3 m=texture2D(landM,uv).rgb;float snow=m.r,forest=m.g,wear=m.b-.5;';
/** The hill of the bell lies over the baked maps: there its own slope and its own woods count. */
const OWN = 'hillN=normalize(mix(hillN,normalize(vSlope),vCover.x));hillAO=mix(hillAO,1.,vCover.x);forest=mix(forest,vCover.y,vCover.x);snow*=1.-vCover.x;';
const liteHills = `
  vec2 p=vWorld.xz;vec2 uv=vec2((p.x-(${CX.toFixed(1)}))/${SIZE.toFixed(1)}+.5,.5-(p.y-(${CZ.toFixed(1)}))/${SIZE.toFixed(1)});
  vec3 nm=texture2D(landN,uv).rgb;hillN.xz=nm.xy*2.-1.;hillN.y=sqrt(max(.05,1.-dot(hillN.xz,hillN.xz)));hillAO=clamp(nm.z*1.6-.18,.12,1.25);
  ${MASKED}vec4 far=texture2D(uNoise,p*.0002),some=texture2D(uNoise,p*.0033),tuft=texture2D(uNoise,p*.0088);
  float broad=far.r,mid=some.a,crown=some.r*.6+some.g*.4,leaf=tuft.r*.5+tuft.g*.5;
  vec3 hill;if(forest<.97||snow>.2){vec2 side=abs(hillN.x)>abs(hillN.z)?p.yx:p;vec3 rock=mix(texture2D(cliffC,vec2(side.x,vWorld.y*1.2)/21.).rgb,texture2D(cliffC,p/74.).rgb,.45);rock=mix(vec3(dot(rock,vec3(.35,.5,.15))),rock,.62)*vec3(.86,.88,.95)*(1.+wear*.7);
   vec3 grass=texture2D(meadowC,p/9.).rgb;grass=mix(vec3(dot(grass,vec3(.3,.6,.1))),grass,.45)*mix(vec3(.80,1.30,.32),vec3(1.12,1.30,.40),broad);grass=grassNow(grass,broad);
   hill=mix(mix(grass,rock,smoothstep(.28,.5,1.-hillN.y+wear*.2)),rock,smoothstep(40.,72.,vWorld.y)*.75);snow=smoothstep(.38,.62,snow+(leaf-.5)*.25+(rock.g-.3)*-.25);}else{hill=vec3(0.);snow=0.;}
  vec3 cedar=mix(vec3(.020,.040,.018),vec3(.036,.062,.022),crown),fresh=mix(vec3(.085,.115,.028),vec3(.150,.165,.050),leaf),wild=mix(vec3(.52,.34,.37),vec3(.66,.49,.50),leaf);
  float young=smoothstep(.42,.72,mid*.62+crown*.42),cherry=smoothstep(.665,.72,crown*.5+far.g*.62)*smoothstep(64.,30.,vWorld.y);
  fresh=leafNow(fresh,fract(leaf*3.+mid*2.));wild=mix(leafNow(vec3(.12,.17,.045),leaf),wild,uYear.x);hill=mix(hill,mix(mix(cedar,fresh,young*.8),wild,cherry*.85),forest);hill=mix(hill,vec3(.86,.89,.94),snow);diffuseColor.rgb*=hill*mix(1.,.72,uWet*(1.-snow));`;

/** The walkable valley: photographed grass, leaf litter, soil and river shingle, blended by the ground plan. */
function valleyMaterial(assets) {
  const material = matte({ color: '#ffffff', roughness: 1 });
  const { color, normal } = assets, u = name => ({ value: name });
  extend(material, 'valley', { ...layout, uWet: shared.uWet, uRain: shared.uRain, uTime: shared.uTime, uPetals: shared.uPetals, uNoise: shared.uNoise, uYear: shared.uYear, uSeason: shared.uSeason,
    meadowC: u(color.meadow), meadowN: u(normal.meadow), turfC: u(color.turf), soilC: u(color.soil), soilN: u(normal.soil), shingleC: u(color.shingle), shingleN: u(normal.shingle) }, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorld=(modelMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWorld;uniform sampler2D meadowC,meadowN,soilN,shingleN,turfC,soilC,shingleC;${build.lite ? 'vec2 bumps;float damp;' : ''}
      ${hashGLSL}${valleyGLSL}${layoutGLSL}${wetGLSL}${seasonGLSL}${build.lite ? scatterGLSL.replace('float a=0.;', 'if(fine>.07)return vec4(.88,.70,.75,min(.58,amount*.55));float a=0.;') : scatterGLSL}
      const mat2 TURN=mat2(.7547,.6561,-.6561,.7547);
      vec3 untile(sampler2D map,vec2 uv,float pick){return mix(texture2D(map,uv).rgb,texture2D(map,TURN*uv*.77+.37).rgb,pick);}
      vec3 splatNormal;float splatRough;float puddle;`)
      .replace('#include <map_fragment>', build.lite ? liteValley : `
        vec2 p=vWorld.xz;vec4 plan=layoutAt(p);float inside=smoothstep(63.8,61.8,abs(p.x))*smoothstep(-76.,-68.,p.y)*smoothstep(52.,44.,p.y);
        plan=mix(beyondPlan(p),plan,inside);
        float eye=length(vWorld-cameraPosition),broad=vnoise(p*.11),mid=vnoise(p*.47+7.),fine=vnoise(p*2.3+3.),pick=smoothstep(.35,.65,vnoise(p*.31+21.));
        float bank=bankAt(p);vec2 uv=p/2.4;
        vec3 grass=untile(meadowC,uv,pick),litter=untile(turfC,p/2.9,1.-pick),dirt=untile(soilC,p/2.2,pick),stones=untile(shingleC,p/1.9,pick);
        // Spring grass: fresher and sunnier in drifts, never one flat green.
        float dry=smoothstep(.3,.8,broad*.6+mid*.5);
        float lum=dot(grass,vec3(.3,.6,.1));grass=mix(vec3(lum),grass,.45)*mix(vec3(.80,1.36,.30),vec3(1.16,1.38,.36),dry)*(.86+.34*broad)*mix(.92,1.08,smoothstep(20.,90.,eye));
        litter*=vec3(1.05,1.02,.86);dirt*=vec3(1.10,1.0,.86);
        // Beyond the drawn blades, clumps and their shade keep the meadow from reading as bare earth.
        float grainy=max(length(dFdx(p)),length(dFdy(p))),f3=smoothstep(.55,.14,grainy),f7=smoothstep(.24,.06,grainy);                   // detail finer than a pixel melts into its average
        float clumps=.5+(vnoise(p*1.05+11.)-.5)*.55+(vnoise(p*3.1)-.5)*.45*f3+(vnoise(TURN*p*7.3)-.5)*.40*f7;float farther=smoothstep(10.,40.,eye);grass*=mix(vec3(1.),vec3(.80,.91,.69)*(.56+.88*clumps),farther*.9);
        float worn=smoothstep(.30,.62,plan.g+(fine-.5)*.34+(mid-.5)*.2);
        float leafy=smoothstep(.55,.75,mid*.6+broad*.35+(1.-plan.r)*.55)*.75*(1.-worn);
        float edge=bank-1.15-(mid-.5)*1.7-(fine-.5)*.5;float gravel=smoothstep(.55,-.35,edge);
        grass=grassNow(grass,mid);litter=mix(litter,leafNow(litter,fine),uYear.w*.6);vec3 ground=mix(grass,litter,leafy);ground=mix(ground,dirt,worn);ground=mix(ground,stones,gravel);
        vec3 gn=untile(meadowN,uv,pick),sn=untile(soilN,p/2.2,pick),rn=untile(shingleN,p/1.9,pick);
        vec3 nn=mix(mix(gn,sn,max(worn,leafy*.7)),rn,gravel);splatNormal=vec3(nn.xy*2.-1.,1.);splatRough=mix(1.,nn.z,.7);
        // The waterline stays dark and slick; rain spreads that everywhere and fills the hollows of the path.
        float lap=smoothstep(.75,.02,bank+(fine-.5)*.25);
        float hollow=smoothstep(.56,.80,1.-mid*.62-fine*.30+worn*.05+gravel*.1);puddle=uWet*hollow*smoothstep(.45,1.,uWet)*(1.-smoothstep(.0,.4,-bank))*(.35+.65*max(worn,.25));
        lap=max(lap,smoothstep(.17,.03,vWorld.y-lowWater(p.y)-risen(p.y,uFlood.y)+(fine-.5)*.10)*step(bank,4.)*smoothstep(.0,.04,uFlood.y));float damp=max(lap,uWet*.85);                          // what a flood has only just let go of is as dark as the edge itself
        float drift=smoothstep(.22,.78,vnoise(p*.55+31.)*.5+vnoise(p*1.9+3.)*.32+vnoise(p*6.1)*.18);vec4 petals=petalScatter(p,clamp(plan.b*(.18+1.05*drift),0.,1.)*uPetals);
        ground*=mix(1.,.50,damp);ground=mix(ground,mix(petals.rgb,vec3(.55,.20,.05)*petals.g*1.6,step(uYear.x,.4))*mix(1.,.86,damp),petals.a*(1.-puddle*.4));
        splatRough=mix(splatRough,.42,damp*.7);splatRough=mix(splatRough,.65,petals.a*(1.-damp));
        ground=mix(ground,ground*.45,puddle);splatRough=mix(splatRough,.04,puddle);
        diffuseColor.rgb*=ground;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(splatRough,.04,1.);')
      .replace('#include <normal_fragment_maps>', build.lite ? `{vec3 lie=inverseTransformDirection(normal,viewMatrix);lie.xz*=mix(1.,.55,smoothstep(8.,45.,eye));vec2 t=bumps;if(puddle>.01&&eye<26.)t+=dropRings(p)*puddle*.35*smoothstep(26.,8.,eye);
        normal=normalize((viewMatrix*vec4(lie*mix(vec3(1.),vec3(.15,1.,.15),puddle)+vec3(t.x,0.,-t.y),0.)).xyz);}` : `{
        vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);vec2 t=splatNormal.xy*mix(1.15,.55,smoothstep(12.,55.,eye))*(1.-puddle);
        t+=dropRings(vWorld.xz)*puddle*.35*smoothstep(26.,8.,eye);
        float wide=max(length(dFdx(vWorld.xz)),length(dFdy(vWorld.xz)));t*=mix(.35,1.,smoothstep(.30,.05,wide));t+=((vec2(vnoise(vWorld.xz*1.3+9.),vnoise(vWorld.xz*1.3+31.))-.5)*.34+(vec2(vnoise(vWorld.xz*7.3+9.),vnoise(vWorld.xz*7.3+31.))-.5)*.6*smoothstep(.22,.05,wide))*smoothstep(14.,45.,eye);vec3 lie=inverseTransformDirection(normal,viewMatrix);lie.xz*=mix(1.,.55,smoothstep(8.,45.,eye));
        vec3 worldN=normalize(lie*mix(vec3(1.),vec3(.15,1.,.15),puddle)+vec3(t.x,0.,-t.y));normal=normalize((viewMatrix*vec4(worldN,0.)).xyz);}`)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse*=mix(.72,1.,smoothstep(.10,.42,dot(diffuseColor.rgb,vec3(.4,.5,.1))));
        // Seen low, wet ground mirrors the dark hills and trees along the horizon, not the open sky above them.
        reflectedLight.indirectSpecular*=mix(1.,mix(.22,1.,smoothstep(.06,.55,(cameraPosition.y-vWorld.y)/max(eye,.1))),damp);`);
  });
  return material;
}

/** Hills, forest canopy, crags and snow, from the baked maps with scanned rock close up. `own`: for a mesh that brings its own slopes and says itself where trees grow. */
function farMaterial(assets, near, own = false) {
  const material = matte({ plain: true, color: '#ffffff', roughness: 1 });
  extend(material, own ? 'far, own' : 'far', { ...layout, uNoise: shared.uNoise, landN: { value: assets.data.landNormal }, landM: { value: assets.data.landMask }, cliffC: { value: assets.color.cliff }, cliffN: { value: assets.normal.cliff ?? null }, meadowC: { value: assets.color.meadow }, uWet: shared.uWet, uYear: shared.uYear, uSeason: shared.uSeason, bounds: { value: near } }, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWorld;${own ? 'attribute vec2 cover;varying vec2 vCover;varying vec3 vSlope;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvWorld=(modelMatrix*vec4(position,1.)).xyz;${own ? 'vCover=cover;vSlope=normal;' : ''}`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWorld;${own ? 'varying vec2 vCover;varying vec3 vSlope;' : ''}uniform sampler2D landN,landM,cliffC,${build.lite ? '' : 'cliffN,'}meadowC;uniform vec4 bounds;uniform float uWet;${hashGLSL}${valleyGLSL}${seasonGLSL}vec3 hillN;float hillAO;`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        ${own ? '' : 'if(abs(vWorld.x-riverX(vWorld.z))<bounds.x&&vWorld.z>bounds.y&&vWorld.z<bounds.z)discard;'}`)
      .replace('#include <map_fragment>', build.lite ? liteHills.replace(MASKED, m => m + (own ? OWN : '')) : `
        vec2 p=vWorld.xz;vec2 uv=vec2((p.x-(${CX.toFixed(1)}))/${SIZE.toFixed(1)}+.5,.5-(p.y-(${CZ.toFixed(1)}))/${SIZE.toFixed(1)});
        vec3 nm=texture2D(landN,uv).rgb;hillN.xz=nm.xy*2.-1.;hillN.y=sqrt(max(.05,1.-dot(hillN.xz,hillN.xz)));hillAO=clamp(nm.z*1.6-.18,.12,1.25);
        ${MASKED}${own ? OWN : ''}
        float broad=vnoise(p*.013),mid=vnoise(p*.05+4.),crown=vnoise(p*.21)*.6+vnoise(p.yx*.43+3.)*.4,leaf=vnoise(p*.55+9.)*.5+vnoise(p.yx*1.13)*.5;
        vec2 side=abs(hillN.x)>abs(hillN.z)?p.yx:p;vec3 rockA=texture2D(cliffC,vec2(side.x,vWorld.y*1.2)/21.).rgb,rockB=texture2D(cliffC,p/74.).rgb;
        vec3 rock=mix(rockA,rockB,.45);rock=mix(vec3(dot(rock,vec3(.35,.5,.15))),rock,.62)*vec3(.86,.88,.95)*(1.+wear*.7);
        // Cedar and cypress plantations, fresh oak and maple leaf, and the pale clouds of wild mountain cherry.
        vec3 cedar=mix(vec3(.020,.040,.018),vec3(.036,.062,.022),crown),fresh=mix(vec3(.085,.115,.028),vec3(.150,.165,.050),leaf),wild=mix(vec3(.52,.34,.37),vec3(.66,.49,.50),leaf);
        float young=smoothstep(.42,.72,mid*.62+crown*.42),cherry=smoothstep(.665,.72,crown*.5+vnoise(p*.034+40.)*.62)*smoothstep(64.,30.,vWorld.y);
        fresh=leafNow(fresh,fract(leaf*3.+mid*2.));wild=mix(leafNow(vec3(.12,.17,.045),leaf),wild,uYear.x);
        vec3 trees=mix(mix(cedar,fresh,young*.8),wild,cherry*.85);
        vec3 grass=texture2D(meadowC,p/9.).rgb;grass=mix(vec3(dot(grass,vec3(.3,.6,.1))),grass,.45)*mix(vec3(.80,1.30,.32),vec3(1.12,1.30,.40),broad);grass=grassNow(grass,broad);
        vec3 hill=mix(grass,rock,smoothstep(.28,.5,1.-hillN.y+wear*.2));hill=mix(hill,rock,smoothstep(40.,72.,vWorld.y)*.75);
        hill=mix(hill,trees,forest);
        float cover=smoothstep(.38,.62,snow+(leaf-.5)*.25+(rock.g-.3)*-.25);hill=mix(hill,vec3(.86,.89,.94),cover);
        diffuseColor.rgb*=hill*mix(1.,.72,uWet*(1.-cover));`)
      .replace('#include <normal_fragment_maps>', build.lite ? 'normal=normalize((viewMatrix*vec4(normalize(hillN),0.)).xyz);' : `{
        // Bare rock and snow carry the scanned relief on top of the mountain's own shape; woodland gets rounded crowns.
        float bare=(1.-forest)*smoothstep(.22,.5,1.-hillN.y+wear*.2);vec3 lay=abs(hillN);vec2 r=(texture2D(cliffN,vec2(side.x,vWorld.y*1.2)/21.).xy*2.-1.)*1.3+(texture2D(cliffN,p/74.).xy*2.-1.)*.9;
        vec3 bump=lay.x>lay.z?vec3(0.,r.y,r.x):vec3(r.x,r.y,0.);bump=mix(bump*bare,vec3(r.x,0.,-r.y)*.35,cover)+vec3(crown-.5,0.,leaf-.5)*forest*1.1*(1.-cover);
        normal=normalize((viewMatrix*vec4(normalize(normalize(hillN)+bump*.75),0.)).xyz);}`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=hillAO;reflectedLight.directDiffuse*=mix(.7,1.08,clamp(hillAO,0.,1.));');
  });
  return material;
}

// ── Tree cards ───────────────────────────────────────────────────────────────
/** Instanced eight-sided cards from an atlas laid out as rows of species and columns of angle. */
export function treeCards(list, { color, normal, rows, wind = .25, through = .5, sheds = false }) {
  const quad = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), g = new THREE.InstancedBufferGeometry();
  g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('uv', quad.attributes.uv);
  const place = new Float32Array(list.length * 4), look = new Float32Array(list.length * 4), tint = new Float32Array(list.length * 3);
  list.forEach((t, i) => { place.set([t.x, t.y, t.z, t.height], i * 4); look.set([t.turn, t.row, t.width, t.lean ?? rand()], i * 4); tint.set(t.tint, i * 3); });
  g.setAttribute('place', new THREE.InstancedBufferAttribute(place, 4)); g.setAttribute('look', new THREE.InstancedBufferAttribute(look, 4)); g.setAttribute('tint', new THREE.InstancedBufferAttribute(tint, 3)); g.instanceCount = list.length;
  if (build.lite) { const mesh = new THREE.Mesh(g, liteCards(color, rows, wind, sheds)); mesh.frustumCulled = false; mesh.userData.through = through; return mesh; }
  const material = new THREE.MeshStandardMaterial({ map: color, normalMap: normal, roughness: .9, alphaToCoverage: true, side: THREE.DoubleSide });
  extend(material, `cards${rows}${sheds}`, { uTime: shared.uTime, uWind: shared.uWind, uWet: shared.uWet, uYear: shared.uYear, uSeason: shared.uSeason, uNoise: shared.uNoise }, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 place;attribute vec4 look;attribute vec3 tint;varying vec3 vTint;varying vec2 vNext;varying float vBlend;varying vec3 vRight;varying vec3 vToEye;varying float vUpward;varying vec2 vSort;${windGLSL}`)
      .replace('#include <uv_vertex>', '').replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,0.,1.);').replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal=(viewMatrix*vec4(0.,0.,1.,0.)).xyz;')
      .replace('#include <begin_vertex>', `
        vec3 eye=(inverse(modelMatrix)*vec4(isOrthographic?place.xyz+vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2])*100.:cameraPosition,1.)).xyz-place.xyz;
        vec2 flat2=normalize(eye.xz+vec2(1e-4));vRight=vec3(flat2.y,0.,-flat2.x);vToEye=vec3(flat2.x,0.,flat2.y);
        float angle=(atan(flat2.x,flat2.y)-look.x)/6.2831853*8.;angle=mod(angle,8.);float view=floor(angle);vBlend=smoothstep(.3,.7,angle-view);
        vec2 cell=vec2(uv.x,uv.y);float row=${rows.toFixed(1)}-1.-look.y;
        vMapUv=(vec2(view,row)+cell)/vec2(8.,${rows.toFixed(1)});vNext=(vec2(mod(view+1.,8.),row)+cell)/vec2(8.,${rows.toFixed(1)});
        vNormalMapUv=vMapUv;vTint=tint;vUpward=uv.y;vSort=vec2(look.y,fract(place.x*.731+place.z*.377));
        vec3 transformed=place.xyz+vRight*position.x*look.z+vec3(0.,position.y*place.w,0.);
        transformed+=windAt(place.xz)*pow(uv.y,2.)*${wind.toFixed(2)};`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint;varying vec2 vNext;varying float vBlend;varying vec3 vRight;varying vec3 vToEye;varying float vUpward;varying vec2 vSort;uniform float uWet;vec4 cardN;uniform sampler2D uNoise;' + seasonGLSL + (sheds ? bareGLSL : ''))
      .replace('#include <map_fragment>', `
        // Mix the two nearest photographed angles; capped derivatives keep neighbouring atlas cells out of the mips.
        vec2 gx=dFdx(vMapUv),gy=dFdy(vMapUv);float cap=min(1.,vec2(.0078).x/max(max(length(gx),length(gy)),1e-6));gx*=cap;gy*=cap;
        vec4 card=mix(textureGrad(map,vMapUv,gx,gy),textureGrad(map,vNext,gx,gy),vBlend);cardN=mix(textureGrad(normalMap,vMapUv,gx,gy),textureGrad(normalMap,vNext,gx,gy),vBlend);
        float cover=smoothstep(.22,.58,card.a);if(cover<.04)discard;
        diffuseColor.rgb*=card.rgb*vTint;${sheds ? `float l=dot(card.rgb,vec3(.33));if(vSort.x>3.5)diffuseColor.rgb=mix(leafNow(vec3(.30,.46,.11)*l,vSort.y*.45),diffuseColor.rgb,smoothstep(vSort.y*.5,vSort.y*.5+.5,uYear.x));else diffuseColor.rgb=leafNow(diffuseColor.rgb,vSort.y);float thin=max(uYear.z,vSort.x>3.5?uYear.w*.35:0.);vec4 worn=undress(vec4(diffuseColor.rgb,cover),fract(vMapUv*vec2(8.,${rows.toFixed(1)})),vSort.y,thin,smoothstep(.3,.7,texture2D(uNoise,vMapUv*vec2(3.1,2.7)).g));diffuseColor.rgb=worn.rgb;cover=worn.a;if(cover<.04)discard;` : ''}diffuseColor.rgb*=1.-.3*uWet;diffuseColor.a=cover;`)
      .replace('#include <normal_fragment_begin>', `float faceDirection=1.;vec2 cn=cardN.xy*2.-1.;vec3 worldN=normalize(vRight*cn.x+vec3(0.,cn.y+.25,0.)+vToEye*sqrt(max(.04,1.-dot(cn,cn))));
        vec3 normal=normalize((viewMatrix*vec4(worldN,0.)).xyz);vec3 nonPerturbedNormal=normal;`)
      .replace('#include <normal_fragment_maps>', '')
      .replace('#include <aomap_fragment>', 'float cardAO=mix(.38,1.,cardN.b)*mix(.55,1.,smoothstep(0.,.45,vUpward));reflectedLight.indirectDiffuse*=cardAO;reflectedLight.directDiffuse*=mix(.55,1.,cardAO);');
  });
  const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; mesh.userData.through = through; return mesh;
}

/** Light build: a tree is lit at its four corners; each pixel blends the two nearest photographed angles. */
// A tree without its leaves: trunk and boughs forking seven times, inside a thin haze of twigs. Leaves go patch by patch until only this is left.
const bareGLSL = `
float boughs(vec2 q,float luck){vec2 p=vec2((q.x-.5)*.95+sin(q.y*9.+luck*40.)*.012+sin(q.y*23.+luck*17.)*.006,q.y);float len=.27+.06*luck,wide=.017,d=1.;
  for(int i=0;i<7;i++){float t=clamp(p.y/len,0.,1.);d=min(d,length(p-vec2(0.,t*len))-wide*(1.-.35*t));p.y-=len;float side=step(0.,p.x),k=fract(luck*7.3+float(i)*.37),a=.26+.30*(side>.5?k:1.-k);p.x=abs(p.x);p=vec2(p.x*cos(a)-p.y*sin(a),p.x*sin(a)+p.y*cos(a));len*=.74;wide*=.62;}
  return d;}
vec4 undress(vec4 leaf,vec2 cell,float luck,float thin,float patchy){if(thin<.01)return leaf;float d=boughs(cell,luck),fine=max(fwidth(d),.0006),wood=(1.-smoothstep(-fine*.6,fine*.9,d))*smoothstep(.2,.7,thin),twigs=smoothstep(.1,.6,leaf.a)*.30*smoothstep(.3,.9,thin)*smoothstep(.12,.4,cell.y);
  float left=leaf.a*(1.-smoothstep(patchy*.55,patchy*.55+.45,thin*1.01)),cover=max(left,max(wood,twigs));return vec4(mix(vec3(.115,.092,.078)*(1.+.5*luck),leaf.rgb,clamp(left/max(cover,.001),0.,1.)),cover);}
`;
function liteCards(color, rows, wind, sheds) {
  return new THREE.ShaderMaterial({ name: 'tree cards', side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { ...leafUniforms(), map: { value: color }, sheet: { value: new THREE.Vector3(rows, wind, color.image.height / rows) }, uView: shared.uView },
    vertexShader: `attribute vec4 place;attribute vec4 look;attribute vec3 tint;uniform vec3 sheet;uniform float uView,uWet;varying vec2 vA;varying vec2 vB;varying float vBlend;varying float vLod;varying vec2 vSort;${windGLSL}${leafGLSL()}${seasonGLSL}
      void main(){vSort=vec2(look.y,fract(place.x*.731+place.z*.377));vec3 eye=cameraPosition-place.xyz;vec2 flat2=normalize(eye.xz+vec2(1e-4));vec3 right=vec3(flat2.y,0.,-flat2.x),toEye=vec3(flat2.x,0.,flat2.y);
        float angle=mod((atan(flat2.x,flat2.y)-look.x)/6.2831853*8.,8.),view=floor(angle);vBlend=smoothstep(.3,.7,angle-view);float row=sheet.x-1.-look.y;vec2 cells=vec2(8.,sheet.x);
        vA=(vec2(view,row)+uv)/cells;vB=(vec2(mod(view+1.,8.),row)+uv)/cells;
        vec3 world=place.xyz+right*position.x*look.z+vec3(0.,position.y*place.w,0.)+windAt(place.xz)*uv.y*uv.y*sheet.y;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        vLod=clamp(log2(sheet.z*gl_Position.w/(place.w*projectionMatrix[1][1]*.5*uView))-.35,0.,3.);
        float open=mix(.42,.86,smoothstep(0.,.6,uv.y));leafLight(world,normalize(right*(uv.x-.5)*1.7+vec3(0.,uv.y*.95-.05,0.)+toEye*.75),vec3(.12),vec3(open),mix(.55,1.,open));vLight*=${sheds ? 'mix(look.y>3.5?mix(leafNow(vec3(.30,.46,.11),vSort.y*.45),tint,smoothstep(vSort.y*.5,vSort.y*.5+.5,uYear.x)):tint,vec3(.62,.66,.72),uSeason.w*uv.y*.5)' : 'mix(tint,vec3(.62,.66,.72)*2.,uSeason.w*uv.y*.35)'}*(1.-.3*uWet);}`,
    fragmentShader: `uniform sampler2D map;varying vec2 vA;varying vec2 vB;varying float vBlend;varying float vLod;varying vec3 vLight;varying vec3 vAdd;varying vec2 vSort;uniform sampler2D uNoise;${seasonGLSL}${sheds ? bareGLSL : ''}
      void main(){vec4 card=mix(textureLod(map,vA,vLod),textureLod(map,vB,vLod),vBlend);float cover=smoothstep(.22,.58,card.a);${sheds ? `if(vSort.x<3.5)card.rgb=leafNow(card.rgb,vSort.y);vec4 worn=undress(vec4(card.rgb,cover),fract(vA*vec2(8.,${rows.toFixed(1)})),vSort.y,max(uYear.z,vSort.x>3.5?uYear.w*.35:0.),smoothstep(.3,.7,texture2D(uNoise,vA*vec2(3.1,2.7)).g));card.rgb=worn.rgb;cover=worn.a;` : ''}if(cover<.05)discard;gl_FragColor=vec4(card.rgb*vLight+vAdd,cover);${leafEnd}}` });
}

// ── The hill of the hour bell ────────────────────────────────────────────────
/** Rings about the hilltop, close enough for its shoulders and ribs; the coarse mountains dip out of sight beneath. */
function bellHillMesh(assets, near, height, tier) {
  const rings = build.lite ? 26 : tier ? 52 : 36, spokes = build.lite ? 56 : tier ? 132 : 88, position = [], cover = [], index = [], last = 99;
  for (let j = 0; j <= rings; j++) for (let i = 0; i <= spokes; i++) { const r = last * (j / rings) ** 1.18, a = i / spokes * Math.PI * 2, x = bellHill.x + Math.cos(a) * r, z = bellHill.z + Math.sin(a) * r, k = hillAt(x, z); position.push(x, height(x, z) + .1 - 4 * (1 - smooth(k, 0, .012)), z); cover.push(smooth(k, .02, .2), woodsAt(x, z)); }
  for (let j = 0; j < rings; j++) for (let i = 0; i < spokes; i++) { const a = j * (spokes + 1) + i, b = a + spokes + 1; index.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('cover', new THREE.Float32BufferAttribute(cover, 2)); g.setIndex(index); g.computeVertexNormals(); g.computeBoundingSphere();
  const n = g.attributes.normal; for (let j = 0; j <= rings; j++) { const a = j * (spokes + 1), b = a + spokes; n.setXYZ(b, n.getX(a), n.getY(a), n.getZ(a)); } for (let i = 0; i <= spokes; i++) n.setXYZ(i, 0, 1, 0);
  const mesh = new THREE.Mesh(g, farMaterial(assets, near, true)); mesh.name = 'bell hill'; mesh.userData.walkSurface = true; return mesh;
}
/** Cedars and oaks up its flanks, low enough towards the top for the tower to look out over them, and a few cherries round the terrace. */
function hillWoods(height, tier) {
  let n = 5081; const next = () => { n = (1664525 * n + 1013904223) >>> 0; return n / 4294967296; }, span = (a, b) => a + (b - a) * next(), conifers = [], leafy = [], want = [130, 250, 330][tier];
  for (let tries = 0, got = 0; got < want && tries < 6000; tries++) {
    const a = span(0, Math.PI * 2), r = 12 + 80 * next() ** .8, x = bellHill.x + Math.cos(a) * r, z = bellHill.z + Math.sin(a) * r, k = hillAt(x, z); if (k < .03 || woodsAt(x, z) < .97 || Math.abs(x - riverX(z)) < riverWidth(z) + 3) continue; const y = height(x, z) - .4, room = bellHill.top + 3.4 - y, dark = span(.72, 1.12);
    if (Math.sin(x * .11 + 2) * Math.cos(z * .09) > -.15) { const row = Math.floor(next() * 4), h = Math.min(room, [15, 14, 12.5, 8.5][row] * span(.75, 1.15)); if (h < 3.4) continue; conifers.push({ x, y, z, height: h, width: h * .5 * span(.92, 1.1), turn: span(0, 6.28), row, stays: true, tint: [dark * 1.05, dark * 1.12, dark * .95], lean: next() }); }
    else { const row = Math.floor(next() * 4), pink = next() < .3, young = next() < .55, h = Math.min(room, span(6, 10)); if (h < 3) continue; leafy.push({ x, y, z, height: h, width: h * span(.95, 1.15), turn: span(0, 6.28), row: pink ? row % 3 + 4 : row, stays: true, lean: .01 + next(), tint: pink ? [1.04, .97, 1] : young ? [dark * 1.9, dark * 1.75, dark * .95] : [dark * 1.25, dark * 1.3, dark] }); } got++;
  }
  for (const [side, front, h] of [[-9.6, 4.6, 5.6], [9.9, 2.2, 5.2], [-9.2, -6.4, 6.6], [8.2, -8.4, 6.8], [-4.6, 11.6, 4.1], [5.4, 11.2, 3.8], [.6, -11.4, 6.2]]) { const { x, z } = offHill(side, front); leafy.push({ x, y: height(x, z) - .15, z, height: h, width: h * 1.2, turn: span(0, 6.28), row: 4 + Math.floor(next() * 3), stays: true, lean: .01 + next(), tint: [1.06, 1, 1.02] }); }
  return { conifers, leafy };
}

export function makeLand(scene, assets, tier) {
  const baked = heightField(assets.data.landHeight), field = (x, z) => withHill(x, z, baked(x, z)), near = new THREE.Vector4(88, -164, 108, 0), plan = groundPlan();
  // Close to the river the exact analytic ground rules; it eases into the baked hills at the rim.
  const height = (x, z) => {
    const d = Math.abs(x - riverX(z)), t = Math.max(smooth(d, 75, 88), smooth(z, 78, 104), smooth(-z, 128, 160));
    const g = earth(x, z), far = t > 0 ? t * offTrail(x, z) : 0; return far > 0 ? g + (field(x, z) - g) * far : g;
  };
  const valley = valleyMaterial(assets), banks = [], step = build.lite ? 2.1 : tier ? 1 : 1.6, across = build.lite ? 54 : tier ? 92 : 64;
  for (const side of [-1, 1]) {
    const verts = [], index = [], rows = Math.round(280 / step), row = across + 2;
    for (let j = 0; j <= rows; j++) {
      const z = 112 - j * step, w = riverWidth(z), x0 = riverX(z);
      // One extra row dips under the water so the shoreline never shows an edge.
      for (let i = -1; i <= across; i++) { const d = i / across, x = x0 + side * (w + (i < 0 ? -.55 : d * d * 92)); verts.push(x, i < 0 ? -.35 : height(x, z) - smooth(d, .955, 1) * .5, z); }
      if (j < rows) for (let i = 0; i < row - 1; i++) { const a = j * row + i; side > 0 ? index.push(a, a + 1, a + row, a + 1, a + row + 1, a + row) : index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); g.setIndex(index); g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, valley); mesh.receiveShadow = true; mesh.userData.walkSurface = true; mesh.name = 'river bank'; scene.add(mesh); banks.push(mesh);
  }
  {// The paddies: a sheet fine enough for rounded banks. Its rim dips under the valley floor around it.
    const [x0, x1, z0, z1] = PADDY_BLOCK, unit = build.lite ? .4 : tier ? .27 : .36, nx = Math.round((x1 - x0) / unit), nz = Math.round((z1 - z0) / unit), sheet = new THREE.PlaneGeometry(1, 1, nx, nz).rotateX(-Math.PI / 2), p = sheet.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) + .5, v = p.getZ(i) + .5, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * v, rim = Math.min(u * nx, nx - u * nx, v * nz, nz - v * nz) * unit; p.setXYZ(i, x, ground(x, z) + .012 - .4 * smooth(1.0 - rim, 0, 1), z); }
    sheet.computeVertexNormals(); const mesh = new THREE.Mesh(sheet, valley); mesh.receiveShadow = true; mesh.userData.walkSurface = true; mesh.name = 'river bank'; scene.add(mesh); banks.push(mesh);
  }
  const cells = build.lite ? 136 : tier === 2 ? 290 : tier ? 220 : 160, far = new THREE.PlaneGeometry(1, 1, cells, cells), p = far.attributes.position, warp = t => Math.sign(t) * Math.abs(t) ** 1.22;
  far.rotateX(-Math.PI / 2);
  for (let i = 0; i < p.count; i++) { const x = CX + warp(p.getX(i) * 2) * SIZE * .4985, z = CZ + warp(p.getZ(i) * 2) * SIZE * .4985; p.setXYZ(i, x, farFloor(x, z, baked(x, z)), z); }
  if (build.lite) {                                            // leave out what the valley floor hides
    const index = far.index.array, kept = [], under = i => Math.abs(p.getX(i) - riverX(p.getZ(i))) < near.x - 1 && p.getZ(i) > near.y + 1 && p.getZ(i) < near.z - 1;
    for (let i = 0; i < index.length; i += 3) if (![0, 1, 2].every(k => under(index[i + k]))) kept.push(index[i], index[i + 1], index[i + 2]); far.setIndex(kept);
  }
  far.computeVertexNormals(); far.computeBoundingSphere();
  const hills = new THREE.Mesh(far, farMaterial(assets, near)); hills.name = 'hills'; scene.add(hills);
  const hill = bellHillMesh(assets, near, height, tier); scene.add(hill);

  // Woods: photographed conifers and broadleaf trees where the forest mask says so, thinning into the meadow.
  const mask = pixels(assets.data.landMask.image), M = assets.data.landMask.image.width;
  const wooded = (x, z) => { const i = Math.floor(((x - CX) / SIZE + .5) * M), j = M - 1 - Math.floor(((z - CZ) / SIZE + .5) * M); return i < 0 || j < 0 || i >= M || j >= M ? 0 : mask[(j * M + i) * 4 + 1] / 255; };
  const conifers = [], leafy = [], clump = (x, z) => Math.sin(x * .061 + 1.7 * Math.sin(z * .037)) * Math.cos(z * .053 + 1.3 * Math.sin(x * .029));
  const total = [1500, 3600, 6400][tier], open = [260, 420, 520][tier];
  const add = (x, z, scale, wild) => {
    const y = height(x, z) - .25, dark = range(.72, 1.12), c = clump(x + 90, z - 40);
    if (c > -.12 && !wild) { const row = Math.floor(rand() * 4), h = [15, 14, 12.5, 8.5][row] * range(.75, 1.25) * scale; conifers.push({ x, y, z, height: h, width: h * .5 * range(.92, 1.1), turn: range(0, 6.28), row, tint: [dark * 1.05, dark * 1.12, dark * .95] }); }
    else {
      const row = Math.floor(rand() * 4), h = range(6, 10.5) * scale, pink = rand() < (wild ? .2 : .16), young = rand() < .55;
      leafy.push({ x, y, z, height: h, width: h * range(.95, 1.15), turn: range(0, 6.28), row: pink ? row % 3 + 4 : row, tint: pink ? [range(.95, 1.1), range(.9, 1.02), range(.95, 1.05)] : young ? [dark * 1.9, dark * 1.75, dark * .95] : [dark * 1.25, dark * 1.3, dark] });
    }
  };
  for (let n = 0, tries = 0; n < total && tries < 90000; tries++) {
    // Denser where the opening view looks, sparser with distance.
    const a = range(-Math.PI, Math.PI), r = 70 + 330 * rand() ** 1.35, x = riverX(-20) + Math.sin(a) * r, z = -20 - Math.cos(a) * r;
    if (wooded(x, z) < .35 || Math.abs(x - riverX(z)) < 62) continue; add(x, z, 1, false); n++;
  }
  for (let n = 0, tries = 0; n < open && tries < 9000; tries++) {           // copses on the valley floor, clear of paths and homes
    const x = range(-86, 92), z = range(-158, 96), d = Math.abs(x - riverX(z)) - riverWidth(z);
    if (d < 9 || (x > -46 && x < 48 && z > -66 && z < 58) || clump(x * 1.6, z * 1.6) < .28 || Math.hypot(x - pagoda.x, z - pagoda.z) < 11) continue;
    if (z > 34 && Math.abs(x + 6) < 34 || taken(x, z, 4)) continue; add(x, z, range(.6, .95), true); n++;
  }
  const upHill = hillWoods(height, tier); conifers.unshift(...upHill.conifers); leafy.unshift(...upHill.leafy);
  // Rows of cherry line both banks up the valley, as they do along Japanese rivers.
  for (let z = -52; z > -160; z -= 6.3) for (const side of [-1, 1]) { if (side > 0 && z > -62) continue; const zz = z + range(-1.5, 1.5), x = riverX(zz) + side * (riverWidth(zz) + range(4.4, 6.5)), h = range(7, 9.6), width = h * range(1.12, 1.3), turn = range(0, 6.28), row = 4 + Math.floor(rand() * 3); if (zz > -60) continue; leafy.push({ x, y: height(x, zz) - .15, z: zz, height: h, width, turn, row, tint: [1.06, 1, 1.02] }); }
  for (const [x, z, h] of [[-45, -34, 8.5], [-46.6, -19.4, 7.6], [-31, 27.6, 7.4], [39, -28.4, 8], [42.6, -21.4, 8.6], [plaza.tree.x, plaza.tree.z, 8.6], [-29, 46.4, 8.4], [29.6, 36, 8.6], [36, -66, 8.8], [-43, -70, 8.2]]) leafy.push({ x, y: height(x, z) - .15, z, height: h, width: h * 1.2, turn: range(0, 6.28), row: 4 + Math.floor(rand() * 3), tint: [1.06, 1, 1.02] });
  leafy.splice(leafy.findIndex(t => t.x === plaza.tree.x), 1);                 // the square has a whole tree of its own, see cherry.js
  // Clipped shrubs in the garden and around the homes: the same photographed foliage, sunk to its crown.
  const shrub = (x, z, h) => leafy.push({ x, y: height(x, z) - h * .30, z, height: h * 1.35, width: h * range(1.5, 1.9), turn: range(0, 6.28), row: [0, 1, 3][Math.floor(rand() * 3)], tint: [range(1.15, 1.7), range(1.35, 1.75), range(.7, .95)], lean: 0 });
  for (const [dx, dz, h] of [[-3.3, 1.8, 1.15], [-2.7, .7, .8], [-3.5, -.4, 1.0], [3.3, 1.7, .95], [3.5, .6, 1.2], [1.3, 1.9, .7], [2.2, 2.0, .85], [3.4, -.9, .9], [.6, -.4, .55]]) shrub(-18 + Math.sin(.3) * 5.8 + dx, -18 + Math.cos(.3) * 5.8 + dz, h);
  for (const hut of hutPlaces) for (const [dx, dz, h] of [[-3.7, 1.5, 1.3], [-3.6, -1.2, 1.7], [3.9, 2.6, 1.0], [2.0, -3.7, 1.5], [-1.6, -3.8, 1.2]]) { const c = Math.cos(hut.angle), q = Math.sin(hut.angle); shrub(hut.x + dx * c + dz * q, hut.z - dx * q + dz * c, h * range(.8, 1.15)); }
  for (const [dx, dz, h] of [[-4.6, 3.6, 1.5], [4.7, 3.4, 1.3], [-4.8, -2, 1.8], [4.9, -1.4, 1.6]]) shrub(pagoda.x + dx, pagoda.z + dz, h);
  const stays = tree => tree.row > 3 || tree.lean === 0 || tree.stays;     // thinning for slower machines keeps the cherries and the garden
  leafy.sort((a, b) => stays(b) - stays(a));
  const woods = [treeCards(conifers, { color: assets.color.conifers, normal: assets.normal.conifers, rows: 4, wind: .5 }), treeCards(leafy, { color: assets.color.broadleaf, normal: assets.normal.broadleaf, rows: 7, wind: .35, sheds: true })];
  woods.forEach((mesh, i) => { mesh.name = i ? 'broadleaf trees' : 'conifers'; mesh.userData.full = mesh.geometry.instanceCount; scene.add(mesh); });
  return { height, field, plan, banks, hills, hill, woods, valley, setDensity(value) { for (const mesh of woods) mesh.geometry.instanceCount = Math.floor(mesh.userData.full * Math.min(1, .35 + value * .65)); } };
}
