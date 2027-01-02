import { makeSubtitles } from './village/subtitles.js';
import * as THREE from 'three';
import { makeOrbit } from './orbit.js';
import { makeInput } from './input/input.js';
import { makeSettings } from './input/settings.js';
import { makeControlCard } from './input/card.js';
import { makeNearby } from './nearby.js';
import './style.css';
import './features.js';
import './chat.js';
import { loadAssets, loadMorning } from './assets.js';
import { useScans } from './materials.js';
import { shared, addAtmosphere, paintLamps, bakeNoise, blow } from './shared.js';
import { gatherStill, mirrorWorld, settleStill } from './lite.js';
import { makeZoom } from './zoom.js';
import { makeCloseup } from './closeup.js';
import { makeSolids } from './solids.js';
import { commonMaterials } from './joinery.js';
import { makePost } from './post.js';
import { makeSky } from './sky.js';
import { makeLand } from './land.js';
import { makeCherries } from './cherry.js';
import { makeMeadow } from './meadow.js';
import { makeRiver } from './river.js';
import { makeRiverbed } from './riverbed.js';
import { makeSpate } from './spate.js';
import { makeUnder, inRiver } from './under.js';
import { makeDive, SWIM } from './dive.js';
import { makeHome } from './home.js';
import { makeDubki } from './village/dubki.js';
import { makePetals, makeWeatherAir } from './petals.js';
import { makeEcosystem } from './ecosystem.js';
import { makeBench } from './bench.js';
import { useCreatures } from './creatures.js';
import { makeListener } from './listener.js';
import { ground, riverX, riverWidth, waterAt } from './landscape.js';
import { keyName } from './input/bindings.js';
import { sampleWind, afterDark } from './weather.js';
import { makeNight } from './night.js';
import { makeAir } from './air.js';
import { makeMotes } from './motes.js';
import { makeRainbow } from './rainbow.js';
import { makeStillness } from './stillness.js';
import { installSoftShadows, makeOccluders } from './shade.js';
import { makeHouse } from './house.js';
import { makeShelters } from './shelter.js';
import { makeBridge } from './bridge.js';
import { makeBirds } from './birds/index.js';
import { makeWalking } from './walking.js';
import { walkHeight, canWalk, logs as fireSeats, bridge } from './navigation.js';
import { initialQuality, drawnInSoftware, qualityLevels, adaptiveQuality, build, liteSteps, litePacer, framePacer } from './performance.js';
import { bellHill, benchPlaces, byHearth, hearth, hutPlaces, pagoda, secondTree, shelterPlaces } from './places.js';
import { makeScenery } from './scenery.js';
import { makeFishing } from './fishing.js';
import { makePad } from './pad.js';
import { makeStreamFish } from './trout.js';
import { makePail } from './pail.js';
import { weigh, VARIETIES } from './angling.js';
import { makeHearth } from './hearth.js';
import { makeCookout } from './cookout.js';
import { makeResting, upFrom } from './company/resting.js';
import { makeCompany } from './company/company.js';
import { makeDevotee } from './village/devotee.js';
import { makeAttire, leftBy } from './village/attire.js';
import { shirtOf } from './company/wire.js';
import { ring as ringBell, lightLamp, offerJal, floatLamp } from './village/puja.js';
import { makeReady } from './ready.js';
import { makeJapan } from './japan.js';
import { makeBellTower } from './belltower.js';
import { makeDiyas } from './diyas.js';
import { atDoor, atRope } from './village/bellkeepers.js';
import { makeRinger } from './village/hourbell.js';
import { makeBellPanel, recallBell } from './bellpanel.js';
import { bellAt, offHill, inTower, clearOfTower } from './bellhill.js';
import { makeControls } from './controls.js';
import { makeAmbience } from './ambience.js';
import { createWorld, startFire } from './village/world.js';
import { makeVillage } from './village/village.js';
import { makeHours } from './village/hours.js';
import { openingOn, daysIn } from './village/calendar.js';
import { openVillage, memoryOf } from './village/opening.js';
import { makeSeasons } from './village/seasons.js';
import { makeStorm } from './village/storm.js';
import { plaza, paddies } from './village/plan.js';
import { feastLamps } from './village/feast.js';
import { makeVillagePanel } from './village/panel.js';
import { makeAlmanac } from './almanac.js';
import './village/village.css';
import { siteAt } from './village/plan.js';
import { clearSpell } from './village/climate.js';
import { useBodies } from './village/troupe.js';
import { useHeads } from './village/heads.js';
import { useMotion } from './village/motion.js';
import { useObjects } from './village/objects.js';
import { useNandi } from './village/nandi.js';
import { useLinga } from './village/linga.js';
import { makeBoat } from './boat.js';
import { makeFerry } from './ferry.js';

const $=id=>document.getElementById(id);
const canvas=$('scene');
const query=new URLSearchParams(location.search),capture=query.has('capture');
const mobile=matchMedia('(max-width: 700px)').matches;
const forcedQuality=['eco','balanced','high'].indexOf(query.get('quality'));
const qualityStart=forcedQuality>=0?forcedQuality:initialQuality({cores:navigator.hardwareConcurrency,memory:navigator.deviceMemory,coarse:matchMedia('(pointer: coarse)').matches,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches});
// Phones, tablets and slow machines get the light build: the same valley, made anew from far less (see performance.js).
const lite=build.lite=forcedQuality<0?matchMedia('(pointer: coarse)').matches||qualityStart===0||drawnInSoftware():forcedQuality===0;
document.documentElement.classList.toggle('lite',lite);
const settings={wind:.55,petals:.9,river:.8,day:.24,fog:.35,bloom:.3,cinematic:false,dawn:0};
const weather={name:capture?'clear':'living',rain:0,mist:0,storm:0,wet:0,grey:0,snow:0,lying:0,breeze:0,thunder:0};
// The village keeps its own weather unless somebody picks one: name of the button → what the clouds are told to do.
const FRONT={clear:'clear',mist:'mist',storm:'breezy',rain:'rain',thunder:'storm',snow:'snow'};
const KEEP='safe-place-village',remembered=()=>{if(capture)return null;try{return JSON.parse(localStorage.getItem(KEEP));}catch{return null;}};
const keptHere=()=>{try{return localStorage;}catch{return null;}};
let renderer;
// An opaque canvas: soft leaf edges can't let the page show through, and phones needn't blend it over the page.
try {renderer=new THREE.WebGLRenderer({canvas,context:canvas.getContext('webgl2',{alpha:false,antialias:true,stencil:false,powerPreference:'high-performance'})??undefined});} catch(e){$('loading').innerHTML='<p>This landscape needs WebGL. Please enable hardware acceleration and reload.</p>';throw e;}
renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;

async function grow(){
const today=new Date();
const assets=await loadAssets(['golden'],Math.min(8,renderer.capabilities.getMaxAnisotropy()),part=>$('loading').style.setProperty('--part',part.toFixed(3)),capture?null:openingOn(today).day);
installSoftShadows(lite?0:qualityStart);bakeNoise();if(assets.data.open)shared.uOpen.value=assets.data.open;useScans(assets);useCreatures(assets.data.creatures);useBodies(assets.data.bodies,assets.data.creatures);useHeads(assets.data);useMotion(assets.data.motion);useObjects(assets.data);useNandi(assets.data);useLinga(assets.data);
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(mobile?62:46,innerWidth/innerHeight,.2,1700);camera.layers.enable(2);
// The opening view stands on the east bank: river and lanterns in front, the great cherry over the bridge, Mount Fuji beside it.
const start=new THREE.Vector3(mobile?23:24.4,mobile?4.6:3.2,mobile?29:26),target=new THREE.Vector3(mobile?4:5,mobile?6.9:5.7,-8);camera.position.copy(start);
const controls=makeOrbit(camera);controls.target.copy(target);controls.maxDistance=85;controls.minPolarAngle=.3;controls.maxPolarAngle=Math.PI*.53;controls.update();
// Every key, button, finger and stick is heard in one place (input/), whatever is going on in the valley.
const feel=makeSettings(capture?null:keptHere()),input=makeInput({canvas,settings:feel,joystick:$('joystick'),knob:$('joystick-knob')});
const sky=makeSky(scene,renderer,assets);
const sun=new THREE.DirectionalLight('#ffffff',3);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-38,right:38,top:34,bottom:-34,near:1,far:260});sun.shadow.bias=-.0004;sun.shadow.normalBias=.05;sun.shadow.radius=2.2;sun.target.position.set(0,2,-7);scene.add(sun,sun.target);
const tier=lite?0:qualityStart;
const land=makeLand(scene,assets,tier);
const cherries=makeCherries(scene,assets,[{x:-2,y:ground(-2,-3)-.12,z:-3,scale:1.08,turn:0},{x:secondTree.x,y:ground(secondTree.x,secondTree.z)-.12,z:secondTree.z,scale:1,turn:1.7},{like:1,x:plaza.tree.x,y:ground(plaza.tree.x,plaza.tree.z)-.1,z:plaza.tree.z,scale:.62,turn:4.1}],tier);
scene.updateMatrixWorld(true);
const meadow=makeMeadow(scene,assets,tier,land);
const river=makeRiver(scene,renderer,assets,meadow.stones,tier);river.eye.layers.enable(3);const riverbed=makeRiverbed(scene,river,assets,meadow.shapes),spate=makeSpate(river);
const petals=makePetals(scene,assets,cherries,tier,river.uniforms.flow);
const air=makeWeatherAir(scene,assets,tier),motes=makeMotes(scene,tier),rainbow=makeRainbow(scene),bowLight=new THREE.Color();let veiled=0,bowSeen=false;
const crossing=makeBridge(scene);
const bench=makeBench(scene,ground);
const benches=[bench,makeBench(scene,ground,benchPlaces[1])];
const scenery=makeScenery(scene,benches[1]);
const japan=makeJapan(scene),belltower=makeBellTower(scene,land.height);
const listener=makeListener(bench);
const ecosystem=makeEcosystem(scene,bench,mobile);
const nightSky=makeNight(scene);
const house=makeHouse(scene,ground),shelters=makeShelters(scene);
// Every visit opens on today's date, on a clear morning. Friendships and what people have learned last from visit to visit.
const world=createWorld(undefined,assets.data.morning?openVillage(assets.data.morning,today,remembered()):null);if(!capture)recallBell(world);
const storm=makeStorm(scene),village=makeVillage(scene,tier,world,river),diyas=makeDiyas(scene,world);
// Fifteen kinds of birds, each with the valley to itself: whoever is heard singing is somewhere to be seen.
const birds=makeBirds(scene,{map:assets.color.birds,lite,stones:meadow.seats,trees:cherries.map(({data,tree,drawn,root})=>({data,tree,drawn,place:{x:root.position.x,y:root.position.y,z:root.position.z,scale:root.scale.x,turn:root.rotation.y}})),grass:land.plan.grass,
 bare:id=>['fallow','stubble','ploughed'].includes(world.land.fields[id]?.stage),on:{stir:(x,z,much)=>river.stir(x,z,much),sound:(...it)=>ambience.bird(...it)}});
