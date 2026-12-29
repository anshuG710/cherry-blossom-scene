import * as THREE from 'three';
import table from './assets/real/cherry.json';
import { shared, windGLSL, hashGLSL, extend, translucent, leafGLSL, leafUniforms, leafEnd, seasonGLSL } from './shared.js';
import { build as made } from './performance.js';
import { scan } from './materials.js';

// The skeletons were grown offline by space colonisation (scripts/realism/build-cherry.py).
// Here each one becomes a tapered bark mesh plus instanced sprays of blossom that share its sway.
// Within arm's reach the air is calmer, or a flower would swing out of view as you lean in to look.
export const swayGLSL = `
uniform vec4 uClose;
vec3 sway(vec3 world,float flex,float phase){
 vec3 w=windAt(world.xz);float strength=length(w.xz)+.02;
 float slow=sin(uTime*1.15+phase*6.283),quick=sin(uTime*3.1+phase*23.+world.y*.9);
 vec3 d=w*(.62+.38*slow)*.42+vec3(-w.z,0.,w.x)*slow*.13;
 d+=vec3(quick,.55*sin(uTime*2.6+phase*31.),cos(uTime*2.8+phase*17.))*.035*strength;
 d.y-=dot(d.xz,d.xz)*.35;return d*flex*mix(.12,1.,smoothstep(.2,uClose.w*2.+1.,distance(world,uClose.xyz)));}
`;
const uniforms = () => ({ uTime: shared.uTime, uWind: shared.uWind, uSight: shared.uSight, uClose: shared.uClose, uYear: shared.uYear, uSeason: shared.uSeason });
const never = { value: new THREE.Vector4(0, -1e4, 0, 0) };      // shadows keep every spray, however near the camera is

function readTree(buffer, tree) {
  const view = (Type, [offset, count]) => new Type(buffer, offset, count);
  const nodes = view(Uint16Array, tree.node), parent = view(Uint16Array, tree.parent), shade = view(Uint8Array, tree.shade);
  const count = parent.length, at = new Float32Array(count * 3), radius = new Float32Array(count);
  for (let i = 0; i < count; i++) { for (let k = 0; k < 3; k++) at[i * 3 + k] = tree.low[k] + nodes[i * 4 + k] / 65535 * tree.size[k]; radius[i] = nodes[i * 4 + 3] / 65535; }
  // Flowers gather in clouds along the boughs with open sky between them: thin the crown where a slow noise says so.
  const cluster = view(Uint16Array, tree.cluster), aim = view(Int8Array, tree.aim), flex = view(Uint8Array, tree.flex), keep = [];
  for (let i = 0; i < cluster.length / 4; i++) {
    const p = [0, 1, 2].map(k => tree.low[k] + cluster[i * 4 + k] / 65535 * tree.size[k]), depth = aim[i * 4 + 3] / 127 * 1.2;
    const cloud = bump(p[0] * .52 + tree.seed, p[1] * .8, p[2] * .52) + .45 * bump(p[0] * 1.3, p[1] * 1.7 + 5, p[2] * 1.3);
    if (cloud > -.12 - .30 * hash(p[0], p[1], p[2]) + .55 * (depth - .8)) keep.push(i);
  }
  const pick = (Type, source, n) => { const out = new Type(keep.length * n); keep.forEach((i, j) => { for (let k = 0; k < n; k++) out[j * n + k] = source[i * n + k]; }); return out; };
  return { at, radius, parent, shade, count, cluster: pick(Uint16Array, cluster, 4), aim: pick(Int8Array, aim, 4), flex: pick(Uint8Array, flex, 2) };
}

const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function bump(x, y, z) {                                     // cheap value noise for knots and burls
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z);
  const mix = (a, b, t) => a + (b - a) * t;
  return mix(mix(mix(hash(X, Y, Z), hash(X + 1, Y, Z), u), mix(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), u), v),
    mix(mix(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), u), mix(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), u), v), w) * 2 - 1;
}

