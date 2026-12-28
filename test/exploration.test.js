import * as nav from '../src/navigation.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const pageHtml=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const benchScript=readFileSync(new URL('../src/bench-social.js',import.meta.url),'utf8');
for(const [,id] of benchScript.matchAll(/\$\('([^']+)'\)/g)){
  assert.ok(pageHtml.includes(`id="${id}"`),`Bench initialization requires #${id} in index.html.`);
}
import { bridge, bridgeHeight, canWalk, clearWalk, onBridge, walkHeight, walkingPath } from '../src/navigation.js';
import { findPath } from '../src/village/paths.js';
import { initialQuality, adaptiveQuality, litePacer, liteSteps, clearest, framePacer } from '../src/performance.js';
import * as THREE from 'three';
import { makeScenery } from '../src/scenery.js';
import { assetGeometry } from '../src/materials.js';
import { visit, fishingPhase, hooks, newFight, fight, weigh, VARIETIES } from '../src/angling.js';
import { fishingSpot } from '../src/fishing.js';
import { koiGeometry } from '../src/koi.js';
import { hutPlaces, benchPlaces, secondTree, torii, torches, hearth, byHearth } from '../src/places.js';
import { makeGas, swirlBytes, BANDS } from '../src/gas.js';
import { makeCombustion, onLog, FIREWOOD } from '../src/combustion.js';
import { newRoast, roast, turnOver, advice, verdict, GOLDEN, DARK } from '../src/roast.js';
import { ground, riverX, riverWidth } from '../src/landscape.js';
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
assert.equal(VARIETIES.length, 8);assert.ok(weigh(60)>3&&weigh(60)<4&&weigh(90)>11&&weigh(90)<13);
for(let x=-40;x<=42;x+=8)for(let z=-46;z<=38;z+=8){const from={x,z};if(!canWalk(x,z))continue;
  const spot=fishingSpot(from,[]);assert.ok(spot,'There is always somewhere to fish.');const {stand,out}=spot,at=reach=>Math.abs(stand.x+out.x*reach-riverX(stand.z+out.z*reach))-riverWidth(stand.z+out.z*reach);
  assert.ok(canWalk(stand.x,stand.z)&&at(0)>.5&&at(.4)>-.1&&at(4.5)<-2.5,'From dry ground the float lands well out in the water.');assert.equal(Math.sign(stand.x-riverX(stand.z)),Math.sign(from.x-riverX(from.z)),'Nobody has to cross the bridge for it.');
}
{const g=koiGeometry(),p=g.attributes.position;assert.ok(p.array.every(Number.isFinite)&&g.attributes.normal.array.every(Number.isFinite)&&g.index.array.every(i=>i<p.count)&&g.index.count/3<9000);g.computeBoundingBox();const size=g.boundingBox.getSize(new THREE.Vector3());assert.ok(size.z>1&&size.z<1.1&&size.x<.45&&size.y<.36,'The koi has the build of a koi.');}

