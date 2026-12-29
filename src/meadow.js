import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { ground, riverX, riverWidth } from './landscape.js';
import { hutPlaces } from './places.js';
import { taken, waterBoxes, sites, toLocal, weir, ghat } from './village/plan.js';
import table from './assets/real/rocks.json';
import { shared, extend, translucent, matte, bakedNoise, leafGLSL, leafUniforms, leafEnd, valleyGLSL, layoutGLSL, layout, hashGLSL, windGLSL, seasonGLSL } from './shared.js';
import { packedNormals } from './materials.js';
import { build } from './performance.js';

let seed = 51229;
const rand = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
const range = (a, b) => a + (b - a) * rand();

// ── Grass ────────────────────────────────────────────────────────────────────
// Blades live on a tile that wraps around the viewer: the meadow is endless, the cost is fixed.
const bladeGLSL = `
        // Whole tiles from its own spot, never measured from the viewer: the last digits would change with every turn of the
        // head, and the hashes below would make a new blade of them each frame.
        vec2 root=(spot.xy-floor(spot.xy-focus/tile+.5))*tile;
        float bank=bankAt(root);vec4 plan=layoutAt(root);
        float outside=smoothstep(60.,64.,abs(root.x))+smoothstep(-72.,-76.,root.y)+smoothstep(48.,52.,root.y);plan=mix(plan,beyondPlan(root),clamp(outside,0.,1.));plan.r*=smoothstep(-167.5,-164.,root.y);
        vec2 cellId=floor(root*1.35);vec2 lean=hash22(cellId)-.5;                          // tussocks share a lean and a height
        float broad=vnoise(root*.11),mid=vnoise(root*.47+7.);
        float away=distance(root,cameraPosition.xz);
        float keep=step(spot.w,plan.r*1.02)*step(.35,bank)*smoothstep(blade.w,blade.z,away+spot.z*(blade.w-blade.z)*.4);if(hole>0.)keep*=smoothstep(hole-5.,hole,away+spot.w*4.);
        float reed=step(bank,2.9)*step(.42,spot.z)*smoothstep(.45,.7,vnoise(root*.6+50.));
        float tall=blade.y*(.45+.75*spot.z)*(.62+.75*mid)*(.8+.45*hash21(cellId+3.))*mix(.45,1.,smoothstep(.25,.95,plan.r))*smoothstep(.1,1.,bank)*(1.+reed*1.5)*keep;
        float b=position.z;vec2 r=hash22(root*31.+b*7.7);
        float turn=6.283*fract(spot.z*7.3+b*.37);vec3 across=vec3(cos(turn),0.,sin(turn)),facing=vec3(-sin(turn),0.,cos(turn));
        float t=position.y;vec3 breeze=windAt(root);float quiver=sin(uTime*(2.6+spot.z*1.8)+spot.w*40.+root.x*.9)*.10*uWind;
        // A quadratic curve from the root, bent by habit, by wind and by anyone walking through.
        vec2 bend=facing.xz*(.22+.42*r.x)+lean*.55+breeze.xz*(.62+.35*spot.z)+vec2(quiver,quiver*.6);
        for(int k=0;k<4;k++){vec2 d=root-uPress[k].xy;float q=exp(-dot(d,d)*2.2)*uPress[k].z;bend+=normalize(d+1e-3)*q*1.7;tall*=1.-q*.45;}
        bend*=1.+uWet*.55+uSeason.w*.9;tall*=1.-.62*smoothstep(.15,.9,uSeason.w);float droop=dot(bend,bend);
        vec3 stem=vec3(bend.x*t*t,t*(1.-.24*droop*t),bend.y*t*t)*tall;
        vec3 slope=normalize(vec3(2.*bend.x*t,1.-.48*droop*t,2.*bend.y*t));
        float w=blade.x*(.7+.6*r.y)*(1.+reed*.5)*(1.-pow(t,2.2))*mix(.5,1.,smoothstep(1.2,9.,away))*mix(.55,1.,smoothstep(0.,.35,t))*(1.+away*.026)*step(.001,tall);
        vec2 scatter=(r-.5)*b*.16;vec3 rootPoint=vec3(root.x+scatter.x,groundAt(root+scatter)-.05,root.y+scatter.y);
        vec3 bladePoint=rootPoint+stem+across*position.x*w;
        vec3 bladeN=normalize(cross(across,slope));if(dot(bladeN,cameraPosition-bladePoint)<0.)bladeN=-bladeN;
        bladeN=normalize(bladeN+across*position.x*.55);
        vec3 objectNormal=normalize(mix(bladeN,groundNormal(root),.52+.25*smoothstep(8.,40.,away)));
        vUp=t;vLeaf=vec4(spot.z,mid*.62+broad*.38,reed,r.x);vGround=vec3(plan.b,away,broad);`;