/** Sweep tapered tubes along every limb, following the thickest child at each fork. */
function barkGeometry(data, tree, thinnest) {
  const { at, radius, parent, shade, count } = data, heir = new Int32Array(count).fill(-1);
  for (let i = 1; i < count; i++) if (heir[parent[i]] < 0 || radius[i] > radius[heir[parent[i]]]) heir[parent[i]] = i;
  const position = [], uv = [], extra = [], index = [], rings = [], drawn = new Uint8Array(count);
  const v = () => new THREE.Vector3(), tangent = v(), normal = v(), side = v(), previous = v(), q = new THREE.Quaternion(), point = v();
  for (let start = 0; start < count; start++) {
    if (start && heir[parent[start]] === start) continue;
    let ids = start ? [parent[start]] : []; for (let i = start; i >= 0; i = heir[i]) ids.push(i);
    let r = ids.map(i => radius[i]); if (start) r[0] = Math.min(r[0] * .85, r[1] * 1.25);
    const thick = Math.max(...r); if (thick < thinnest || ids.length < 2) continue; for (const i of ids) drawn[i] = 1;
    let pts = ids.map(i => new THREE.Vector3().fromArray(at, i * 3)), lead = ids.map(i => shade[i * 2 + 1] / 255 * 1.2);
    if (thick > (made.lite ? .14 : .05) && pts.length > 3) {                      // smooth the kinks of the grown skeleton on visible limbs
      const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), n = (pts.length - 1) * 2, P = [], R = [], D = [];
      for (let k = 0; k <= n; k++) { const t = k / n, f = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), s = f - i; P.push(curve.getPoint(t)); R.push(r[i] + (r[i + 1] - r[i]) * s); D.push(lead[i] + (lead[i + 1] - lead[i]) * s); }
      pts = P; r = R; lead = D;
    }
    if (made.lite && start) {                                  // leave out rings that hardly bend the limb
      const keep = [0]; let from = 0; const line = new THREE.Line3();
      for (let i = 1; i < pts.length - 1; i++) {
        let off = 0; line.set(pts[from], pts[i + 1]); for (let k = from + 1; k <= i; k++) { line.closestPointToPoint(pts[k], true, point); off = Math.max(off, point.distanceTo(pts[k])); }
        if (off > Math.max(.034, r[i] * .45) || r[from] > r[i] * 1.8) { keep.push(i); from = i; }
      }
      keep.push(pts.length - 1); pts = keep.map(i => pts[i]); r = keep.map(i => r[i]); lead = keep.map(i => lead[i]);
    }
    const base = r[0], sides = made.lite ? base > .3 ? 14 : base > .12 ? 8 : base > .06 ? 5 : base > .045 ? 4 : 3 : base > .3 ? 22 : base > .12 ? 12 : base > .05 ? 7 : base > .02 ? 5 : 3, phase = shade[ids[ids.length - 1] * 2] / 255;
    const wraps = Math.max(1, Math.round(2 * Math.PI * base / 1.1)); let length = 0;
    tangent.subVectors(pts[1], pts[0]).normalize(); normal.set(tangent.y, -tangent.x, .01).normalize(); normal.addScaledVector(tangent, -normal.dot(tangent)).normalize(); previous.copy(tangent);
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]; if (i) length += p.distanceTo(pts[i - 1]);
      tangent.subVectors(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]).normalize();
      normal.applyQuaternion(q.setFromUnitVectors(previous, tangent)); previous.copy(tangent); side.crossVectors(tangent, normal);
      const depth = lead[i], under = p.y < tree.centre[1] - 1.2 ? .5 : 0, ao = Math.min(1, Math.max(.3, .38 + .62 * depth ** 1.3 + under));
      const flex = Math.pow(Math.min(1, Math.max(0, (.17 - r[i]) / .17)), 1.4) * Math.min(1, p.distanceTo(point.set(0, 2, 0)) / 9);
      const first = position.length / 3; rings.push(first, first + sides);
      for (let j = 0; j <= sides; j++) {
        const a = j / sides * Math.PI * 2; let rr = r[i];
        if (!start) {                                         // the trunk flares into buttressed roots
          const flute = Math.max(0, Math.cos(5 * a + tree.seed + .5 * Math.sin(2 * a))), y = Math.max(0, p.y + .1);
          rr *= tree.trunkScale; rr *= 1 + Math.exp(-y / .42) * (.38 + .95 * flute ** 1.5) + .1 * flute * Math.exp(-y / 2.5);
        }
        const cx = Math.cos(a), sx = Math.sin(a); point.copy(p).addScaledVector(normal, cx * rr).addScaledVector(side, sx * rr);
        if (base > .1) { const k = 1 + (.085 * bump(point.x * 1.7, point.y * 1.1, point.z * 1.7) + .05 * bump(point.x * 4.1 + 9, point.y * 2.6, point.z * 4.1)) * Math.min(1, base / .3); point.copy(p).addScaledVector(normal, cx * rr * k).addScaledVector(side, sx * rr * k); }
        position.push(point.x, point.y, point.z); uv.push(j / sides * wraps, length / 1.1 + phase); extra.push(flex, phase, ao);
        if (i && j < sides) { const b = first + j, c = b - sides - 1; index.push(c, c + 1, b, b, c + 1, b + 1); }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('limb', new THREE.Float32BufferAttribute(extra, 3)); g.setIndex(index); g.computeVertexNormals();
  // Weld the crease that split vertices leave along each limb's uv seam.
  const n = g.attributes.normal;
  for (let i = 0; i < rings.length; i += 2) {
    const a = rings[i], b = rings[i + 1]; point.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, point.x, point.y, point.z); n.setXYZ(b, point.x, point.y, point.z);
  }
  g.userData.drawn = drawn; return g;
}