// The campfire: hot gas that rises and leans, wood that burns down, rain that puts it out, and a supper that needs patience.
{const flame=(wind=0,flow=1,seconds=2.5)=>{const gas=makeGas({nx:18,ny:31,nz:18,h:1.12/18}),port=gas.port(0,.1,0),bytes=new Uint8Array(18*31*18*4);let x=0,power=0,tall=0,n=0;for(let t=0;t<seconds;t+=1/30){gas.release(port,flow,1/30,.6);gas.step(1/30,wind,0);if(t>1){x+=gas.state.x;power+=gas.state.power;tall=Math.max(tall,gas.state.tall);n++;}}gas.pack(bytes);return {gas,x:x/n,power:power/n,tall};};
  const calm=flame(),windy=flame(1.4),strong=flame(0,1.8);assert.ok([calm,windy,strong].every(({gas})=>gas.fuel.every(Number.isFinite)&&gas.heat.every(Number.isFinite)&&gas.v.every(Number.isFinite)),'The gas stays finite.');
  assert.ok(calm.power>0&&calm.tall>.25,'A lit port makes a flame that stands well above the wood.');assert.ok(Math.abs(calm.x)<.08&&windy.x>calm.x+.04,'Wind bends the flames its own way.');assert.ok(strong.power>calm.power,'More gas, more fire.');
  const {low,high,bands}=calm.gas.state;assert.ok(low.every((v,i)=>v<high[i])&&bands.length===BANDS*4&&bands.every(Number.isFinite)&&bands.some((v,i)=>i%4===2&&v>0),'The outline encloses the flames.');const f=calm.gas.fuel,seen=calm.gas.heat;let outside=0;for(let j=0;j<31;j++)for(let k=0;k<18;k++)for(let i=0;i<18;i++){const c=i+18*(j+31*k);if(f[c]<.05||seen[c]<.25)continue;const h=1.12/18,y=(j-.5)*h,g=Math.max(0,Math.min(1,(y-low[1])/(high[1]-low[1])))*(BANDS-1),[a,b]=[Math.floor(g),Math.ceil(g)].map(q=>Math.hypot((i-8.5)*h-bands[q*4],(k-8.5)*h-bands[q*4+1])-bands[q*4+2]);if(Math.max(a,b)>h*.1)outside++;}assert.equal(outside,0,'No visible gas is cut off.');
  for(let t=0;t<4;t+=1/30)calm.gas.step(1/30,0,0);assert.ok(calm.gas.state.power<calm.power*.02,'Without gas the flames die at once.');const {data,size}=swirlBytes();assert.equal(data.length,size**3*4);}
{const burn=(seconds,air={},care=false,fire=makeCombustion(dice(11)))=>{fire.light();for(let t=0;t<seconds;t+=.05){if(care)fire.tend();fire.step(.05,air);}return fire;};
  const early=burn(20),dry=burn(70),wet=burn(20);for(let t=0;t<50;t+=.05)wet.step(.05,{rain:1});assert.ok(early.power>.45,'It burns well after twenty seconds.');assert.ok(wet.power<dry.power*.85&&wet.steam>dry.steam,'Rain makes the fire smaller and lets it steam.');
  assert.ok(dry.fuel<early.fuel&&dry.logs.every(({mass,char,heat,wet})=>[mass,char,heat/1.2,wet].every(v=>v>=0&&v<=1))&&dry.logs.some(log=>log.char>.2),'Wood chars and shrinks as it burns.');assert.ok(dry.coalHeat>.3&&dry.coals>early.coals,'It leaves glowing embers.');
  const kept=burn(400,{},true);assert.ok(kept.burning&&kept.power>.2,'A fire that is looked after lasts for a long supper.');const cold=burn(1500);assert.ok(!cold.burning&&cold.power===0&&cold.ash>.1,'Left alone it burns out and leaves ash.');
  const poor=burn(150),before=poor.fuel,i=poor.feed();assert.ok(poor.fuel>before&&poor.logs[i].mass===1,'A new log feeds it.');cold.light();for(let t=0;t<20;t+=.05)cold.step(.05,{});assert.ok(cold.burning&&cold.power>.4,'It can be lit again.');
  for(const log of FIREWOOD)for(const mass of [1,.5,.1])for(const t of [0,.5,1])assert.ok(onLog(log,mass,t).every(Number.isFinite)&&onLog(log,mass,t)[1]>0&&Math.hypot(...onLog(log,mass,t))<.5,'Every log lies inside the ring, above the ground.');}
{const cook=(heat,seconds,f=newRoast(30))=>{for(let t=0;t<seconds;t+=.05)roast(f,.05,heat);return f;},time=heat=>{const f=newRoast(30);let t=0;for(;t<200&&advice(f)==='wait';t+=.05)roast(f,.05,heat);return t;};
  const usual=time(1.3);assert.ok(usual>8&&usual<18,`One side takes a while, but not an evening (${usual.toFixed(1)} s).`);assert.ok(time(.6)>usual*1.4,'By a small fire it takes longer.');assert.ok(cook(1.3,3).skin.left<=130&&cook(1.3,3).left===0,'A wet skin only steams at first.');assert.ok(cook(0,60).left===0,'No fire, no supper.');
  const f=newRoast(30);cook(1.3,usual+1,f);assert.equal(advice(f),'turn');turnOver(f);cook(1.3,usual+2,f);assert.equal(advice(f),'ready');assert.match(verdict(f),/golden on both sides/);const slack=f.right;cook(1.3,4,f);assert.ok(f.right<DARK&&f.right>=slack,'Golden skin leaves some seconds before it is too dark.');cook(1.3,40,f);assert.equal(advice(f),'late');assert.match(verdict(f),/black|charcoal/);assert.ok(GOLDEN<DARK);}
