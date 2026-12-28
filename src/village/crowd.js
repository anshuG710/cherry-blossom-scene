// The villagers on screen. The simulation says where someone is and what they are doing; this gives them a body that walks
// there, clothes and tools for the job, an umbrella when it rains, and a look or a bow for a visitor who comes close.
import * as THREE from 'three';
import { troupe, joints, jointMatrix } from './troupe.js';
import { POSES, LOADS, SIZE, TRUNK, HEAD, HAND, TOOL, makeSolver } from './rig.js';
import { makeProps, propMaterials } from './props.js';
import { walkHeight, onPier } from '../navigation.js';
import { extend, shared, hashGLSL } from '../shared.js';
import { build } from '../performance.js';
import { clamp, smooth } from './random.js';
import { isChild } from './people.js';
import { blobMesh } from './beasts.js';

const WEAR = { // hair, clothes over the shirt, hat, colour of the outer garment
  yukimori: ['bun', 'apron', 'straw', '#6f8078'], hanamori: ['tail', 'skirt', null, '#5a5d85'], tomimori: ['bun', 'coat', null, '#5b5468'], meiono: ['bob', 'skirt', null, '#4a5268'], sachihara: ['bun', 'apron', null, '#d8d2c2'], genzohara: ['', 'coat', 'cap', '#3f4650'], takumihara: ['', '', 'straw'], kenjimori: ['', '', 'straw'], kojimaeda: ['', '', 'cap', '#b7a26a'],
  daichiono: ['', 'coat', 'towel', '#39482f'], shunkato: ['', '', 'cap', '#2f4c5a'], emikato: ['tail', 'coat', null, '#e4e8e8'], naokato: ['', '', 'cap', '#e2c23c'], ifeokafor: ['bun', 'skirt', 'cap', '#e2c23c'], goronishi: ['', 'apron', 'towel', '#5a4a3a'], kikunishi: ['bun', 'apron', 'towel', '#e6e1d4'], junnishi: ['', 'apron', null, '#4c3a2e'], isamuueda: ['', 'apron', 'cap', '#6a5b45'], norikoueda: ['bob', 'coat', 'cap', '#33566a'],
  masaendo: ['', 'coat', null, '#2c3d63'], chiyoendo: ['bun', 'apron', null, '#c9a79a'], leilahaddad: ['bob', 'skirt', null, '#4a4258'], ayaendo: ['long', 'skirt', null, '#6d4b62'], hirosato: ['', 'apron', null, '#2f4a6a'], rinsato: ['bob', '', null], zolaokafor: ['tail', '', null], amaraokafor: ['bun', 'coat', null, '#eef0ef'], benokafor: ['', 'coat', 'cap', '#22344c'], saburomaeda: ['', '', 'cap', '#5a6a4c'], fuyumaeda: ['bob', 'apron', 'towel', '#7d6a52'], miumaeda: ['tail', 'apron', 'straw', '#8a6a4a'], umemaeda: ['bun', 'coat', null, '#7a5f7a'], tarohayashi: ['', '', 'cap', '#4f6b3a'],
  hariadhikari: ['', 'coat', 'topi', '#ead9b8'], mayaadhikari: ['bun', 'skirt', null, '#8f2f3a'], bishaladhikari: ['', 'coat', 'topi', '#5a4a3a'], sitaadhikari: ['long', 'skirt', null, '#b8453a'], asmiadhikari: ['tail', 'skirt', null, '#d98a2c'],
};
const GLASSES = ['meiono', 'masaendo', 'amaraokafor', 'genzohara', 'renkato', 'hirosato'], SATCHEL = { hanamori: '#b0332e', soramori: '#2c3d5c', rikuono: '#2b2b30', renkato: '#4a4f58', naokato: '#2c5a7a', ayaendo: '#b86a86', zolaokafor: '#7a4a2a', ifeokafor: '#b0332e', kaisato: '#33383f' }, SHOES = ['#d8d2c4', '#4a3a2c', '#2d2f33', '#6b5a45', '#5a3a34'];
const PRODUCE = { greens: '#6f9c45', summer: '#c2452e', soy: '#b9a45c', daikon: '#ece8dc', paddy: '#c9a653', rice: '#efeadb', fruit: '#dd6f22', honey: '#d9962c', egg: '#e6cdb0', milk: '#f4f2ea', fish: '#8f9ba3', dried: '#a5763c', flower: '#e88a14', craft: '#c9a562', goods: '#c9b98c', dung: '#4a3822', compost: '#3b2b1d', leaves: '#7c6a35', scraps: '#6f7a42', dry: '#a9b4ba', wood: '#7d6147', hay: '#c7ab5e', bag: '#cdb98f' };
const HANDS = { hammer: 'hammer', saw: 'saw', cook: 'ladle', hoe: 'hoe', fork: 'fork', scythe: 'sickle', sweep: 'broom', fish: 'rod', hose: 'nozzle', aarti: 'aarti' }, BUSY = new Set(['ring', 'offer', 'pour', 'bless', 'aarti', 'scoop', 'wash', 'clapping', 'singing', 'madal', 'jhyali', 'read', 'hammer', 'saw', 'cook', 'hoe', 'fork', 'scythe', 'sweep', 'fish', 'hose', 'water', 'sow', 'plant', 'hang', 'milk', 'desk', 'pick', 'reach', 'exercise', 'dance', 'play', 'pray', 'floor', 'teach']);