// One spray: flowers facing outward around a short spur, a few buds and a bronze young leaf.
function sprayGeometry(flowers, cupped) {
  const corner = [], card = [], cell = [], index = [], golden = 2.39996;
  for (let i = 0; i < flowers; i++) {
    const t = (i + .5) / flowers, y = 1 - 1.55 * t, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * golden;
    // direction on the spray, and size
    const special = i % 11 === 7 ? 4 : i % 11 === 10 ? 6 : [0, 7, 1, 2, 0, 3, 7, 1, 0][i % 9];
    const size = special === 4 ? .52 : special === 6 ? .62 : .86 + .2 * ((i * 7) % 5) / 5;
    const add = (u, v, lift) => { corner.push(u, v, lift); card.push(r * Math.cos(a), y, r * Math.sin(a), size); cell.push(special, i / flowers); return corner.length / 3 - 1; };
    if (cupped) { const c = add(0, 0, -.16), k = [add(-1, -1, .12), add(1, -1, .12), add(1, 1, .12), add(-1, 1, .12)]; for (let n = 0; n < 4; n++) index.push(c, k[n], k[(n + 1) % 4]); }
    else { const k = [add(-1, -1, 0), add(1, -1, 0), add(1, 1, 0), add(-1, 1, 0)]; index.push(k[0], k[1], k[2], k[0], k[2], k[3]); }
  }
  return { corner: new THREE.Float32BufferAttribute(corner, 3), card: new THREE.Float32BufferAttribute(card, 4), cell: new THREE.Float32BufferAttribute(cell, 2), index };
}
const sprayGLSL = `
attribute vec3 corner;attribute vec4 card;attribute vec2 cell;uniform vec4 uYear;
attribute vec4 cluster;attribute vec4 aim;attribute vec2 flex;
uniform vec3 boxLow;uniform vec3 boxSize;uniform vec3 crownCentre;uniform vec3 crownSize;uniform float spread;uniform float flowerSize;uniform vec4 uSight;
varying vec2 vCell;varying vec4 vBloom;varying vec3 vCrown;varying float vLeafy;
vec3 sprayPosition;vec3 sprayNormal;
void placeSpray(mat4 toWorld){
 vec3 origin=boxLow+cluster.xyz*boxSize;float size=cluster.w*1.3*smoothstep(uClose.w*.72,uClose.w+1e-3,distance((toWorld*vec4(origin,1.)).xyz,uClose.xyz));
 vec3 dir=normalize(aim.xyz+vec3(1e-4));float depth=aim.w*1.2;
 vec2 h=hash22(cluster.xy*917.+cluster.z*331.);
 vec3 side=normalize(cross(dir,abs(dir.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),up=cross(side,dir);
 float roll=h.x*6.283;mat3 basis=mat3(side*cos(roll)+up*sin(roll),dir,up*cos(roll)-side*sin(roll));
 vec3 out3=normalize(basis*card.xyz);
 vec2 k=hash22(vec2(cell.y*57.+h.y*91.,h.x*37.));
 float leafy=step(uYear.x,.02+.96*fract(k.x*7.+k.y*3.)),which=mix(cell.x,6.,leafy);vLeafy=leafy;
 // Each flower looks outward but tips a little on its own stalk.
 vec3 face=normalize(out3+(vec3(k.x,k.y,hash21(k*71.))-.5)*1.1);
 vec3 fx=normalize(cross(face,abs(face.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),fy=cross(face,fx);
 float turn=k.y*6.283;vec2 c=corner.xy;
 if(which>3.5&&which<6.5){fy=normalize(vec3(0.,-1.,0.)+face*.5);fx=normalize(cross(fy,face));fy=cross(face,fx);}
 else c=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*c;
 float s=size*flowerSize*mix(card.w,1.02,leafy)*(.85+.3*k.x);
 vec3 p=origin+out3*size*spread*(.72+.5*k.y)+(fx*c.x+fy*c.y+face*corner.z)*s;
 vec3 world=(toWorld*vec4(p,1.)).xyz;
 if(uSight.w>0.){vec3 line=uSight.xyz-cameraPosition,off=world-cameraPosition;float along=clamp(dot(off,line)/dot(line,line),0.,1.),gap=length(off-line*along);p=mix(p,origin,uSight.w*(1.-smoothstep(1.1,2.1,gap+along*along*.7))*step(along,.98));if(gap<1.2&&along<.98)p=mix(p,origin+(p-origin)*.001,uSight.w);}
 vec3 move=sway(world,flex.x,flex.y);
 float flutter=sin(uTime*(3.+k.x*2.)+k.y*40.)*.10*uWind;move+=fy*flutter*s*1.2;
 sprayPosition=p+transpose(mat3(toWorld))*move/dot(toWorld[0].xyz,toWorld[0].xyz);
 vCrown=(origin-crownCentre)/crownSize;vec3 round3=normalize(vCrown+vec3(0.,.12,0.));
 sprayNormal=normalize(face*.55+round3*.3+dir*.7+out3*.35);
 vCell=(vec2(mod(which,4.),1.-floor(which/4.))+(corner.xy*.488+.5))*vec2(.25,.5);
 vBloom=vec4(depth,h.x,k.x,cell.x);
}
`;

