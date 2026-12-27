import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const pageHtml=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const benchScript=readFileSync(new URL('../src/bench-social.js',import.meta.url),'utf8');
for(const [,id] of benchScript.matchAll(/\$\('([^']+)'\)/g)){
  assert.ok(pageHtml.includes(`id="${id}"`),`Bench initialization requires #${id} in index.html.`);
}
import { bridge, bridgeHeight, canWalk, clearWalk, walkingPath } from '../src/navigation.js';
import { initialQuality, adaptiveQuality, litePacer, liteSteps, clearest, framePacer } from '../src/performance.js';
import * as THREE from 'three';
import { makeScenery } from '../src/scenery.js';
import { assetGeometry } from '../src/materials.js';
import { visit, fishingPhase, hooks, newFight, fight, weigh, VARIETIES } from '../src/angling.js';
import { fishingSpot } from '../src/fishing.js';
import { koiGeometry } from '../src/koi.js';
import { hutPlaces, benchPlaces, secondTree, torii, torches } from '../src/places.js';
import { riverX, riverWidth } from '../src/landscape.js';
import { afterDark } from '../src/weather.js';

// Fishing: when a koi bites, how the fight goes for different anglers, and where one can stand.
const dice=seed=>()=>(seed=(seed*1664525+1013904223)%4294967296)/4294967296;
const play=(size,seed,pulls)=>{const random=dice(seed),duel=newFight(size,4.3),slow=[];let pull=true,end=null;while(!end&&duel.time<120){slow.push(pulls(duel,pull));if(slow.length>20)pull=slow.shift();end=fight(duel,1/60,pull,random);assert.ok(Number.isFinite(duel.tension)&&duel.distance<=5.91&&duel.stamina>=0);}return {end,time:duel.time};};
for(let seed=1;seed<=60;seed++)for(const size of [.8,.92,1.05]){
  const calm=play(size,seed,(duel,pull)=>pull?duel.tension<.82:duel.tension<.55);
  assert.equal(calm.end,'landed','Reeling while it rests and letting go when it runs lands every koi.');assert.ok(calm.time>6&&calm.time<30,'A fight is neither a moment nor an evening.');
  assert.equal(play(size,seed,duel=>!(duel.run&&duel.stamina>.2)).end,'landed','Doing what the messages say lands every koi.');
  assert.equal(play(size,seed,duel=>Math.floor(duel.time*2.5)%2===0).end,'landed','Short taps work too.');
  assert.equal(play(size,seed,()=>false).end,'slipped','Without any pull it shakes the hook off.');
}
assert.ok(Array.from({length:60},(_,i)=>play(1.05,i+1,()=>true).end).filter(end=>end==='snapped').length>25,'A big koi breaks the line of anyone who never lets go.');
assert.ok(Array.from({length:60},(_,i)=>play(1.05,i+1,()=>true)).every(({end,time})=>end!=='snapped'||time>3),'After the strike there is time to notice the warning.');
for(let seed=1;seed<=200;seed++){const plan=visit(dice(seed*97)),{bite,hold,arrive,nibbles}=plan;
  assert.ok(arrive>1&&bite<20&&nibbles.every((t,i)=>t>arrive&&t<bite-.5&&(!i||t>nibbles[i-1]+.5)),'It arrives, nibbles now and then, and bites.');
  assert.equal(fishingPhase(arrive,plan),'waiting');assert.equal(fishingPhase(bite+.01,plan),'bite');assert.equal(fishingPhase(bite+hold,plan),'missed');if(nibbles.length)assert.equal(fishingPhase(nibbles[0]+.1,plan),'nibble');
  assert.ok(!hooks(bite-.5,plan)&&hooks(bite+.1,plan)&&!hooks(bite+hold+.1,plan));}
assert.equal(VARIETIES.length, 7);assert.ok(weigh(60)>3&&weigh(60)<4&&weigh(90)>11&&weigh(90)<13);
for(let x=-40;x<=42;x+=8)for(let z=-46;z<=38;z+=8){const from={x,z};if(!canWalk(x,z))continue;
  const spot=fishingSpot(from,[]);assert.ok(spot,'There is always somewhere to fish.');const {stand,out}=spot,at=reach=>Math.abs(stand.x+out.x*reach-riverX(stand.z+out.z*reach))-riverWidth(stand.z+out.z*reach);
  assert.ok(canWalk(stand.x,stand.z)&&at(0)>.5&&at(.4)>-.1&&at(4.5)<-2.5,'From dry ground the float lands well out in the water.');assert.equal(Math.sign(stand.x-riverX(stand.z)),Math.sign(from.x-riverX(from.z)),'Nobody has to cross the bridge for it.');
}
{const g=koiGeometry(),p=g.attributes.position;assert.ok(p.array.every(Number.isFinite)&&g.attributes.normal.array.every(Number.isFinite)&&g.index.array.every(i=>i<p.count)&&g.index.count/3<9000);g.computeBoundingBox();const size=g.boundingBox.getSize(new THREE.Vector3());assert.ok(size.z>1&&size.z<1.1&&size.x<.45&&size.y<.36,'The koi has the build of a koi.');}
for(const hut of hutPlaces){assert.equal(canWalk(hut.x,hut.z),false);assert.ok(Math.abs(hut.x-riverX(hut.z))>riverWidth(hut.z)+4);}
assert.ok(Math.hypot(benchPlaces[1].x-secondTree.x,benchPlaces[1].z-secondTree.z)<3,'Far bench is under its tree.');