function bladeField({ count, tile, segments, width, height, blades = 1, fade }) {
  const position = [], index = [];
  for (let b = 0; b < blades; b++) {
    const base = position.length / 3;
    for (let i = 0; i <= segments; i++) { const t = i / segments; if (i === segments) position.push(0, 1, b); else position.push(-1, t, b, 1, t, b); }
    for (let i = 0; i < segments; i++) { const a = base + i * 2; if (i === segments - 1) index.push(a, a + 1, a + 2); else index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setIndex(index);
  const spot = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) { spot[i * 4] = rand(); spot[i * 4 + 1] = rand(); spot[i * 4 + 2] = rand(); spot[i * 4 + 3] = rand(); }
  g.setAttribute('spot', new THREE.InstancedBufferAttribute(spot, 4)); g.instanceCount = count;
  const own = { focus: { value: new THREE.Vector2() }, tile: { value: tile }, blade: { value: new THREE.Vector4(width, height, fade[0], fade[1]) }, hole: { value: fade[2] || 0 }, uTime: shared.uTime, uWind: shared.uWind, uWet: shared.uWet, uPress: shared.uPress, uYear: shared.uYear, uSeason: shared.uSeason, ...layout };
  const material = build.lite ? liteBlades(own) : new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .55, side: THREE.DoubleSide });
  if (!build.lite) extend(material, `blades${blades}`, own, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 spot;uniform vec2 focus;uniform float tile;uniform vec4 blade;uniform float hole;uniform float uWet;uniform vec3 uPress[4];
      varying float vUp;varying vec4 vLeaf;varying vec3 vGround;uniform vec4 uSeason;
      ${hashGLSL}${windGLSL}${valleyGLSL}${layoutGLSL}`)
      .replace('#include <beginnormal_vertex>', bladeGLSL)
      .replace('#include <begin_vertex>', 'vec3 transformed=bladePoint;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp;varying vec4 vLeaf;varying vec3 vGround;uniform float uWet;' + seasonGLSL)
      .replace('#include <map_fragment>', `
        float dry=smoothstep(.3,.75,vLeaf.y);
        vec3 deep=mix(vec3(.050,.082,.018),vec3(.082,.098,.026),dry),fresh=mix(vec3(.120,.215,.030),vec3(.215,.265,.046),dry);
        fresh=mix(fresh,vec3(.36,.32,.14),step(.93,vLeaf.w)*.7);fresh*=.78+.5*vLeaf.w;
        fresh=mix(fresh,vec3(.20,.24,.10),vLeaf.z*.6);
        diffuseColor.rgb=grassNow(mix(deep,fresh,pow(clamp(vUp,0.,1.),1.05)),vLeaf.w);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.76,.82),smoothstep(.35,.9,uSeason.w)*smoothstep(.25,.8,vUp)*.8);diffuseColor.rgb*=1.-.25*uWet;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.52,.28,uWet);')
      .replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      .replace('#include <aomap_fragment>', 'float rootAO=mix(.40,1.,smoothstep(0.,.75,vUp));reflectedLight.indirectDiffuse*=rootAO;reflectedLight.directDiffuse*=mix(.5,1.,rootAO);reflectedLight.indirectSpecular*=rootAO*.5;reflectedLight.directSpecular*=rootAO*.6;');
  });
  if (!build.lite) translucent(material, 1.5, '#d8f07a');
  const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.layers.set(2);
  mesh.userData = { full: count, focus: own.focus.value, tile }; return mesh;
}