// The village's walls have a plain double that is only there while shadows are drawn.
{const map=renderer.shadowMap,cast=map.render;map.render=(...now)=>{village.shades.visible=true;cast.apply(map,now);village.shades.visible=false;};}
listener.root.visible=false;
const walking=makeWalking({scene,camera,controls,input,avatar:listener,bump:(from,to)=>devotee.threshold(from,to)||bumps(from,to),onStart:()=>{stand();villagers.leave();walking.set(true);},onMove:dt=>zoom.follow(dt)});
const pad=makePad(input),stream=makeStreamFish(scene,40,addAtmosphere),pail=makePail(scene,listener,stream),fire=makeHearth(scene),boat=makeBoat(scene,{stir:(x,z,much)=>river.stir(x,z,much),sound:(kind,much)=>{const far=camera.position.distanceTo(boat.root.position);ambience.tackle(kind,much/(1+(far/7)**2));}});
const outing={scene,avatar:listener,pad,pail,stream,walking,camera,controls,input,sound:(kind,much)=>ambience.tackle(kind,much),still:()=>panel.photo||frozen,
 begin(){villagers.leave();window.dispatchEvent(new Event('anshu:leave-seat'));if(!walking.enabled||listenerActive){stand();walking.set(true);}panel.collapse(true);if(!$('music-card').hidden)$('music-minimize').click();}};
const fishing=makeFishing({...outing,ecosystem,river,stones:meadow.stones,shoals:village.schools,open:(x,z)=>!village.crowd.actors.some(q=>q.here&&Math.hypot(q.x-x,q.z-z)<1.1),grill:()=>cookout.start(),others:()=>company.spots(),afloat:()=>ferry.fish()}),cookout=makeCookout({...outing,fire,fish:()=>fishing.start(),taken:()=>company.cooks(),guest:()=>company.guest(),by:()=>company.by(),dress:addAtmosphere,give:(to,gift)=>company.give(to,gift),full:()=>company.byTheFire()});
const attire=makeAttire({world,village,avatar:listener}),devotee=makeDevotee({world,village,avatar:listener,attire,walking,say:pad.say,begin:()=>outing.begin(),tools:$('avatar-tools'),camera,controls,sound:outing.sound,still:outing.still,others:()=>company.spots(),muted:()=>ambience.muted,ready:()=>avatarUnlocked&&!listenShot&&!fishing.active&&!cookout.active&&!resting.active});
/** The visitor is up and about: the camera keeps close to them. */
const resting=makeResting({avatar:listener,walking,camera,controls,taken:()=>company.spots(),say:pad.say,begin:()=>outing.begin(),risen:()=>walking.set(true)});
const atWork=()=>fishing.active||cookout.active||dubki.on||ferry.on,rested=()=>{indoors.quit();dive.quit();dubki.quit();fishing.cancel();ferry.quit();cookout.cancel();resting.stand(true);},onFoot=()=>walking.enabled||atWork()||resting.busy;
// Yozakura: after dark warm lamps light the old cherry from below, at its foot, on the bank and from the water's edge.
const blossomLight=new THREE.PointLight('#ffe3cf',0,24,1.6);blossomLight.position.set(-4.6,1.9,1.2);if(!lite)scene.add(blossomLight);
// One painted map carries all lantern light; a real light per lantern would be slow and stall at every dusk.
const lightGate=paintLamps([...scenery.lamps,...japan.lamps,...house.lamps,...shelters.lamps,...village.lamps,...feastLamps]);
const spareLights=[];scene.traverse(object=>{if(object.isPointLight&&object!==blossomLight&&!object.userData.keep)spareLights.push(object);});for(const light of spareLights)light.removeFromParent();
const post=makePost(renderer,scene,camera),fogbank=makeAir(renderer,tier),occluders=makeOccluders(renderer,sun);
let mirrored=null,still=[];
if(lite){
 still=gatherStill(scene,commonMaterials());
 mirrored=mirrorWorld({trees:cherries,asIs:[sky.dome,sky.nine,sun,land.hills,land.hill,...land.woods,...cherries.map(tree=>tree.blossoms),scenery.haloes,japan.haloes,belltower.haloes],
  plainly:[...still.map(mesh=>[mesh,mesh.material.userData.afar??null]),...cherries.map(tree=>[tree.trunk,null]),...land.banks.map(mesh=>[mesh,new THREE.Color(.105,.135,.036)])]});
 river.eye.layers.set(mirrored.layer);river.eye.layers.enable(3);sun.shadow.mapSize.set(1536,1536);
}
// The eye may go below the surface: rain, flakes and motes stay above, and the light is another one.
const under=makeUnder(scene,river,{hide:[air.rain,air.splash,air.flurry,air.flakes,motes.points]});
addAtmosphere(scene);
const adaptive=adaptiveQuality(qualityStart);
let qualityIndex=qualityStart,renderFrame=0,indoors=null;
const crispest=liteSteps.findLastIndex(step=>step.density===1&&step.ratio>=Math.min(2,devicePixelRatio)),pacer=litePacer(2,Math.max(0,crispest)),due=framePacer();
const pixelCap=ratio=>Math.min(devicePixelRatio,ratio,Math.sqrt(2500000/(innerWidth*innerHeight)));
/** One step up or down for phones: how sharp, how dense. Nothing here makes a shader compile again. */
function applyStep(step){
 const {ratio,density}=liteSteps[step],sharp=capture?+(query.get('ratio')||1):pixelCap(ratio);
 if(renderer.getPixelRatio()!==sharp)renderer.setPixelRatio(sharp);shared.uView.value=innerHeight*sharp;
 for(const tree of cherries)tree.setDensity(.6+.4*density);meadow.setDensity(density);land.setDensity(density);petals.state.density=density;forTheSet();
}
function applyQuality(index){
 if(lite){qualityIndex=0;renderer.toneMapping=THREE.CustomToneMapping;return applyStep(pacer.step);}
 qualityIndex=index;const q=qualityLevels[index];
 const ratio=capture?+(query.get('ratio')||1):Math.min(devicePixelRatio,q.ratio,Math.sqrt(2500000/(innerWidth*innerHeight)));
 renderer.setPixelRatio(ratio);post.setSize(innerWidth,innerHeight,ratio);shared.uView.value=innerHeight*ratio;
 // The full pipeline tone-maps in its last pass; otherwise every material applies the same film curve itself.
 const tone=q.effects?THREE.NoToneMapping:THREE.CustomToneMapping,changed=renderer.toneMapping!==tone||renderer.shadowMap.enabled!==q.shadows;
 renderer.toneMapping=tone;renderer.shadowMap.enabled=q.shadows;
 const shadowSize=index===2?2560:1024;
 if(sun.shadow.mapSize.x!==shadowSize){sun.shadow.mapSize.set(shadowSize,shadowSize);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}}
 if(changed)scene.traverse(object=>{if(object.material)for(const material of [object.material].flat())material.needsUpdate=true;});
 renderer.shadowMap.needsUpdate=true;
 const share=q.density/qualityLevels[tier].density;
 for(const tree of cherries)tree.setDensity(Math.min(1,[.42,.72,1][index]));
 meadow.setDensity(Math.min(1,share));land.setDensity(share);petals.state.density=Math.min(1,share);forTheSet();
}
/** While somebody watches at home the valley is drawn for the television and not for the window. */
function forTheSet(){if(!indoors?.inside)return;const {W,H}=indoors.set;camera.aspect=W/H;camera.updateProjectionMatrix();if(!lite)post.setSize(W,H,1);shared.uView.value=H;}
applyQuality(qualityStart);
const ready=makeReady(renderer,scene);let changing=false;
/** Asks for every shader a quality level needs: what the water mirrors, and what the eye sees. */
function askFor(index){
 const tone=renderer.toneMapping,shadows=renderer.shadowMap.enabled,q=qualityLevels[index];renderer.shadowMap.enabled=q.shadows;
 renderer.toneMapping=THREE.NoToneMapping;mirrorPrepare();ready.ask(river.eye,true);mirrorFinish();if(q.effects)ready.ask(camera,true);else{renderer.toneMapping=THREE.CustomToneMapping;ready.ask(camera,false);}
 renderer.toneMapping=tone;renderer.shadowMap.enabled=shadows;
}
/** A slow machine steps down (or up again) once the shaders for it are there, not with the picture standing still. */
async function changeQuality(index){if(changing)return;changing=true;try{askFor(index);await ready.wait();applyQuality(index);}finally{adaptive.reset();changing=false;}}

