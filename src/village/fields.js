// What grows and what lies wet: paddies, kitchen fields, reeds, orchard, pond and channels. Their state comes from the
// simulation as four numbers per field; the GPU stands up every stalk from those, so growth costs nothing to update.
import * as THREE from 'three';
import { paddies, plots, orchard, pond, reedbed, sites, toWorld } from './plan.js';
import { shared, extend, hashGLSL, windGLSL } from '../shared.js';
import { ground, brooks } from '../landscape.js';
import { build } from '../performance.js';
import { raise, paint, round, box, turned, timber, slab, sweep, villageMaterials } from './build.js';
import { HOMES } from './people.js';

let seed = 771; const rand = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
const HOME_BEDS = 12, REEDS = 13, MARGIN = 14, FIELDS = 15;
const KIND = { greens: 1, summer: 2, soy: 3, daikon: 4 };
/** per field: grown 0–1, planted so far 0–1, cut so far 0–1, kind or straw */
const field = { value: Array.from({ length: FIELDS }, () => new THREE.Vector4(0, 0, 0, 0)) }, vigour = { value: new Float32Array(FIELDS).fill(1) };

/** Blades and leaves share one skeleton: strips of quads numbered so the shader can bend each one its own way. */
function strips(count, segments) { const position = [], index = []; for (let b = 0; b < count; b++) { const base = position.length / 3; for (let i = 0; i <= segments; i++) { const t = i / segments; position.push(-1, t, b, 1, t, b); } for (let i = 0; i < segments; i++) { const a = base + i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setIndex(index); return g; }
function growing({ geometry, spots, key, body, roughness = .6, through = 1.2, material = null }) {
  const at = new Float32Array(spots.length * 4), more = new Float32Array(spots.length * 2); spots.forEach((s, i) => { at.set([s.x, s.y, s.z, s.field], i * 4); more.set([s.order, rand()], i * 2); });
  geometry.setAttribute('seat', new THREE.InstancedBufferAttribute(at, 4)); geometry.setAttribute('luck', new THREE.InstancedBufferAttribute(more, 2)); geometry.instanceCount = spots.length;
  if (!material) { material = new THREE.MeshStandardMaterial({ roughness, side: THREE.DoubleSide }); extend(material, key, { uTime: shared.uTime, uWind: shared.uWind, uWet: shared.uWet, uSeason: shared.uSeason, uField: field, uVigour: vigour, uThroughLight: { value: through } }, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 seat;attribute vec2 luck;uniform vec4 uField[${FIELDS}];uniform float uVigour[${FIELDS}];uniform vec4 uSeason;varying vec3 vTone;varying float vHigh;${hashGLSL}${windGLSL}`)
      .replace('#include <beginnormal_vertex>', `int who=int(seat.w+.5);vec4 state=uField[who];float vigour=uVigour[who];float side=position.x,t=position.y,b=position.z;vec2 r=hash22(seat.xz*31.7+b*7.31);vec3 breeze=windAt(seat.xz);vec3 transformedLeaf,objectNormal;${body}`)
      .replace('#include <begin_vertex>', 'vec3 transformed=transformedLeaf+seat.xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTone;varying float vHigh;uniform float uWet;').replace('#include <map_fragment>', 'diffuseColor.rgb=vTone*(1.-.22*uWet);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.3,uWet);')
      .replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;').replace('#include <aomap_fragment>', 'float root=mix(.38,1.,smoothstep(0.,.7,vHigh));reflectedLight.indirectDiffuse*=root;reflectedLight.directDiffuse*=mix(.55,1.,root);reflectedLight.directSpecular*=root*.5;');
  }); }
  const mesh = new THREE.Mesh(geometry, material); geometry.computeBoundingSphere(); const c = new THREE.Box3(); spots.forEach(s => c.expandByPoint(new THREE.Vector3(s.x, s.y, s.z))); c.getBoundingSphere(geometry.boundingSphere); geometry.boundingSphere.radius += 3; mesh.receiveShadow = true; mesh.name = key; mesh.userData.full = spots.length; return mesh;
}
const FACE = 'if(dot(objectNormal,cameraPosition-(transformedLeaf+seat.xyz))<0.)objectNormal=-objectNormal;objectNormal=normalize(mix(objectNormal,vec3(0.,1.,0.),.5));';
// Rice and reeds: a tuft of blades; the last few carry the ears.
const RICE = `
  float grown=state.x,there=step(luck.x,state.y),cut=step(luck.x,state.z),reed=step(12.5,seat.w);
  float tall=mix(mix(.17,.86,smoothstep(.0,.62,grown)),2.1*(.45+.55*state.x),reed)*(.72+.5*r.x)*mix(.75,1.,vigour)*there;tall=mix(tall,.13+.06*r.y,cut*there*(1.-reed));
  float ripe=max(smoothstep(.74,.97,grown)*(1.-reed),reed*max(uSeason.z,uSeason.w)),ear=step(7.5,b)*smoothstep(.66,.8,grown)*(1.-cut)*(1.-reed)+reed*step(8.5,b)*smoothstep(.5,.9,uSeason.z+uSeason.w*.8);
  float turn=b*2.399+luck.y*6.283,spread=mix(.05,.16,smoothstep(0.,.5,grown))*(1.+reed*.6);vec2 out2=vec2(cos(turn),sin(turn));
  float quiver=sin(uTime*(2.3+luck.y*1.5)+seat.x*.8+b)*.07*uWind;vec2 bend=out2*(.18+.36*r.y+ear*(.35+.5*ripe))+breeze.xz*(.42+.4*reed)*tall+vec2(quiver,quiver*.7);float droop=dot(bend,bend);
  vec3 across=vec3(-out2.y,0.,out2.x);float w=mix(.0065,.011,smoothstep(0.,.6,grown))*(1.+reed*1.3)*(1.-t*t*(1.-ear))*(1.+ear*smoothstep(.62,.8,t)*3.2*(1.-smoothstep(.95,1.,t)*.8))*(1.+min(distance(seat.xz,cameraPosition.xz),60.)*.044);
  vec3 stem=vec3(out2.x*spread*r.x,0.,out2.y*spread*r.x)+vec3(bend.x*t*t,t*(1.-.3*droop*t),bend.y*t*t)*tall;transformedLeaf=stem+across*side*w*there;vec3 slope=normalize(vec3(2.*bend.x*t,1.-.6*droop*t,2.*bend.y*t));objectNormal=normalize(cross(across,slope));${FACE}
  vec3 young=mix(vec3(.10,.20,.026),vec3(.20,.34,.05),t),full=mix(vec3(.045,.10,.016),vec3(.13,.24,.035),t),gold=mix(vec3(.24,.19,.06),vec3(.56,.40,.12),t),straw=vec3(.46,.37,.19)*(.6+.5*t);
  vTone=mix(mix(young,full,smoothstep(.12,.5,grown)),gold,ripe);vTone=mix(vTone,vec3(.60,.41,.13),ear*ripe*smoothstep(.55,.7,t));vTone=mix(vTone,straw,cut*(1.-reed));vTone=mix(vTone,mix(vec3(.05,.085,.022),vec3(.15,.20,.06),t),reed*(1.-ripe));vTone=mix(vTone,vec3(.42,.34,.21),ear*reed*smoothstep(.6,.75,t));vTone*=(.72+.5*r.x)*mix(vec3(1.05,.92,.55),vec3(1.),vigour);vHigh=t;`;
// Kitchen crops: a rosette whose leaves lie low (cabbage, radish), climb a stake (tomato, aubergine) or make a bush (beans).
const GREENS = `
  float kind=state.w,grown=state.x*step(luck.x,state.y)*(1.-step(luck.x,state.z)),size=smoothstep(0.,1.,grown);float low=step(kind,1.5)+step(3.5,kind),climb=step(1.5,kind)*step(kind,2.5),bush=step(2.5,kind)*step(kind,3.5),root4=step(3.5,kind);
  float turn=b*2.399+luck.y*6.283,up=climb*(b/9.)*1.05*size+bush*(b/9.)*.42*size;vec2 out2=vec2(cos(turn),sin(turn));float stake=climb*step(8.5,b),fruit=climb*step(6.5,b)*(1.-stake)*smoothstep(.62,.8,grown);
  float reach=(low*mix(.2,.36,root4)+climb*.3+bush*.21)*size*(.7+.6*r.x)*mix(.7,1.,vigour),rise=low*mix(1.3,.95,root4)+climb*.35+bush*.5;vec3 across=vec3(-out2.y,0.,out2.x);float quiver=sin(uTime*2.6+seat.x+b)*.03*uWind;
  float arc=t*(rise-t*(rise*.72+.25*r.y));vec3 stem=vec3(out2.x*t,arc,out2.y*t)*reach+vec3(breeze.x,0.,breeze.z)*t*.06*size+vec3(quiver*t,0.,0.);float w=reach*(low*mix(.42,.3,root4)+climb*.36+bush*.46)*sin(3.1416*min(1.,.1+t*.92))*(1.+root4*.35*sin(t*22.));
  if(fruit>.5){float s=.05+.03*r.x;stem=out2.x*vec3(.12,0.,0.)+out2.y*vec3(0.,0.,.12)+vec3(0.,-t*s*2.4-.02,0.);w=s*sin(3.1416*t);across=normalize(vec3(cameraPosition.z-seat.z,0.,seat.x-cameraPosition.x));}
  if(stake>.5){stem=vec3(.03,t*1.25,.02);w=.013*step(.02,size);up=0.;}
  transformedLeaf=vec3(0.,up+.03,0.)+stem+across*side*w;vec3 slope=normalize(vec3(out2.x,rise-2.*t*(rise*.72),out2.y)+1e-3);objectNormal=normalize(cross(across,slope));${FACE}
  vec3 dark=mix(mix(vec3(.045,.105,.03),vec3(.07,.15,.05),low),vec3(.05,.12,.022),bush),light=mix(mix(vec3(.13,.25,.06),vec3(.26,.38,.15),low*(1.-root4)),vec3(.17,.28,.05),bush);vTone=mix(dark,light,t*.8+.3*r.y)*(.8+.4*r.x)*mix(vec3(1.15,.95,.5),vec3(1.),vigour);
  if(fruit>.5)vTone=mix(vec3(.55,.045,.02),vec3(.07,.02,.09),step(.55,luck.y));if(stake>.5)vTone=vec3(.32,.25,.14);vHigh=low*(.35+.65*t)+(1.-low)*(.3+.7*(b/9.));`;

/** Shallow, still water: sky on it at a slant, mud and stems through it from above, rings when it rains. */
/** Water that stands, or slides along +z where `run` says how far it has gone. */
export function stillWater(run = null) {
  const m = new THREE.MeshStandardMaterial({ color: '#1d2416', roughness: .035, metalness: 0, transparent: true, opacity: .84, depthWrite: false }); m.name = 'still water';
  return extend(m, run ? 'sliding-water' : 'still-water', { ...(run ? { uRun: run } : {}), uTime: shared.uTime, uWind: shared.uWind, uRain: shared.uRain, uSeason: shared.uSeason }, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 spotW=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nspotW=instanceMatrix*spotW;\n#endif\nvSpot=(modelMatrix*spotW).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSpot;uniform float uTime,uWind,uRain;uniform vec4 uSeason;${hashGLSL}
      ${run ? 'uniform float uRun;' : ''}vec2 lap(vec2 p){float s=.012+.03*uWind;${run ? 's+=.03;p.y-=uRun;' : ''}vec2 q=p*2.1+uTime*vec2(.35,.22),k=p*5.3-uTime*vec2(.2,.41);return (vec2(vnoise(q),vnoise(q+31.7))-.5)*s+(vec2(vnoise(k),vnoise(k+11.3))-.5)*s*.7;}
      vec2 rings(vec2 p){vec2 sum=vec2(0.);for(int i=0;i<2;i++){vec2 c=floor(p*2.6+float(i)*.5),f=fract(p*2.6+float(i)*.5)-.5;vec2 h=hash22(c+float(i)*17.);float life=fract(uTime*1.3+h.x),on=step(h.y,uRain*.8);vec2 d=f-(h-.5)*.4;float l=length(d);sum+=normalize(d+1e-4)*sin((l-life*.5)*46.)*exp(-pow((l-life*.5)*13.,2.))*(1.-life)*on;}return sum*.22;}`)
      .replace('#include <normal_fragment_maps>', 'vec2 slopeW=lap(vSpot.xz)*(1.-uSeason.w)+rings(vSpot.xz);normal=normalize((viewMatrix*vec4(normalize(vec3(slopeW.x,1.,slopeW.y)),0.)).xyz);')
      .replace('#include <opaque_fragment>', 'float slant=1.-abs(dot(normalize(vViewPosition),normal));diffuseColor.a=mix(.62,.97,pow(slant,3.));float ice=smoothstep(.55,.9,uSeason.w);outgoingLight=mix(outgoingLight,outgoingLight*.5+vec3(.32,.37,.42)*(reflectedLight.indirectDiffuse.g*3.+.02),ice*.6);diffuseColor.a=mix(diffuseColor.a,.96,ice);\n#include <opaque_fragment>');
  });
}

/** A persimmon: short trunk, spreading limbs, leaves that turn and drop, and fruit that stays after them. */
function persimmons() {
  const parts = [], tips = [], limb = (from, dir, l, r, depth) => { const bend = new THREE.Vector3((rand() - .5) * .35, .12, (rand() - .5) * .35), mid = from.clone().addScaledVector(dir, l * .5).addScaledVector(bend, l * .25), to = from.clone().addScaledVector(dir, l).addScaledVector(bend, l * .3); parts.push(sweep(Array.from({ length: depth > 1 ? 4 : 7 }, (_, i) => { const a = i / (depth > 1 ? 4 : 7) * 6.283; return [Math.cos(a) * r, Math.sin(a) * r]; }), [from, mid, to], { tone: .8 + rand() * .3 })); if (depth >= 1) for (let i = 0; i < 5; i++) tips.push(from.clone().lerp(to, .25 + i * .18)); if (depth < 3) { const n = depth ? 3 : 4; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + rand(), out = new THREE.Vector3(Math.cos(a), .42 + rand() * .5 - depth * .12, Math.sin(a)).normalize(); limb(from.clone().lerp(to, .72 + rand() * .28), out.lerp(dir, .25).normalize(), l * (.62 + rand() * .16), r * .56, depth + 1); } } };
  limb(new THREE.Vector3(0, -.1, 0), new THREE.Vector3(.06, 1, .03), 1.35, .13, 0);
  const position = [], centre = [], luck = [], index = [], uv = [], normal = [], q = new THREE.Quaternion(), v = new THREE.Vector3(), nrm = new THREE.Vector3(), heart = new THREE.Vector3(0, 2.1, 0), per = build.lite ? 3 : 7;
  for (const tip of tips) for (let i = 0; i < per; i++) { const c = tip.clone().add(v.set(rand() - .5, rand() - .55, rand() - .5).multiplyScalar(.52)); q.setFromEuler(new THREE.Euler((rand() - .5) * 1.7, rand() * 6.28, (rand() - .5) * 1.7)); const s = .085 + rand() * .05, base = position.length / 3, k = rand(); nrm.copy(c).sub(heart).normalize(); for (const [x, y] of [[0, 0], [.42, .5], [0, 1], [-.42, .5]]) { v.set(x * s * 1.15, 0, y * s * 1.7).applyQuaternion(q); position.push(v.x, v.y, v.z); centre.push(c.x, c.y, c.z); luck.push(k); uv.push(x, y); normal.push(nrm.x, nrm.y, nrm.z); } index.push(base, base + 1, base + 2, base, base + 2, base + 3); }
  const leaves = new THREE.BufferGeometry(); leaves.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); leaves.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); leaves.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); leaves.setAttribute('centre', new THREE.Float32BufferAttribute(centre, 3)); leaves.setAttribute('luck', new THREE.Float32BufferAttribute(luck, 1)); leaves.setIndex(index);
  const fruit = tips.filter((_, i) => i % 3 === 0).map(t => t.clone().add(new THREE.Vector3((rand() - .5) * .2, -.09, (rand() - .5) * .2)));
  return { parts, leaves, fruit };
}