// Upright screens show a narrow slice of the meadow: blades beside it, or where nothing grows, stop here.
const UNSEEN = 'vec4 seen=projectionMatrix*viewMatrix*vec4(root.x,groundAt(root)+.2,root.y,1.);if(tall<.004||seen.w<-1.||abs(seen.x)>seen.w+2.){gl_Position=vec4(2.,2.,2.,1.);vLight=vAdd=vec3(0.);return;}\n        ';
/** Light build: the same blades, coloured and lit once per corner. */
function liteBlades(own) {
  return new THREE.ShaderMaterial({ name: 'blades', side: THREE.DoubleSide, uniforms: { ...leafUniforms(), ...own }, vertexShader: `
      attribute vec4 spot;uniform vec2 focus;uniform float tile;uniform vec4 blade;uniform float hole;uniform float uWet;uniform vec3 uPress[4];float vUp;vec4 vLeaf;vec3 vGround;
      ${bakedNoise(hashGLSL)}${windGLSL}${valleyGLSL}${layoutGLSL}${leafGLSL()}${seasonGLSL}
      void main(){${bladeGLSL.replace('float b=position.z;vec2 r=', UNSEEN + 'float b=position.z;vec2 r=')}
        float dry=smoothstep(.3,.75,vLeaf.y);vec3 deep=mix(vec3(.050,.082,.018),vec3(.082,.098,.026),dry),fresh=mix(vec3(.120,.215,.030),vec3(.215,.265,.046),dry);
        fresh=mix(fresh,vec3(.36,.32,.14),step(.93,vLeaf.w)*.7)*(.78+.5*vLeaf.w);fresh=mix(fresh,vec3(.20,.24,.10),vLeaf.z*.6);
        float rootAO=mix(.40,1.,smoothstep(0.,.75,vUp));vec4 s=uShadeAt*vec4(rootPoint+vec3(0.,.25,0.),1.);vec3 q=s.xyz/s.w;float lit=q.x>.01&&q.y>.01&&q.x<.99&&q.y<.99&&q.z<1.?shadeTap(q.xy,q.z-.0015):1.;
        leafLight(bladePoint,objectNormal,vec3(1.03,1.31,.29),vec3(rootAO*openAt(rootPoint,vec3(0.,1.,0.))),lit*mix(.5,1.,rootAO));vLight*=mix(grassNow(mix(deep,fresh,vUp),vLeaf.w),vec3(.72,.76,.82),smoothstep(.35,.9,uSeason.w)*vUp*.8)*(1.28-.32*uWet);gl_Position=projectionMatrix*viewMatrix*vec4(bladePoint,1.);}`,
    fragmentShader: `varying vec3 vLight;varying vec3 vAdd;void main(){gl_FragColor=vec4(vLight+vAdd,1.);${leafEnd}}` });
}

