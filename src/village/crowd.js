// The villagers on screen. The simulation says where someone is, what they are doing and what they are saying; this gives them a body
// that walks there (actor.js), clothes and tools for the job, an umbrella when it rains, a face that talks (faces.js, banter.js), and a
// look or a bow for a visitor who comes close.
import { bellAt } from '../bellhill.js';
import * as THREE from 'three';
import { troupe, joints, jointMatrix } from './troupe.js';
import { makeSolver } from './rig.js';
import { BONES, J } from './skeleton.js';
import { LOADS, useRig } from './poses.js';
import { BUSY, makeActor, place, travel, pose, plant, spread } from './actor.js';
import { makeBanter } from './banter.js';
import { express } from './faces.js';
import { feel, breath, fidget, converse, heading, nods, gaze, interest } from './manners.js';
import { makeAnglers, newRod, think, layDown } from './angler.js';
import { carried } from './rites.js';
import { makeBathers, soaked } from './bathers.js';
import { waterAt } from '../landscape.js';
import { onBath, ghatHeight } from './plan.js';
import { probe } from './seats.js';
import { places } from './spots.js';
import { makeProps, propMaterials } from './props.js';
import { makeStage } from './things.js';
import { extend, shared, hashGLSL, sunlit } from '../shared.js';
import { headsReady, lendHeads, headFor, headMaterial, hairMaterial, fabrics } from './heads.js';
import { build } from '../performance.js';
import { MOULD, MOUTH, EYES } from '../face.js';
import { clamp, smooth } from './random.js';
import { isChild } from './people.js';
import { blobMesh } from './beasts.js';
import { change, clothFor, reaching, setPair, setClothes, standAt, foldAt } from './changing.js';
import { pairsOn, clothesOn } from './wardrobe.js';
import { bathed, slimmer } from './bathcloth.js';

const WEAR = { // hair, clothes over the shirt, hat, colour of the outer garment
  yukimori: ['bun', 'apron', 'straw', '#6f8078'], hanamori: ['tail', 'skirt', null, '#5a5d85'], tomimori: ['bun', 'coat', null, '#5b5468'], meiono: ['bob', 'skirt', null, '#4a5268'], sachihara: ['bun', 'apron', null, '#d8d2c2'], genzohara: ['', 'coat', 'cap', '#3f4650'], takumihara: ['', '', 'straw'], kenjimori: ['', '', 'straw'], kojimaeda: ['', '', 'cap', '#b7a26a'],
  daichiono: ['', 'coat', 'towel', '#39482f'], shunkato: ['', '', 'cap', '#2f4c5a'], emikato: ['tail', 'coat', null, '#e4e8e8'], naokato: ['', '', 'cap', '#e2c23c'], ifeokafor: ['bun', 'skirt', 'cap', '#e2c23c'], goronishi: ['', 'apron', 'towel', '#5a4a3a'], kikunishi: ['bun', 'apron', 'towel', '#e6e1d4'], junnishi: ['', 'apron', null, '#4c3a2e'], isamuueda: ['', 'apron', 'cap', '#6a5b45'], norikoueda: ['bob', 'coat', 'cap', '#33566a'],
  masaendo: ['', 'coat', null, '#2c3d63'], chiyoendo: ['bun', 'apron', null, '#c9a79a'], leilahaddad: ['bob', 'skirt', null, '#4a4258'], ayaendo: ['long', 'skirt', null, '#6d4b62'], hirosato: ['', 'apron', null, '#2f4a6a'], rinsato: ['bob', '', null], zolaokafor: ['tail', '', null], amaraokafor: ['bun', 'coat', null, '#eef0ef'], benokafor: ['', 'coat', 'cap', '#22344c'], saburomaeda: ['', '', 'cap', '#5a6a4c'], fuyumaeda: ['bob', 'apron', 'towel', '#7d6a52'], miumaeda: ['tail', 'apron', 'straw', '#8a6a4a'], umemaeda: ['bun', 'coat', null, '#7a5f7a'], tarohayashi: ['', '', 'cap', '#4f6b3a'], seijitokita: ['', 'coat', 'towel', '#27364f'], nagitokita: ['tail', 'coat', null, '#33305a'],
  hariadhikari: ['', 'coat', 'topi', '#ead9b8'], mayaadhikari: ['bun', 'skirt', null, '#8f2f3a'], bishaladhikari: ['', 'coat', 'topi', '#5a4a3a'], sitaadhikari: ['long', 'skirt', null, '#b8453a'], asmiadhikari: ['tail', 'skirt', null, '#d98a2c'],
};
const GLASSES = ['meiono', 'masaendo', 'amaraokafor', 'genzohara', 'renkato', 'hirosato'], SATCHEL = { hanamori: '#b0332e', soramori: '#2c3d5c', rikuono: '#2b2b30', renkato: '#4a4f58', naokato: '#2c5a7a', ayaendo: '#b86a86', zolaokafor: '#7a4a2a', ifeokafor: '#b0332e', kaisato: '#33383f' }, SHOES = ['#d8d2c4', '#4a3a2c', '#2d2f33', '#6b5a45', '#5a3a34'];
const PRODUCE = { greens: '#6f9c45', summer: '#c2452e', soy: '#b9a45c', daikon: '#ece8dc', paddy: '#c9a653', rice: '#efeadb', fruit: '#dd6f22', honey: '#d9962c', egg: '#e6cdb0', milk: '#f4f2ea', fish: '#8f9ba3', dried: '#a5763c', flower: '#e88a14', craft: '#c9a562', goods: '#c9b98c', dung: '#4a3822', compost: '#3b2b1d', leaves: '#7c6a35', scraps: '#6f7a42', dry: '#a9b4ba', wood: '#7d6147', hay: '#c7ab5e', bag: '#cdb98f' };