const SACRED = new Set(['aarti', 'pour', 'bless', 'madal', 'jhyali', 'read', 'offer', 'scoop']);
function villagerMaterial(crew) {
  const material = new THREE.MeshStandardMaterial({ roughness: .9, side: THREE.DoubleSide }), L = crew.looks; const five = 'flat varying vec3 vTop,vLegs,vSkin,vHair,vOver,vShoe;flat varying vec4 vMood;flat varying float vSeated;';
  material.userData.bare = true; return extend(material, 'villager', { uBones: crew.uBones, uWet: shared.uWet }, shader => {
    crew.vertex(shader, five, `{vec4 l0=texelFetch(uBones,ivec2(${L},row),0),l1=texelFetch(uBones,ivec2(${L + 1},row),0),l2=texelFetch(uBones,ivec2(${L + 2},row),0),l3=texelFetch(uBones,ivec2(${L + 3},row),0),l4=texelFetch(uBones,ivec2(${L + 4},row),0),l5=texelFetch(uBones,ivec2(${L + 5},row),0);vTop=l0.rgb;vLegs=l1.rgb;vSkin=l2.rgb;vHair=l3.rgb;vOver=l4.rgb;vShoe=l5.rgb;vMood=vec4(l0.a,l1.a,l2.a,l3.a);vSeated=l4.a;}`);
    // A skirt lies over the knees of someone sitting: cloth is drawn a hand's breadth nearer than the legs under it.
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nif(mod(vSeated,2.)>.5&&vPaint.a>.41&&vPaint.a<.455)gl_Position.z-=.11*projectionMatrix[3][2]/(projectionMatrix[2][2]-1.)/gl_Position.w;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest;varying vec4 vPaint;${five}uniform float uWet;${hashGLSL}`)
      .replace('#include <color_fragment>', `
        float kind=vPaint.a*255.,isSkin=step(30.,kind)*step(kind,60.),isKnit=step(70.,kind)*step(kind,100.),isCloth=step(105.,kind)*step(kind,115.),isDenim=step(120.,kind)*step(kind,160.),isHair=step(180.,kind),shoe=step(vRest.y,.2);
        vec3 base=pow(vPaint.rgb,vec3(2.2));float fine=fwidth(vRest.y)+fwidth(vRest.x),weave=mix(.5,sin((vRest.x+vRest.z)*900.)*sin(vRest.y*900.)*.5+.5,smoothstep(.0045,.0012,fine)),crease=vnoise(vRest.xy*vec2(9.,6.)+vRest.z*7.+vMood.w*31.);
        if(isKnit>.5)base=shoe>.5?vShoe*(.8+.3*crease):vTop*(.80+.22*weave)*(.86+.28*crease);
        if(isKnit>.5&&vMood.z>.5&&shoe<.5)base*=mix(1.,.62,step(.5,fract(vRest.y*13.)));
        if(isCloth>.5)base=vOver*(.80+.2*weave)*(.84+.32*crease);if(isDenim>.5)base=vLegs*(.72+.3*weave)*(.80+.4*crease);if(kind<30.)base=vShoe*.45;
        float around=atan(vRest.x,vRest.z+.001),strand=vnoise(vec2(around*46.,vRest.y*9.))*.6+vnoise(vec2(around*120.,vRest.y*16.))*.4;if(isHair>.5)base=vHair*(vMood.y>.5?.8+.3*crease:.5+1.1*strand);
        float wetEye=0.;if(isSkin>.5){vec3 usual=pow(vec3(.82,.65,.565),vec3(2.2));base=vSkin*clamp(base/usual,.55,1.35)*(.95+.09*vnoise(vRest.xy*160.));}
        vec2 mouth=vec2(abs(vRest.x),vRest.y-1.7802);float front=step(.05,vRest.z)*step(1.70,vRest.y)*step(.1,isSkin+isHair);
        if(isSkin>.5){float line=mouth.y-mouth.x*mouth.x*(4.+9.*vMood.x*0.+7.);base*=mix(vec3(1.),vec3(.80,.50,.50),front*.75*smoothstep(1.25,.75,length((mouth-vec2(0.,-.0006))/vec2(.0215,.0090))));base*=1.-.55*front*smoothstep(.0020,.0004,abs(line))*smoothstep(.0245,.0170,mouth.x);}
        // Red powder and a few grains of rice, from the temple.
        if(isSkin>.5&&vSeated>1.5){vec2 q=(vec2(vRest.x,vRest.y-1.8885)+(vnoise(vRest.xy*420.)-.5)*.0035)/vec2(.0072,.0125);float mark=front*step(.05,vRest.z)*smoothstep(1.,.72,length(q));base=mix(base,mix(vec3(.50,.018,.014),vec3(.80,.72,.62),step(.80,vnoise(vRest.xy*700.+3.))),mark*.94);}
        // Open eyes are painted on the lids; a blink closes them for a moment.
        vec2 lid=vec2(abs(vRest.x)-.0338,vRest.y-1.8505);float open=vMood.x,near=front*step(1.832,vRest.y)*step(vRest.y,1.8685)*step(.066,vRest.z);
        if(near>.5&&open>.05){if(isHair>.5&&abs(vRest.x)<.056)base=vSkin*.86;float edge=.0084*open*(1.-pow(abs(lid.x)/.0168,2.2)),inside=smoothstep(-.0006,.0006,edge-abs(lid.y-.0008))*step(abs(lid.x),.0168);vec2 g=vec2(lid.x,lid.y-.0012);float iris=smoothstep(.0071,.0064,length(g)),pupil=smoothstep(.0034,.0028,length(g));vec3 eye=mix(vec3(.72,.70,.67),mix(vec3(.10,.050,.025),vec3(.012),pupil),iris);eye*=mix(.45,1.,smoothstep(.0,.0045,edge-(lid.y-.0008)));eye+=vec3(.7)*smoothstep(.0016,.0008,length(g-vec2(.0022,.0026)));base=mix(base,eye,inside);wetEye=inside;float lashes=smoothstep(.0022,.0008,abs(lid.y-.0008-edge))*step(abs(lid.x),.0180);base=mix(base,vec3(.018,.013,.011),lashes*.85*(1.-inside*.3));}
        diffuseColor.rgb=base*(1.-.35*uWet*(1.-isSkin));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(isSkin>.5?.55:isHair>.5&&vMood.y<.5?.48:mix(.93,.6,uWet),.08,wetEye);')
      .replace('#include <normal_fragment_begin>', 'float faceDirection=gl_FrontFacing?1.:-1.;vec3 normal=normalize(vNormal)*faceDirection;vec3 nonPerturbedNormal=normal;')
      .replace('#include <normal_fragment_maps>', `if(isSkin<.5&&isHair<.5)normal=normalize(normal+(vec3(vnoise(vRest.xy*vec2(26.,17.)+vRest.z*21.),vnoise(vRest.yz*vec2(19.,26.)+4.),.5)-.5)*.42);if(isHair>.5&&vMood.y<.5)normal=normalize(normal+(vec3(strand,vnoise(vec2(around*90.,vRest.y*12.)),.5)-.5)*.7);`)
      .replace('#include <opaque_fragment>', 'if(isSkin>.5)outgoingLight+=diffuseColor.rgb*vec3(.34,.10,.05)*(reflectedLight.indirectDiffuse/max(diffuseColor.rgb,.02))*.35*(1.-wetEye);\n#include <opaque_fragment>');
  });
}