// ── Light and weather ──
const clouded=new THREE.Color(),nightWater=new THREE.Color(.008,.085,.17),eveningWater=new THREE.Color(.10,.125,.22);
const eye={day:1,now:1,adapt:1,env:1,ready:false};let hours=null,newPlace=false;
function light(){
 const overcast=Math.max(weather.rain,weather.grey),haze=Math.max(weather.mist,weather.snow*.75),cover=overcast>=haze?{name:'rain',amount:overcast}:{name:'mist',amount:haze,sun:weather.mist>=weather.snow*.75?1:.35};
 const state=sky.set(settings.day,cover.amount>.002?cover:undefined,settings.dawn),night=state.night;veiled=cover.amount;
 sun.color.copy(state.sunColor);sun.intensity=state.intensity;
 sun.position.copy(state.direction).multiplyScalar(130).add(sun.target.position);
 scene.environmentIntensity=state.env;
 shared.uSunColor.value.copy(state.sunColor).multiplyScalar(Math.min(1.4,state.intensity*.28));
 // A tall screen shows the valley from twice as far away: thinner mist leaves the tree in sight.
 const thin=camera.aspect<.8?.68:1;
 shared.uAir.value.set(state.air*(.35+settings.fog*1.85),(settings.fog*settings.fog*.012+weather.mist*.034+weather.rain*.004)*thin,.15,(1-cover.amount*(1-(cover.sun??0)*1.1))*.78);
 shared.uWind.value=settings.wind;
 shared.uSun.value.copy(state.sunColor).multiplyScalar(state.intensity);
 river.uniforms.ambient.value.copy(state.ambient);river.uniforms.deep.value.set('#0b2a26').lerp(nightWater,night).lerp(eveningWater,state.veil);river.uniforms.thick.value=.52+night*1.3+state.veil*1.45;spate.light(night);
 post.settings.bloom=.02+settings.bloom*(.16+night*.12);post.settings.exposure=eye.now;post.settings.night=night;
 post.settings.rays=under.on?0:(1-cover.amount*.8)*(.03+settings.fog*.13)*(1-night*.8);shared.uFrame.value.z=.26+night*.10-cover.amount*(1-night)*.17;shared.uFrame.value.w=night;
 // Dust that shows the beams, steam over cool water, and shadows that lose their edge as cloud spreads the sun.
 fogbank.dust.value=(.0004+settings.fog*.0019)*(1-cover.amount*.75)*(1-night*.35);fogbank.steam.value=state.steam*(.006+settings.fog*.045);fogbank.lamp.value=1+cover.amount-night*.65;
 post.settings.murk=under.on?.3:shared.uAir.value.x+shared.uAir.value.y*1.4+fogbank.dust.value;
 motes.amount.value=(.35+settings.fog*.9)*(1-cover.amount)*(1-night*.7);
 sun.shadow.radius=259/76*(.016+cover.amount*.06);
 eye.day=state.exposure;if(!hours?.state.flowing||!eye.ready){eye.now=state.exposure*eye.adapt;eye.ready=true;}renderer.toneMappingExposure=post.settings.exposure=eye.now;eye.env=state.env;
 nightSky.set(night*(1-cover.amount),state.direction);
 blossomLight.intensity=THREE.MathUtils.smoothstep(settings.day,.78,.95)*(20+settings.bloom*24);
 {const p=blossomLight.position,[foot,bank,water]=shared.uUplight.value;foot.set(p.x,p.y,p.z,blossomLight.intensity);bank.set(1.3,1.1,3.2,blossomLight.intensity*1.05);water.set(8.5,.5,-5,blossomLight.intensity);}
 clouded.copy(state.ambient).lerp(state.sunColor,.12);
 shadowsDue=true;
}
let shadowsDue=true;
const lampTime=()=>Math.max(settings.day,.56+.14*weather.rain+.05*weather.mist);
const labels={wind:v=>v<.1?'Still':v<.8?'Gentle':v<1.4?'Breezy':'Blustery',petals:v=>`${Math.round(v*100)}%`,river:v=>`${v.toFixed(1)}×`,day:v=>v<.33?'Golden hour':v<.57?'Midday':v<.77?'Sunset':v<.9?'Blue hour':'Night',fog:v=>`${Math.round(v*100)}%`,bloom:v=>`${Math.round(v*100)}%`};
for(const name of Object.keys(labels)){const input=$(name);const change=event=>{if(name==='day'&&event)hours?.hold(+input.value);settings[name]=+input.value;if(name==='day')settings.dawn=0;$(name+'-value').value=labels[name](settings[name]);input.style.setProperty('--value',`${100*(+input.value- +input.min)/(+input.max- +input.min)}%`);light();};input.addEventListener('input',change);change();}
/** The light moves on by itself: the slider and its label follow along. */
function showDay(day,dawn){settings.day=day;settings.dawn=dawn;const input=$('day');input.value=day;$('day-value').value=dawn>0?'Daybreak':labels.day(day);input.style.setProperty('--value',`${day*100}%`);light();}
hours=makeHours(world,showDay,{flowing:!capture});
const twoFrames=()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
// Another season is a change of everything at once, so it happens behind a breath of mist.
const seasons=makeSeasons({world,hours,load:loadMorning,async veil(change,name){const veil=$('veil');veil.classList.add('drawn');await new Promise(done=>setTimeout(done,480));
 try{change();if(name==='harvest'){if(indoors.on)indoors.watch('fields');else toPaddies();}village.crowd.afresh();villagers.refresh();const c=world.climate;weather.lying=Math.max(c.snow,weather.name==='snow'?.85:0);if(weather.name==='living')weather.wet=c.wet;spate.set(c.high??0);shadowsDue=true;await twoFrames();}finally{veil.classList.remove('drawn');adaptive.reset();pacer.reset();}}});
const ambience=makeAmbience();listener.onStep=()=>ambience.footstep(weather.wet);storm.onThunder=bolt=>ambience.thunder(bolt);
const panel=makeControls({hours,seasons,settings,weather,camera,controls,input,post,ambience,mobile,walking,
 // A photo is one frame drawn larger than the screen, then the canvas goes back to its usual size.
 snapshot(){
  const usual=renderer.getPixelRatio(),fine=Math.max(usual,Math.min(3,(mobile?2200:3200)/Math.max(innerWidth,innerHeight)));
  const size=ratio=>{renderer.setPixelRatio(ratio);if(!lite)post.setSize(innerWidth,innerHeight,ratio);};
  if(fine>usual)size(fine);draw(true);
  return new Promise(done=>canvas.toBlob(blob=>{if(fine>usual){size(usual);draw();}adaptive.reset();pacer.reset();done(blob);},'image/png'));
 },full:()=>!lite&&qualityLevels[qualityIndex].effects});
// ── Zoom ──
const closeup=makeCloseup(scene,cherries),solids=makeSolids(),home={target:new THREE.Vector3(),far:0};
scene.traverseVisible(object=>{if(object.isMesh&&!object.isSkinnedMesh&&!object.isInstancedMesh&&!object.material.isShaderMaterial&&!['hills','bell hill','river bed','river bank'].includes(object.name)&&!object.geometry.isInstancedBufferGeometry)solids.add(object);});
solids.add(...village.solid);village.crowd.feel(solids);
{const pack=()=>{if(solids.prepare())setTimeout(pack,40);};setTimeout(pack,capture?0:2500);}
/** How high the land is, the far hills with the bell tower included. */
const landAt=(x,z)=>z<-120?Math.max(ground(x,z),land.height(x,z)):ground(x,z);
/** What a finger points at: the nearest of a flower, anything built or carved, and the ground. */
function pick(caster){
 const {ray}=caster,hits=[],flower=closeup.pick(ray);if(flower)hits.push({point:flower,near:.25});
 const solid=solids.cast(ray,340);if(solid)hits.push({point:solid.point,near:solid.object.name==='cherry bark'?.5:1.1});
 for(const [root,height] of [...ecosystem.deer.map(deer=>[deer,.8]),[listener.root,1.2]])if(root.visible){const p=root.getWorldPosition(new THREE.Vector3());p.y+=height;if(ray.distanceToPoint(p)<.7)hits.push({point:p,near:1.6});}
 const p=new THREE.Vector3(),level=(x,z)=>Math.max(landAt(x,z),Math.abs(x-riverX(z))<riverWidth(z)?waterAt(z):.19);
 for(let t=.5,last=0;t<340;t*=1.045){ray.at(t,p);if(p.y<level(p.x,p.z)){let low=last,high=t;for(let i=0;i<9;i++){const middle=(low+high)/2;ray.at(middle,p);p.y<level(p.x,p.z)?high=middle:low=middle;}hits.push({point:p.clone(),near:2});break;}last=t;}
 if(!hits.length){const close=closeup.pick(ray,.12);if(close)hits.push({point:close,near:.25});}
 const inside=hits.filter(hit=>hit.point.distanceTo(target)<120||hit.point.distanceTo(bellAt)<75);
 // A flower wins over the twig just in front of it.
 const far=hit=>ray.origin.distanceTo(hit.point)-(hit.point===flower?.9:0);return inside.sort((a,b)=>far(a)-far(b))[0];
}
const zoom=makeZoom({camera,controls,input,pick,leash:()=>walking.moving,ready:()=>controls.enabled&&!listenShot&&!resetting&&!flight&&!dive.on&&!dubki.on&&!indoors.on,home(){
 if(onFoot()){home.target.copy(listener.root.position);home.target.y+=1.1-walking.air;home.far=6;}else if(listenerActive){home.target.copy(shotTarget);home.far=shotPosition.distanceTo(shotTarget);}else{home.target.copy(target);home.far=start.distanceTo(target);}
 return home;
}});
/** Would a step from here run into something standing there: a table, a barrel, a wall? Felt for at knee and at chest height. */
// Whoever has got inside something, a stone block say, meets its walls from behind wherever they turn: they may walk out.
const feeler=new THREE.Ray(),trapped=()=>{feeler.direction.negate();const behind=solids.cast(feeler,.7);feeler.direction.negate();return !!behind?.inside;},bumps=(from,to)=>{const dx=to.x-from.x,dz=to.z-from.z,far=Math.hypot(dx,dz);if(far<1e-5)return false;const y=Math.max(walkHeight(from.x,from.z),walkHeight(from.x+dx/far*.4,from.z+dz/far*.4));for(const h of [.46,1.0]){feeler.origin.set(from.x,y+h,from.z);feeler.direction.set(dx/far,0,dz/far);const hit=solids.cast(feeler,.3+far);if(hit&&!(hit.inside&&trapped()))return true;}return village.crowd.inTheWay(from,to)||company.inTheWay(from,to);};
// Bodies the villagers walk round: whoever is visiting, and the deer.
const bodies=new Map();function others(dt){const list=[],add=(root,r)=>{if(!root.visible)return;const p=root.position,b=bodies.get(root)??{x:p.x,z:p.z,vx:0,vz:0,r,guest:true},near=Math.hypot(p.x-b.x,p.z-b.z)<1&&dt>0;b.vx=near?(p.x-b.x)/dt*2:0;b.vz=near?(p.z-b.z)/dt*2:0;b.x=p.x;b.z=p.z;bodies.set(root,b);list.push(b);};if(onFoot())add(listener.root,.3);for(const root of company.afoot)add(root,.3);for(const d of ecosystem.deer)add(d,.42);world.visitors=list;}
// What the villagers say, as words over their heads. A switch in the settings turns them off.
const subtitles=makeSubtitles({world,crowd:village.crowd,camera,lite:tier.lite??lite,quiet:()=>!!panel.photo||!!listenShot||resetting||!!flight||indoors.on||!document.body.classList.contains("exploring")});$("subtitles").setAttribute('aria-checked',String(subtitles.on));$('subtitles').onclick=()=>{subtitles.on=!subtitles.on;$('subtitles').setAttribute('aria-checked',String(subtitles.on));};
if(!capture){weather.lying=world.climate.snow;weather.wet=world.climate.wet;spate.set(world.climate.high??0);}   // the night's snow lies there already, it does not arrive with the visitor
const almanac=makeAlmanac({world,quiet:()=>!!panel.photo||listenShot||resetting||!!flight||seasons.busy});if(!capture)setTimeout(almanac.letters,1200);
const calmly=matchMedia('(prefers-reduced-motion: reduce)'),stillness=makeStillness({calm:()=>calmly.matches||settings.cinematic||frozen,busy:()=>!document.body.classList.contains('exploring')||!!panel.photo||listenShot||resetting||!!flight||atWork()||indoors.on||walking.pending||input.move.far>.02||Math.abs(input.look.yaw)+Math.abs(input.look.pitch)>1e-4});
const standsAt=new THREE.Vector3(),villagers=makeVillagePanel({world,village,hours,camera,controls,canvas,input,solids,busy:()=>!!panel.photo||listenShot||resetting||!!flight||indoors.on,visitor:{at:()=>listener.root.visible&&avatarUnlocked&&!indoors.on?listener.root.getWorldPosition(standsAt):null,fish:()=>pail.kept.map((body,i)=>({id:body,kg:weigh(body.length,body.species),words:`${VARIETIES[body.species]}, ${body.length} cm`})),give(f){stream.remove(pail.take(f.id));},goTo(to){rested();if(!walking.enabled){stand();walking.set(true);}walking.goTo(to);},
 // In a conversation the visitor's own figure turns to whoever they talk with, waves hello and speaks with its hands.
 face(to,dt){if(!walking.enabled||walking.moving||atWork()||devotee.busy)return;const p=listener.root.position,r=listener.root.rotation,way=Math.atan2(to.x-p.x,to.z-p.z)-r.y;r.y+=Math.atan2(Math.sin(way),Math.cos(way))*(1-Math.exp(-dt*6));},says(what){if(!atWork()&&!devotee.busy)listener.act(what==='hello'?'wave':'talk',1.5);}},onFollow(on){if(on){rested();if(walking.enabled)walking.set(false);cinematic(false);document.body.classList.add('exploring');zoom.stop();}}});