for(const [left,front] of [[0,-.98],[-.6,-.98]]){const p=byHearth(left,front);assert.ok(canWalk(p.x,p.z),'There is room to kneel by the fire.');}assert.ok(!canWalk(hearth.x,hearth.z),'Nobody walks through the fire.');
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
// The deck lies up to 1.7 m above the banks beside it, behind a railing: every way over the river steps on and off at the ends, where the two meet.
const crossings=(from,path)=>{const found=[];let a=from,was=onBridge(a.x,a.z),high=walkHeight(a.x,a.z);for(const b of path){const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.05));
  for(let i=1;i<=n;i++){const x=a.x+(b.x-a.x)*i/n,z=a.z+(b.z-a.z)*i/n,on=onBridge(x,z),y=walkHeight(x,z);if(on!==was)found.push({x,z,gap:Math.abs(bridgeHeight(x)-ground(x,z)),step:Math.abs(y-high),fromEnd:Math.abs(Math.abs(x-bridge.x)-bridge.halfLength)});was=on;high=y;}a=b;}return found;};
{const bank={x:15.6,z:3.1},fire=byHearth(0,-.98);assert.equal(clearWalk({x:17,z:7},{x:17,z:8}),false,'The railing is solid.');
  for(const [a,b] of [[bank,fire],[fire,bank]]){const path=walkingPath(a,b),met=crossings(a,path);assert.deepEqual(path.at(-1),b);assert.equal(met.length,2,'Once on to the bridge and once off it.');
    for(const {x,z,gap,step} of met)assert.ok(gap<.4&&step<.2,`From the fishing bank to the fire and back, deck and ground meet where one steps across (${gap.toFixed(2)} m apart at ${x.toFixed(1)}, ${z.toFixed(1)}).`);
    let at=a;for(const p of path){assert.ok(clearWalk(at,p),'Nothing stands in the way of any step.');at=p;}}}
let ways=0;for(let x=-4;x<=24;x+=1.3)for(let z=2;z<=16;z+=1.3){if(!canWalk(x,z)||onBridge(x,z))continue;const here={x,z};
  for(const there of [{x:-8,z:4},{x:25,z:9}])for(const [a,b] of [[here,there],[there,here]])for(const [who,way] of [['visitor',walkingPath],['villager',findPath]]){const path=way(a,b);ways++;assert.ok(path?.length,`The ${who} gets from ${a.x}, ${a.z} to ${b.x}, ${b.z}.`);
    for(const m of crossings(a,path))assert.ok(m.fromEnd<.3&&m.gap<.6,`The ${who} steps over the railing at ${m.x.toFixed(1)}, ${m.z.toFixed(1)}, ${m.gap.toFixed(1)} m between deck and ground.`);
    if(who==='visitor'){let at=a;for(const p of path){assert.ok(clearWalk(at,p),`The visitor is stopped between ${at.x}, ${at.z} and ${p.x}, ${p.z}.`);at=p;}}}}
assert.ok(ways>400);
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

// Ways a visitor is led along: never through a fence or the rail of the bridge, both thinner than the grid they are planned on.
{ let seed = 1, walks = 0, shut = 0; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647, spot = () => ({ x: r() * 100 - 50, z: r() * 90 - 45 }), lead = (a, path) => path.every((q, i) => nav.clearWalk(i ? path[i - 1] : a, q));
  while (walks < 300) { const a = spot(), b = spot(); if (!nav.canWalk(a.x, a.z) || !nav.canWalk(b.x, b.z)) continue; walks++; const path = nav.walkingPath(a, b); if (!path.length || !lead(a, path)) shut++; } assert(shut <= 3, `${shut} of ${walks} ways lead through something`);
  const fire = { x: -10.4, z: 8.6 }; assert(lead(fire, nav.walkingPath(fire, { x: 1.65, z: 4.7 })), 'from the fire to the bank, not over the rail of the bridge'); }