// What is worn under a coat or a skirt lies close to the body, or it would come through at every step.
const TUCK = L => `{float cover=texelFetch(uBones,ivec2(${L + 5},row),0).a,sort=paint.a*255.;if(cover>.5){float denim=step(118.,sort)*step(sort,160.),knit=step(70.,sort)*step(sort,100.)*step(abs(position.x),.23);formed-=normal*(cover<1.5?denim*.038*smoothstep(.84,.95,position.y)+knit*.014*smoothstep(.92,1.,position.y)*smoothstep(1.42,1.36,position.y):denim*.034*smoothstep(.41,.62,position.y)+knit*.016*smoothstep(.2,.9,position.y)*smoothstep(1.12,1.07,position.y));}}`;
// Changing for the river (changing.js): the cloth unrolls downwards over whatever is worn, which lies close under it, and where the clothes are off there is the slimmer line of a leg or an arm.
const UNROLL = L => `{vec4 on=texelFetch(uBones,ivec2(${L + 9},row),0);float sort=paint.a*255.;vArm=dot(weight4,step(vec4(9.5),joint4)*step(joint4,vec4(15.5)));if(on.y>.5){float kind=floor(on.y+.01),wound=(on.y-kind)/.9;if(sort>104.&&sort<116.){float top=kind<1.5?1.10:1.40;formed.xz*=1.-.115*on.z*smoothstep(top-.14,top-.01,position.y);formed.y=max(formed.y,mix(top,.40,wound));}
  float denim=step(118.,sort)*step(sort,160.),knit=step(70.,sort)*step(sort,100.)*step(.2,position.y),trunk=1.-step(.3,vArm);formed-=normal*(denim*(.018*wound*smoothstep(.42,.6,position.y)+.022*on.z*smoothstep(1.0,.5,position.y))+knit*(.013*wound*trunk+.010*on.z));if(knit>.5)formed=slimmer(formed,position,vArm,on.z,1.);}
  if(on.x>.5&&position.y<.2){if(sort<30.)formed.xz-=normal.xz*.016;else if(sort>69.&&sort<101.)formed-=normal*.006;}}`;