// ── Rocks ────────────────────────────────────────────────────────────────────
function rockGeometry(buffer, r) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Int16Array(buffer, r.position, r.vertices * 3), 3, true));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buffer, r.normal, r.vertices * 4), 4, true));
  g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(buffer, r.uv, r.vertices * 2), 2, true));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(buffer, r.index, r.indices), 1)); return g;
}
// Pebble-sized stones do not need every facet: weld vertices that share a coarse cell.
function coarse(g, cells = 5) {
  const p = g.attributes.position, seen = new Map(), to = [], index = [];
  for (let i = 0; i < p.count; i++) { const key = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * cells)).join(); if (!seen.has(key)) seen.set(key, i); to.push(seen.get(key)); }
  for (let i = 0; i < g.index.count; i += 3) { const [a, b, c] = [0, 1, 2].map(k => to[g.index.getX(i + k)]); if (a !== b && b !== c && a !== c) index.push(a, b, c); }
  const out = new THREE.BufferGeometry(); if (!build.lite) { for (const name in g.attributes) out.setAttribute(name, g.attributes[name]); out.setIndex(index); return out; }
  const used = [...new Set(index)], place = new Map(used.map((v, i) => [v, i])); out.setIndex(index.map(v => place.get(v)));
  for (const name in g.attributes) { const from = g.attributes[name]; out.setAttribute(name, new THREE.Float32BufferAttribute(used.flatMap(v => Array.from({ length: from.itemSize }, (_, k) => from.getComponent(v, k))), from.itemSize)); } return out;
}
export function rockMaterial(assets) {
  const material = new THREE.MeshStandardMaterial({ map: assets.color.rocks, normalMap: assets.normal.rocks, roughness: 1 });
  material.normalScale.setScalar(1.2); material.onBeforeCompile = packedNormals; material.userData.shaderKey = 'scan';
  extend(material, 'rocks', { uWet: shared.uWet }, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHigh;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 rockAt=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nrockAt=instanceMatrix*rockAt;\n#endif\nvHigh=(modelMatrix*rockAt).y;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHigh;uniform float uWet;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat soaked=max(smoothstep(.42,.22,vHigh),uWet*.85);diffuseColor.rgb*=vec3(1.18,1.14,1.06)*mix(1.,.42,soaked);')
      .replace('#include <normal_fragment_begin>', 'roughnessFactor=mix(roughnessFactor,.22,soaked*.8);\n#include <normal_fragment_begin>');
  });
  return material;
}