function blossomMaterials(tree, atlas) {
  const own = { ...uniforms(), boxLow: { value: new THREE.Vector3(...tree.low) }, boxSize: { value: new THREE.Vector3(...tree.size) },
    crownCentre: { value: new THREE.Vector3(...tree.centre) }, crownSize: { value: new THREE.Vector3(...tree.dims) }, spread: { value: .27 }, flowerSize: { value: .088 }, atlas: { value: atlas } };
  const material = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .58, side: THREE.DoubleSide, alphaToCoverage: true });
  extend(material, 'spray', own, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${windGLSL}${hashGLSL}${swayGLSL}${sprayGLSL}`)
      .replace('#include <beginnormal_vertex>', 'placeSpray(modelMatrix);vec3 objectNormal=sprayNormal;')
      .replace('#include <begin_vertex>', 'vec3 transformed=sprayPosition;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D atlas;varying vec2 vCell;varying vec4 vBloom;varying vec3 vCrown;varying float vLeafy;${seasonGLSL}`)
      .replace('#include <map_fragment>', `vec4 bloom=texture2D(atlas,vCell);
        // Keep coverage as the cards shrink with distance.
        vec2 texels=fwidth(vCell)*vec2(1024.,512.);float shrink=clamp(log2(max(texels.x,texels.y))*.5,0.,2.6);
        float cover=clamp((bloom.a*(1.+shrink*.55)-.42)/max(fwidth(bloom.a),.12)+.5,0.,1.);
        if(cover<.02)discard;
        float inner=clamp(1.1-vBloom.x,0.,1.);
        vec3 tint=mix(vec3(1.,.955,.965),vec3(1.,.80,.87),clamp(vBloom.y*.62+inner*.5-.12,0.,1.));
        diffuseColor.rgb=bloom.rgb*tint;if(vLeafy>.5){float l=dot(bloom.rgb,vec3(.33));diffuseColor.rgb=leafNow(mix(vec3(.10,.20,.035),vec3(.17,.27,.045),vBloom.z)*(.35+1.5*l),fract(vBloom.y*5.+vBloom.z*.3)*.5);}diffuseColor.a=cover;`)
      .replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      .replace('#include <aomap_fragment>', `float crownAO=mix(.40,1.,smoothstep(.15,1.02,vBloom.x))*mix(.72,1.,smoothstep(-.75,.35,vCrown.y));
        reflectedLight.indirectDiffuse*=crownAO*vec3(1.07,1.,.90);reflectedLight.indirectSpecular*=crownAO*.6;reflectedLight.directDiffuse*=mix(.62,1.,crownAO);`);
  });
  translucent(material, 1.7, '#ffc4d2');
  const depth = new THREE.ShaderMaterial({ uniforms: { ...own, uClose: never, flowerSize: { value: .13 } }, side: THREE.DoubleSide,
    vertexShader: `#include <common>\n${windGLSL}${hashGLSL}${swayGLSL}${sprayGLSL}void main(){placeSpray(modelMatrix);gl_Position=projectionMatrix*modelViewMatrix*vec4(sprayPosition,1.);}`,
    fragmentShader: `#include <common>\n#include <packing>\nuniform sampler2D atlas;varying vec2 vCell;varying vec4 vBloom;void main(){if(texture2D(atlas,vCell).a<.5)discard;gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}` });
  return { material, depth, own };
}