// Walls the camera would sink into on its way round: it rises over the roof instead. x, z, reach and height of each building.
const roofs=[...hutPlaces.map(h=>[h.x,h.z,7,11.5]),[-18,-18,9.5,11.5],[pagoda.x,pagoda.z,9,19],...shelterPlaces.map(s=>[s.x,s.z,3.6,4.8]),...village.roofs];
const overRoofs=p=>{let top=0;if(!onFoot()&&!listenerActive&&!villagers.following)for(const [x,z,reach,height] of roofs)top=Math.max(top,height*(1-THREE.MathUtils.smoothstep(Math.hypot(p.x-x,p.z-z),reach*.72,reach*1.7)));return top?top+ground(p.x,p.z):0;};
/** Far off, the camera stays above the valley; close to a branch it may look up from below. */
function bounds(){
 const near=zoom.closeness;controls.maxPolarAngle=Math.PI*THREE.MathUtils.lerp(panel.photo?.56:ferry.on?.5:onFoot()?.46:.53,.74,near);
 const floor=listenerActive?.35:panel.photo?.45:atWork()?.55:walking.enabled?THREE.MathUtils.lerp(1,.4,near):THREE.MathUtils.lerp(1.5,.5,near);
 const wetTop=inRiver(camera.position.x,camera.position.z)?waterAt(camera.position.z)+Math.min(floor,.45):.1+floor,least=Math.max(landAt(camera.position.x,camera.position.z)+floor,wetTop,zoom.closeness<.05?overRoofs(camera.position):0);if(camera.position.y<least){camera.position.y=least;camera.lookAt(controls.target);}
}
// Up at the bell tower the camera stays on this side of the walls: it comes closer to whoever is walking there and looks down on
// them a little, and draws back to where it was as soon as there is room. `whole` is the arm it would have, `drawn` where it was put.
const rein={share:1,whole:new THREE.Vector3(),drawn:new THREE.Vector3(),held:false};
function unrein(){if(rein.held&&camera.position.distanceToSquared(rein.drawn)<1e-9)camera.position.copy(controls.target).add(rein.whole);rein.held=false;}
function besideTower(dt){
 const c=camera.position,t=controls.target,near=!flight&&!resetting&&Math.hypot(t.x-bellAt.x,t.z-bellAt.z)<32&&(onFoot()||inTower(c.x,c.z)),free=near?clearOfTower(t,c):1;
 rein.share=near?Math.min(free,rein.share+(1-rein.share)*(1-Math.exp(-dt*3.5))):1;if(rein.share>.998)return;
 const w=rein.whole.copy(c).sub(t),wide=Math.max(1e-6,Math.hypot(w.x,w.z)),reach=Math.max(.3,wide*rein.share),up=Math.max(w.y*rein.share,Math.sqrt(Math.max(0,Math.min(2.6,w.length())**2-reach*reach)));
 c.set(t.x+w.x/wide*reach,t.y+up,t.z+w.z/wide*reach);camera.lookAt(t);rein.drawn.copy(c);rein.held=true;
}
const gusts=()=>Math.max(0,settings.wind+weather.breeze)+weather.storm*Math.max(0,1.45-settings.wind)+weather.rain*.15;
// The cinematic camera drifts from side to side across the opening view: river, tree and mountain never leave the picture.
const homeward=Math.atan2(start.x-target.x,start.z-target.z);let drift=.22;
function sweep(dt){const off=THREE.MathUtils.euclideanModulo(controls.getAzimuthalAngle()-homeward+Math.PI,Math.PI*2)-Math.PI;if(off>.42)goal=.22;else if(off<-.30)goal=-.22;drift+=(goal-drift)*Math.min(1,dt*.5);controls.autoRotateSpeed=drift;}
let goal=.22;
function cinematic(on){settings.cinematic=on;$('cinematic').setAttribute('aria-checked',String(on));controls.autoRotate=on;controls.autoRotateSpeed=drift;}
$('cinematic').addEventListener('click',()=>cinematic(!settings.cinematic));{const explore=()=>{cinematic(false);document.body.classList.add('exploring');};controls.addEventListener('start',explore);input.when('press',()=>{if(controls.enabled)explore();},40);}
let resetting=false,flight=null,listenShot=null,listenerSeconds=0,listenerActive=false,musicPlaying=false,seatIndex=0,seatOffset=0,avatarUnlocked=false;
const shotPosition=new THREE.Vector3(),shotTarget=new THREE.Vector3();
/** Whether the visitor is in the valley, and with them the joystick and the row of things to do. */
function unlock(on){avatarUnlocked=on;walking.setAvailable(on);$('avatar-tools').hidden=!on;}
function returnToLandscape(){
 panel.closePhoto();unlock(false);
 rested();walking.set(false);
 $('activity-status').textContent='';listenShot=null;listenerActive=false;listener.root.visible=false;controls.enabled=false;controls.maxDistance=85;
 villagers.leave();zoom.stop();cinematic(false);document.body.classList.remove('exploring','listening');resetting=true;flight=null;
 window.dispatchEvent(new Event('anshu:listen-cancel'));
}
/** Among the people cutting rice, with the mountain behind them. Whoever is on foot stays where they are and is told where to go. */
function toPaddies(){
 const busy=world.people.reduce((n,p)=>{const at=p.plan?.steps.find(s=>/^paddy/.test(s.at))?.at;if(at)n[at]=(n[at]??0)+1;return n;},{}),field=[...paddies].sort((a,b)=>(busy[b.id]??0)-(busy[a.id]??0)||(world.land.fields[b.id].stage==='ripe')-(world.land.fields[a.id].stage==='ripe'))[0];
 $('activity-status').textContent='The rice is ripe, and everybody is out cutting it.';if(onFoot()||listenerActive||dive.on||panel.photo||listenShot){$('activity-status').textContent='The rice is ripe, and everybody is cutting it: over in the paddies, west of the square.';return;}
 villagers.leave();zoom.stop();cinematic(false);resetting=false;flight=null;controls.enabled=true;document.body.classList.add('exploring');controls.target.set(field.x,field.level+.5,field.z-1);camera.position.set(field.x+4.5,field.level+4.4,field.z+12.5);camera.lookAt(controls.target);
}
/** Up to the bell tower: one long flight that rises over the roofs, or a plain cut for whoever wants no motion. */
function visitBell(){
 if(listenShot||resetting||flight||panel.photo)return;if(listenerActive)stand();rested();if(walking.enabled)walking.set(false);villagers.depart();zoom.stop();cinematic(false);panel.collapse(true);document.body.classList.add('exploring');
 const seat=offHill(6,50);controls.enabled=false;controls.maxDistance=85;
 // Whoever is in the valley comes along: they are standing at the head of the stairs by the time the tower fills the view, and can walk about or back down.
 const bring=avatarUnlocked&&listener.root.visible&&Math.hypot(listener.root.position.x-bellAt.x,listener.root.position.z-bellAt.z)>14?()=>{const p=offHill(-.9,5.7);listener.root.position.set(p.x,walkHeight(p.x,p.z),p.z);listener.root.rotation.y=bellHill.angle;listener.walk(0,false);$('activity-status').textContent='You are on the terrace of the bell tower. Walk around up here, or take the stairs down to the valley.';}:null;
 flight={bring,from:camera.position.clone(),look:controls.target.clone(),to:new THREE.Vector3(seat.x,bellAt.y+6,seat.z),aim:new THREE.Vector3(bellAt.x,bellAt.y-4,bellAt.z),at:matchMedia('(prefers-reduced-motion:reduce)').matches?1:0,long:2.4+camera.position.distanceTo(bellAt)/70};
}
function stand(){
 if(!avatarUnlocked)return;
 const early=!!listenShot;rested();
 if(listenerActive){const p=upFrom(benchPlaces[seatIndex],seatOffset);scene.add(listener.root);listener.root.position.set(p.x,walkHeight(p.x,p.z),p.z);listener.root.rotation.y=benches[seatIndex].rotation.y;}
 listenerActive=false;listenShot=null;resetting=false;flight=null;controls.enabled=true;cinematic(false);listener.walk(0,false);
 document.body.classList.remove('listening');document.body.classList.add('exploring');
 // Up again before they had quite sat down: the song they asked for plays all the same.
 if(early)window.dispatchEvent(new Event('anshu:listen-ready'));
}
/** Straight into the valley, without the bench and the music first: the visitor gets up from the bench they would have sat on. */
function appear(){if(avatarUnlocked)return;listener.root.visible=listenerActive=true;unlock(true);}
// Messages leave by themselves once read, except while a line is in the water.
let hush=0;new MutationObserver(()=>{clearTimeout(hush);if($('activity-status').textContent)hush=setTimeout(()=>{if(!fishing.busy&&!cookout.busy)$('activity-status').textContent='';},7000);}).observe($('activity-status'),{childList:true,characterData:true,subtree:true});
for(const name of ['walk-toggle','walk-open'])$(name).addEventListener('click',()=>{
 const wasWalking=walking.enabled;appear();stand();if(!wasWalking){villagers.leave();if(mobile)villagers.shut();}walking.set(!wasWalking);
 window.dispatchEvent(new Event('anshu:leave-seat'));
 panel.collapse(true);
});
window.addEventListener('anshu:stand',()=>{stand();walking.set(false);});
$('reset').addEventListener('click',returnToLandscape);
window.addEventListener('anshu:listen-exit',returnToLandscape);
window.addEventListener('anshu:music-state',event=>{musicPlaying=event.detail.playing;});
function sit(index=0,offset=0){
 if(listenShot)return;
 rested();villagers.leave();walking.set(false);resetting=false;flight=null;cinematic(false);controls.enabled=false;zoom.stop();seatIndex=index;seatOffset=offset;
 listenerActive=true;listenerSeconds=0;listener.root.visible=true;
 benches[index].add(listener.root);listener.root.position.set(offset,0,0);listener.root.rotation.set(0,0,0);
 scene.updateMatrixWorld(true);shotPosition.set(mobile?-4.2:-3.8,mobile?3.3:2.8,mobile?9:6.2);benches[index].localToWorld(shotPosition);shotTarget.set(0,.95,0);benches[index].localToWorld(shotTarget);
 listenShot={position:camera.position.clone(),target:controls.target.clone()};
 document.body.classList.add('exploring','listening');
 panel.collapse(true);
}
// Already on the bench: the music can start at once.
window.addEventListener('anshu:listen-request',()=>{if(listenerActive&&!listenShot)window.dispatchEvent(new Event('anshu:listen-ready'));else sit(seatIndex);});
function goBench(index,offset=0){
 appear();stand();if(!walking.enabled)walking.set(true);const approach=benches[index].localToWorld(new THREE.Vector3(offset,0,1.6));
 if(!walking.goTo({x:approach.x,z:approach.z},()=>sit(index,offset)))$('activity-status').textContent='Move to clear ground and try the bench again.';
}
$('bench-go').addEventListener('click',()=>{window.dispatchEvent(new Event('anshu:leave-seat'));goBench(+$('bench-choice').value);});
// ── Into the river ──
// The visitor sees it with their own eyes, so their figure is not in the picture meanwhile; on the bank again they stand where they went in.
const padHint=$('walk-pad').querySelector('small'),walkHint=padHint.textContent,wasOnFoot={on:false,shown:false},swimRay=new THREE.Ray();
const dive=makeDive({camera,controls,input,river,under,pad,stones:meadow.stones,calm:()=>calmly.matches,sound:(kind,much)=>ambience.tackle(kind,much),
 ray(from,along,far){swimRay.origin.copy(from);swimRay.direction.copy(along);return solids.cast(swimRay,far)?.distance??null;},
 before(){villagers.leave();if(panel.photo)panel.closePhoto();if(listenerActive){window.dispatchEvent(new Event('anshu:leave-seat'));stand();}rested();resetting=false;flight=null;zoom.stop();cinematic(false);panel.collapse(true);document.body.classList.add('exploring');if(!$('music-card').hidden)$('music-minimize').click();wasOnFoot.on=walking.enabled;wasOnFoot.shown=listener.root.visible;if(walking.enabled)walking.set(false);listener.root.visible=false;controls.maxDistance=85;padHint.textContent='Drag to swim · WASD / arrows';$('dive-toggle').setAttribute('aria-pressed','true');$('dive-toggle').textContent='Get out';pad.say(input.device==='touch'?'Drag to look, joystick to swim where you look.':`Swim where you look with ${['forward','left','back','right'].map(k=>keyName(input.settings.keys(k)[0])).join('')} · ${keyName(input.settings.keys('jump')[0])} for air · Esc to get out`);},
 after(back){listener.root.visible=wasOnFoot.shown;padHint.textContent=walkHint;$('dive-toggle').setAttribute('aria-pressed','false');$('dive-toggle').textContent='Dive';walking.setAvailable(avatarUnlocked);if(wasOnFoot.on&&back)walking.set(true);if(back)pad.say('The sun feels warm on wet hair.');}});