// From right beside the bridge to the fire and back: round to the end of the deck, never up onto it from the side.
for (const [a, b] of [[{ x: 15.6, z: 3.1 }, byHearth(0, -.98)], [{ x: 17, z: 7 }, { x: 18, z: 11 }], [{ x: 1, z: 11.5 }, { x: 15.6, z: 3.1 }]]) {
  const way = nav.walkingPath(a, b); assert(way.length, 'there is a way'); let at = a, was = nav.walkHeight(a.x, a.z);
  for (const q of way) { assert(nav.clearWalk(at, q), `clear all along: ${JSON.stringify([at, q])}`); const n = Math.ceil(Math.hypot(q.x - at.x, q.z - at.z) / .1); for (let i = 1; i <= n; i++) { const h = nav.walkHeight(at.x + (q.x - at.x) * i / n, at.z + (q.z - at.z) * i / n); assert(Math.abs(h - was) < .4, `no climbing: ${(h - was).toFixed(2)} m`); was = h; } at = q; }
}

// What is drawn as solid is solid on the map too: the chute that takes the forebay's spare water back to the river, the straw in the barn, the drinking fountains and what is
// shut in by the machines of the powerhouse. Before, the visitor was led through them and left standing in front. The walks are tried against the stones and bales themselves,
// with the same two rays the page sends ahead of every step.
import { buildWaterworks } from '../src/village/waterworks.js';
import { BUILD } from '../src/village/houses.js';
import { kit } from '../src/village/build.js';
import { makeYards } from '../src/village/yard.js';
import { HOMES } from '../src/village/people.js';
import { places } from '../src/village/spots.js';
import { sites, taps, toWorld, waterworks } from '../src/village/plan.js';
import { makeSolids } from '../src/solids.js';
{ const solids=makeSolids(),yard=new THREE.Group(),put=geometry=>{const mesh=new THREE.Mesh(geometry);yard.add(mesh);solids.add(mesh);},corners=(geometry,visit)=>{const p=geometry.attributes.position;for(let i=0;i<p.count;i++)visit(p.getX(i),p.getY(i),p.getZ(i));};
  const {chute}=waterworks,barn=sites.barn,straw=toWorld(barn,3.45,-2.02);let stones=0,bales=0;
  buildWaterworks((material,geometry)=>{if(!['stone','wood','pale','metal'].includes(material))return;put(geometry);let own=0,all=0;corners(geometry,(x,y,z)=>{all++;if(Math.abs(x-chute.x)<1.7&&Math.abs(z-chute.z)<.8)own++;});
    if(own===all)corners(geometry,(x,y,z)=>{stones++;assert.equal(canWalk(x,z),false,`The stone of the chute at ${x.toFixed(2)}, ${z.toFixed(2)} is solid.`);});});
  const pieces=kit();BUILD.barn(pieces,kit());const {thatch}=pieces.merge();corners(thatch,(x,y,z)=>{bales++;const p=toWorld(barn,x,z);assert.equal(canWalk(p.x,p.z),false,`The straw at ${p.x.toFixed(2)}, ${p.z.toFixed(2)} is solid.`);});
  put(thatch.applyMatrix4(new THREE.Matrix4().makeRotationY(barn.angle).setPosition(barn.x,ground(barn.x,barn.z),barn.z)));assert.ok(stones>50&&bales>1000,'Chute and straw were found.');
  const lay=(place,geometry)=>geometry.applyMatrix4(new THREE.Matrix4().makeRotationY(place.angle??0).setPosition(place.x,ground(place.x,place.z),place.z)),homes=HOMES.map(h=>sites[h.place]);let troughs=0,beds=0;
  makeYards((place,make)=>{const c=kit();make(c,kit());const {stone,earth}=c.merge();
    if(taps.includes(place)){corners(stone,(x,y,z)=>{if(y<.2)return;troughs++;const p=toWorld(place,x,z);assert.equal(canWalk(p.x,p.z),false,`The trough at ${p.x.toFixed(2)}, ${p.z.toFixed(2)} is solid.`);});put(lay(place,stone));}
    // The kitchen beds round the homes are low enough to step over, so they have to lie on the ground, however it slopes.
    if(earth&&homes.some(h=>h.x===place.x&&h.z===place.z)){let top=-9;corners(lay(place,earth),(x,y,z)=>{const up=y-ground(x,z);top=Math.max(top,up);assert.ok(up<.3,`The bed at ${x.toFixed(1)}, ${z.toFixed(1)} is ${up.toFixed(2)} m up in the air.`);});assert.ok(top>.05,'The beds are not under the grass.');beds++;put(earth);}},{world:{}});
  assert.ok(troughs>=32&&beds===HOMES.length-1,'Fountains and kitchen beds were found.');
  {const c=kit(),f=kit();BUILD.hydro(c,f);for(const pile of [c.merge(),f.merge()])for(const name in pile)if(name!=='glass')put(lay(sites.hydro,pile[name]));}
  const ray=new THREE.Ray(),bumps=(x,z,dx,dz)=>{const y=Math.max(walkHeight(x,z),walkHeight(x+dx*.4,z+dz*.4));return [.46,1].some(h=>{ray.origin.set(x,y+h,z);ray.direction.set(dx,0,dz);return solids.cast(ray,.4);});};
  const arrives=(from,to,within=0)=>{const path=walkingPath(from,to),name=`from ${from.x}, ${from.z} to ${to.x}, ${to.z}`;assert.ok(path.length,`There is a way ${name}.`);let a=from;
    for(const b of path){const far=Math.hypot(b.x-a.x,b.z-a.z),dx=(b.x-a.x)/far,dz=(b.z-a.z)/far;if(canWalk(a.x,a.z))assert.ok(clearWalk(a,b),`Every step is clear ${name}, also ${a.x}, ${a.z} to ${b.x}, ${b.z}.`);
      for(let l=0;l<far;l+=.1)assert.ok(!bumps(a.x+dx*l,a.z+dz*l,dx,dz),`Nothing is walked into ${name}, at ${(a.x+dx*l).toFixed(1)}, ${(a.z+dz*l).toFixed(1)}.`);a=b;}
    assert.ok(Math.hypot(a.x-to.x,a.z-to.z)<=within,`The walk ${name} ends at ${a.x}, ${a.z}.`);assert.ok(canWalk(a.x,a.z));};
  assert.ok(bumps(-6,-39.8,0,-1)&&[27.9,28,28.1,28.2].some(z=>bumps(-38.4,z,-1,0)),'The rays do find the chute and the straw.');
  for(const from of [{x:-6,z:-39.5},{x:-5.5,z:-39},{x:20,z:0}])for(const to of [{x:-6,z:-41.8},{x:-4.5,z:-43.8}]){arrives(from,to);arrives(to,from);}
  for(const from of [{x:-39.3,z:29.5},{x:-34,z:25},{x:22,z:10}])arrives(from,{x:-39.5,z:28.1},1.6);                // into the straw: as far as its edge
  arrives({x:-39.501,z:30.201},{x:22,z:10});arrives({x:22,z:10},{x:-39.501,z:30.201});                          // out from beside the hay, and back
  arrives({x:33.5,z:-15.4},{x:-29.6,z:24.2});arrives({x:-29.6,z:24.2},{x:33.5,z:-15.4});                       // round the corner of the house by the lane
  arrives({x:22,z:10},{x:55.86,z:8.51});arrives({x:55.81,z:10.53},{x:-29.7,z:-33.1});                         // behind the school, where the gap is narrower than the grid
  arrives({x:-2.742,z:2.761},{x:51.234,z:30.037});arrives({x:51.234,z:30.037},{x:-2.742,z:2.761});              // past the workshop, round the fountain before it
  arrives({x:39.5,z:14.5},{x:35.5,z:14.5});arrives({x:-19,z:9.4},{x:-23.5,z:9.4});arrives({x:22,z:10},{x:37.35,z:14.5},1);
  arrives({x:-44.407,z:-37.334},{x:22.119,z:-24.47});arrives({x:20.4,z:-26.2},{x:22.6,z:-23.4});                // over the kitchen beds behind the farmhouse by the river
  arrives({x:-5.503,z:-12.12},{x:-8.938,z:-30.547},1.3);                                                       // to the belt in the powerhouse: as far as the railing
  // The villagers' ways between places were there first and stay where they are, and so do the places.
  assert.ok(places().plaza.spots.some(s=>s.tag==='gather'&&Math.hypot(s.x-37.87,s.z-14.25)<.1),'Somebody still does their exercises beside the fountain.');
  const old=findPath({x:-24,z:24},{x:-42.7,z:31.2}),near=(p,b)=>Math.hypot(p.x-b.x,p.z-b.z)<2;assert.ok(old.some(p=>near(p,straw)),'The way to the pasture still leads across the barn.');
}
console.log('Walks round the chute, the straw, the fountains, the machines and the house by the lane verified.');