// ── Light build: each spray is two crossed pictures of a whole cluster, lit once per corner ──
const clusterGLSL = `
attribute vec3 corner;attribute vec4 cluster;attribute vec4 aim;attribute vec2 flex;
uniform vec3 boxLow;uniform vec3 boxSize;uniform vec3 crownCentre;uniform vec3 crownSize;uniform float flowerSize;uniform vec4 uSight;varying vec2 vCell;
vec3 sprayWorld;vec3 sprayNormal;vec3 crownAt;vec2 h;float leafy;
void placeSpray(mat4 toWorld){
 vec3 origin=boxLow+cluster.xyz*boxSize;h=hash22(cluster.xy*917.+cluster.z*331.);leafy=step(uYear.x,.02+.96*h.y);
 vec3 away=normalize(aim.xyz+vec3(1e-4)),dir=normalize(away+(vec3(h,hash21(h*71.))-.5)*1.1);
 vec3 a=normalize(cross(dir,abs(dir.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),b=cross(a,dir);float roll=h.x*6.283;vec3 side=a*cos(roll)+b*sin(roll),up=b*cos(roll)-a*sin(roll);
 // Flowers crowd round their spur in any position; a twig in leaf grows outward and hangs a little.
 if(leafy>.5){up=normalize(away*vec3(1.,.55,1.)+vec3(h.x-.5,-.42,h.y-.5)*.9);side=normalize(cross(up,dir));dir=cross(side,up);}
 vec3 at=(toWorld*vec4(origin,1.)).xyz,see=normalize((cameraPosition-at)*mat3(toWorld)),fx=corner.z<.5?side:dir,fy=up;
 // Seen from nearby, a card on edge is a smear: turn both toward the eye and fold away the one that shows less of its face.
 float close=1.-smoothstep(5.,11.,distance(at,cameraPosition)),mine=abs(dot(see,corner.z<.5?dir:side)),best=max(abs(dot(see,dir)),abs(dot(see,side)));
 fx=normalize(fx-see*dot(fx,see)*.8*close);fy=normalize(fy-see*dot(fy,see)*.8*close);
 vec3 off=(fx*corner.x+fy*corner.y)*cluster.w*1.3*flowerSize*mix(1.,smoothstep(.30,.75,mine/max(best,.01)),close)*smoothstep(uClose.w*.72,uClose.w+1e-3,distance(at,uClose.xyz));
 vec3 p=origin+off+up*leafy*cluster.w*.42+(corner.z<.5?dir:side)*(dot(corner.xy,corner.xy)-1.)*cluster.w*-.10,world=(toWorld*vec4(p,1.)).xyz;
 if(uSight.w>0.){vec3 line=uSight.xyz-cameraPosition,gone=world-cameraPosition;float along=clamp(dot(gone,line)/dot(line,line),0.,1.),gap=length(gone-line*along);p=mix(p,origin,uSight.w*(1.-smoothstep(1.1,2.1,gap+along*along*.7))*step(along,.98));world=(toWorld*vec4(p,1.)).xyz;}
 sprayWorld=world+sway(world,flex.x,flex.y);crownAt=(origin-crownCentre)/crownSize;
 sprayNormal=normalize(mat3(toWorld)*(normalize(crownAt+vec3(0.,.12,0.))*.35+away*.85+normalize(off)*.5));
 float v=floor(fract(h.y*7.+corner.z*.37)*4.);vCell=(vec2(mod(v,2.),floor(v*.5))+corner.xy*.488+.5)*vec2(.25,.5)+vec2(leafy*.5,0.);
}
`;
function clusterMaterials(tree, atlas) {
  const own = { ...leafUniforms(), uSight: shared.uSight, uClose: shared.uClose, boxLow: { value: new THREE.Vector3(...tree.low) }, boxSize: { value: new THREE.Vector3(...tree.size) }, crownCentre: { value: new THREE.Vector3(...tree.centre) }, crownSize: { value: new THREE.Vector3(...tree.dims) }, flowerSize: { value: .52 }, atlas: { value: atlas } };
  const material = new THREE.ShaderMaterial({ name: 'blossom clusters', uniforms: own, side: THREE.DoubleSide, alphaToCoverage: true,
    vertexShader: `${windGLSL}${hashGLSL}${swayGLSL}${leafGLSL()}${seasonGLSL}${clusterGLSL}
      void main(){placeSpray(modelMatrix);float depth=aim.w*1.2,crownAO=mix(.40,1.,smoothstep(.15,1.02,depth))*mix(.72,1.,smoothstep(-.75,.35,crownAt.y));
        leafLight(sprayWorld,sprayNormal,mix(vec3(1.52,.92,1.16),vec3(1.22,1.24,.62),leafy),crownAO*vec3(1.10,1.,.86),shadeAt(sprayWorld)*mix(.62,1.,crownAO));
        vLight*=mix(mix(vec3(1.18,1.13,1.10),vec3(1.16,.96,.99),clamp(h.x*.62+clamp(1.1-depth,0.,1.)*.5-.12,0.,1.)),leafNow(mix(vec3(.11,.21,.04),vec3(.18,.28,.05),h.x)*1.75,h.x*.5),leafy);gl_Position=projectionMatrix*viewMatrix*vec4(sprayWorld,1.);}`,
    fragmentShader: `uniform sampler2D atlas;varying vec2 vCell;varying vec3 vLight;varying vec3 vAdd;
      void main(){vec4 t=texture2D(atlas,vCell);float cover=clamp((t.a-.36)/max(fwidth(t.a),.14)+.5,0.,1.);if(cover<.06)discard;gl_FragColor=vec4(t.rgb*vLight+vAdd,cover);${leafEnd}}` });
  const depth = new THREE.ShaderMaterial({ uniforms: { ...own, uClose: never }, side: THREE.DoubleSide, vertexShader: `${windGLSL}${hashGLSL}${swayGLSL}uniform vec4 uYear;${clusterGLSL}void main(){placeSpray(modelMatrix);gl_Position=projectionMatrix*viewMatrix*vec4(sprayWorld,1.);}`,
    fragmentShader: '#include <packing>\nuniform sampler2D atlas;varying vec2 vCell;void main(){if(texture2D(atlas,vCell).a<.5)discard;gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}' });
  return { material, depth, own };
}
const crossed = () => { const corner = [], index = []; for (const z of [0, 1]) { const a = corner.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) corner.push(x, y, z); index.push(a, a + 1, a + 2, a, a + 2, a + 3); } return { corner: new THREE.Float32BufferAttribute(corner, 3), index }; };
// The same bark from five texture reads instead of nine.
const liteBark = `
  vec3 up=inverseTransformDirection(normalize(vNormal),viewMatrix);vec4 patchy=texture2D(uNoise,vec2(vBark.x+vBark.z*1.3,vBark.y*.8+vBark.z*.4)*.04);
  float moss=smoothstep(.25,.85,patchy.r*.75+up.y*.5+up.z*-.2)*smoothstep(5.5,.4,vBark.y);
  vec3 fineBark=texture2D(map,vMapUv*2.7+.31).rgb;float grey=dot(diffuseColor.rgb,vec3(.3,.6,.1)),pore=dot(fineBark,vec3(.3,.6,.1));
  diffuseColor.rgb*=clamp(pow(grey/.135,1.5),.22,2.6)*clamp(pow(pore/.15,1.25),.3,2.2)*(.66+.6*patchy.r);
  vec2 lent=vec2(vMapUv.x*7.,vMapUv.y*26.+1.4*patchy.g);lent.x+=hash21(vec2(floor(lent.y),3.))*9.;float dash=lenticel(lent,pore);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.215,.165),dash*.6*smoothstep(.02,.004,fwidth(vMapUv.y)));grey=dot(diffuseColor.rgb,vec3(.3,.6,.1));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.37,.30)*(.5+1.6*grey),smoothstep(.60,.80,texture2D(uNoise,(vBark.xy*23.+vBark.z*19.)/64.).r*.6+patchy.g*.4)*smoothstep(.10,.30,grey)*.45);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.10,.028)*(.7+3.*diffuseColor.g),moss*.62);diffuseColor.rgb*=1.-.42*uWet;`;