for(const name of ['lanternMetal','lanternGlass','stone','distantTree']){
  const geometry=assetGeometry(name),position=geometry.attributes.position;
  assert.ok(position.count>0&&position.array.every(Number.isFinite),`${name} has valid exported positions.`);
  assert.ok(geometry.attributes.normal.array.every(Number.isFinite));
  const triangles=(geometry.index?.count??position.count)/3;
  assert.ok(triangles<=10000,`${name} stays within the shared mesh triangle budget.`);
  assert.equal(geometry,assetGeometry(name),'Repeated scene props share exported geometry.');
}

const scene=new THREE.Scene(),bench=new THREE.Group();scene.add(bench);
const scenery=makeScenery(scene,bench),lights=[],halos=[];
scene.traverse(object=>{if(object.isPointLight)lights.push(object);if(object.isSprite)halos.push(object);});
assert.equal(lights.length,11,'Bridge, bench and four path light sources illuminate the scene.');
assert.equal(halos.length,21,'Fourteen additional path lanterns share the glow material.');
scenery.update(.24,0);
assert.ok(lights.every(light=>!light.visible&&light.intensity===0));
scenery.update(1,0);
assert.ok(lights.every(light=>light.visible&&light.intensity>0&&!light.castShadow));
assert.ok(halos.every(halo=>halo.material.opacity>0&&!halo.material.depthWrite));
assert.equal(halos[0].material,halos[6].material,'Lantern halos share their texture and material.');

const start={x:-7,z:4},end={x:25,z:-9};
const route=walkingPath(start,end);
assert.ok(route.length>1,'Opposite banks must route over the bridge.');
let from=start;
for(const point of route){assert.ok(clearWalk(from,point),'Every path segment must stay on walkable ground.');from=point;}
assert.deepEqual(route.at(-1),end);
assert.equal(canWalk(bridge.x,bridge.z+5),false,'Cannot walk into the river.');
assert.equal(canWalk(bridge.x,bridge.z),true);
assert.equal(canWalk(-18,-18),false,'House walls are solid.');
assert.equal(torches.length,2,'One torch stands on each side of the gate.');
assert.ok((torches[0].x-torii.x)*(torches[1].x-torii.x)<0,'The torches flank the gate.');
for(const day of [.24,.45,.68])assert.equal(afterDark(day),0,'The gate is unlit at golden hour, midday and sunset.');
for(const day of [.83,1])assert.equal(afterDark(day),1,'Torches and gate lanterns burn at blue hour and night.');
for(const torch of torches)assert.equal(canWalk(torch.x,torch.z),false,'Torches are solid.');
assert.ok(clearWalk({x:torii.x,z:torii.z+3},{x:torii.x,z:torii.z-2}),'The way through the gate stays open.');
assert.ok(bridgeHeight(bridge.x)>bridgeHeight(bridge.x-bridge.halfLength));
assert.deepEqual(walkingPath(start,{x:500,z:500}),[]);
assert.equal(initialQuality({cores:4,memory:8}),0);
assert.equal(initialQuality({cores:12,memory:16}),2);
const quality=adaptiveQuality(2);
let result;
for(let i=0;i<82;i++)result=quality.sample(.05)||result;
assert.equal(result.level,1,'Sustained low FPS reduces quality.');
for(let i=0;i<82;i++)result=quality.sample(.05)||result;
assert.equal(result.level,0);
for(let i=0;i<1000;i++)result=quality.sample(1/60)||result;
assert.equal(result.level,1,'Recovery requires multiple stable windows.');
quality.reset();
assert.equal(quality.sample(.02),null);
// Phones: `spare` is how many milliseconds one frame takes at the sharpest step.
const settle=(spare,seconds=120)=>{
  const pacer=litePacer(2);let at=0;
  for(let time=0;time<seconds;){const {ratio,density}=liteSteps[pacer.step],work=spare*(.25+.75*ratio*ratio/4*(.6+.4*density)),beat=1/pacer.goal,dt=Math.ceil(work/1000/beat-1e-6)*beat;time+=dt;pacer.sample(dt);at=pacer.step;}
  return {step:at,goal:pacer.goal};
};
assert.deepEqual(settle(9),{step:0,goal:60},'A strong phone rises to the sharpest step.');
const middling=settle(28);assert.equal(middling.goal,60);assert.ok(middling.step>0,'A middling phone gives up sharpness to stay at 60.');
for(let spare=5;spare<=60;spare+=2.5){const {step,goal}=settle(spare,55);assert.ok(step<=clearest,`A phone that needs ${spare} ms a frame shows a clear picture (step ${step} at ${goal}).`);}
assert.equal(settle(70).goal,30,'A weak phone settles on an even 30.');
assert.deepEqual(settle(900,40),{step:liteSteps.length-1,goal:30},'A crawling device goes straight to the lightest step.');
const hiccup=litePacer(2);for(let i=0;i<200;i++)hiccup.sample(i===90?.8:1/60);assert.ok(hiccup.step<=2,'A single hiccup changes nothing.');
const pace=framePacer();let drawn=0;for(let i=0;i<120;i++)if(pace(i*1000/120,60))drawn++;
assert.equal(drawn,60,'A 120 Hz screen is drawn 60 times a second.');
console.log('Bridge routing, collision boundaries, adaptive quality and phone pacing checks passed.');