export function makeCrowd(parent, world, tier) {
  const lite = build.lite, crew = troupe(16, world.people.length, 6), root = crew.group; root.name = 'villagers'; parent.add(root); const material = villagerMaterial(crew), REACH = lite ? [0, 12, 70] : [9, 34, 135];
  if (!lite) crew.wear('person', material, { max: 8, as: 'near' }); crew.wear('person-mid', material, { as: 'mid', shadow: !lite }); crew.wear('person-far', material, { as: 'far', shadow: !lite }); for (const name of ['skirt', 'coat', 'apron', 'hair-long', 'hair-bob', 'hair-bun', 'hair-tail']) crew.wear(name, material, { shadow: !lite && !name.startsWith('hair') });
  const props = makeProps(root, 44, !lite), rest = joints('person'), solve = makeSolver(rest), hsl = {}, C = (c, into = new THREE.Color()) => { into.set(c).getHSL(hsl); return into.setHSL(hsl.h, hsl.s * .72, hsl.l); };
  const actors = world.people.map((p, i) => { const size = p.height / 1.985, wear = WEAR[p.id] ?? ['', '', null], luck = ((i * .6180339) % 1), kid = isChild(p); const a = { p, row: i, size, k: 1 / size, luck, age: p.age, stoop: p.age > 74 ? .16 : p.age > 62 ? .05 : 0, phase: luck * 6, pace: 0, x: p.x, y: 0, z: p.z, yaw: p.turn, cur: new Float32Array(SIZE), goal: new Float32Array(SIZE), from: new Float32Array(SIZE), clip: '', mix: 1, blink: luck * 4, greet: 9, met: -200, t: 0, hair: wear[0] && `hair-${wear[0]}`, over: wear[1], hat: wear[2], wide: 1 + (p.build - 1) * .9 - (kid ? .02 : 0), headSize: 1 + clamp((1.62 - p.height) * .42, 0, .24), root: new THREE.Matrix4(), seen: false, near: 99, umbrella: C(['#7c2f35', '#2f4a63', '#3f5a48', '#c9b27a', '#5b4a6b', '#d6d1c2'][i % 6]), satchel: SATCHEL[p.id] && C(SATCHEL[p.id]), hatColor: C(wear[3] ?? '#5a5f52'), lift: [0, 0] };
    crew.look(i, 0, C(p.top), 1); crew.look(i, 1, C(p.legs), p.scarf ? 1 : 0); crew.look(i, 2, new THREE.Color(p.skin), i % 7 === 2 ? 1 : 0); crew.look(i, 3, C(p.scarf ?? p.hair), luck); crew.look(i, 4, C(wear[3] ?? '#6a6257')); crew.look(i, 5, C(SHOES[i % SHOES.length])); return a; });
  const frustum = new THREE.Frustum(), M = new THREE.Matrix4(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), v = new THREE.Vector3(), w = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), ball = new THREE.Sphere(new THREE.Vector3(), 2.6), tint = new THREE.Color(), angle = d => Math.atan2(Math.sin(d), Math.cos(d));
  const placed = (a, x, y, z, ry = 0, size = a.size) => { v.set(x * a.size, y * a.size, z * a.size).applyAxisAngle(up, a.yaw).add(w.set(a.x, a.y, a.z)); return m2.compose(v, q.setFromAxisAngle(up, a.yaw + ry), one.set(size, size, size)); };
  const along = (a, P, size = 1) => { v.set(P[TOOL], P[TOOL + 1], P[TOOL + 2]).applyMatrix4(a.root); w.set(P[TOOL + 3], P[TOOL + 4], P[TOOL + 5]).applyAxisAngle(up, a.yaw).normalize(); m1.makeRotationY(a.yaw); q.setFromUnitVectors(up, w); m2.makeRotationFromQuaternion(q).multiply(m1); return m2.scale(one.setScalar(size)).setPosition(v); };
  const palm = (a, hand, ry = 0, size = 1) => { jointMatrix(crew, a.row, 14 + hand, M); v.set(hand ? .272 : -.272, .835, .055).applyMatrix4(M); return m2.compose(v, q.setFromAxisAngle(up, a.yaw + ry), one.setScalar(size)); };
  const worn = (a, joint) => jointMatrix(crew, a.row, joint, M);
  let clock = 0, shown = 0; const blobs = lite ? blobMesh(world.people.length) : null, flat = new THREE.Matrix4(); if (blobs) root.add(blobs);
  function update(dt, camera, visitor, dark) {
    clock += dt; const { climate, now } = world, wetOut = climate.rain > .7, sunny = climate.rain < .3 && now.hour > 6 && now.hour < 18 && climate.temperature > 12, still = 1 - Math.exp(-dt * 11); M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(M); crew.begin(); props.begin(); shown = 0; if (blobs) blobs.count = 0; let fullLeft = 8;
    propMaterials().glow.emissiveIntensity = dark * 2.6;
    for (const a of actors) {
      const p = a.p; if (p.hidden || p.away) { a.seen = false; a.clip = ''; continue; }
      const gone = Math.hypot(p.x - a.x, p.z - a.z); if (gone > 4 || !a.seen) { a.x = p.x; a.z = p.z; a.yaw = p.turn; a.y = walkHeight(p.x, p.z); a.seen = true; } const ox = a.x, oz = a.z; a.x += (p.x - a.x) * still; a.z += (p.z - a.z) * still; const went = Math.hypot(a.x - ox, a.z - oz); a.speed = went / Math.max(dt, .001);
      const far = Math.hypot(a.x - camera.position.x, a.y + 1 - camera.position.y, a.z - camera.position.z); a.near = far; const pace = clamp(a.speed / (.8 * a.size)); a.pace += (pace - a.pace) * (1 - Math.exp(-dt * 9)); a.phase += Math.min(went * 4.36 / a.size, dt * 15);
      ball.center.set(a.x, a.y + .9, a.z); if (far > REACH[2] || !frustum.intersectsSphere(ball)) { a.clip = ''; continue; }
      if (blobs && far < 40) { const s = a.size * (p.pose === 'sit' ? .62 : .5); blobs.setMatrixAt(blobs.count++, flat.makeScale(s, 1, s).setPosition(a.x, a.y + .025, a.z)); }
      // Which way to face: where they are going, whoever they are talking to, or a visitor who has just walked up.
      let turn = p.turn, meet = false; const friend = p.talk && world.people.find(o => o.id === p.talk), idle = !p.moving && !BUSY.has(p.pose), dv = visitor ? Math.hypot(visitor.x - a.x, visitor.z - a.z) : 99; if (friend && !p.moving && p.pose === 'stand') turn = Math.atan2(friend.x - a.x, friend.z - a.z);
      if (dv < 2.9 && clock - a.met > 75 && !p.moving && !['hose', 'fish'].includes(p.pose)) { a.met = clock; a.greet = 0; api.onGreet?.(p); } if (dv > 9) a.met = Math.min(a.met, clock - 60); a.greet += dt / 2.4; meet = a.greet < 1 && idle && p.pose === 'stand'; if (meet && dv < 5) turn = Math.atan2(visitor.x - a.x, visitor.z - a.z); a.yaw += angle(turn - a.yaw) * (1 - Math.exp(-dt * 7));
      const ground = walkHeight(a.x, a.z); a.y += (ground - a.y) * (1 - Math.exp(-dt * 14)); a.root.makeRotationY(a.yaw).scale(one.setScalar(a.size)).setPosition(a.x, a.y, a.z); a.t = clock;
      // What the body is doing.
      const sits = p.pose === 'sit' || p.pose === 'fish'; a.sits = p.pose === 'fish' && onPier(p.x, p.z); a.eats = p.plan?.kind === 'eat'; const clip = p.wheels ? 'wheels' : p.moving || a.pace > .35 ? 'gait' : meet ? 'greet' : p.health < .45 ? 'hurt' : friend && p.pose === 'stand' ? 'talk' : friend && sits && p.pose === 'sit' ? 'talksit' : POSES[p.pose] ? p.pose : 'stand';
      if (clip !== a.clip) { a.from.set(a.cur); a.mix = a.clip ? 0 : 1; a.clip = clip; } const G = a.goal; G.fill(0); if (clip === 'gait') POSES.gait(G, a, clamp((a.speed / a.size - 2.1) / 1.4)); else POSES[clip](G, clock, a);
      const outside = !p.inside, busy = BUSY.has(clip), load = p.carry && (p.moving || !busy) ? p.carry.kind : null, brolly = wetOut && outside && !busy && load !== 'cart' && load !== 'crate' && load !== 'logs' && !p.wheels, torch = dark > .5 && outside && p.moving && !load && !brolly && !p.wheels, stick2 = p.cane && !busy && !load && !brolly && !sits && clip !== 'greet';
      if (load && LOADS[load] && !p.wheels) LOADS[load](G, a); if (brolly) LOADS.umbrella(G, a); else if (torch) LOADS.lantern(G, a); else if (stick2 && clip !== 'talksit') LOADS.cane(G, a);
      if (dv < 4.5 && idle && clip !== 'greet') { const see = angle(Math.atan2(visitor.x - a.x, visitor.z - a.z) - a.yaw); if (Math.abs(see) < 1.35) G[HEAD + 1] = see * .8 * smooth(4.5, 3.2, dv) + G[HEAD + 1] * (1 - smooth(4.5, 3.2, dv)); }
      a.mix = Math.min(1, a.mix + dt / .42); const k = a.mix * a.mix * (3 - 2 * a.mix), P = a.cur; for (let i = 0; i < SIZE; i++) P[i] = a.from[i] + (G[i] - a.from[i]) * k;
      // Feet find their own ground on slopes and steps.
      let lift = null; if (far < 18 && outside && !sits && !p.wheels) { lift = a.lift; const c = Math.cos(a.yaw), s = Math.sin(a.yaw); for (let i = 0; i < 2; i++) { const fx = P[12 + i * 5] * a.size, fz = P[14 + i * 5] * a.size, y = walkHeight(a.x + fx * c + fz * s, a.z - fx * s + fz * c); lift[i] += (clamp((y - a.y) / a.size, -.22, .22) - lift[i]) * (1 - Math.exp(-dt * 18)); } P[1] += Math.min(lift[0], lift[1]) * .8; }
      solve(crew, a.row, a.root, P, { wide: a.wide, headSize: a.headSize, breath: Math.sin(clock * 1.5 + a.luck * 6) * .010, lift });
      crew.data[(a.row * crew.width + crew.looks + 4) * 4 + 3] = (sits || clip === 'desk' || p.wheels ? 1 : 0) + (p.tika !== undefined && world.t - p.tika < 600 && world.t >= p.tika ? 2 : 0); a.blink -= dt; if (a.blink < -.13) a.blink = 1.5 + ((clock * 7.3 + a.luck * 11) % 4.2); crew.data[(a.row * crew.width + crew.looks) * 4 + 3] = a.blink < 0 ? 0 : p.pose === 'pray' ? .1 : p.age > 70 ? .72 : 1;
      const full = !lite && far < REACH[0] && fullLeft > 0; if (full) fullLeft--; crew.show(full ? 'near' : far < REACH[1] ? 'mid' : 'far', a.row); shown++; if (far < (lite ? 26 : 60)) { if (a.over) crew.show(a.over, a.row); if (a.hair) crew.show(a.hair, a.row); }
      if (far > (lite ? 32 : 80)) continue;
      // Hats, tools and burdens.
      const hat = p.plan?.kind === 'alarm' ? 'helmet' : a.hat === 'straw' ? (outside && sunny ? 'straw' : null) : a.hat === 'cap' ? (outside ? 'cap' : null) : a.hat; if (hat) props.put(hat, worn(a, 3), hat === 'cap' ? a.hatColor : undefined); if (far < 14 && GLASSES.includes(p.id)) props.put('glasses', worn(a, 3)); if (a.satchel && outside && ['learn', 'school', 'study'].includes(p.plan?.kind) && p.moving) props.put('satchel', worn(a, 1), a.satchel);
      if (p.wheels) props.put('wheelchair', placed(a, 0, 0, 0, 0, 1)); const tool = !p.moving && HANDS[clip]; if (tool) { const held = along(a, P); props.put(tool, held); if (tool === 'rod') { (a.tip ??= new THREE.Vector3()).set(0, 2.88, 0).applyMatrix4(held); props.put('basket', placed(a, .50, .19, .02, .4, 1)); } } else if (brolly) props.put('umbrella', along(a, P, isChild(p) ? .82 : 1), a.umbrella); else if (stick2) props.put('cane', along(a, P, Math.min(1, a.size * 1.12)));
      if (torch) props.put('lantern', palm(a, 0)); if (clip === 'water') props.put('can', palm(a, 0, -Math.PI / 2)); if (clip === 'milk') { props.put('pail', placed(a, 0, .34, .52, 0, 1)); props.put('stool', placed(a, 0, 0, -.12, 0, 1)); } if (clip === 'pick' || clip === 'sow' || clip === 'plant') props.put('basket', placed(a, .42, .20, .25, .4, 1)); if (clip === 'hang' && P[HAND[0] + 1] > .7) { v.set((P[HAND[0]] + P[HAND[1]]) / 2, P[HAND[0] + 1] - .04, P[HAND[0] + 2] + .06); props.put('sheet', placed(a, v.x, v.y, v.z, 0, .8), tint.set(a.luck > .5 ? '#dfe3e4' : '#9db0c4')); } if (clip === 'teach') props.put('book', placed(a, .06, 1.10, .36, 0, 1)); if (clip === 'floor' && a.eats) props.put('cup', palm(a, 0));
      if (SACRED.has(clip)) {
        if (clip === 'aarti') { const f = a.fire = a.fire?.length === 5 ? a.fire : Array.from({ length: 5 }, () => new THREE.Vector3()); along(a, P); f.forEach((q, i) => q.set(Math.sin(i * 1.2566) * .06, .142, Math.cos(i * 1.2566) * .06).applyMatrix4(m2)); a.lit = clock; props.put('handbell', palm(a, 1)); }
        else if (clip === 'pour') props.put('lota', palm(a, 0)); else if (clip === 'bless') props.put('thali', placed(a, .10, 1.09, .40, 0, .9)); else if (clip === 'madal') props.put('madal', placed(a, 0, .50, .27, 0, 1)); else if (clip === 'read') props.put('book', placed(a, 0, .50, .34, 0, 1.05));
        else if (clip === 'jhyali') for (const s of [0, 1]) { palm(a, s); m2.multiply(m1.makeRotationZ(s ? -Math.PI / 2 : Math.PI / 2)); props.put('cymbal', m2); }
        else if (clip === 'offer') { a.fire = a.fire?.length === 1 ? a.fire : [new THREE.Vector3()]; a.fire[0].setFromMatrixPosition(palm(a, 0)).y += .03; a.lit = clock; }
        else if (clip === 'scoop' && p.plan?.label !== 'waking the temple') { a.fire = a.fire?.length === 1 ? a.fire : [new THREE.Vector3()]; const h = placed(a, 0, P[HAND[0] + 1] + .02, P[HAND[0] + 2] + .04, 0, 1); a.fire[0].setFromMatrixPosition(h).y += .045; a.lit = clock; props.put('leaflamp', h); } else if (clip === 'scoop') props.put('gagri', placed(a, 0, P[HAND[0] + 1] + .12, P[HAND[0] + 2] + .12, 0, 1));
      }
      if (load === 'crate') { props.put('crate', placed(a, 0, .93, .42, 0, 1)); props.put('heap', placed(a, 0, .93, .42, 0, 1), tint.set(PRODUCE[p.carry.good] ?? '#b59a6a')); } else if (load === 'cart') { props.put('cart', placed(a, 0, 0, .30, 0, 1)); props.put('load', placed(a, 0, 0, .30, 0, 1), tint.set(PRODUCE[p.carry.good] ?? '#8a7a50')); } else if (load === 'logs') props.put('logs', placed(a, -.21, 1.70, .02, 0, 1)); else if (load === 'thali') props.put('thali', placed(a, 0, 1.10, .37, 0, 1)); else if (load === 'gagri') props.put('gagri', placed(a, -.31, .98, .10, 0, 1)); else if (load === 'basket' || load === 'bag' || load === 'churn') props.put(load, palm(a, 0, load === 'bag' ? Math.PI / 2 : 0));
    }
    crew.end(); props.end(); if (blobs) blobs.instanceMatrix.needsUpdate = true;
  }
  const ray = new THREE.Vector3(), hitSphere = new THREE.Sphere(), out = new THREE.Vector3();
  const api = { root, update, actors, onGreet: null, get clock() { return clock; }, get shown() { return shown; }, mirror(on) { root.visible = !on; }, of: id => actors.find(a => a.p.id === id),
    /** Would this step of the visitor's push into somebody? Stepping back from them is always possible. */
    inTheWay: (from, to) => actors.some(a => { if (!a.seen || a.p.hidden || a.p.away) return false; const d = Math.hypot(a.x - to.x, a.z - to.z); return d < .46 && d < Math.hypot(a.x - from.x, a.z - from.z); }),
    /** The villager under a ray, if one is nearer than `limit`. */
    pick(raycaster, limit = 90) { let best = null, near = limit; for (const a of actors) { if (!a.seen || a.p.hidden || a.p.away) continue; const tall = a.size * 1.95; for (const f of [.25, .55, .85]) { hitSphere.set(ray.set(a.x, a.y + tall * f, a.z), Math.max(.30, a.near * .012)); if (raycaster.ray.intersectSphere(hitSphere, out)) { const d = out.distanceTo(raycaster.ray.origin); if (d < near) { near = d; best = a; } } } } return best; } };
  return api;
}