const lenticelGLSL = `float lenticel(vec2 at,float pore){vec2 cell=floor(at),q=(fract(at)-.5)*vec2(2.1,4.6);q.y+=.5*sin(q.x*2.3+cell.x*5.);float span=.55+.45*hash21(cell+7.);return step(.52,hash21(cell))*smoothstep(1.,.45,length(vec2(q.x/span,q.y))+1.1-pore*6.);}`;
function barkMaterials() {
  const material = scan('bark', { color: '#d9c9c0', roughness: 1.05, normal: 2.1 });
  const vertex = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 limb;varying float vLimb;varying vec3 vBark;${windGLSL}${swayGLSL}`)
      .replace('#include <begin_vertex>', `vLimb=limb.z;vBark=position;vec3 swept=(modelMatrix*vec4(position,1.)).xyz;
        vec3 transformed=position+transpose(mat3(modelMatrix))*sway(swept,limb.x,limb.y)/dot(modelMatrix[0].xyz,modelMatrix[0].xyz);`);
  };
  extend(material, 'bark', { ...uniforms(), uWet: shared.uWet, uNoise: shared.uNoise }, shader => {
    vertex(shader);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vLimb;varying vec3 vBark;uniform float uWet;${hashGLSL}${lenticelGLSL}`)
      .replace('#include <color_fragment>', made.lite ? liteBark : `
        vec3 up=inverseTransformDirection(normalize(vNormal),viewMatrix);
        float moss=smoothstep(.25,.85,vnoise(vBark.xz*3.+vBark.y*1.3)*.75+up.y*.5+up.z*-.2)*smoothstep(5.5,.4,vBark.y);
        // Deeper pores and cracks, with small crusts of lichen that follow the bark's own relief.
        vec3 fineBark=texture2D(map,vMapUv*2.7+.31).rgb;float grey=dot(diffuseColor.rgb,vec3(.3,.6,.1)),pore=dot(fineBark,vec3(.3,.6,.1));
        diffuseColor.rgb*=clamp(pow(grey/.135,1.5),.22,2.6)*clamp(pow(pore/.15,1.25),.3,2.2)*(.66+.6*vnoise(vBark.xy*2.3+vBark.z*1.7));
        // Cherry bark carries short pale lenticels that run around the limb, broken and uneven.
        float turnAt=vMapUv.x*7.,ringAt=vMapUv.y*26.+1.4*vnoise(vec2(vMapUv.x*3.,vMapUv.y*5.));vec2 lent=vec2(turnAt+hash21(vec2(floor(ringAt),3.))*9.,ringAt);
        float dash=lenticel(lent,pore);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.215,.165),dash*.6*smoothstep(.02,.004,fwidth(vMapUv.y)));grey=dot(diffuseColor.rgb,vec3(.3,.6,.1));
        float lichen=smoothstep(.60,.80,vnoise(vBark.xy*23.+vBark.z*19.)*.6+vnoise(vBark.xy*4.+vBark.z*3.)*.4)*smoothstep(.10,.30,grey);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.37,.30)*(.5+1.6*grey),lichen*.45);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.10,.028)*(.7+3.*diffuseColor.g),moss*.62);
        diffuseColor.rgb*=1.-.42*uWet;`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=vLimb;reflectedLight.indirectSpecular*=vLimb*vLimb;');
  });
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = shader => { Object.assign(shader.uniforms, uniforms()); vertex(shader); };
  return { material, depth };
}

