import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { makeEcosystem } from './ecosystem.js';
import { makeBench } from './bench.js';
import { makeListener } from './listener.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { makeLandscape,ground } from './landscape.js';
import './style.css';
import './features.js';
import './chat.js';
import { sampleWind, daylight } from './weather.js';
import { makeNight } from './night.js';
import { makeHouse } from './house.js';
import { makeBridge } from './bridge.js';
import { makeWalking } from './walking.js';
import { walkHeight } from './navigation.js';
import { initialQuality, qualityLevels, adaptiveQuality } from './performance.js';
import { benchPlaces } from './places.js';
import { makeScenery } from './scenery.js';
import { makeFishing } from './fishing.js';
import { makeJapan } from './japan.js';
import { makeBirds } from './birds.js';

const canvas=document.querySelector('#scene');
const mobile=matchMedia('(max-width: 700px)').matches;
const forcedQuality=['eco','balanced','high'].indexOf(new URLSearchParams(location.search).get('quality'));
const qualityStart=forcedQuality>=0?forcedQuality:initialQuality({cores:navigator.hardwareConcurrency,memory:navigator.deviceMemory,coarse:matchMedia('(pointer: coarse)').matches,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches});
const lightweight=qualityStart<2;
const settings={wind:.55,petals:.9,river:.8,day:.24,fog:.35,bloom:.3,cinematic:false};
let renderer;
try {renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});} catch(e){document.querySelector('#loading').innerHTML='<p>This landscape needs WebGL. Please enable hardware acceleration and reload.</p>';throw e;}
renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.3:1.65));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;
const scene=new THREE.Scene();scene.fog=new THREE.FogExp2('#c3c9bc',.006);
const camera=new THREE.PerspectiveCamera(mobile?60:48,innerWidth/innerHeight,.15,600);
// Opening composition: from above the right bank, the river leads past the bridge to both cherries and the peaks.
const start=new THREE.Vector3(mobile?20:16,mobile?13.5:11,mobile?52:36),target=new THREE.Vector3(-1,6,-18);camera.position.copy(start);
const controls=new OrbitControls(camera,canvas);controls.target.copy(target);controls.enableDamping=true;controls.dampingFactor=.045;controls.minDistance=29;controls.maxDistance=85;controls.minPolarAngle=.3;controls.maxPolarAngle=Math.PI*.475;controls.enablePan=false;controls.rotateSpeed=.45;controls.zoomSpeed=.65;controls.update();
const hemi=new THREE.HemisphereLight('#d4e9ec','#354d32',2);scene.add(hemi);
const fill=new THREE.DirectionalLight('#f6dfd2',1.35);fill.position.set(14,20,32);scene.add(fill);
const sun=new THREE.DirectionalLight('#ffe1b2',3.3);sun.position.set(-40,65,-45);sun.castShadow=true;sun.shadow.mapSize.set(mobile?1024:2048,mobile?1024:2048);Object.assign(sun.shadow.camera,{left:-37,right:37,top:36,bottom:-36,near:1,far:300});sun.shadow.bias=-.0003;sun.shadow.normalBias=.06;sun.shadow.radius=3;sun.target.position.set(0,0,-8);scene.add(sun,sun.target);
// Sky dome: zenith-to-horizon gradient, a warm band beside the sun, Mie glow, and
// domain-warped fbm clouds projected on a plane, lit from the sun's side.
const skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{top:{value:new THREE.Color('#2f6fc4')},bottom:{value:new THREE.Color('#d6e4ec')},sunColor:{value:new THREE.Color('#ffdfb0')},sunPos:{value:new THREE.Vector3(-.45,.34,-.8).normalize()},daylight:{value:1},cloudLit:{value:new THREE.Color('#ffffff')},cloudShade:{value:new THREE.Color('#a9b7cb')},cover:{value:-.03},time:{value:0}},vertexShader:'varying vec3 vWorld;void main(){vWorld=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`
varying vec3 vWorld;uniform vec3 top;uniform vec3 bottom;uniform vec3 sunColor;uniform vec3 sunPos;uniform float daylight;
uniform vec3 cloudLit;uniform vec3 cloudShade;uniform float cover;uniform float time;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
void main(){
 vec3 d=normalize(vWorld);float h=d.y,mu=dot(d,sunPos),g=max(mu,0.);
 float toHorizon=pow(1.-clamp(h,0.,1.),4.);
 vec3 c=mix(top,bottom,toHorizon);
 c=mix(c,mix(bottom,sunColor,.55),toHorizon*toHorizon*pow(g,3.)*.55*daylight);
 c=mix(c,bottom*.94,smoothstep(.02,-.12,h));
 if(h>-.02){
  vec2 p=d.xz/(max(h,0.)+.11)*1.5+vec2(time*.006,time*.0022);
  vec2 warp=vec2(fbm(p*.33+7.),fbm(p*.33-4.));
  float n=fbm(p*.52+warp*1.5);
  float streak=fbm(vec2(p.x*.22,p.y*1.15)+warp);
  float density=smoothstep(.55-cover,.8-cover,n*.74+streak*.36);
  float thick=smoothstep(.56-cover,.95-cover,n);
  vec3 cloud=mix(cloudLit,cloudShade,thick*.8);
  cloud+=sunColor*pow(g,5.)*(1.-thick)*.55*daylight;
  float far=smoothstep(-.02,.16,h);
  c=mix(c,mix(bottom,cloud,.25+.75*far),density*smoothstep(-.02,.05,h)*.92);
 }
 c+=sunColor*(pow(g,36.)*.13+pow(g,380.)*.5)*daylight;
 c+=sunColor*smoothstep(.99962,.9998,mu)*4.*daylight;
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`});scene.add(new THREE.Mesh(new THREE.SphereGeometry(450,32,16),skyMat));
const world=makeLandscape(scene,renderer,lightweight);
makeBridge(scene);
const bench=makeBench(scene,ground);
const benches=[bench,makeBench(scene,ground,benchPlaces[1])];
const scenery=makeScenery(scene,benches[1]);
const japan=makeJapan(scene);
const wildlife=makeBirds(scene,mobile,world.flowerPatches);
// Dev-only handle for scripted captures (stripped from production builds).
if(import.meta.env.DEV)window.__safePlace={camera,controls,wildlife,settings};
const listener=makeListener(bench);
const ecosystem=makeEcosystem(scene,bench,world.water,mobile);
const nightSky=makeNight(scene);
const house=makeHouse(scene,ground);
listener.root.visible=false;
const walking=makeWalking({scene,camera,controls,canvas,avatar:listener,onStart:()=>{stand();walking.set(true);}});
const fishing=makeFishing(scene,listener,ecosystem);
const blossomLight=new THREE.PointLight(0xff8fbd,0,26,2);blossomLight.position.set(-2,10,-3);scene.add(blossomLight);
const composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));const bloom=new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.18,.65,1.05);composer.addPass(bloom);composer.addPass(new OutputPass());
// Display-space grade: local contrast, a soft S-curve, vibrance, split toning
// (cool shadows, warm highlights), a gentle vignette and fine film grain.
const grade=new ShaderPass({uniforms:{tDiffuse:{value:null},saturation:{value:1.12},resolution:{value:new THREE.Vector2(innerWidth,innerHeight)},time:{value:0},vignette:{value:.32}},
 vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`uniform sampler2D tDiffuse;uniform float saturation;uniform vec2 resolution;uniform float time;uniform float vignette;varying vec2 vUv;
 float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
 float grain(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
 void main(){
 vec4 pixel=texture2D(tDiffuse,vUv);vec3 c=pixel.rgb;
 vec2 texel=1./resolution,reach=texel*resolution.y/900.;
 float near=0.,wide=0.;
 for(int i=0;i<8;i++){float a=float(i)*.785398+.39;vec2 o=vec2(cos(a),sin(a));
  near+=luma(texture2D(tDiffuse,vUv+o*reach*6.).rgb);wide+=luma(texture2D(tDiffuse,vUv+o*reach*24.).rgb);}
 near*=.125;wide*=.125;
 float l=luma(c);
 c*=1.+clamp((l-near)+(l-wide)*.35,-.12,.12)*.22/(l+.22);
 c=mix(c,c*c*(3.-2.*c),.32*clamp(c*4.,0.,1.));
 l=luma(c);
 float chroma=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));
 c=mix(vec3(l),c,saturation+(1.-chroma)*.16);
 c=mix(c,c*vec3(.91,.96,1.1)+vec3(.004,.007,.022),1.-smoothstep(0.,.5,l));
 c=mix(c,c*vec3(1.045,1.,.94),smoothstep(.55,1.,l));
 vec2 q=vUv-.5;q.x*=resolution.x/resolution.y*.75;
 c*=1.-vignette*smoothstep(.28,.95,length(q));
 c+=(grain(vUv*resolution+fract(time)*97.)-.5)*.014;
 gl_FragColor=vec4(clamp(c,0.,1.),pixel.a);}`});
composer.addPass(grade);
const adaptive=adaptiveQuality(qualityStart);
let qualityIndex=qualityStart,renderFrame=0;
const grassMaximum=world.grass.count;
function applyQuality(index){
 qualityIndex=index;const q=qualityLevels[index];
 const ratio=Math.min(devicePixelRatio,q.ratio,Math.sqrt(2500000/(innerWidth*innerHeight)));
 renderer.setPixelRatio(ratio);composer.setPixelRatio(ratio);grade.uniforms.resolution.value.set(innerWidth*ratio,innerHeight*ratio);
 bloom.enabled=q.effects;
 const shadowSize=index===2?2048:1024,shadowsChanged=renderer.shadowMap.enabled!==q.shadows;
 renderer.shadowMap.enabled=q.shadows;
 if(sun.shadow.mapSize.x!==shadowSize){
   sun.shadow.mapSize.set(shadowSize,shadowSize);
   if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}
 }
 if(shadowsChanged)scene.traverse(object=>{if(object.material)for(const material of Array.isArray(object.material)?object.material:[object.material])material.needsUpdate=true;});
 world.quality=q.density;world.grass.count=Math.floor(grassMaximum*q.density);
 world.flowerMeshes.forEach(mesh=>{
   mesh.count=Math.floor(mesh.instanceMatrix.count*q.density);
   mesh.geometry=world.blossomGeometries.simple;mesh.castShadow=false;
 });
}
const reflect=world.water.onBeforeRender,reflectionPosition=new THREE.Vector3(),reflectionRotation=new THREE.Quaternion();
let reflectionReady=false;
world.water.onBeforeRender=function(...args){
 if(!reflectionReady||reflectionPosition.distanceToSquared(camera.position)>.0025||1-Math.abs(reflectionRotation.dot(camera.quaternion))>.00001||renderFrame%qualityLevels[qualityIndex].reflectionEvery===0){
   reflect.apply(this,args);reflectionPosition.copy(camera.position);reflectionRotation.copy(camera.quaternion);reflectionReady=true;
 }
};
applyQuality(qualityStart);
// Soft, translucent shafts use a feathered profile and do not cast opaque shadows.
const rayGroup=new THREE.Group();scene.add(rayGroup);
const rayMaterial=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{opacity:{value:.022}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 vUv;uniform float opacity;void main(){float a=pow(sin(vUv.x*3.14159),2.)*sin(vUv.y*3.14159)*opacity;gl_FragColor=vec4(1.,.82,.57,a);}'});
for(let i=0;i<5;i++){const g=new THREE.PlaneGeometry(1.4+i*.6,28);const m=new THREE.Mesh(g,rayMaterial);m.position.set(-8+i*3,10,-8-i*2);m.rotation.z=-.6;m.rotation.y=.4;rayGroup.add(m);}
const $=id=>document.getElementById(id);
const moodStops=[0,.46,.70,.86,1];
function momentColor(value, palette, target){
 let i=0;while(i<moodStops.length-2&&value>moodStops[i+1])i++;
 const t=THREE.MathUtils.clamp((value-moodStops[i])/(moodStops[i+1]-moodStops[i]),0,1);
 return target.set(palette[i]).lerp(new THREE.Color(palette[i+1]),t);
}
function light(){
 const v=settings.day,{night,noon}=daylight(v),day=1-night;
 sun.color.set('#ffc79c').lerp(new THREE.Color('#fff4dd'),noon).lerp(new THREE.Color('#a9c8ff'),night);
 sun.intensity=(2.8+noon*.6)*day+.38*night;
 const elevation=THREE.MathUtils.smoothstep(v,.22,.43)*(1-THREE.MathUtils.smoothstep(v,.54,.76));
 sun.position.set(-55+Math.min(v/.72,1)*100,12+elevation*65,-75).lerp(new THREE.Vector3(-48,59,-180),night);
 skyMat.uniforms.sunPos.value.copy(sun.position).sub(sun.target.position).normalize();
 skyMat.uniforms.daylight.value=day;
 world.blossomSun.value.copy(skyMat.uniforms.sunPos.value);
 hemi.intensity=(.65+elevation*.65)*day+.27*night;
 hemi.color.set('#d4e9ec').lerp(new THREE.Color('#7a9dce'),night);
 fill.intensity=(.38+elevation*.35)*day+.19*night;fill.color.set('#f6dfd2').lerp(new THREE.Color('#8aace6'),night);
 const dusk=THREE.MathUtils.smoothstep(v,.5,.8)*(1-night);
 skyMat.uniforms.top.value.set('#4f6fae').lerp(new THREE.Color('#2a6cc6'),elevation).lerp(new THREE.Color('#4b4f93'),dusk*.55).lerp(new THREE.Color('#030918'),night);
 skyMat.uniforms.bottom.value.set('#f4c8a0').lerp(new THREE.Color('#d3e3ec'),elevation).lerp(new THREE.Color('#f0a98a'),dusk*.45).lerp(new THREE.Color('#17273e'),night);
 skyMat.uniforms.cloudLit.value.set('#ffe6cc').lerp(new THREE.Color('#ffffff'),elevation).lerp(new THREE.Color('#ffc4a0'),dusk*.7).lerp(new THREE.Color('#2b3756'),night);
 skyMat.uniforms.cloudShade.value.set('#8f8aab').lerp(new THREE.Color('#a8b8cf'),elevation).lerp(new THREE.Color('#6d5a86'),dusk*.6).lerp(new THREE.Color('#121a2c'),night);
 skyMat.uniforms.sunColor.value.set('#ffdfb0').multiplyScalar(day);
 // Aerial perspective: distant land fades into the horizon's own colour, a little bluer by day.
 scene.fog.color.copy(skyMat.uniforms.bottom.value).lerp(skyMat.uniforms.top.value,.18*day).lerp(new THREE.Color('#b4a7c4'),day*(1-elevation)*.22);
 scene.fog.density=(.0009+settings.fog*.0036)*(1+night*.3);
 scene.environmentIntensity=.28*day+.06*night;
 world.water.material.uniforms.sunDirection.value.copy(skyMat.uniforms.sunPos.value);
 world.water.material.uniforms.sunColor.value.copy(sun.color).multiplyScalar(day+.15*night);
 momentColor(v,['#1d6273','#1a6f8c','#4d6876','#22476a','#071a2c'],world.water.material.uniforms.waterColor.value);
 momentColor(v,['#fff0c9','#dcffe2','#ffd2a2','#a8c6c5','#718a9d'],world.terrainMaterial.color);
 momentColor(v,['#ffe2aa','#d7ffbd','#ffcd9b','#a2ced0','#7295ae'],world.grassMaterial.color);
 momentColor(v,['#fff2e2','#f3fbff','#ffd9c0','#b7c9e1','#809cc8'],world.mountainMaterial.color);
 const ridgeTints=[['#f2dcc0','#f4fbee','#efc6a8','#9cb6c1','#69839d'],['#efdcc8','#eef6f2','#ecc8b4','#aec2d4','#7f96b3'],['#ecdcd0','#e6f0f4','#e8cbbe','#b7c9d9','#92a9c4']];
 world.ridgeMaterials.forEach((material,i)=>momentColor(v,ridgeTints[i],material.color));
 grade.uniforms.saturation.value=1.08+noon*.06-night*.08;grade.uniforms.vignette.value=.3+night*.12;
 world.detailLight.value=day+.12*night;
 for(const cloud of world.clouds)cloud.material.color.set('#fff0e1').lerp(new THREE.Color('#263b60'),night);
 nightSky.set(night);
 bloom.strength=settings.bloom*.8;bloom.threshold=1.2;bloom.radius=.45;
 world.blossomMaterial.emissive.set('#ff91c4');
 world.blossomMaterial.emissiveIntensity=settings.bloom*settings.bloom*.03*night;
 const petalGlow=THREE.MathUtils.smoothstep(v,.9,1)*Math.sqrt(settings.bloom)*.035;
 world.petalMaterial.emissive.set('#ffe0ed');
 world.petalMaterial.emissiveIntensity=petalGlow;
 world.fallenMaterial.emissive.set('#ffe0ed');
 world.fallenMaterial.emissiveIntensity=petalGlow;
 blossomLight.intensity=settings.bloom*settings.bloom*.4*night;
 rayMaterial.uniforms.opacity.value=.026*(1-noon*.45)*day;
 house.update(settings,performance.now()*.001);
}
const labels={wind:v=>v<.1?'Still':v<.8?'Gentle':v<1.4?'Breezy':'Blustery',petals:v=>`${Math.round(v*100)}%`,river:v=>`${v.toFixed(1)}×`,day:v=>v<.27?'Golden hour':v<.54?'Midday':v<.75?'Sunset':v<.9?'Blue hour':'Night',fog:v=>`${Math.round(v*100)}%`,bloom:v=>`${Math.round(v*100)}%`};
for(const name of Object.keys(labels)){const input=$(name);const change=()=>{settings[name]=+input.value;$(name+'-value').value=labels[name](settings[name]);input.style.setProperty('--value',`${100*(+input.value- +input.min)/(+input.max- +input.min)}%`);light();};input.addEventListener('input',change);change();}
// Bake a small, neutral sky environment once for soft reflections on PBR surfaces.
const environmentScene=new THREE.Scene(),environmentMaterial=skyMat.clone();
environmentMaterial.uniforms.top.value.set('#99b9d0');environmentMaterial.uniforms.bottom.value.set('#b5b8a8');
environmentMaterial.uniforms.sunColor.value.set(0);
const environmentSphere=new THREE.Mesh(new THREE.SphereGeometry(450,16,8),environmentMaterial);environmentScene.add(environmentSphere);
const pmrem=new THREE.PMREMGenerator(renderer),environmentTarget=pmrem.fromScene(environmentScene,.03,.1,600);
scene.environment=environmentTarget.texture;
environmentSphere.geometry.dispose();environmentMaterial.dispose();pmrem.dispose();
function cinematic(on){settings.cinematic=on;$('cinematic').setAttribute('aria-checked',String(on));controls.autoRotate=on;controls.autoRotateSpeed=.22;}
$('cinematic').addEventListener('click',()=>cinematic(!settings.cinematic));controls.addEventListener('start',()=>{cinematic(false);document.body.classList.add('exploring');});
let resetting=false,listenShot=null,listenerSeconds=0,listenerActive=false,musicPlaying=false,seatIndex=0,seatOffset=0,avatarUnlocked=false;
const shotPosition=new THREE.Vector3(),shotTarget=new THREE.Vector3();
function returnToLandscape(){
 walking.setAvailable?.(false);
 fishing.cancel();walking.set(false);$('walk-toggle').textContent='Walk around';$('avatar-tools').hidden=true;avatarUnlocked=false;
 listenShot=null;listenerActive=false;listener.root.visible=false;controls.enabled=false;controls.enableDamping=false;controls.maxDistance=85;controls.maxPolarAngle=Math.PI*.475;
 controls.minDistance=4;cinematic(false);document.body.classList.remove('exploring','listening');resetting=true;
 window.dispatchEvent(new Event('anshu:listen-cancel'));
}
function stand(){
 if(!avatarUnlocked)return;
 fishing.cancel();
 if(listenerActive){const p=benches[seatIndex].localToWorld(new THREE.Vector3(seatOffset,0,1.6));scene.add(listener.root);listener.root.position.set(p.x,walkHeight(p.x,p.z),p.z);listener.root.rotation.y=benches[seatIndex].rotation.y;}
 listenerActive=false;listenShot=null;resetting=false;controls.enabled=true;controls.enableDamping=true;cinematic(false);listener.walk(0,false);
 document.body.classList.remove('listening');document.body.classList.add('exploring');
}
$('walk-toggle').addEventListener('click',()=>{
 if(!avatarUnlocked)return;
 const wasWalking=walking.enabled;stand();walking.set(!wasWalking);$('walk-toggle').textContent=wasWalking?'Walk around':'Stop walking';
 window.dispatchEvent(new Event('anshu:leave-seat'));
 document.querySelector('.dock').classList.add('collapsed');$('collapse').textContent='+';$('collapse').setAttribute('aria-expanded','false');$('collapse').setAttribute('aria-label','Expand controls');
});
window.addEventListener('anshu:stand',()=>{stand();walking.set(false);});
$('reset').addEventListener('click',returnToLandscape);
window.addEventListener('anshu:listen-exit',returnToLandscape);
window.addEventListener('anshu:music-state',event=>{musicPlaying=event.detail.playing;});
function sit(index=0,offset=0){
 if(listenShot)return;
 fishing.cancel();walking.set(false);resetting=false;cinematic(false);controls.enabled=false;controls.enableDamping=false;controls.minDistance=2;seatIndex=index;seatOffset=offset;
 listenerActive=true;listenerSeconds=0;listener.root.visible=true;
 benches[index].add(listener.root);listener.root.position.set(offset,0,0);listener.root.rotation.set(0,0,0);
 scene.updateMatrixWorld(true);shotPosition.set(mobile?-4.2:-3.8,mobile?3.3:2.8,mobile?9:6.2);benches[index].localToWorld(shotPosition);shotTarget.set(0,1.15,0);benches[index].localToWorld(shotTarget);
 listenShot={position:camera.position.clone(),target:controls.target.clone()};
 document.body.classList.add('exploring','listening');
 $('walk-toggle').textContent='Walk around';
 document.querySelector('.dock').classList.add('collapsed');$('collapse').textContent='+';$('collapse').setAttribute('aria-expanded','false');$('collapse').setAttribute('aria-label','Expand controls');
}
window.addEventListener('anshu:listen-request',()=>sit(seatIndex));
function goBench(index,offset=0){
 if(!avatarUnlocked){$('activity-status').textContent='Choose Listen first to bring your avatar into the valley.';return;}
 stand();walking.set(true);const approach=benches[index].localToWorld(new THREE.Vector3(offset,0,1.6));
 if(!walking.goTo({x:approach.x,z:approach.z},()=>sit(index,offset)))$('activity-status').textContent='Move to clear ground and try the bench again.';
}
$('bench-go').addEventListener('click',()=>{window.dispatchEvent(new Event('anshu:leave-seat'));goBench(+$('bench-choice').value);});
window.addEventListener('anshu:join-bench',event=>goBench(event.detail.bench, .65));
window.addEventListener('anshu:host-bench',()=>{seatOffset=-.65;listener.root.position.x=seatOffset;});
$('benches-toggle').addEventListener('click',()=>{$('bench-panel').hidden=!$('bench-panel').hidden;$('benches-toggle').setAttribute('aria-expanded',String(!$('bench-panel').hidden));});
$('benches-close').addEventListener('click',()=>{$('bench-panel').hidden=true;$('benches-toggle').setAttribute('aria-expanded','false');});
window.addEventListener('anshu:bench-focus',()=>{$('bench-panel').hidden=false;$('benches-toggle').setAttribute('aria-expanded','true');});
window.addEventListener('anshu:peer-state',event=>{
 const {id,state}=event.detail;if(!state?.visible){const remote=remoteAvatars.get(id);if(remote)remote.root.visible=false;return;}
 let remote=remoteAvatars.get(id);if(!remote&&remoteAvatars.size<8){remote=makeListener(scene);remoteAvatars.set(id,remote);}
 if(!remote)return;remote.root.visible=true;
 if(state.seated){benches[state.bench].add(remote.root);remote.root.position.x=state.offset;remote.root.rotation.y=0;remote.update(10,true);}
 else{scene.add(remote.root);remote.walk(performance.now()*.001,state.walking);remote.root.position.set(state.x,state.y,state.z);remote.root.rotation.y=state.angle;}
});
const remoteAvatars=new Map();
window.addEventListener('anshu:peer-left',event=>{const remote=remoteAvatars.get(event.detail);if(remote){remote.root.removeFromParent();remote.root.traverse(o=>{o.geometry?.dispose();if(o.material)o.material.dispose();});remoteAvatars.delete(event.detail);}});
$('collapse').addEventListener('click',()=>{const collapsed=document.querySelector('.dock').classList.toggle('collapsed');$('collapse').textContent=collapsed?'+':'−';$('collapse').setAttribute('aria-expanded',String(!collapsed));$('collapse').setAttribute('aria-label',collapsed?'Expand controls':'Collapse controls');});
$('fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{$('fullscreen').title='Fullscreen is unavailable in this preview';}});
document.addEventListener('fullscreenchange',()=>{$('fullscreen').setAttribute('aria-label',document.fullscreenElement?'Exit fullscreen':'Enter fullscreen');});
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);composer.setSize(innerWidth,innerHeight);applyQuality(qualityIndex);});
document.addEventListener('visibilitychange',()=>adaptive.reset());
const clock=new THREE.Clock();let elapsed=0,waterTime=0,lastPresence=0;const branchWind={},branchPosition=new THREE.Vector3(),visitorPosition=new THREE.Vector3();
function frame(){requestAnimationFrame(frame);const rawDt=clock.getDelta(),dt=Math.min(rawDt,.05);if(document.hidden)return;elapsed+=dt;waterTime+=dt*settings.river;renderFrame++;
{
world.water.material.uniforms.time.value=waterTime*.45;skyMat.uniforms.time.value+=dt*(.4+settings.wind);grade.uniforms.time.value=elapsed;world.foam.uniforms.time.value=waterTime;world.timeUniform.value=elapsed;world.windUniform.value=settings.wind;
for(const {group,phase,amp} of world.branches){
 group.getWorldPosition(branchPosition);sampleWind(elapsed,branchPosition.x,branchPosition.z,settings.wind,branchWind);
 const flutter=1+Math.sin(elapsed*1.2+phase)*.2;
 const spring=group.userData.spring ||= {x:0,z:0};
 const tx=branchWind.z*amp*flutter*1.7,tz=-branchWind.x*amp*flutter*1.7;
 spring.x+=((tx-group.rotation.x)*12-spring.x*4)*dt;
 spring.z+=((tz-group.rotation.z)*12-spring.z*4)*dt;
 group.rotation.x+=spring.x*dt;group.rotation.z+=spring.z*dt;
}
ecosystem.update(dt,elapsed,settings);wildlife.update(dt,elapsed,settings);
 world.water.material.uniforms.distortionScale.value=.65+settings.wind*.85;
world.water.material.uniforms.windRipple.value=settings.wind;
world.updatePetals(dt,elapsed,settings.wind,settings.petals,settings.river);nightSky.update(elapsed);
 sampleWind(elapsed,0,0,settings.wind,branchWind);
 for(const c of world.clouds){c.position.x+=dt*branchWind.x*.18;c.position.z+=dt*branchWind.z*.08;if(c.position.x>190)c.position.x=-190;if(c.position.x<-190)c.position.x=190;}
}
house.update(settings,elapsed);
scenery.update(settings.day,elapsed);japan.update(settings.day,elapsed);
if(listenerActive){
 listenerSeconds+=dt;listener.update(listenerSeconds,musicPlaying);
 if(listenShot){const t=THREE.MathUtils.clamp(listenerSeconds/4.6,0,1),ease=t*t*t*(t*(t*6-15)+10);
 camera.position.lerpVectors(listenShot.position,shotPosition,ease);controls.target.lerpVectors(listenShot.target,shotTarget,ease);
 camera.lookAt(controls.target);
 if(listenerSeconds>=5.35){listenShot=null;avatarUnlocked=true;walking.setAvailable?.(true);$('avatar-tools').hidden=false;controls.enabled=true;controls.enableDamping=true;window.dispatchEvent(new Event('anshu:listen-ready'));}
 }
}
if(resetting){camera.position.lerp(start,1-Math.exp(-dt*4));controls.target.lerp(target,1-Math.exp(-dt*4));if(camera.position.distanceTo(start)<.04){resetting=false;controls.enabled=true;controls.enableDamping=true;controls.minDistance=29;}}
walking.update(dt);
if(!listenShot)controls.update(dt);
if(!listenerActive)camera.position.y=Math.max(camera.position.y,ground(camera.position.x,camera.position.z)+2.2);
if(renderFrame%12===0)for(const mesh of world.flowerMeshes){
 mesh.getWorldPosition(branchPosition);
 const distance=camera.position.distanceToSquared(branchPosition);
 mesh.geometry=qualityIndex===2&&distance<625?world.blossomGeometries.detailed:world.blossomGeometries.simple;
 mesh.castShadow=qualityIndex===2&&distance<900;
}
if(qualityIndex>0)composer.render();else renderer.render(scene,camera);
fishing.update(dt);
if(elapsed-lastPresence>.5){lastPresence=elapsed;listener.root.getWorldPosition(visitorPosition);window.dispatchEvent(new CustomEvent('anshu:scene-state',{detail:{visible:avatarUnlocked,seated:listenerActive&&!listenShot,bench:seatIndex,offset:seatOffset,x:visitorPosition.x,y:visitorPosition.y,z:visitorPosition.z,angle:listener.root.rotation.y,walking:walking.enabled}}));}
const sample=adaptive.sample(rawDt);if(sample){if(forcedQuality<0&&sample.level!==qualityIndex)applyQuality(sample.level);$('quality').textContent=`${qualityLevels[qualityIndex].name.toUpperCase()} · ${Math.round(sample.fps)} FPS · AUTO`;}
}
frame();requestAnimationFrame(()=>$('loading').classList.add('done'));
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();$('loading').classList.remove('done');$('loading').innerHTML='<p>The landscape paused. Reload to return to the valley.</p>';});