$('dive-toggle').addEventListener('click',()=>{if(dive.on)return dive.leave();const from=dubki.on||ferry.on?listener.root.position.clone():null;dubki.swimOff();dive.enter(from??(walking.enabled?listener.root.position:null));});
// ── Out in the boat ──
const ferry=makeFerry({world,boat,avatar:listener,walking,camera,controls,input,pad,pail,stream,river,fishing,stones:meadow.stones,sound:(kind,much)=>ambience.tackle(kind,much),begin:()=>outing.begin(),ready:()=>avatarUnlocked&&walking.enabled&&!listenShot&&!dive.on&&!fishing.active&&!cookout.active&&!resting.active&&!attire.changed,still:outing.still,calm:()=>calmly.matches,others:()=>company.boats(),advice:(x,z)=>village.schools.advice(x,z),
 before(){villagers.leave();panel.collapse(true);if(!$('music-card').hidden)$('music-minimize').click();padHint.textContent='Drag to steer · WASD / arrows';},after(){padHint.textContent=walkHint;}});
// The bath at the temple steps; from there one can also swim off.
const dubki=makeDubki({world,village,avatar:listener,attire,fetch:then=>devotee.fetch(then),swims:()=>dive.on,walking,camera,controls,input,pad,river,under,group:devotee.group,sound:(kind,much)=>ambience.tackle(kind,much),begin:()=>outing.begin(),ready:()=>avatarUnlocked&&walking.enabled&&!listenShot&&!dive.on&&!fishing.active&&!cookout.active&&!resting.active&&!ferry.on,calm:()=>calmly.matches,others:()=>company.spots()});$('dive-look').addEventListener('click',()=>{if(!dive.on)dive.enter();});
// ── Home, on the sofa ──
// The television shows the village as it is just now, so for as long as somebody watches, the valley's camera belongs to the station.
const gazeRay=new THREE.Ray(),paper=new THREE.Color(),sunIn=new THREE.Color();indoors=makeHome({renderer,scene,camera,controls,input,pad,avatar:listener,walking,world,crowd:village.crowd,lite,film,calm:()=>calmly.matches,appear,begin:()=>outing.begin(),sound:(kind,much)=>ambience.tackle(kind,much),
 sight(from,to){gazeRay.origin.set(from.x,from.y,from.z);gazeRay.direction.set(to.x-from.x,to.y-from.y,to.z-from.z);const far=gazeRay.direction.length();gazeRay.direction.divideScalar(far||1);return !solids.cast(gazeRay,far);},
 fit(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();applyQuality(qualityIndex);adaptive.reset();pacer.reset();},cut(){newPlace=true;river.refresh();shadowsRest=0;shadowsDue=true;},
 before(){villagers.leave();if(panel.photo)panel.closePhoto();zoom.stop();cinematic(false);panel.collapse(true);document.body.classList.add('exploring');if(!$('music-card').hidden)$('music-minimize').click();},
 after(back){walking.setAvailable(avatarUnlocked);if(back){walking.set(true);pad.say('The same village, without the glass in front of it.');}},
 daylight(){const {state}=sky,bright=(1-veiled)*(1-state.night);return {ambient:paper.copy(state.ambient).multiplyScalar(state.exposure),direct:sunIn.copy(state.sunColor).multiplyScalar(state.intensity*state.exposure),sun:THREE.MathUtils.smoothstep(bright,.35,.95)*THREE.MathUtils.smoothstep(state.direction.y,.02,.14),lamp:THREE.MathUtils.smoothstep(lampTime(),.585,.70),hour:world.now.hour,wind:gusts()};}});
const onBridge=p=>Math.abs(p.z-bridge.z)<2.2&&Math.abs(p.x-riverX(p.z))<riverWidth(p.z)+1.5;
const riverNear=p=>{const off=Math.abs(p.x-riverX(p.z))-riverWidth(p.z);return p.z>SWIM.from&&p.z<SWIM.to&&off<1.9&&!onBridge(p)?{far:2.15+Math.max(0,off)*.2,words:'Dive in',act:()=>dive.enter(p)}:null;};
// ── One key for whatever is close by ──
input.pans=()=>controls.enablePan;input.capture=()=>!panel.photo;input.when('walk',down=>{if(!down)return false;$('walk-open').click();return true;});
input.when('interact',down=>{if(!down||!villagers.open||!walking.enabled)return false;villagers.shut();return true;},5);
// One key or button opens a line to write in, or first the chat, where one gives a name.
input.when('talk',down=>{if(!down||$('avatar-tools').hidden)return false;company.talk();return true;});
// Whoever jumps has finished praying.
input.when('jump',down=>{if(down&&devotee.busy)devotee.stop();return false;},5);
const nearby=makeNearby({input,at:()=>walking.enabled&&!walking.pending&&!atWork()&&!devotee.busy&&!panel.photo&&!villagers.open?listener.root.position:null,offers:[
 p=>{let who=null,near=2.3;for(const a of village.crowd.around(p.x,p.z,2.3)){const far=Math.hypot(a.x-p.x,a.z-p.z);if(far<near){near=far;who=a;}}return who&&{far:near-.7,words:`Talk to ${who.p.name.split(' ')[0]}`,act:()=>{input.lock.leave();villagers.meet(who.p.id);}};},
 p=>{const c=villagers.counterAt(p);return c&&{far:c.far-1,words:`Trade at ${c.place.name}`,act:()=>{input.lock.leave();villagers.openCounter(c.id);}};},
 p=>devotee.here(p),
 p=>dubki.here(p),
 p=>ferry.here(p),
 p=>indoors.here(p),
 p=>{let far=2.3,seat=-1;benches.forEach((_,i)=>{const d=Math.hypot(benchPlaces[i].x-p.x,benchPlaces[i].z-p.z);if(d<far){far=d;seat=i;}});return seat<0?null:{far,words:'Sit down',act:()=>goBench(seat,company.placeOn(seat)??0)};},
 p=>{const far=Math.hypot(hearth.x-p.x,hearth.z-p.z);return far<2.7?{far:far-.4,words:'Tend the fire',act:()=>cookout.start()}:null;},
 p=>fishing.near(p)?{far:2.2,words:'Fish here',act:()=>fishing.start()}:null,
 riverNear]});