export function makeFields(parent) {
  const materials = villageMaterials(), root = new THREE.Group(); root.name = 'fields'; parent.add(root); const thin = build.lite ? 1.55 : 1;
  // Rice stands in rows; `order` runs down the paddy the way people plant and cut it.
  const rice = []; paddies.forEach((p, f) => { const step = .3 * thin; for (let i = 0; i * step < p.w - .5; i++) for (let j = 0; j * .25 * thin < p.d - .5; j++) { const lx = -p.w / 2 + .3 + i * step + (rand() - .5) * .05, lz = -p.d / 2 + .3 + j * .25 * thin + (rand() - .5) * .06; rice.push({ x: p.x + lx, y: p.level - .1, z: p.z + lz, field: f, order: .02 + .96 * (.5 - lz / p.d) + (rand() - .5) * .05 }); } });
  // Each paddy is drawn by itself, and only while something stands in it; from far away fewer, broader tufts do.
  const tuft = strips(10, 3); let grain = null; const stands = paddies.map((p, f) => {
    const own = rice.filter(s => s.field === f); for (let i = own.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [own[i], own[j]] = [own[j], own[i]]; }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', tuft.attributes.position); g.setIndex(tuft.index); const mesh = growing({ geometry: g, spots: own, key: 'rice', body: RICE, material: grain }); grain = mesh.material;
    mesh.onBeforeRender = (renderer, scene, camera) => { const d = camera.position.distanceTo(g.boundingSphere.center) - g.boundingSphere.radius; g.instanceCount = Math.ceil(own.length * (1 - .68 * THREE.MathUtils.smoothstep(d, 10, 46))); }; mesh.visible = false; root.add(mesh); return mesh;
  });
  const reeds = []; for (let i = 0; i < (build.lite ? 190 : 420); i++) { const p = toWorld(reedbed, (rand() - .5) * (reedbed.w - .7), (rand() - .5) * (reedbed.d - .7)); reeds.push({ x: p.x, y: ground(p.x, p.z), z: p.z, field: REEDS, order: rand() }); } for (let i = 0; i < 90; i++) { const a = rand() * 6.283, s = 1 + rand() * .1, x = pond.x + Math.cos(a) * pond.w * .47 * s, z = pond.z + Math.sin(a) * pond.d * .47 * s; if (z > pond.z + pond.d * .36) continue; reeds.push({ x, y: ground(x, z) - .1, z, field: REEDS, order: rand() }); } root.add(growing({ geometry: strips(11, 3), spots: reeds, key: 'reeds', body: RICE }));
  const beds = []; plots.forEach((p, f) => { for (let i = 0; i < 6; i++) for (let j = 0; j < 15; j++) beds.push({ x: p.x - p.w * .42 + i * p.w * .168 + (rand() - .5) * .07, y: ground(p.x, p.z) + .15, z: p.z - p.d * .44 + j * p.d * .063, field: 9 + f, order: .02 + .96 * (1 - j / 15) + (rand() - .5) * .04 }); });
  for (const h of HOMES) { if (h.place === 'store') continue; const s = sites[h.place], F = s.d / 2; for (let i = 0; i < 3; i++) for (let j = 0; j < 8; j++) { const q = toWorld(s, -F - 1.1 - i * .55, -1.8 + j * .33); beds.push({ x: q.x, y: ground(q.x, q.z) + .08, z: q.z, field: HOME_BEDS, order: rand() }); } } root.add(growing({ geometry: strips(10, 4), spots: beds, key: 'kitchen crops', body: GREENS }));

  // Water. One mesh of flat quads, each lifted to its own level.
  const water = stillWater(), sheets = [...paddies.map(p => ({ ...p, w: p.w + .1, d: p.d + .1, y: p.level - .12 })), { ...pond, w: pond.w * .96, d: pond.d * .96, y: ground(pond.x, pond.z) - .12, round: true }, { ...reedbed, w: reedbed.w - .2, d: reedbed.d - .2, y: ground(reedbed.x, reedbed.z) - .14 }], pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1, 1, 1).rotateX(-Math.PI / 2), water, sheets.length), m = new THREE.Matrix4(); pools.name = 'standing water'; pools.receiveShadow = true; pools.frustumCulled = false; pools.renderOrder = 1; root.add(pools);
  const brook = brooks.map(({ width, points }) => sweep([[width / 2 + .03, 0], [-width / 2 - .03, 0]], points.map(p => [p.x, p.water, p.z]), { closed: false }));
  const streams = raise(root, { glass: brook }, { name: 'channel', shadow: false, still: false })[0]; streams.material = water; streams.renderOrder = 1;

  // Racks where cut rice dries for two days.
  const rack = { wood: [], thatch: [] }; for (const x of [-3.6, 0, 3.6]) for (const s of [-1, 1]) rack.wood.push(sweep([[-.035, -.035], [.035, -.035], [.035, .035], [-.035, .035]], [[x, 0, s * .5], [x, 1.45, s * -.04]])); rack.wood.push(timber(8.2, .06, .06).translate(0, 1.4, 0)); for (let i = 0; i < 34; i++) { const x = -3.9 + i * .236; for (const s of [-1, 1]) { const g = sweep([[-.115, 0], [.115, 0], [.09, .05], [-.09, .05]], [[x, 1.44, 0], [x + (rand() - .5) * .04, 1.1, s * .16], [x + (rand() - .5) * .08, .5 + rand() * .1, s * (.3 + rand() * .06)]], { tone: .8 + rand() * .4 }), c = g.attributes.color; for (let k = 0; k < c.count; k++) c.setXYZ(k, c.getX(k) * 4.6, c.getY(k) * 3.5, c.getZ(k) * 1.75); rack.thatch.push(g); } }
  const racks = []; for (const name of ['wood', 'thatch']) { const g = raise(new THREE.Group(), { [name]: rack[name] })[0].geometry, mesh = new THREE.InstancedMesh(g, materials[name], 18); mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'drying rice'; mesh.frustumCulled = false; root.add(mesh); racks.push(mesh); }

  // Orchard.
  const tree = persimmons(), trunk = raise(new THREE.Group(), { bark: tree.parts })[0].geometry, trees = orchard.trees.length, place = new THREE.Object3D(), trunks = new THREE.InstancedMesh(trunk, materials.bark, trees), leafMaterial = new THREE.MeshStandardMaterial({ roughness: .62, side: THREE.DoubleSide }); extend(leafMaterial, 'persimmon', { uSeason: shared.uSeason, uTime: shared.uTime, uWind: shared.uWind }, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 centre;attribute float luck;uniform vec4 uSeason;varying vec3 vTone;${windGLSL}`).replace('#include <begin_vertex>', `float leafy=smoothstep(.25,.9,uSeason.y)+uSeason.z*.9,there=smoothstep(luck-.12,luck+.05,leafy);float flutter=sin(uTime*(3.+luck*3.)+luck*40.)*.03*uWind;vec3 transformed=centre+position*there+vec3(flutter,flutter*.5,0.);vTone=mix(mix(vec3(.055,.11,.02),vec3(.12,.20,.035),luck),mix(vec3(.50,.15,.025),vec3(.55,.30,.05),fract(luck*7.)),smoothstep(luck*.5,luck*.5+.4,uSeason.z));`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTone;').replace('#include <map_fragment>', 'diffuseColor.rgb=vTone;').replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); });
  const crowns = new THREE.InstancedMesh(tree.leaves, leafMaterial, trees), hang = tree.fruit, fruits = new THREE.InstancedMesh(round([[0, -.03], [.025, -.028], [.036, 0], [.03, .024], [.012, .03], [0, .026]], '#d9641c', 8), materials.paint, trees * hang.length), spots = [];
  orchard.trees.forEach((t, i) => { place.position.set(t.x, ground(t.x, t.z), t.z); place.rotation.set(0, i * 2.4, 0); place.scale.setScalar(.88 + ((i * 7) % 5) * .06); place.updateMatrix(); trunks.setMatrixAt(i, place.matrix); crowns.setMatrixAt(i, place.matrix); for (const p of hang) spots.push(p.clone().applyMatrix4(place.matrix)); });
  for (const mesh of [trunks, crowns, fruits]) { mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'persimmon'; mesh.frustumCulled = false; root.add(mesh); }

  // Compost heaps and hay swell and shrink with what is in them.
  const heap = round([[0, 0], [.72, 0], [.62, .32], [.36, .62], [0, .7]], '#3a2c1e', 14), heaps = new THREE.InstancedMesh(heap, materials.soft, 3); heaps.name = 'compost'; heaps.castShadow = heaps.receiveShadow = true; root.add(heaps);
  let shown = -1;
  function update(world, force = false) {
    const { land, works, signs, now } = world, stamp = Math.floor(world.t / 4); if (stamp === shown && !force) return; shown = stamp;
    paddies.forEach((p, i) => { const f = land.fields[p.id], s = f.stage, up = s === 'growing' || s === 'ripe', planted = up ? 1 : s === 'flooded' ? f.work : s === 'racked' || s === 'stubble' ? 1 : 0, cut = s === 'ripe' ? f.work : s === 'racked' || s === 'stubble' ? 1.1 : 0; field.value[i].set(up ? f.grow : s === 'flooded' ? 0 : 1, planted, cut, 0); vigour.value[i] = f.health; stands[i].visible = planted > 0; place.position.set(p.x, p.level - .1 + f.water * .15, p.z); place.rotation.set(0, 0, 0); place.scale.set(f.water > .03 ? p.w + .1 : 0, 1, f.water > .03 ? p.d + .1 : 0); place.updateMatrix(); pools.setMatrixAt(i, place.matrix);
      for (let k = 0; k < 2; k++) { const on = s === 'racked' && f.rack > k * 24 ? 1 : 0; place.position.set(p.x, p.level - .1, p.z + (k ? 2.4 : -2.4)); place.scale.setScalar(on); place.updateMatrix(); for (const mesh of racks) mesh.setMatrixAt(i * 2 + k, place.matrix); } });
    plots.forEach((p, i) => { const f = land.fields[p.id], left = f.stage === 'ripe' ? (f.taken ?? 0) / Math.max(1, f.area * 2) : 0; field.value[9 + i].set(f.crop ? f.grow : 0, f.crop ? 1 : 0, f.stage === 'ripe' ? Math.min(.95, Math.max(left, f.work * .9)) : 0, KIND[f.crop] ?? 0); vigour.value[9 + i] = f.health; });
    field.value[HOME_BEDS].set(.35 + .6 * signs.green, 1, signs.snow > .5 ? 1 : 0, now.season === 1 ? 2 : now.season === 2 ? 4 : 1); field.value[REEDS].set(land.reeds * (.5 + .5 * Math.max(signs.green, signs.autumn)), .35 + land.reeds * .65, 0, 0);
    const y0 = ground(pond.x, pond.z), full = works.pond / 95; for (const [i, s, y] of [[9, pond, y0 - .34 + full * .3], [10, reedbed, ground(reedbed.x, reedbed.z) + .02]]) { place.position.set(s.x, y, s.z); place.rotation.set(0, 0, 0); place.scale.set(s.w * .96, 1, s.d * .96); place.updateMatrix(); pools.setMatrixAt(i, place.matrix); } pools.instanceMatrix.needsUpdate = true; const hung = paddies.some(p => land.fields[p.id].stage === 'racked'); racks.forEach(r => { r.visible = hung; r.instanceMatrix.needsUpdate = true; }); crowns.visible = shared.uSeason.value.y > .16 || shared.uSeason.value.z > .01; streams.visible = works.sluice > .1 || world.climate.rain > 1;
    const o = land.orchard, show = o.ripe > 1 ? 1 : o.grow, left = o.ripe > 1 ? Math.min(1, o.ripe / (trees * 16)) : o.grow > .15 && !(now.yearDay > 17 && o.ripe < 1) ? 1 : 0; spots.forEach((p, i) => { const on = ((i * .618) % 1) < left ? .35 + .75 * show : 0; m.makeScale(on, on, on).setPosition(p.x, p.y, p.z); fruits.setMatrixAt(i, m); }); fruits.instanceMatrix.needsUpdate = true; fruits.visible = left > 0;
    [land.compost.raw, land.compost.mature, land.compost.mature * .5].forEach((kg, i) => { const c = toWorld({ x: -34, z: 43.4, angle: 0 }, -1.66 + i * 1.66, 0), s = Math.min(1.15, .45 + (kg / 900) ** .5 * .7); place.position.set(c.x, ground(c.x, c.z) - .02, c.z); place.scale.set(s, s * 1.05, s); place.updateMatrix(); heaps.setMatrixAt(i, place.matrix); }); heaps.instanceMatrix.needsUpdate = true;
  }
  return { root, update, water, pools, mirror(on) { root.visible = !on; } };
}