function villagerMaterial(crew) {
  const material = new THREE.MeshStandardMaterial({ roughness: .9, side: THREE.DoubleSide }), L = crew.looks; const five = '\n#define vTop vTop4.rgb\n#define vOver vOver4.rgb\n#define vShoe vShoe4.rgb\nvarying float vArm;varying vec3 vRestN;flat varying vec3 vLegs,vSkin,vHair;flat varying vec4 vTop4,vOver4,vShoe4;flat varying vec4 vMood;flat varying vec4 vSeated;flat varying vec4 vLips,vGaze;';
  material.userData.bare = true; const weave = fabrics(), W = weave ? 1 : 0; return extend(material, `villager${W}`, { uBones: crew.uBones, uWet: shared.uWet, ...(weave ? { uKnit: { value: weave.knit }, uLinen: { value: weave.linen }, uDenim: { value: weave.denim } } : {}) }, shader => {
    crew.vertex(shader, five + slimmer, `{vec4 l0=texelFetch(uBones,ivec2(${L},row),0),l1=texelFetch(uBones,ivec2(${L + 1},row),0),l2=texelFetch(uBones,ivec2(${L + 2},row),0),l3=texelFetch(uBones,ivec2(${L + 3},row),0),l4=texelFetch(uBones,ivec2(${L + 4},row),0),l5=texelFetch(uBones,ivec2(${L + 5},row),0),l9=texelFetch(uBones,ivec2(${L + 9},row),0);vTop4=vec4(l0.rgb,l9.y);vLegs=l1.rgb;vSkin=l2.rgb;vHair=l3.rgb;vOver4=vec4(l4.rgb,l9.z);vShoe4=vec4(l5.rgb,l9.x);vMood=vec4(l0.a,l1.a,l2.a,l3.a);vSeated=vec4(l4.a,texelFetch(uBones,ivec2(${L + 8},row),0).xyz);vLips=texelFetch(uBones,ivec2(${L + 6},row),0);vGaze=texelFetch(uBones,ivec2(${L + 7},row),0);vRestN=normal;}`, MOULD + TUCK(L) + UNROLL(L) + `{float sort=paint.a*255.;if(texelFetch(uBones,ivec2(${L + 9},row),0).w>.5&&sort>30.&&(sort<60.||sort>180.)&&position.y>1.56&&abs(position.x)<.14)formed=vec3(0.,1.665,-.02);}`);
    // A skirt lies over the knees of someone sitting: cloth is drawn a hand's breadth nearer than the legs under it.
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nif(vSeated.x>.5&&vPaint.a>.41&&vPaint.a<.455)gl_Position.z-=.11*projectionMatrix[3][2]/(projectionMatrix[2][2]-1.)/gl_Position.w;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest;varying vec4 vPaint;${five}uniform float uWet;${W ? 'uniform sampler2D uKnit,uLinen,uDenim;' : ''}${hashGLSL}${bathed}`)
      .replace('#include <color_fragment>', `
        float kind=vPaint.a*255.,soak=max(uWet,vSeated.w),isSkin=step(30.,kind)*step(kind,60.),isKnit=step(70.,kind)*step(kind,100.),isCloth=step(105.,kind)*step(kind,115.),isDenim=step(120.,kind)*step(kind,160.),isHair=step(180.,kind),shoe=step(vRest.y,.2);
        vec3 base=pow(vPaint.rgb,vec3(2.2));float fine=fwidth(vRest.y)+fwidth(vRest.x),weave=mix(.5,sin((vRest.x+vRest.z)*900.)*sin(vRest.y*900.)*.5+.5,smoothstep(.0045,.0012,fine)),crease=vnoise(vRest.xy*vec2(9.,6.)+vRest.z*7.+vMood.w*31.),tone=vPaint.r;
        // Bare feet, and in the river a cloth painted on wherever the clothes are off that the sewn one covers.
        const vec3 usual=vec3(.6466,.3876,.2847);float bathing=step(.5,vTop4.a),off=bathing*(isKnit+isDenim)*(1.-shoe*isKnit)*step(1.76-1.78*vOver4.a,vRest.y),foot=step(.5,vShoe4.a)*shoe*max(isKnit,1.-step(30.,kind));
        if(off>.5){if(bathed(floor(vTop4.a+.01),vRest,vArm)>.5){isCloth=1.;tone=woven(floor(vTop4.a+.01),vRest);}else{isSkin=1.;base=usual;}isKnit=isDenim=0.;}
        if(foot>.5){isSkin=1.;isKnit=0.;kind=40.;float toe=abs(fract((abs(vRest.x)-.066)/.0205)-.5);base=usual*(1.-.38*smoothstep(.40,.48,toe)*step(.158,vRest.z)*step(.028,vRest.y));}
        // Cloth falls in folds: across the trunk and the legs, round the sleeves. They are shaded here and stand out of the surface below.
        float bend=exp(-pow((vRest.y-1.07)/.10,2.))+exp(-pow((vRest.y-.60)/.09,2.))+exp(-pow((vRest.y-.22)/.10,2.))+step(.3,vArm)*(exp(-pow((vRest.y-1.22)/.09,2.))+.7*exp(-pow((vRest.y-.98)/.05,2.)))+.8*exp(-pow((vRest.y-1.44)/.07,2.))*smoothstep(.10,.18,abs(vRest.x)),fall=.25+.85*clamp(bend,0.,1.);
        vec2 lie=vec2(vRest.x*4.5+vRest.z*3.+vMood.w*17.,vRest.y*13.+2.2*vnoise(vec2(vRest.x*7.+vMood.w*5.,vRest.z*7.+vRest.y*2.)));float close=smoothstep(.03,.006,fine),drape=vnoise(lie)*.62+vnoise(lie*vec2(2.1,2.4)+vMood.w*9.)*.38,relief=0.;
        vec2 fuv=abs(vRestN.x)>.72?vRest.zy:vRest.xy,fgx=dFdx(fuv),fgy=dFdy(fuv);vec4 fab=vec4(.5,.5,.5,.9);
        if(isKnit>.5)base=shoe>.5?vShoe*(.8+.3*crease):vTop*(.80+.22*weave)*(.86+.28*crease);
        if(isKnit>.5&&vMood.z>.5&&shoe<.5)base*=mix(1.,.66,smoothstep(.44,.56,abs(fract(vRest.y*13.+(drape-.5)*.10)-.5)*2.));
        if(isCloth>.5)base=vOver*(.80+.2*weave)*(.84+.32*crease)*mix(.42,1.,tone);if(isDenim>.5)base=vLegs*(.72+.3*weave)*(.80+.4*crease);if(kind<30.)base=vShoe*.45;
        if(isKnit+isCloth+isDenim>.5&&shoe<.5){${W ? 'float rep=isDenim>.5?.62:isKnit>.5?.19:.23;fab=isDenim>.5?textureGrad(uDenim,fuv/rep,fgx/rep,fgy/rep):isKnit>.5?textureGrad(uKnit,fuv/rep,fgx/rep,fgy/rep):textureGrad(uLinen,fuv/rep,fgx/rep,fgy/rep);base*=mix(1.,(isDenim>.5?.62:.80)+(isDenim>.5?.76:.40)*fab.b,smoothstep(.05,.008,fine));' : ''}float deep=mix(1.,1.-.30*fall*(1.-drape),close);base*=deep;relief=drape*fall*(isDenim>.5?.0055:.0075)*close;}
        float around=atan(vRest.x,vRest.z+.001),strand=vnoise(vec2(around*46.,vRest.y*9.))*.6+vnoise(vec2(around*120.,vRest.y*16.))*.4;if(isHair>.5)base=vHair*(vMood.y>.5?.8+.3*crease:.5+1.1*strand);
        float wetEye=0.;if(isSkin>.5){base=vSkin*clamp(base/usual,.55,1.35)*(.95+.09*vnoise(vRest.xy*160.));}
        vec2 mouth=vec2(abs(vRest.x),vRest.y-1.7802);float front=step(.05,vRest.z)*step(1.70,vRest.y)*step(.1,isSkin+isHair);
        // Blood under thin skin: cheeks, the tip of the nose and the ears are a little redder than the rest.
        if(isSkin>.5){float rosy=front*smoothstep(.036,.008,length(vec2(abs(vRest.x)-.043,(vRest.y-1.806)*1.2)))+.8*step(1.70,vRest.y)*smoothstep(.066,.078,abs(vRest.x))*step(vRest.y,1.86);base*=mix(vec3(1.),vec3(1.10,.84,.80),min(1.,rosy)*.55);}
        ${MOUTH}
        // Tika: rice in red paste on the forehead, from the plate at the temple.
        if(vSeated.z>.5&&isSkin>.5){vec2 q=(vec2(vRest.x,vRest.y-1.8885)+(vnoise(vRest.xy*420.)-.5)*.0035)/vec2(.0072,.0125);base=mix(base,mix(vec3(.50,.018,.014),vec3(.80,.72,.62),step(.80,vnoise(vRest.xy*700.+3.))),front*smoothstep(1.,.72,length(q))*.94);}
        ${EYES}
        diffuseColor.rgb=base*(1.-.35*uWet*(1.-isSkin))*(1.-vSeated.w*(isSkin>.5?.07:.34));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(isSkin>.5?mix(.46+.16*vnoise(vRest.xy*90.+vRest.z*70.),.26,vSeated.w):isHair>.5&&vMood.y<.5?mix(.48,.24,vSeated.w):mix(mix(.93,clamp(fab.a*1.3,.55,1.),step(.5,isKnit+isCloth+isDenim)),.6-.16*vSeated.w,soak),.08,wetEye);')
      .replace('#include <normal_fragment_begin>', 'float faceDirection=gl_FrontFacing?1.:-1.;vec3 normal=normalize(vNormal)*faceDirection;vec3 nonPerturbedNormal=normal;')
      .replace('#include <normal_fragment_maps>', `if(isSkin<.5&&isHair<.5){vec3 dp1=dFdx(vViewPosition),dp2=dFdy(vViewPosition),r1=cross(dp2,normal),r2=cross(normal,dp1);float det=dot(dp1,r1);normal=normalize(abs(det)*normal-sign(det)*(dFdx(relief)*r1+dFdy(relief)*r2));${W ? 'vec3 tq=-r1*fgx.x-r2*fgy.x,bq=-r1*fgx.y-r2*fgy.y;float big=max(dot(tq,tq),dot(bq,bq)),unit=big==0.?0.:inversesqrt(big);vec2 thread=(fab.xy*2.-1.)*1.5*smoothstep(.05,.008,fine);normal=normalize(tq*(thread.x*unit)+bq*(thread.y*unit)+normal*sqrt(max(.2,1.-dot(thread,thread))));' : ''}}if(isHair>.5&&vMood.y<.5)normal=normalize(normal+(vec3(strand,vnoise(vec2(around*90.,vRest.y*12.)),.5)-.5)*.7);`)
      .replace('#include <opaque_fragment>', 'if(isSkin>.5)outgoingLight+=diffuseColor.rgb*vec3(.34,.10,.05)*(reflectedLight.indirectDiffuse/max(diffuseColor.rgb,.02))*.35*(1.-wetEye);\n' + sunlit('if(isSkin>.5){float turn=dot(normal,directionalLights[0].direction);outgoingLight+=diffuseColor.rgb*directionalLights[0].color*vec3(.50,.13,.06)*smoothstep(-.42,.06,turn)*smoothstep(.55,.0,turn)*.17*lit*(1.-wetEye);}') + '#include <opaque_fragment>');
  });
}