const controlCard=makeControlCard({input,settings:feel});
window.addEventListener('anshu:join-bench',event=>goBench(event.detail.bench, .65));
const shift=offset=>{seatOffset=offset;if(listenerActive)listener.root.position.x=offset;};
window.addEventListener('anshu:host-bench',()=>shift(-.65));
// Sit: on the bench one stands at, or else wherever one is; and up again from either.
let down=false;const sitButton=()=>{const now=resting.seated||listenerActive;if(now===down)return;down=now;$('sit-toggle').textContent=now?'Stand up':'Sit';$('sit-toggle').setAttribute('aria-pressed',String(now));};
$('sit-toggle').addEventListener('click',()=>{
 if(resting.seated)return resting.stand();if(resting.busy)return resting.stand(true);
 const leave=()=>window.dispatchEvent(new Event('anshu:leave-seat'));if(listenerActive){leave();stand();walking.set(true);return;}
 const p=listener.root.position,near=benchPlaces.findIndex(b=>Math.hypot(b.x-p.x,b.z-p.z)<2.4),free=near<0?null:company.placeOn(near);if(free===null)return resting.sit();leave();goBench(near,free);
});
/** Whoever joins the others online comes into the valley as well, on the bench under the old tree until they get up. */
function arrive(){if(avatarUnlocked||listenShot)return;seatIndex=0;seatOffset=company.placeOn(0)??0;benches[0].add(listener.root);listener.root.position.set(seatOffset,0,0);listener.root.rotation.set(0,0,0);listenerSeconds=10;appear();}
const beside=new THREE.Vector3(),company=makeCompany({scene,camera,avatar:listener,benches,stream,river,ecosystem,fire,pail,walking,fishing,cookout,resting,devotee:{tell:()=>dubki.tell()??devotee.tell(),wear:()=>attire.tell()},ferry,wears:(id,wear,at)=>leftBy(world,village,id,wear,at,shirtOf(id)),pours:from=>{village.temple.poured=from;},ringing:kind=>({ring:ringBell,light:lightLamp,jal:offerJal,float:floatLamp}[kind]?.(world,'friend')),dress:addAtmosphere,say:pad.say,sound:(kind,much)=>ambience.tackle(kind,much),
 me:{partner:()=>{const a=villagers.partner;return a&&beside.set(a.x,a.y+(a.sits?1.1:1.5)*a.size,a.z);},seat:()=>({visible:avatarUnlocked&&!indoors.on,seated:listenerActive,bench:seatIndex,offset:seatOffset}),shift,arrive,goBench,up(){stand();walking.set(true);},open:(x,z)=>canWalk(x,z)&&!bumps({x:x-.25,z},{x:x+.25,z})}});
$('benches-toggle').addEventListener('click',()=>{$('bench-panel').hidden=!$('bench-panel').hidden;$('benches-toggle').setAttribute('aria-expanded',String(!$('bench-panel').hidden));});
$('benches-close').addEventListener('click',()=>{$('bench-panel').hidden=true;$('benches-toggle').setAttribute('aria-expanded','false');});
window.addEventListener('anshu:bench-focus',()=>{$('bench-panel').hidden=false;$('benches-toggle').setAttribute('aria-expanded','true');});
$('fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{$('fullscreen').title='Fullscreen is unavailable in this preview';}});
document.addEventListener('fullscreenchange',()=>{$('fullscreen').setAttribute('aria-label',document.fullscreenElement?'Exit fullscreen':'Enter fullscreen');});
function fit(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);applyQuality(qualityIndex);}
// On phones the address bar and keyboard slide in and out: wait until they have settled.
let settling=0;window.addEventListener('resize',()=>{if(!lite)return fit();clearTimeout(settling);settling=setTimeout(()=>{fit();draw();pacer.reset();},120);});
document.addEventListener('visibilitychange',()=>{adaptive.reset();pacer.reset();});

const clock=new THREE.Clock();let wasUnder=false;let elapsed=0,lastKept=0;const press=new THREE.Vector3(),windSample={},breeze={};
const ease=(name,goal,rate,dt)=>{const before=weather[name];weather[name]+=(goal-before)*(1-Math.exp(-dt*rate));if(Math.abs(goal-weather[name])<.002)weather[name]=goal;return weather[name]!==before;};
/** What the plants show of the year; on the first of April all of it reads as it always has. */
let dressed=0;
function yearNow(world){const y=world.now.turn,{blossom,leaf,autumn,flowers,green}=world.signs,s=THREE.MathUtils.smoothstep,wither=s(y,.62,.78)*(1-s(y,.93,.995)),lush=s(y,.1,.24)*(1-s(y,.5,.62));shared.uYear.value.set(blossom,lush,wither,autumn);{const crowns=blossom+leaf+autumn-wither;if(Math.abs(crowns-dressed)>.02){dressed=crowns;shadowsDue=true;}}shared.uSeason.value.set(blossom,green,autumn,weather.lying);shared.uFlora.value=Math.min(1,flowers*2.3)*(1-weather.lying);
 const full=Math.max(blossom,leaf*.95,autumn*.8,lite?.006:.02);for(const tree of cherries)if(Math.abs(tree.state.bloom-full)>.01){tree.state.bloom=full;tree.apply();}return {blossom,autumn};}
// How much sky a spot sees, read back from the same picture the shaders use: the eye opens indoors and under the crown.
let openness=null;function openHere(p){if(siteAt(p.x,p.z)&&p.y<ground(p.x,p.z)+3.2)return .12;if(!openness){const image=shared.uOpen.value.image;if(!image?.width||image.data)return 1;const sheet=document.createElement('canvas');sheet.width=image.width;sheet.height=image.height;const pen=sheet.getContext('2d',{willReadFrequently:true});pen.drawImage(image,0,0);openness={size:image.width,data:pen.getImageData(0,0,image.width,image.height).data};}
 const {size,data}=openness,u=Math.floor((p.x+64)/128*size),v=Math.floor((p.z+76)/128*size);if(u<0||v<0||u>=size||v>=size)return 1;const i=(v*size+u)*4,high=p.y-ground(p.x,p.z);return high>9?1:(data[i]+(data[i+1]-data[i])*Math.min(1,high/4))/255;}