export function makeMeadow(scene, assets, tier, land) {
  const lite = build.lite;
  const near = bladeField({ count: lite ? 16500 : [20000, 44000, 104000][tier], tile: lite ? 26 : 34, segments: lite ? 2 : tier === 2 ? 4 : 3, width: lite ? .0195 : .0115, height: lite ? .52 : .46, fade: lite ? [9, 12.9] : [12, 19] });
  const far = bladeField({ count: lite ? 7600 : [13000, 27000, 74000][tier], tile: lite ? 84 : 128, segments: lite ? 1 : 2, width: lite ? .030 : .026, height: lite ? .56 : .50, blades: lite ? 4 : 3, fade: lite ? [30, 42, 9] : [46, 66, 13] });
  // Fine turf underfoot, only ever drawn within a few steps of the eye.
  const turf = bladeField({ count: [0, 12000, 30000][tier], tile: 13, segments: 2, width: .0072, height: .23, fade: [4.2, 6.2] });
  if (lite) turf.visible = false; near.name = 'near grass'; far.name = 'far grass'; turf.name = 'turf'; scene.add(near, far, turf);

  // ── Wildflowers: nanohana (rapeseed), daisies, lilac orychophragmus and pink clover, in drifts ──
  const color = new THREE.Color(), dummy = new THREE.Object3D();
  const tinted = (g, c, root = c) => { if (g.index) g = g.toNonIndexed(); const p = g.attributes.position, a = new Float32Array(p.count * 3), low = new THREE.Color(root); for (let i = 0; i < p.count; i++) { color.set(c).lerp(low, 1 - Math.min(1, p.getY(i) / .55)); color.toArray(a, i * 3); } g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
  const petal = (length, width, cup, sides) => {
    const parts = []; for (let k = 0; k < sides; k++) { const g = new THREE.PlaneGeometry(width, length, 1, sides > 5 ? 2 : 1); g.translate(0, length / 2, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / length; p.setX(i, p.getX(i) * (t < .1 ? .3 : t > .9 ? .62 : 1)); p.setZ(i, cup * t * t * length); } g.rotateX(Math.PI / 2 - .25).rotateY(k / sides * Math.PI * 2); parts.push(g); }
    return mergeGeometries(parts);
  };
  const stalk = (h, bend = 0) => { const g = new THREE.CylinderGeometry(.0035, .006, h, 3, 2, true).translate(0, h / 2, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + bend * (p.getY(i) / h) ** 2); return g; };
  const leafAt = (y, a, l) => { const g = new THREE.PlaneGeometry(.022, l, 1, 2).translate(0, l / 2, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / l; p.setX(i, p.getX(i) * (1 - t * .9)); p.setZ(i, t * t * l * .5); } return g.rotateX(.7).rotateY(a).translate(0, y, 0); };
  /** One small open flower of four round petals at `at`, looking the way `face` points. */
  const floret = (at, face, size, spin, c) => {
    const p = [], up = new THREE.Vector3(...face).normalize(), side = new THREE.Vector3(0, 1, 0).cross(up); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize(); const over = up.clone().cross(side), v = (a, r, lift) => [0, 1, 2].map(k => at[k] + (side.getComponent(k) * Math.cos(a) + over.getComponent(k) * Math.sin(a)) * r * size + up.getComponent(k) * lift * size);
    for (let k = 0; k < 4; k++) { const a = spin + k * Math.PI / 2, base = v(a, .04, 0), l = v(a - .50, .66, .10), m = v(a - .27, .99, .02), n = v(a + .27, .99, .02), r = v(a + .50, .66, .10); p.push(...base, ...l, ...r); if (lite) p.push(...l, ...v(a, 1, .02), ...r); else p.push(...l, ...m, ...r, ...m, ...n, ...r); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: p.length }, (_, i) => up.getComponent(i % 3)), 3)); return tinted(g, c);
  };
  function plant(kind) {
    const green = '#43602a', dark = '#1f3212', parts = [];
    if (kind === 'nanohana') {      // buds at the tip, and round them a dome of open flowers, the lowest looking outwards
      parts.push(tinted(stalk(.665), green, dark), tinted(new THREE.OctahedronGeometry(.0105).scale(1, 1.25, 1).translate(0, .692, 0), '#b9c236')); for (let i = 0; i < 4; i++) parts.push(tinted(leafAt(.08 + i * .11, i * 2.2, .15), '#4f7233', dark));
      for (let i = 0, n = lite ? 6 : 12; i < n; i++) { const t = (i + .5) / n, a = i * 2.4, out = Math.sin(.35 + t * 1.25), r = .031 * out; parts.push(floret([Math.cos(a) * r, .698 - .048 * t * t - .004 * (i % 2), Math.sin(a) * r], [Math.cos(a) * out, 1.15 - t * .95, Math.sin(a) * out], lite ? .021 : .0155 + .002 * (i % 3), i * 1.3, i % 4 ? '#f6d010' : '#ffdf3a')); }
    }
    else if (kind === 'daisy') { parts.push(tinted(stalk(.34, .03), green, dark), tinted(petal(.03, lite ? .02 : .0085, .15, lite ? 5 : 13).rotateX(.22).translate(.03, .345, 0), '#f4f1e8'), tinted(new THREE.SphereGeometry(.0105, 6, 4).scale(1, .55, 1).translate(.03, .349, 0), '#e3a713')); for (let i = 0; i < 3; i++) parts.push(tinted(leafAt(.02, i * 2.1, .12), '#486b2f', dark)); }
    else if (kind === 'lilac') { parts.push(tinted(stalk(.42), '#56683c', dark)); for (let i = 0; i < 6; i++) { const a = i * 2.4; parts.push(tinted(petal(.023, .019, .1, 4).rotateX(.35).rotateY(a).translate(Math.cos(a) * .03, .44 - i * .02, Math.sin(a) * .03), i % 2 ? '#9d7cc9' : '#b397da')); } for (let i = 0; i < 3; i++) parts.push(tinted(leafAt(.06 + i * .08, i * 2.5, .11), '#4b6a34', dark)); }
    else { parts.push(tinted(stalk(.24, .02), green, dark)); for (let i = 0; i < 12; i += lite ? 3 : 1) { const t = i / 12, a = i * 2.4, r = .016 * Math.sin(Math.PI * (t * .8 + .15)); parts.push(tinted(petal(lite ? .02 : .013, lite ? .012 : .0055, 0, 3).translate(.02 + Math.cos(a) * r, .235 + t * .028, Math.sin(a) * r), i % 3 ? '#d98aa9' : '#efc3d0')); } for (let i = 0; i < 4; i++) parts.push(tinted(leafAt(.03, i * 1.6, .08), '#3f662f', dark)); }
    return mergeGeometries(parts);
  }
  const flowerMaterial = matte({ plain: true, vertexColors: true, roughness: .7, side: THREE.DoubleSide });
  flowerMaterial.userData.bare = true; extend(flowerMaterial, 'flowers', { uTime: shared.uTime, uWind: shared.uWind, uFlora: shared.uFlora }, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nuniform float uFlora;${windGLSL}`).replace('#include <begin_vertex>', `#include <begin_vertex>
      {vec2 s=instanceMatrix[3].xz;transformed*=smoothstep(0.,.12,uFlora*1.12-fract(sin(dot(s,vec2(12.99,78.23)))*4375.5));}
      vec3 base=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz;vec3 push=windAt(base.xz)*.34+vec3(sin(uTime*2.2+base.x*3.),0.,cos(uTime*1.9+base.z*3.))*.035*uWind;
      transformed+=transpose(mat3(instanceMatrix))*push*position.y*position.y*1.6;`);
  });
  translucent(flowerMaterial, .7, '#ffffff');
  const kinds = [['nanohana', .44], ['daisy', .28], ['lilac', .16], ['clover', .12]], total = lite ? 1000 : [1500, 2500, 6200][tier], patches = [];
  while (patches.length < 84) {
    const x = range(-42, 44), z = range(-48, 40), d = Math.abs(x - riverX(z)) - riverWidth(z);
    if (d < 1.8 || land.plan.grass(x, z) < .8 || hutPlaces.some(h => Math.hypot(x - h.x, z - h.z) < 5)) continue;
    let r = rand(), k = 0; while (k < 3 && r > kinds[k][1]) r -= kinds[k++][1]; patches.push({ x, z, k, radius: range(1.2, k ? 2.8 : 4.4) });
  }
  // Two drifts sit where the opening view reads them.
  patches.push({ x: -13, z: 13, k: 0, radius: 4.6 }, { x: -11.5, z: 7, k: 1, radius: 3.2 }, { x: 18, z: 14, k: 0, radius: 4.4 }, { x: -6, z: 19, k: 2, radius: 3 });
  // From a dozen steps away a flower is a dab of colour: a few tilted leaves of it, in the same place and tone.
  function dab(kind) {
    const parts = [], leaf = (w, l, x, y, z, tilt, turn, c) => parts.push(tinted(new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2 + tilt).rotateY(turn).translate(x, y, z), c));
    if (kind === 'nanohana') { leaf(.062, .062, 0, .682, 0, .12, .4, '#f3cd1e'); for (let i = 0; i < 2; i++) leaf(.072, .05, 0, .662, 0, Math.PI / 2 - .1, .5 + i * Math.PI / 2, i ? '#e6b916' : '#eec21a'); leaf(.05, .3, 0, .3, 0, 1.35, .6, '#3f5c29'); }
    else if (kind === 'daisy') { leaf(.054, .054, .03, .347, 0, .25, .3, '#f1e2ae'); leaf(.054, .054, .03, .346, 0, .25, 1.08, '#f4f1e8'); }
    else if (kind === 'lilac') { for (let i = 0; i < 3; i++) leaf(.05, .045, Math.cos(i * 2.1) * .025, .43 - i * .03, Math.sin(i * 2.1) * .025, .7, i * 2.1, i % 2 ? '#9d7cc9' : '#b397da'); leaf(.04, .2, 0, .2, 0, 1.35, .6, '#3f5a2c'); }
    else { leaf(.036, .036, .02, .255, 0, .5, .2, '#d98aa9'); leaf(.036, .036, .02, .245, 0, .8, 2.2, '#efc3d0'); }
    return mergeVertices(mergeGeometries(parts));
  }
  const flowers = kinds.map(([kind, share], k) => {
    const spots = patches.filter(p => p.k === k), count = Math.round(total * share), mesh = new THREE.InstancedMesh(lite ? mergeVertices(plant(kind)) : plant(kind), flowerMaterial, count);
    for (let i = 0; i < count; i++) {
      const p = spots[i % spots.length]; let x, z, n = 0;
      do { const a = range(0, 6.28), r = Math.sqrt(rand()) * p.radius * (1 + rand() * .3); x = p.x + Math.cos(a) * r; z = p.z + Math.sin(a) * r; } while (n++ < 8 && (Math.abs(x - riverX(z)) < riverWidth(z) + .7 || land.plan.grass(x, z) < .6));
      dummy.position.set(x, ground(x, z) - .02, z); dummy.rotation.set(range(-.14, .14), range(0, 6.28), range(-.14, .14)); dummy.scale.setScalar(range(.85, 1.35)); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); mesh.setColorAt(i, color.setScalar(range(.82, 1.08)));
    }
    mesh.receiveShadow = true; mesh.name = kind; mesh.layers.set(2); mesh.userData.full = mesh.userData.count = count; scene.add(mesh);
    if (lite) {
      const far = new THREE.InstancedMesh(dab(kind), flowerMaterial, count); far.setColorAt(0, color); far.receiveShadow = true; far.name = `${kind} far away`; far.layers.set(2); far.frustumCulled = mesh.frustumCulled = false; scene.add(far);
      mesh.userData.far = far; mesh.userData.all = { matrix: mesh.instanceMatrix.array.slice(), tint: mesh.instanceColor.array.slice() };
    }
    return mesh;
  });
  /** Hand every flower to its full or its simple shape, whichever its distance asks for. */
  const sortedAt = new THREE.Vector3(1e9, 0, 0);
  function sortFlowers(eye) {
    sortedAt.copy(eye);
    for (const near of flowers) {
      const { far, all: { matrix, tint }, count } = near.userData; near.count = far.count = 0;
      for (let i = 0; i < count; i++) {
        const m = i * 16, to = (matrix[m + 12] - eye.x) ** 2 + (matrix[m + 13] - eye.y) ** 2 + (matrix[m + 14] - eye.z) ** 2 < 169 ? near : far, k = to.count++;
        for (let j = 0; j < 16; j++) to.instanceMatrix.array[k * 16 + j] = matrix[m + j]; for (let j = 0; j < 3; j++) to.instanceColor.array[k * 3 + j] = tint[i * 3 + j];
      }
      for (const mesh of [near, far]) { mesh.visible = mesh.count > 0; mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true; }
    }
  }

  // ── Scanned rocks along the banks, in the shallows and scattered through the meadow ──
  const rocks = rockMaterial(assets), full = table.rocks.map(r => rockGeometry(assets.data.rocks, r)), shapes = lite ? full.map(g => coarse(g, 4)) : full, small = full.map(g => coarse(g, lite ? 2 : 5)), beds = [...shapes, ...small].map(() => []), stones = [], seats = [], summit = new THREE.Vector3(), peak = new THREE.Vector3();
  /** The highest point of a stone just laid, which is where a bird sits on it. */
  const topOf = (shape, matrix) => { const p = shape.attributes.position; summit.set(0, -1e9, 0); for (let i = 0; i < p.count; i++) if (peak.fromBufferAttribute(p, i).applyMatrix4(matrix).y > summit.y) summit.copy(peak); return { x: summit.x, y: summit.y, z: summit.z }; };
  const place = (x, z, s, sink, y = ground(x, z)) => {
    const k = Math.floor(rand() * shapes.length); dummy.position.set(x, y - s * sink, z); dummy.rotation.set(range(-.2, .2), range(0, 6.28), range(-.2, .2)); dummy.scale.set(s * range(.85, 1.25), s * range(.7, 1.05), s * range(.85, 1.25)); dummy.updateMatrix(); if (Math.abs(z - weir.z - .6) < 4.4 && Math.abs(x - riverX(z)) < riverWidth(z) + 2 || [...waterBoxes, sites.hydro].some(b => { const p = toLocal(b, x, z); return Math.abs(p.x) < b.w / 2 + .5 && Math.abs(p.z) < b.d / 2 + .5; })) return; beds[s < .24 ? k + shapes.length : k].push(dummy.matrix.clone()); if (s > .34 && Math.abs(z) < 46 && seats.length < 60) seats.push({ ...topOf(shapes[k], dummy.matrix), inWater: Math.abs(x - riverX(z)) < riverWidth(z) });
  };
  const many = [210, 320, 640][tier];
  for (let i = 0; i < many; i++) {                             // boulders gather in groups at the bends
    const z = range(-140, 60), side = rand() > .5 ? 1 : -1, cluster = Math.sin(z * .37 + side * 2) * .5 + .5, off = range(-.75, .9) + (rand() < .25 ? range(0, 3) : 0), s = (.10 + .38 * rand() ** 2.6) * (.6 + cluster * .9);
    if (Math.abs(z - 9) < 2.6 && off < 1 || side < 0 && Math.abs(z - 29.5) < 4 || side < 0 && Math.abs(z - 39.4) < 2 || side > 0 && Math.abs(z - ghat.z) < ghat.half + 1.1) continue; place(riverX(z) + side * (riverWidth(z) + off), z, s, .32);
  }
  for (let i = 0; i < 34; i++) { const far = range(-62, 40), z = far < -44 ? far + 21 : far, side = i % 2 ? 1 : -1, r = range(.24, .62); if (Math.abs(z - 9) < 3) continue; const x = riverX(z) + side * riverWidth(z) * range(.6, .92); if (side > 0 && Math.abs(z - ghat.z) < ghat.half + 1.4) continue; place(x, z, r, .30, .12); stones.push({ x, z, r }); }
  for (let i = 0; i < 46; i++) { const x = range(-44, 46), z = range(-60, 40); if (Math.abs(x - riverX(z)) < riverWidth(z) + 3 || land.plan.grass(x, z) < .9 || taken(x, z, 1)) continue; place(x, z, range(.18, .62), .36); }
  const rockMeshes = beds.map((list, k) => { const mesh = new THREE.InstancedMesh(shapes[k] ?? small[k - shapes.length], rocks, Math.max(1, list.length)); mesh.count = list.length; list.forEach((m, i) => mesh.setMatrixAt(i, m)); mesh.castShadow = k < shapes.length; mesh.receiveShadow = true; if (k >= shapes.length) mesh.layers.set(2); mesh.name = 'rocks'; mesh.userData.still = list.length > 0; mesh.computeBoundingSphere(); scene.add(mesh); return mesh; });

  const forward = new THREE.Vector3(), gaze = new THREE.Vector3();
  return { near, far, flowers, rocks: rockMeshes, stones, seats, rockMaterial: rocks, shapes,
    setDensity(value) { turf.geometry.instanceCount = Math.floor(turf.userData.full * value); near.geometry.instanceCount = Math.floor(near.userData.full * value); far.geometry.instanceCount = Math.floor(far.userData.full * value); for (const f of flowers) { f.userData.count = Math.floor(f.userData.full * value); if (!lite) f.count = f.userData.count; } sortedAt.x = 1e9; },
    update(camera) {
      // Spend the blades in front of the eye rather than behind it.
      camera.getWorldDirection(forward); forward.y = 0; if (forward.lengthSq() > 1e-4) forward.normalize();
      near.userData.focus.set(camera.position.x + forward.x * 9, camera.position.z + forward.z * 9); const ahead = lite ? 29 : 44; far.userData.focus.set(camera.position.x + forward.x * ahead, camera.position.z + forward.z * ahead);
      turf.userData.focus.set(camera.position.x + forward.x * 4, camera.position.z + forward.z * 4);
      // From high up the frame ends beyond the last near blade: then none of them need drawing.
      const high = camera.position.y - ground(camera.position.x, camera.position.z) - .6, steepest = Math.asin(THREE.MathUtils.clamp(-camera.getWorldDirection(gaze).y, -1, 1)) + THREE.MathUtils.degToRad(camera.fov / 2);
      if (lite && sortedAt.distanceToSquared(camera.position) > 1.4) sortFlowers(camera.position);
      near.visible = camera.position.y < 24 && (!lite || Math.atan2(high, 13.3) < steepest); turf.visible = !lite && camera.position.y < 8;
    } };
}