/** Clothes for the weather and the hour, tools for the job. */
export function makeCrowd(parent, world, tier) {
  const lite = build.lite, crew = troupe(BONES, world.people.length, 10), root = crew.group; root.name = 'villagers'; parent.add(root); const material = villagerMaterial(crew), REACH = lite ? [0, 12, 70] : [9, 34, 135];
  if (!lite) crew.wear('person', material, { max: 8, as: 'near' }); crew.wear('person-mid', material, { as: 'mid', shadow: !lite }); crew.wear('person-far', material, { as: 'far', shadow: !lite }); for (const name of ['skirt', 'coat', 'apron', 'dhoti', 'wrap', 'hair-long', 'hair-bob', 'hair-bun', 'hair-tail']) crew.wear(name, material, { shadow: !lite && !name.startsWith('hair') });
  // Photographed heads and hair in strands, for whoever is close enough to be looked in the face (heads.js).
  const real = !lite && headsReady() ? lendHeads() : null, FACE_REACH = 24; if (real) { const skin = headMaterial(crew), strands = hairMaterial(crew); for (const name of real.heads) crew.wear(name, skin, { max: 16 }); for (const name of real.hair) crew.wear(name, strands, { max: 16 }); }
  const props = makeProps(root, world.people.length, !lite), solve = makeSolver(joints('person')), stage = makeStage(props, crew), anglers = makeAnglers(root, world, lite ? 3 : 6), bathers = makeBathers(root, anglers.on), crown = new THREE.Vector3(), FACE = new THREE.Vector3(...joints('person')[3]).add(new THREE.Vector3(0, .09, 0)), hsl = {}, C = (c, into = new THREE.Color()) => { into.set(c).getHSL(hsl); return into.setHSL(hsl.h, hsl.s * .72, hsl.l); }; useRig(solve);
  const actors = world.people.map((p, i) => { const wear = WEAR[p.id] ?? ['', '', null], kid = isChild(p), a = makeActor(p, i, kid); Object.assign(a, { blink: a.luck * 4, hair: wear[0] && `hair-${wear[0]}`, over: wear[1], hat: wear[2], wide: 1 + (p.build - 1) * .9 - (kid ? .02 : 0), headSize: 1 + clamp((1.62 - p.height) * .42, 0, .24), root: new THREE.Matrix4(), near: 99, drawn: false, umbrella: C(['#7c2f35', '#2f4a63', '#3f5a48', '#c9b27a', '#5b4a6b', '#d6d1c2'][i % 6]), satchel: SATCHEL[p.id] && C(SATCHEL[p.id]), hatColor: C(wear[3] ?? '#5a5f52'), rod: newRod(), cloth: clothFor(p, i), shoe: C(SHOES[i % SHOES.length]), own: { legs: C(p.legs), top: C(p.top), over: wear[1] ? C(wear[3] ?? '#6a6257') : null, shoes: C(SHOES[i % SHOES.length]) }, cover: { coat: 1, skirt: 2 }[wear[1]] ?? 0, outer: C(wear[3] ?? '#6a6257'), dye: null, lips: new Float32Array(9), stamp: 0 });
    Object.assign(a, headFor(p, wear, i)); crew.look(i, 0, C(p.top), 1); crew.look(i, 1, C(p.legs), p.scarf ? 1 : 0); crew.look(i, 2, new THREE.Color(p.skin), i % 7 === 2 ? 1 : 0); crew.look(i, 3, C(p.scarf ?? p.hair), a.luck); crew.look(i, 4, C(wear[3] ?? '#6a6257')); crew.look(i, 5, C(SHOES[i % SHOES.length]), { coat: 1, skirt: 2 }[wear[1]] ?? 0); return a; }), byId = new Map(actors.map(a => [a.p.id, a])), of = id => byId.get(id), banter = makeBanter(world, of);
  const frustum = new THREE.Frustum(), M = new THREE.Matrix4(), one = new THREE.Vector3(), ball = new THREE.Sphere(new THREE.Vector3(), 2.6), tint = new THREE.Color(), worn = (a, joint) => jointMatrix(crew, a.row, joint, M), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), v = new THREE.Vector3(); let clock = 0, shown = 0, touch = null; const sky = {}, present = [], spare = () => new THREE.Vector3();
  const placed = (a, x, y, z, size = 1) => M.compose(v.set(x, y, z).applyMatrix4(a.root), q.setFromAxisAngle(up, a.yaw), one.setScalar(size)), blobs = lite ? blobMesh(world.people.length) : null, flat = new THREE.Matrix4(); if (blobs) root.add(blobs);

  /** What somebody carries, wears against the rain or leans on; how they talk, fidget and look about. Laid over the pose. */
  function manner(a, P, base, dt) {
    const p = a.p, busy = BUSY.has(base), moving = base === 'walk', idle = base === 'stand' || base === 'sit' || base === 'floor' && !a.eats && !a.game; let key = ''; const outside = !p.inside && !a.sits?.roof && p.aloft == null, still = ['stand', 'walk'].includes(base) || base === 'greet';
    const load = p.carry && still && !(p.carry.good === 'fish' && a.angling) ? p.carry.kind : null, brolly = a.rainy && outside && !busy && still && !['cart', 'crate', 'logs'].includes(load) && !p.wheels, rod = still && !load && !brolly && a.angling, torch = a.dark > .5 && outside && (moving || p.moving) && !load && !brolly && !p.wheels && p.plan?.duty !== 'lamps', taper = p.plan?.duty === 'lamps' && still && !brolly && outside, stick = p.cane && still && base !== 'greet' && !load && !brolly;
    if (load && LOADS[load]) { LOADS[load](P, a); key += load; } if (brolly) { LOADS.umbrella(P, a); key += 'brolly'; } else if (rod) { LOADS.rod(P, a); key += 'rod'; } else if (taper) { LOADS.taper(P, a); key += 'taper'; } else if (torch) { LOADS.lantern(P, a); key += 'torch'; } else if (stick) { LOADS.cane(P, a); key += 'cane'; } a.arms = !!key; a.carries = rod;
    const free = !a.arms && !p.wheels && (['stand', 'sit', 'walk'].includes(base) || base === 'floor' && !a.eats) && !(a.game && !a.voice) && a.act !== 'sip'; if (a.near < 45) converse(P, a, dt, free, moving); const quiet = idle && !a.arms && !a.voice && !(a.mien.mirth > .01) && !(a.hands > .05) && a.greet >= 1 && a.act !== 'sip'; if (a.near < 26 && a.p.health >= .45) fidget(P, a, dt, quiet);
    if (a.near < 26) { const eyes = a.gazeAt ?? interest(a, dt, present, a.visitor, base); gaze(P, a, dt, eyes, a.toVisitor > .02 && !a.gazeAt ? a.toVisitor : base === 'walk' ? .75 : 1); } nods(P, a, dt); if (a.near < 45) heading(P, a); return key;
  }
  /** Mouth, eyes and brows follow what the pose, the talk and the mood ask of them. */
  function face(a, dt) {
    const p = a.p, L = a.lips, k = r => 1 - Math.exp(-dt * r), to = (i, x, r) => { L[i] += (x - L[i]) * k(r); }, F = a.mien, own = F.smile + (a.talkWith ? .06 : 0) + (a.greet < 1 ? .2 : 0); to(0, clamp(Math.max(a.jaw, F.open * .92)), 40); to(1, clamp((a.smile > .05 ? Math.max(a.smile, own) : own) - a.press * .2, -1, 1), 7); to(2, clamp(Math.max(a.round, F.round)), 30); to(3, clamp(a.brow || F.lift, -1, 1), 9); to(8, F.tilt, 9); L[4] = a.gaze.eyeX / .55; L[5] = a.gaze.eyeY / .4; to(6, clamp(a.cheek), 9); to(7, clamp(Math.max(Math.max(a.smile, own) * .7, F.mirth)), 9);
    const o = (a.row * crew.width + crew.looks) * 4, d = crew.data; for (let i = 0; i < 9; i++) d[o + 24 + i] = L[i]; d[o + 33] = p.tika !== undefined && world.t - p.tika < 600 && world.t >= p.tika ? 1 : 0; d[o + 34] = soaked(p, world.t); d[o + 36] = a.bare; d[o + 37] = a.wind > 0 ? (a.cloth.kind === 'dhoti' ? 1 : 2) + .9 * a.wind : 0; d[o + 38] = a.gone; if (a.cloth && a.dye !== a.wind > 0) { a.dye = a.wind > 0; const c = a.dye ? a.bathColor ??= C(a.cloth.color) : a.outer; d[o + 16] = c.r; d[o + 17] = c.g; d[o + 18] = c.b; d[o + 23] = a.dye ? 0 : a.cover; } a.blink -= dt; if (a.blink < -.14) a.blink = Math.random() < .14 ? .12 : 1.2 + Math.random() * 4.6 * (a.talkWith ? .7 : 1); if ((a.dartIn = (a.dartIn ?? 1) - dt) < 0) { a.dart = (Math.random() - .5) * .16; a.dartIn = .3 + Math.random() * 1.8; if (Math.abs(a.gaze.eyeX) > .4 && Math.random() < .5) a.blink = 0; }
    const shut = a.blink < 0 ? Math.abs(a.blink + .07) / .07 : 1, base = (p.age > 70 ? .74 : 1) * (.80 + .20 * a.energy) * F.wide; d[o + 3] = base * (.06 + .94 * shut) * (1 - clamp(Math.max(a.closed, F.mirth * .4)) * .92);
  }
  /** Shoes on the stand and clothes on the river steps: a pair for everybody who is in there, visitors too. What somebody has in their hands at this moment is drawn there instead. */
  function lie(eye) {
    const seen = p => Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z) < (lite ? 26 : 60), held = (a, what) => a?.drawn && a.holds === what;
    if (seen(standAt(0))) for (const { i, who } of pairsOn(world)) { const a = of(who.id); if (!held(a, 'pair')) setPair(props, i, a?.shoe ?? api.guests[who]?.shoes ?? SHOE, a ? clamp(a.size * 1.04, .74, 1) : 1); }
    if (seen(foldAt(FOLD))) { for (const { i, who } of clothesOn(world)) { const a = of(who.id); if (!held(a, 'clothes')) setClothes(props, i, a?.own ?? api.guests[who] ?? PLAIN); else if (a.near < 40) setClothes(props, i, { shoes: a.shoe }); } for (const a of actors) if (a.drawn && reaching(a)) setClothes(props, a.robeAt, a.own); }
  }
  function update(dt, camera, visitor, dark) {
    clock += dt; dt = Math.min(dt, .25); const { climate, now } = world, spots = places(), wetOut = climate.rain > .7, sunny = climate.rain < .3 && now.hour > 6 && now.hour < 18 && climate.temperature > 12, eye = camera.position; M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(M); crew.begin(); props.begin(); anglers.begin(); shown = 0; if (blobs) blobs.count = 0; let fullLeft = 8, facesLeft = 16;
    Object.assign(sky, { cold: smooth(9, 0, climate.temperature), hot: smooth(24, 31, climate.temperature), bright: sunny ? 1 - climate.cloud * .8 : 0, late: now.hour > 20.5 || now.hour < 6.5 ? 1 : 0 }); propMaterials().glow.emissiveIntensity = dark * 2.6;
    // Where everybody is. Whoever goes indoors out of sight still walks up to the door.
    present.length = 0; for (const a of actors) {
      const p = a.p; if (p.away) { a.here = a.drawn = false; continue; } if (p.hidden) { if (!a.here) { a.drawn = false; continue; } a.leaving = (a.leaving ?? 0) + dt; if (a.leaving > 2.5 || !a.trail.length && !a.sits || a.near > 50) { a.here = a.drawn = false; a.leaving = 0; continue; } } else a.leaving = 0;
      a.lets = 0; a.wl = onBath(a.x, a.z) ? (waterAt(a.z) - a.y) * a.k : 0; a.waits = p.pose === 'milk' && p.doing && !!api.herd && !api.herd.milking; if (!a.here) place(a, spots); present.push(a); a.near = Math.hypot(a.x - eye.x, a.y + 1 - eye.y, a.z - eye.z);
    }
    banter(dt, present, visitor, camera, clock); for (const a of present) { travel(a, dt, spots); feel(a, dt, sky); } if (dt > 0) spread(present, dt, world.visitors?.filter(g => g.guest));
    for (const a of present) {
      const p = a.p; ball.center.set(a.x, a.y + .9, a.z); const far = a.near; if (far > REACH[2] || !frustum.intersectsSphere(ball)) { a.drawn = false; a.fresh = true; a.greet += dt / 2.6; continue; } if (!a.drawn) { a.drawn = true; a.stamp++; }
      if (blobs && far < 40) { const s = a.size * (a.sits ? .62 : .5); blobs.setMatrixAt(blobs.count++, flat.makeScale(s, 1, s).setPosition(a.x, a.y + .025, a.z)); }
      if (touch && a.sits && far < 16 && !a.sits.felt && probe(a.sits, touch) && a.down >= 1) a.fresh = false;
      // A visitor who comes close is looked at, and greeted once in a while.
      const dv = visitor ? Math.hypot(visitor.x - a.x, visitor.z - a.z) : 99, idle = !p.moving && !a.trail.length && !BUSY.has(p.pose); if (dv < 2.9 && clock - a.met > 75 && !p.moving && !['hose', 'fish'].includes(p.pose)) { a.met = clock; if (!api.onGreet?.(p) && !p.talk) { if (!a.sits) a.greet = 0; else a.nodding = { t: 0, n: 1, deep: .22 }; } } if (dv > 9) a.met = Math.min(a.met, clock - 60); a.greet += dt / 2.6; a.bows = a.greet < 1 && idle && dv < 5 && !a.sits ? Math.atan2(visitor.x - a.x, visitor.z - a.z) : null;
      a.visitor = visitor; const see = dv < 5 ? Math.abs(Math.atan2(Math.sin(Math.atan2(visitor.x - a.x, visitor.z - a.z) - a.yaw), Math.cos(Math.atan2(visitor.x - a.x, visitor.z - a.z) - a.yaw))) : 9; a.toVisitor = (a.toVisitor ?? 0) + ((dv < 4.8 && see < 1.5 && (idle || p.moving) && (a.greet < 1.6 || !a.talkWith || p.talk === 'guest') ? 1 : 0) - (a.toVisitor ?? 0)) * (1 - Math.exp(-dt * 4));
      // What is on the table and in the hand.
      const plan = p.plan, now_ = plan?.steps?.[plan.i], meal = plan?.kind === 'eat' && p.doing; if (now_ !== a.step) { a.step = now_; a.whole = Math.max(1, p.left ?? 1); a.food = 1; } if (meal) a.food += (clamp((p.left ?? 1) / a.whole * 1.08 - .04) - a.food) * Math.min(1, dt * .8); a.eats = meal; a.game = p.pose === 'floor' && now_?.at === 'pier' ? 'net' : meal && p.pose === 'sit' ? 'onigiri' : !meal && !a.voice && a.sits && !a.sits.ledge && (p.tea > 0 || ['rest', 'social'].includes(plan?.kind) && p.at !== 'pethi' && p.at !== 'pati' && a.luck > .5) ? 'tea' : null; a.act = p.at?.startsWith?.('tap') && p.doing && now_?.act !== 'fill' && p.pose === 'reach' ? 'sip' : null; a.angling = p.pose === 'fish' && p.doing || p.carry?.good === 'fish' || !!plan?.steps?.some(s => s.act === 'fish' && plan.i <= plan.steps.indexOf(s) + 1);
      sky.outside = p.inside || a.sits?.roof || p.aloft != null ? 0 : 1; a.swing = world.bell.swing; a.taper = false; a.rainy = wetOut; a.dark = dark; a.gazeAt = p.hark?.on && !p.hark.folds ? bellAt : null; const wantsRod = a.base === 'fish'; if (wantsRod) { think(a, dt, anglers.on); a.gazeAt = a.rod.mode === 'admire' ? null : a.rod.live ? a.rod.end : null; } else if (a.rod.mode !== 'ready') layDown(a.rod);
      a.clock = clock; a.now = world.t; if (far < 45) express(a, world, clock, dt, a.talkWith);
      change(a, dt); const feet = pose(a, dt, (a, P, base) => manner(a, P, base, dt)); plant(a, dt, feet, far); a.root.makeRotationY(a.yaw).scale(one.setScalar(a.size)).setPosition(a.x, a.y, a.z);
      const S = solve(crew, a.row, a.root, a.P, { wide: a.wide, headSize: a.headSize, breath: breath(a, dt), ground: a.ground }); face(a, dt); crew.data[(a.row * crew.width + crew.looks + 4) * 4 + 3] = a.sits && (!a.sits.floor || a.base !== 'floor') && a.down > .55 || p.wheels ? 1 : 0;
      const full = !lite && far < REACH[0] && fullLeft > 0; if (full) fullLeft--; crew.show(full ? 'near' : far < REACH[1] ? 'mid' : 'far', a.row); shown++;
      const faced = !!real && far < (a.faced ? FACE_REACH + 2 : FACE_REACH) && !p.scarf && facesLeft > 0; a.faced = faced; crew.data[(a.row * crew.width + crew.looks + 9) * 4 + 3] = faced ? 1 : 0; if (faced) { facesLeft--; crew.show(a.head, a.row); crew.show(a.hair2, a.row); }
      if (far < (lite ? 26 : 60)) { if (a.wind > 0) crew.show(a.cloth.kind, a.row); else if (a.over) crew.show(a.over, a.row); if (a.hair && !faced) crew.show(a.hair, a.row); }
      if (far > (lite ? 32 : 80)) continue;
      // Hats, tools and burdens.
      const outside = !p.inside, hat = plan?.kind === 'alarm' ? 'helmet' : a.hat === 'straw' ? (outside && sunny ? 'straw' : null) : a.hat === 'cap' ? (outside ? 'cap' : null) : a.hat; if (a.wl > .2) { bathers.see(a, crown.copy(FACE).applyMatrix4(worn(a, 3)), dt); if (['dubki', 'splash'].includes(p.pose)) { if (p.carry?.kind === 'thali') a.lay('thali', .25, (ghatHeight(5.75) - a.y) * a.k + .02, (5.75 - a.x) * a.k, 0); } } else a.under = undefined; if (hat && !(a.wl > .5) && !(a.wind > 0)) props.put(hat, worn(a, 3), hat === 'cap' ? a.hatColor : undefined); if (far < 14 && GLASSES.includes(p.id)) props.put('glasses', worn(a, 3)); if (a.satchel && outside && ['learn', 'school', 'study'].includes(plan?.kind) && p.moving) props.put('satchel', worn(a, J.chest), a.satchel);
      if (a.carries || a.base === 'fish' && !a.sits || a.base === 'ledge' && a.down < .12) props.put('creel', worn(a, J.chest)); else if (a.base === 'ledge') a.lay('creelbox', .52, 0, -.34, .3); if (p.wheels) props.put('wheelchair', placed(a, 0, 0, 0)); if (p.carry?.good) tint.set(PRODUCE[p.carry.good] ?? '#b59a6a'); stage(a, S, tint); if (a.base === 'jal') (a.lip ??= spare()).set(S.palm[0].x, S.palm[0].y - .062, S.palm[0].z + .058).applyMatrix4(a.root); if (carried(a, S, spare)) a.lit = clock; if (a.base === 'fish') anglers.draw(a, S, dt, 'held'); else if (a.base === 'ledge') anglers.draw(a, S, dt, 'lying'); else if (a.carries) anglers.draw(a, S, dt, 'carried');
    }
    lie(eye); crew.end(); props.end(); anglers.end(dt); bathers.end(dt); if (blobs) blobs.instanceMatrix.needsUpdate = true;
  }
  const ray = new THREE.Vector3(), hitSphere = new THREE.Sphere(), out = new THREE.Vector3(), drop = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
  const FOLD = places().ghat.spots.findIndex(s => s.lies), SHOE = C('#6b5a45'), PLAIN = { legs: C('#3d4654'), top: C('#7c8b7a'), shoes: SHOE }, api = { root, update, actors, /** What visitors wear, by who they are, for when it lies on the stand or on the steps: { legs, top, shoes } as colours. */ guests: {}, onGreet: null, herd: null, get clock() { return clock; }, get shown() { return shown; }, get anglers() { return anglers; }, get bathers() { return bathers; }, mirror(on) { root.visible = !on; }, of,
    /** The village is on another day: everyone stands where they are now, and nobody walks there from yesterday. */
    afresh() { for (const a of actors) { a.here = false; a.leaving = 0; a.aside = null; } },
    /** Would this step of the visitor's push into somebody? Stepping back from them is always possible. */
    inTheWay: (from, to) => actors.some(a => { if (!a.here || a.p.hidden || a.p.away) return false; const d = Math.hypot(a.x - to.x, a.z - to.z); return d < .46 && d < Math.hypot(a.x - from.x, a.z - from.z); }),
    /** Bodies within `reach` of a spot. */
    around: (x, z, reach) => actors.filter(a => a.here && !a.p.hidden && Math.abs(a.x - x) < reach && Math.abs(a.z - z) < reach),
    /** Let seats be felt for with rays among everything solid (solids.js). */
    feel(solids) { touch = (x, y, z, far) => { drop.origin.set(x, y, z); return solids.cast(drop, far)?.point.y ?? null; }; },
    /** Where joint `j` of a body is in the world, as drawn (skeleton.js). */
    joint: (a, j, out) => jointMatrix(crew, a.row, j, out),
    /** The villager under a ray, if one is nearer than `limit`. */
    pick(raycaster, limit = 90) { let best = null, near = limit; for (const a of actors) { if (!a.here || a.p.hidden || a.p.away) continue; const tall = a.size * (a.sits ? 1.35 : 1.95); for (const f of [.25, .55, .85]) { hitSphere.set(ray.set(a.x, a.y + tall * f, a.z), Math.max(.30, a.near * .012)); if (raycaster.ray.intersectSphere(hitSphere, out)) { const d = out.distanceTo(raycaster.ray.origin); if (d < near) { near = d; best = a; } } } } return best; } };
  return api;
}