const gazeNow=new THREE.Vector3(),focusAt=new THREE.Vector3(),sunRight=new THREE.Vector3(),sunUp=new THREE.Vector3(),SHADE_HOME=new THREE.Vector3(0,2,-7);
/** The sun's shadow map covers seventy-six metres: past the old village it goes where the visitor goes, in whole texels so edges stand still. */
function shadeFollows(){
 camera.getWorldDirection(gazeNow);focusAt.copy(camera.position).addScaledVector(gazeNow,Math.min(16,camera.position.distanceTo(controls.target)));const out=Math.hypot(focusAt.x-SHADE_HOME.x,focusAt.z-SHADE_HOME.z);focusAt.y=Math.max(2,out<24?2:landAt(focusAt.x,focusAt.z));if(out<24||camera.position.y-Math.max(0,landAt(camera.position.x,camera.position.z))>34)focusAt.copy(SHADE_HOME);
 const way=focusAt.distanceTo(sun.target.position);if(way<(focusAt.equals(SHADE_HOME)?.01:5))return;
 const texel=76/sun.shadow.mapSize.x;sunRight.set(0,1,0).cross(sky.state.direction).normalize();sunUp.copy(sky.state.direction).cross(sunRight);for(const axis of [sunRight,sunUp]){const along=focusAt.dot(axis),home=SHADE_HOME.dot(axis);focusAt.addScaledVector(axis,Math.round((along-home)/texel)*texel+home-along);}
 sun.target.position.copy(focusAt);sun.target.updateMatrixWorld();sun.position.copy(sky.state.direction).multiplyScalar(130).add(sun.target.position);shadowsDue=true;shadowsRest=0;
}
function mirrorPrepare(){for(const tree of cherries)tree.mirror(true);village.mirror(true);birds.mirror(true);}
function mirrorFinish(){for(const tree of cherries)tree.mirror(false);village.mirror(false);birds.mirror(false);}
// The sun stands still between changes of light, so its shadows are drawn once and kept.
let shadowsRest=0;
/** Nose to petal: the river is a glimpse between flowers, its reflection can wait. */
const amid=()=>closeup.kinds[1].mesh.visible;
function frameUp(out=null){if(out)frameSize.set(out.width,out.height);else renderer.getDrawingBufferSize(frameSize);shared.uFrame.value.x=1/frameSize.x;shared.uFrame.value.y=1/frameSize.y;}
const frameSize=new THREE.Vector2();
// Near things first: what stands behind a tree, a house or a tuft of grass is then never shaded at all.
const behind=[[/^(near grass|far grass|turf|nanohana|daisy|lilac|clover|resting petals)$/,1],[/^(conifers|broadleaf trees)$/,2],[/^river bank$/,3],[/^(hills|river bed)$/,4]];
scene.traverse(o=>{if(o.isMesh&&!o.renderOrder&&!o.material.transparent)for(const [name,order] of behind)if(name.test(o.name))o.renderOrder=order;});
// Drawn before anything else and right after the sun's shadow map: hands a fresh map to everyone who looks it up by hand.
let recast=false;const herald=new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,0,0,0,0,0,0],3)),new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false,fog:false}));
herald.name='herald';herald.frustumCulled=false;herald.renderOrder=-1e6;herald.layers.set(2);herald.onBeforeRender=()=>{if(!recast)return;recast=false;shaded();occluders.update();};scene.add(herald);
function shaded(){shared.uShade.value=sun.shadow.map?.texture??null;shared.uShadeAt.value=sun.shadow.matrix;}
function drawLite(alone=false,out=null){
 settleStill(still,camera.position);
 if(shadowsDue&&--shadowsRest<=0){recast=renderer.shadowMap.needsUpdate=true;shadowsDue=false;shadowsRest=5;}
 river.reflect(camera,amid()?16:4,mirrored.prepare,mirrored.finish,3);
 if(renderFrame%3===1||alone)fogbank.update(camera);
 frameUp(out);renderer.setRenderTarget(out);renderer.render(scene,camera);renderer.setRenderTarget(null);shaded();
}
/** `still`: a picture that stands alone, so nothing in it may be left over from the frames before. */
function draw(still=false){if(indoors.inside)indoors.draw(still);else film(null,still);}
/** The valley as its camera sees it: on the screen, or into the picture `out` for the television. */
function film(out=null,still=false){
 if(lite)return drawLite(still,out);
 const every=qualityLevels[qualityIndex].reflectionEvery;
 if(shadowsDue||renderFrame%[6,3,2][qualityIndex]===0){renderer.shadowMap.needsUpdate=true;recast=renderer.shadowMap.enabled;shadowsDue=false;}
 river.reflect(camera,amid()?every*4:every,mirrorPrepare,mirrorFinish);
 fogbank.update(camera);frameUp(out);
 if(qualityLevels[qualityIndex].effects)post.render(elapsed,out);else{renderer.setRenderTarget(out);renderer.render(scene,camera);}renderer.setRenderTarget(null);
 shaded();
}
/** What hands have done since the last frame reaches the camera here and nowhere else, whether anybody walks or not. */
function steer(dt){input.update(dt);if(frozen)return;controls.smoothing=feel.smoothing*(onFoot()?.25:1.2);const {yaw,pitch,slide}=input.look;controls.turn(yaw,pitch);if(slide)controls.slide(slide.x,slide.y,innerHeight);}
const flock={},about={people:village.crowd.actors,dog:village.beasts.dog,cats:village.beasts.cats},guestAt=Object.assign(new THREE.Vector3(),{sitting:false});
function advance(rawDt){
 // The valley slows down rather than skip when a machine can't keep up; whoever walks or looks around does not.
 const dt=Math.min(rawDt,.05),real=Math.min(rawDt,.25);elapsed+=dt;renderFrame++;steer(real);
 // Weather eases in and out; the ground takes its time to soak and to dry.
 others(dt);hours.update(dt);const own=weather.name==='living',c=world.climate,pick=name=>weather.name===name?1:0,step=THREE.MathUtils.smoothstep;if(c.pinned!==(FRONT[weather.name]??null)){c.pinned=FRONT[weather.name]??null;if(own)clearSpell(c,world.now);}
 let changed=ease('rain',own?step(c.rain,.1,5):Math.max(pick('rain'),pick('thunder')),.9,dt);changed=ease('mist',own?c.mist*.95:pick('mist'),.8,dt)||changed;changed=ease('storm',own?Math.max(step(c.wind,.62,1)*.55,c.storm*.8):Math.max(pick('storm'),pick('thunder')*.8),1.1,dt)||changed;
 changed=ease('grey',own?step(c.cloud,.5,1)*.62:pick('thunder')*.9,.7,dt)||changed;changed=ease('snow',own?Math.min(1,c.snowfall/1.4):pick('snow'),.7,dt)||changed;ease('breeze',own?(c.wind-.35)*.55:0,.5,dt);
 weather.lying+=(Math.max(c.snow,pick('snow')*.85)-weather.lying)*(1-Math.exp(-dt*(pick('snow')?.12:.5)));if(own)weather.wet+=(Math.max(c.wet,weather.rain)-weather.wet)*(1-Math.exp(-dt*.3));else ease('wet',weather.rain,weather.rain>.4?.35:.07,dt);
 // Lightning: struck by the climate, seen at once, heard when the sound gets here.
 if(c.flash>0){storm.strike(c.flash,camera);c.flash=0;}storm.update(dt);sky.uniforms.flash.value=storm.light*.55;scene.environmentIntensity=eye.env*(1+storm.light*2.4);if(sky.nine)sky.nine.intensity=1+storm.light*1.6;
 if(changed)light();
 const wind=gusts();shared.uTime.value=elapsed;shared.uWind.value=wind;blow(dt,sampleWind(elapsed,0,0,wind,breeze));shared.uWet.value=weather.wet;shared.uRain.value=weather.rain;const year=yearNow(world),shed=Math.max(year.blossom,year.autumn*.55);shared.uPetals.value=Math.min(1.35,.35+settings.petals*.75+weather.storm*.4)*shed;
 air.set(weather.rain,Math.max(weather.storm,settings.petals*(.05+.14*Math.min(1,wind))*(1-weather.rain*.8))*shed,weather.snow);motes.update(camera,controls.target);air.update(camera,controls.target,clouded);
 spate.update(dt,c.high??0);river.update(dt,settings.river*(1+weather.rain*.3+spate.much*.9),wind);
 crossing.update(world.now.yearDay);
 petals.update(dt,elapsed,wind,Math.min(1.2,settings.petals+weather.storm*.4)*shed,settings.river);petals.resting.visible=petals.raft.visible=shed>.04;
 ecosystem.update(dt,elapsed,{...settings,wind,rain:weather.rain});nightSky.update(elapsed,camera);sky.update(dt,wind);
 // Rain, and then the sun: whoever turns around sees it.
 {const {direction,night}=sky.state,day=daysIn(world.now.turn);rainbow.update(dt,camera,{rain:weather.rain,cover:veiled,night,direction,sun:bowLight.copy(sky.state.sunColor).multiplyScalar(lite?.13:.42),season:1-step(day,228,234)*(1-step(day,336,345))});if(rainbow.much<.05)bowSeen=false;else if(rainbow.much>.55&&!bowSeen){bowSeen=true;almanac.say({kanji:'虹',words:rainbow.before(camera)?'A rainbow':'A rainbow, somewhere behind you'});}}
 const lamps=lampTime();shared.uLamps.value=THREE.MathUtils.smoothstep(lamps,.56,.9)*1.6*(1+Math.sin(elapsed*2.1)*.012);house.update({...settings,day:lamps},elapsed);scenery.update(lamps,elapsed);shelters.update(lamps,elapsed);const dark=afterDark(settings.day);village.update(dt,THREE.MathUtils.smoothstep(lamps,.56,.9),camera,onFoot()?listener.root.position:villagers.partner?listener.root.getWorldPosition(standsAt):null,clouded);lightGate(dark,village.life.feast.lit);japan.update(lamps,elapsed,dark);
 strikeHour(dt,lamps,dark);
 if(listenerActive){
  listenerSeconds+=dt;listener.update(listenerSeconds,musicPlaying);
  if(listenShot){const t=THREE.MathUtils.clamp(listenerSeconds/4.6,0,1),smooth=t*t*t*(t*(t*6-15)+10);
  camera.position.lerpVectors(listenShot.position,shotPosition,smooth);controls.target.lerpVectors(listenShot.target,shotTarget,smooth);
  camera.lookAt(controls.target);
  if(listenerSeconds>=5.35){listenShot=null;unlock(true);controls.enabled=true;window.dispatchEvent(new Event('anshu:listen-ready'));}
  }
 }
 if(flight){const f=flight,u=f.at=Math.min(1,f.at+dt/f.long),e=u*u*u*(u*(u*6-15)+10);camera.position.lerpVectors(f.from,f.to,e);camera.position.y+=Math.sin(Math.PI*e)*14;controls.target.lerpVectors(f.look,f.aim,e);if(u>.6&&f.bring){f.bring();f.bring=null;}if(u===1){flight=null;controls.enabled=true;}}
 if(resetting){camera.position.lerp(start,1-Math.exp(-dt*4));controls.target.lerp(target,1-Math.exp(-dt*4));if(camera.position.distanceTo(start)<.04){resetting=false;controls.enabled=true;}}
 unrein();sitButton();if(!dive.on&&!dubki.on&&!ferry.on&&!indoors.inside)walking.update(real);devotee.update(dt);dubki.update(real,!frozen&&!listenShot);ferry.update(dt,elapsed,!frozen&&!listenShot);if(resting.busy)resting.update(dt);else if(avatarUnlocked&&!walking.enabled&&!listenerActive&&!atWork()&&!dive.on&&!indoors.inside)listener.walk(0,false);if(!frozen)zoom.update(real);nearby.update(real);controlCard.update(real);
 if(settings.cinematic)sweep(dt);
 if(!listenShot&&!frozen){if(!resetting&&!flight)villagers.update(dt);controls.update(real);}subtitles.update(dt,onFoot()?listener.root.position:null);almanac.update(dt);stillness.update(real);
 if(!listenShot&&!frozen){if(dive.on)dive.update(real);else if(!dubki.on&&!indoors.inside){bounds();besideTower(real);}}indoors.update(dt,real);
 {// Leaning in: room for petals right before the lens, and on the full build a soft background behind them.
  const reach=camera.position.distanceTo(controls.target),macro=listenShot||dive.on||dubki.on||indoors.inside?0:1-THREE.MathUtils.smoothstep(reach,.45,1.9),lens=under.on||dive.on||dubki.on?.05:THREE.MathUtils.lerp(.2,.05,macro);
  if(Math.abs(lens-camera.near)>.004){camera.near=lens;camera.updateProjectionMatrix();}
  // The eye opens a little in the shade of the crown.
  shadeFollows();{const dim=1-openHere(camera.position),glare=Math.max(0,camera.getWorldDirection(gazeNow).dot(sky.state.direction))**6*(1-sky.state.night),want=1+dim*.42*(1-sky.state.night*.6)-glare*.05;eye.adapt+=(want-eye.adapt)*(capture&&!hours.state.flowing||newPlace?1:1-Math.exp(-dt*(want>eye.adapt?.8:2.2)));}
  const wide=eye.day*eye.adapt*(1+((lite?.2:.07)+.22*post.settings.night)*zoom.closeness*(listenShot?0:1));if(Math.abs(wide-eye.now)>.002){eye.now=wide;renderer.toneMappingExposure=post.settings.exposure=wide;}
  if(!panel.photo){post.settings.blur=qualityLevels[qualityIndex].effects?macro*.3:0;post.settings.focus=reach;}
  newPlace=false;
 }
 under.update(dt,camera,{night:sky.state.night,day:1-veiled*.8,ambient:river.uniforms.ambient.value});if(under.on!==wasUnder){wasUnder=under.on;light();}
 closeup.update(camera);
 // Grass gives way under whoever is walking.
 [listener,...company.figures].slice(0,4).forEach((visitor,i)=>{const on=visitor.root.visible;if(on)visitor.root.getWorldPosition(press);shared.uPress.value[i].set(on?press.x:0,on?press.z:0,on?1:0);});
 shared.uSight.value.w+=((onFoot()&&!panel.photo&&controls.target.distanceTo(listener.root.position)<(atWork()?4.5:2.4)?1:0)-shared.uSight.value.w)*Math.min(1,dt*4);if(onFoot()){const p=listener.root.position;shared.uSight.value.set(p.x,p.y+1.4,p.z,shared.uSight.value.w);}
 meadow.update(camera);
 if(!lite&&renderFrame%10===1)for(const tree of cherries)tree.detail(camera,qualityIndex===2);
 const day=1-sky.state.night;fire.update(dt,{rain:weather.rain,wetness:weather.wet,day,ambient:river.uniforms.ambient.value,sunlight:shared.uSunColor.value,wind:fireWind(),camera});shadesOf(listener);{const g=fire.gas.state;post.settings.heat=under.on?null:{x:hearth.x+g.x,y:fire.base+g.tall*.75+.15,z:hearth.z+g.z,tall:.75,strength:fire.level};}cookout.update(dt,weather.rain);pail.update(dt,elapsed);
 const outside={wind:breeze,ambient:river.uniforms.ambient.value,sun:shared.uSunColor.value,night:sky.state.night,eager:1+.3*weather.rain+.35*Math.max(0,1-Math.abs(settings.day-.72)*6)};fishing.update(dt,outside);company.update(dt,elapsed,outside);stream.update();panel.update(dt);
 fogbank.drift.value.x-=(.25+breeze.x*1.3)*dt;fogbank.drift.value.y-=(.1+breeze.z*1.3)*dt;
 sampleWind(elapsed,camera.position.x,camera.position.z,wind,windSample);
 Object.assign(flock,{day:daysIn(world.now.turn),dark:afterDark(settings.day),rain:Math.max(weather.rain,weather.snow*.35),storm:weather.storm,temperature:world.climate.temperature-weather.lying*4,wild:world.wild,blossom:year.blossom,wind,time:elapsed});
 guestAt.sitting=listenerActive||resting.busy;birds.update(dt,camera,flock,listener.root.visible&&(onFoot()||listenerActive)?listener.root.getWorldPosition(guestAt):null,about);
 ambience.update(dt,{day:settings.day,night:sky.state.night,rain:weather.rain,mist:weather.mist,wind,gust:Math.hypot(windSample.x,windSample.z),river:settings.river,camera,fire:{flames:fire.level,coals:fire.state.coalHeat,spot:fireSpot},world,village,wet:weather.wet,warm:THREE.MathUtils.smoothstep(world.climate.temperature,3,13),date:flock.day,singer:birds.sing,flood:spate.much,under:under.on,indoor:indoors.inside||!!siteAt(camera.position.x,camera.position.z)&&camera.position.y<ground(camera.position.x,camera.position.z)+3.2});
}
// The bell of the hours: its ringer keeps to the village clock, the tower shows each stroke and the valley hears it.
const ringer=makeRinger(world);
function strikeHour(dt,lamps,dark){const stroke=ringer.tick(dt,hours.state.travelling);diyas.update(dt,dark,camera);belltower.update(dt,ringer,THREE.MathUtils.smoothstep(lamps,.5,.88),dark,{door:atDoor(world),rope:atRope(world),lamps:diyas.share});if(stroke)ambience.toll(stroke);}
ambience.land={height:landAt,roofs};makeBellPanel({world,ringer,ambience,visit:visitBell,keep:!capture});
/** What moves the flames: the wind down at the ground, where grass and banks have slowed it. */
const fireSpot={x:hearth.x,y:ground(hearth.x,hearth.z)+.4,z:hearth.z};fire.onPop(strength=>ambience.crack(strength));
const hearthWind={x:0,z:0};function fireWind(){const w=sampleWind(elapsed,hearth.x,hearth.z,shared.uWind.value,windSample);const force=.85+1.7*Math.max(0,Math.hypot(w.x,w.z)-.5);hearthWind.x=w.x*force;hearthWind.z=w.z*force;return hearthWind;}
// Who and what keeps the firelight from the ground behind: the visitor, the tub and the two log seats, as rounded rods (shared.js).
const rods=shared.uBodies.value,head=new THREE.Vector3(),rod=(i,a,b,r)=>{rods[i*2].set(a.x,a.y,a.z,r);rods[i*2+1].set(b.x,b.y,b.z,0);};
[...fireSeats.entries()].forEach(([i,seat])=>{const {at:[left,front],along}=seat,c=Math.cos(along)*.6,s=Math.sin(along)*.6,a=byHearth(left+c,front-s),b=byHearth(left-c,front+s);a.y=ground(a.x,a.z)+.2;b.y=ground(b.x,b.z)+.2;rod(3+i,a,b,.17);});
function shadesOf(avatar){
 const p=avatar.root.position,near=avatar.root.visible&&avatar.root.parent===scene&&Math.hypot(p.x-hearth.x,p.z-hearth.z)<9;rods[0].w=rods[2].w=0;if(shared.uFire.value.w<.01)return;
 if(near){avatar.mouth(head);const low=Math.min(.95,Math.max(.32,(head.y-p.y)*.56));rod(0,{x:p.x,y:p.y+low,z:p.z},head,.17);rod(1,{x:p.x,y:p.y+.06,z:p.z},{x:p.x,y:p.y+low,z:p.z},.12);}
 const q=pail.root;rods[4].w=0;if(q.visible)rod(2,{x:q.position.x,y:q.position.y+.13,z:q.position.z},{x:q.position.x,y:q.position.y+.17,z:q.position.z},.34);
}
let stepDue=false,warmth=0;
const keep=()=>{if(capture)return;try{localStorage.setItem(KEEP,JSON.stringify(memoryOf(world)));}catch{/* a private window keeps nothing */}};window.addEventListener('pagehide',keep);
function frame(now){requestAnimationFrame(frame);if(lite&&!due(now,pacer.goal))return;const rawDt=clock.getDelta();if(document.hidden)return;
 advance(rawDt);if(stepDue){stepDue=false;applyStep(pacer.step);}stillness.lean(camera,controls.target);draw();stillness.back(camera);
 if(elapsed-lastKept>45){lastKept=elapsed;keep();}
 if(lite){
  if((warmth+=rawDt)<3)return;                                 // let the first seconds settle before judging the phone
  const before=pacer.step,sample=pacer.sample(rawDt);if(sample){stepDue=sample.step!==before;$('pace').textContent=`${Math.round(sample.fps)} pictures a second · sharpness ${renderer.getPixelRatio().toFixed(2)}×`;}return;
 }
 const sample=adaptive.sample(rawDt);if(sample){if(forcedQuality<0&&sample.level!==qualityIndex)changeQuality(sample.level);$('quality').textContent=`${qualityLevels[qualityIndex].name} · ${Math.round(sample.fps)} fps`;}
}
let frozen=false;
if(capture){
 // Deterministic stepping for the picture and regression scripts.
 window.__scene={attire,indoors,spate,under,dive,dubki,riverbed,belltower,diyas,ringer,devotee,villagers,world,hours,seasons,almanac,rainbow,stillness,storm,ignite:(at,drill)=>startFire(world,at,drill),village,lite,shared,motes,air,fogbank,occluders,zoom,closeup,pick,solids,mirrored,pacer,advance,draw,sun,panel,ambience,listener,benches,ecosystem,birds,sit,THREE,scene,camera,controls,input,renderer,settings,weather,skies:sky,post,cherries,meadow,river,land,petals,walking,fishing,cookout,resting,company,pail,stream,fire,pad,ferry,boat,light,
  view(p,t,fov){frozen=true;camera.position.set(...p);controls.target.set(...t);camera.lookAt(controls.target);if(fov){camera.fov=fov;camera.updateProjectionMatrix();}},
  set(values){for(const [key,value] of Object.entries(values))if($(key)){$(key).value=value;$(key).dispatchEvent(new Event('input'));}},
  weatherNow(name){weather.name=name;for(const key of ['rain','mist','storm','snow'])weather[key]=name===key?1:0;weather.grey=0;if(name==='thunder'){weather.rain=1;weather.storm=.8;weather.grey=.9;}weather.wet=weather.rain;weather.lying=name==='snow'?.85:0;world.climate.high={rain:.8,thunder:.99}[name]??0;spate.set(world.climate.high);light();},
  async step(seconds=.4,dt=.05){shadowsRest=0;river.refresh();await Promise.all(Object.keys({golden:1}).map(k=>assets.loadSky(k)));for(let t=0;t<seconds;t+=dt)advance(dt);draw(true);},
  sky(name){return assets.loadSky(name);},info(){const i=renderer.info;i.autoReset=false;i.reset();advance(.02);draw();const seen={calls:i.render.calls,triangles:i.render.triangles};i.autoReset=true;return {...seen,textures:i.memory.textures,programs:i.programs.length};}};
}
if(lite){
 // Get every shader ready behind the loading screen; compiled one by one they would stutter through the first seconds.
 advance(.05);if(renderer.extensions.has('KHR_parallel_shader_compile'))await renderer.compileAsync(scene,camera);else renderer.compile(scene,camera);draw();river.refresh();shadowsRest=0;
}
// Full quality waits for its shaders here as well, with the page awake. The bar has shown the files; now it shows these.
else if(!capture){advance(.05);askFor(qualityIndex);await ready.wait(part=>$('loading').style.setProperty('--part',part.toFixed(3)));clock.getDelta();}
if(!query.has('step'))frame(performance.now());else{advance(.05);draw(true);}
requestAnimationFrame(()=>$('loading').classList.add('done'));
// The other hours arrive quietly once the first view is up.
if(!capture)if(lite)['noon','sunset','dusk','night'].forEach((name,i)=>setTimeout(()=>sky.prefetch([name]),4000+i*2500));else setTimeout(()=>sky.prefetch(['noon','sunset','dusk','night']),2500);
}
grow().catch(error=>{console.error(error);$('loading').innerHTML='<p>The valley could not be loaded. Please check your connection and reload.</p>';});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();$('loading').classList.remove('done');$('loading').innerHTML='<p>The landscape paused.</p>';window.loadingHelp?.('The graphics on this device stopped for a moment.');});