/** Grow both cherry trees. `places` gives {x, y, z, scale, turn} for each skeleton. */
export function makeCherries(scene, assets, places, tier) {
  const bark = barkMaterials(), atlas = made.lite ? assets.color.spray : assets.color.blossom; atlas.anisotropy = made.lite ? 1 : 2;
  const near = sprayGeometry(17, true), far = sprayGeometry([8, 9, 11][tier], false);
  const trees = []; for (const [k, place] of places.entries()) trees.push(place.like === undefined ? grow(place, k) : again(trees[place.like], place)); return trees;
  /** The same tree planted once more, smaller and turned: another place in the world, no further memory. */
  function again(first, place) {
    const root = new THREE.Group(), trunk = first.trunk.clone(), blossoms = first.blossoms.clone(), state = { ...first.state }, local = new THREE.Vector3(); root.position.set(place.x, place.y, place.z); root.scale.setScalar(place.scale); root.rotation.y = place.turn; root.add(trunk, blossoms); scene.add(root);
    trunk.customDepthMaterial = first.trunk.customDepthMaterial; blossoms.customDepthMaterial = first.blossoms.customDepthMaterial; for (const hook of ['onBeforeRender', 'onBeforeShadow', 'onAfterShadow']) if (Object.hasOwn(first.blossoms, hook)) blossoms[hook] = first.blossoms[hook];
    if (!made.lite) blossoms.onBeforeRender = () => first.dress(blossoms);
    return { ...first, root, trunk, blossoms, state, apply() {}, setDensity(value) { state.density = value; }, mirror(on) { root.visible = !on; if (!on) blossoms.geometry = state.lod || first.lods[0]; },
      detail(camera, allow) { const d = camera.position.distanceTo(local.set(...first.tree.centre).applyMatrix4(root.matrixWorld)) / place.scale; state.lod = allow && first.lods[1] && d < 19 ? first.lods[1] : first.lods[0]; blossoms.geometry = state.lod; },
      source: (out, random) => root.localToWorld(first.root.worldToLocal(first.source(out, random))) };
  }
  function grow(place, k) {
    const tree = table.trees[k], data = readTree(assets.data.cherry, tree), root = new THREE.Group();
    root.position.set(place.x, place.y, place.z); root.scale.setScalar(place.scale); root.rotation.y = place.turn; scene.add(root);
    const trunk = new THREE.Mesh(barkGeometry(data, tree, made.lite ? k ? .056 : .031 : [.012, .0085, .0035][tier] * (k ? 2.4 : 1)), bark.material);
    const limbs = trunk.geometry, sketch = made.lite && barkGeometry(data, tree, .07);        // the limbs alone: all the river shows
    trunk.customDepthMaterial = bark.depth; trunk.castShadow = trunk.receiveShadow = true; trunk.name = 'cherry bark'; root.add(trunk);
    trunk.renderOrder = 1;                                     // after the blossoms, which hide most of it
    // Fewer, larger sprays on phones: every other one, each a cluster wide.
    const { material, depth, own } = (made.lite ? clusterMaterials : blossomMaterials)(tree, atlas), count = Math.floor(data.cluster.length / 4 * (made.lite ? k ? .26 : .33 : 1));
    const shareable = { cluster: new THREE.InstancedBufferAttribute(data.cluster, 4, true), aim: new THREE.InstancedBufferAttribute(data.aim, 4, true), flex: new THREE.InstancedBufferAttribute(data.flex, 2, true) };
    const build = (spray, scale) => {
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', spray.corner);
      for (const name of ['corner', 'card', 'cell']) if (spray[name]) g.setAttribute(name, spray[name]);
      for (const [name, attribute] of Object.entries(shareable)) g.setAttribute(name, attribute);
      g.setIndex(spray.index); g.instanceCount = count; g.userData.flower = scale;
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...tree.centre), Math.hypot(...tree.size) / 2 + 1); return g;
    };
    const lods = made.lite ? [build(crossed(), 1)] : [build(far, 1), build(near, .68)], blossoms = new THREE.Mesh(lods[0], material);
    blossoms.customDepthMaterial = depth; blossoms.castShadow = blossoms.receiveShadow = true; blossoms.name = 'cherry blossom'; root.add(blossoms);
    const dress = mesh => { own.flowerSize.value = .088 * mesh.geometry.userData.flower; }; if (!made.lite) blossoms.onBeforeRender = () => dress(blossoms);
    const state = { density: 1, bloom: 1 };
    // Shadows and reflections need only the mass of the crown, not every spray.
    blossoms.onBeforeShadow = () => { for (const g of lods) g.instanceCount = Math.floor(count * (made.lite ? .7 : .42) * state.density * state.bloom); };
    blossoms.onAfterShadow = () => { apply(); };
    function apply() { for (const g of lods) g.instanceCount = Math.max(1, Math.floor(count * state.density * state.bloom)); }
    const local = new THREE.Vector3();
    return { root, trunk, blossoms, tree, data, lods, dress, drawn: trunk.geometry.userData.drawn, count, state, apply, material,
      setDensity(value) { state.density = value; material.userData.size ??= 1; apply(); },
      mirror(on) { if (sketch) trunk.geometry = on ? sketch : limbs; if (on) { blossoms.geometry = lods[0]; lods[0].instanceCount = Math.floor(count * (made.lite ? .55 : .4) * state.density); } else { blossoms.geometry = state.lod || lods[0]; apply(); } },
      detail(camera, allow) { const d = camera.position.distanceTo(local.set(...tree.centre).applyMatrix4(root.matrixWorld)); state.lod = allow && lods[1] && d < 19 ? lods[1] : lods[0]; blossoms.geometry = state.lod; },
      /** A random spray in world space: where falling petals come from. */
      source(out, random) { const i = Math.floor(random * count) * 4; return root.localToWorld(out.set(tree.low[0] + data.cluster[i] / 65535 * tree.size[0], tree.low[1] + data.cluster[i + 1] / 65535 * tree.size[1], tree.low[2] + data.cluster[i + 2] / 65535 * tree.size[2])); } };
  }
}
