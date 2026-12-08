import * as THREE from 'three';
import { ground, riverX, riverWidth } from './landscape.js';
import { daylight, sampleWind } from './weather.js';
import { canWalk, clearWalk } from './navigation.js';

export function fishPosition(time, index) {
  const phase = time * .12 + index * 1.37;
  const z = -6 + Math.sin(phase) * 16 + index * 1.1;
  return new THREE.Vector3(riverX(z) + Math.sin(phase * 1.6 + index) * riverWidth(z) * .48,
    -.22 + Math.sin(phase * 2) * .06, z);
}

export function makeEcosystem(scene, bench, water, mobile) {
  const sphere = new THREE.SphereGeometry(1, 16, 10);
  const dark = new THREE.MeshStandardMaterial({color: '#26332e', roughness: .65});
  function oval(parent, material, position, scale) {
    const mesh = new THREE.Mesh(sphere, material); mesh.position.set(...position); mesh.scale.set(...scale);
    parent.add(mesh); return mesh;
  }
  function fin(parent, material, points) {
    const shape = new THREE.Shape(); shape.moveTo(...points[0]);
    for (const p of points.slice(1)) shape.lineTo(...p);
    shape.closePath(); const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), material); parent.add(mesh); return mesh;
  }
  // Submerged geometry sits above a riverbed, under the reflective transparent surface.
  const bed = new THREE.Mesh(water.geometry.clone(), new THREE.MeshStandardMaterial({color: '#44554a', roughness: 1}));
  bed.rotation.copy(water.rotation); bed.position.copy(water.position); bed.position.y = -.85; scene.add(bed);
  water.material.transparent = true; water.material.uniforms.alpha.value = .73;
  const fish = [];
  for (let i = 0; i < (mobile ? 6 : 10); i++) {
    const root = new THREE.Group();
    const scales = new THREE.MeshStandardMaterial({color: i % 3 ? '#bfa97b' : '#c77a45', metalness: .22, roughness: .4});
    const fins = new THREE.MeshStandardMaterial({color: '#7e8f78', side: THREE.DoubleSide, roughness: .6});
    oval(root, scales, [0,0,0], [.12,.105,.44]);
    oval(root, dark, [0,.075,.03], [.075,.035,.32]);
    const tail = fin(root, fins, [[0,0],[-.21,-.26],[0,-.19],[.21,-.26]]);
    tail.rotation.x = Math.PI / 2; tail.position.z = -.36;
    for (const side of [-1,1]) {
      const p = fin(root,fins,[[0,0],[side*.23,-.15],[side*.06,-.23]]); p.rotation.x = Math.PI/2; p.position.set(side*.07,0,.06);
      oval(root,dark,[side*.075,.025,.32],[.018,.019,.018]);
    }
    scene.add(root); fish.push({root,tail});
  }
  const deer=[],fur=new THREE.MeshStandardMaterial({color:'#9b714b',roughness:1}),cream=new THREE.MeshStandardMaterial({color:'#d9cbb0',roughness:1});
  for(let i=0;i<(mobile?3:5);i++){
    const root=new THREE.Group(),head=new THREE.Group();root.name='Grazing deer';
    oval(root,fur,[0,1.05,0],[.34,.47,.75]);oval(root,cream,[0,.85,.22],[.27,.24,.5]);
    head.position.set(0,1.3,.5);root.add(head);oval(head,fur,[0,.32,.15],[.18,.47,.2]);
    oval(head,fur,[0,.68,.36],[.2,.22,.32]);oval(head,dark,[0,.63,.64],[.13,.09,.08]);
    for(const side of [-1,1]){const ear=oval(head,fur,[side*.2,.95,.22],[.1,.25,.065]);ear.rotation.z=-side*.45;oval(head,dark,[side*.18,.74,.42],[.027,.03,.03]);}
    const legs=[];for(const x of [-.22,.22])for(const z of [-.46,.45]){const leg=new THREE.Group();leg.position.set(x,.95,z);root.add(leg);oval(leg,fur,[0,-.4,0],[.065,.46,.075]);oval(leg,dark,[0,-.86,.025],[.08,.08,.12]);legs.push(leg);}
    const tail=oval(root,cream,[0,1.18,-.75],[.10,.13,.23]);tail.rotation.x=.5;const ears=head.children.filter(o=>o.scale.y>.2&&o.scale.x<.11);
    root.traverse(o=>{if(o.isMesh)o.castShadow=true;});scene.add(root);const hx=i<3?-13-i*4:20+(i-3)*5,hz=i<3?6-i*5:-9-(i-3)*5;deer.push({root,head,legs,tail,ears,homeX:hx,homeZ:hz,x:hx,z:hz,yaw:i*1.9,state:'graze',timer:3+i*2.3,tx:hx,tz:hz,gait:0,nod:0});
  }
  const iron = new THREE.MeshStandardMaterial({color:'#36372f',metalness:.8,roughness:.38});
  const hook = new THREE.CatmullRomCurve3([new THREE.Vector3(1.9,0,-.65),new THREE.Vector3(1.9,2.8,-.65),new THREE.Vector3(1.8,3.7,-.65),new THREE.Vector3(.9,3.8,-.65),new THREE.Vector3(.65,3.48,-.65)]);
  const post = new THREE.Mesh(new THREE.TubeGeometry(hook,40,.035,8,false),iron);post.castShadow=true;bench.add(post);
  const hanging = new THREE.Group();hanging.position.set(.65,3.48,-.65);bench.add(hanging);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.09,.015,6,16),iron);ring.position.y=-.08;hanging.add(ring);
  const lantern = new THREE.Group();lantern.position.y=-.5;hanging.add(lantern);
  for(const y of [-.29,.29]){
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(y>0?.07:.26,.27,.12,6),iron);cap.position.y=y;cap.castShadow=true;lantern.add(cap);
  }
  lantern.add(new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,.5,6),new THREE.MeshPhysicalMaterial({color:'#f4d8a0',transparent:true,opacity:.35,roughness:.15,depthWrite:false})));
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;const bar=new THREE.Mesh(new THREE.CylinderGeometry(.013,.013,.56,5),iron);bar.position.set(Math.cos(a)*.22,0,Math.sin(a)*.22);lantern.add(bar);
  }
  const glow = new THREE.MeshStandardMaterial({color:'#fff0bb',emissive:'#ffbf5e',emissiveIntensity:0,roughness:.6});
  oval(lantern,glow,[0,-.06,0],[.07,.16,.07]);
  const lamp = new THREE.PointLight('#ffc078',0,16,2);lantern.add(lamp);
  const wind={};let sway=0,velocity=0,fishClock=0,lastTime=0;
  return { catchFish(target){
    const available=fish.filter(f=>!f.caughtUntil||f.caughtUntil<=lastTime).sort((a,b)=>a.root.position.distanceToSquared(target)-b.root.position.distanceToSquared(target));
    if(!available.length)return null;available[0].caughtUntil=lastTime+45;available[0].root.visible=false;return {name:'River trout',length:Math.round(18+Math.random()*18)};
  }, update(dt,time,settings) {
    lastTime=time;
    const {night}=daylight(settings.day), activity=1-night*.65;
    fishClock+=dt*activity*(.65+settings.river*.35);
    fish.forEach(({root,tail},i)=>{
      root.visible=!(fish[i].caughtUntil>time);if(!root.visible)return;
      const p=fishPosition(fishClock,i), next=fishPosition(fishClock+.04,i);
      root.position.copy(p);root.lookAt(next);tail.rotation.y=Math.sin(time*(4+settings.river)+i)*.4;
    });
    // Deer keep to a home range: they graze, lift their heads to look about, then wander to a new spot,
    // turning before they walk and never stepping into the river, the buildings or the trees.
    deer.forEach((d,i)=>{
      d.timer-=dt;
      if(d.state==='walk'){
        const dx=d.tx-d.x,dz=d.tz-d.z,dist=Math.hypot(dx,dz);
        let turn=Math.atan2(dx,dz)-d.yaw;turn=Math.atan2(Math.sin(turn),Math.cos(turn));
        d.yaw+=turn*Math.min(1,dt*2.2);
        const speed=.85*Math.max(0,Math.cos(turn))*(1-night*.4),nx=d.x+Math.sin(d.yaw)*speed*dt,nz=d.z+Math.cos(d.yaw)*speed*dt;
        if(canWalk(nx,nz)){d.x=nx;d.z=nz;}else d.timer=0;
        d.gait+=dt*speed*7.5;
        if(dist<.35||d.timer<=0){d.state='graze';d.timer=6+Math.random()*9;}
      }else if(d.timer<=0){
        const r=Math.random();
        if(d.state==='graze'&&r<.4){d.state='look';d.timer=2+Math.random()*3;}
        else{
          let found=false;
          for(let k=0;k<10&&!found;k++){const a=Math.random()*6.28,reach=2+Math.random()*6;
            const tx=d.homeX+Math.cos(a)*reach,tz=d.homeZ+Math.sin(a)*reach;
            if(canWalk(tx,tz)&&clearWalk({x:d.x,z:d.z},{x:tx,z:tz})){d.tx=tx;d.tz=tz;found=true;}}
          d.state=found?'walk':'graze';d.timer=found?14:4+Math.random()*4;
        }
      }
      const look=d.state==='look',graze=d.state==='graze';
      const headDown=graze?.78+Math.sin(time*1.6+i)*.06:look?-.12:.08;
      d.nod+=(headDown-d.nod)*Math.min(1,dt*2.5);
      d.head.rotation.x=d.nod;d.head.rotation.y=look?Math.sin(time*.9+i)*.5:0;
      d.ears.forEach((ear,k)=>{ear.rotation.x=look?-.25:Math.max(0,Math.sin(time*.7+i*2+k))>.97?.4:0;});
      d.tail.rotation.x=.5+(Math.sin(time*2.3+i*5)>.93?.5:0);
      const walking=d.state==='walk';
      d.legs.forEach((leg,j)=>leg.rotation.x+=((walking?Math.sin(d.gait+(j===0||j===3?0:Math.PI))*.34:0)-leg.rotation.x)*Math.min(1,dt*8));
      d.root.position.set(d.x,ground(d.x,d.z)+(walking?Math.abs(Math.sin(d.gait))*.03:0),d.z);d.root.rotation.y=d.yaw;
    });
    sampleWind(time,-6,-4,settings.wind,wind);
    // Damped pendulum: gravity restores the lantern, wind supplies torque.
    velocity+=(wind.x*.55-9.81/.5*sway-2.4*velocity)*dt;sway+=velocity*dt;
    hanging.rotation.z=sway;hanging.rotation.x=wind.z*.025;
    const dusk=THREE.MathUtils.smoothstep(settings.day,.56,.88);
    lamp.intensity=dusk*14*(1+Math.sin(time*3.1)*.025);glow.emissiveIntensity=dusk*5;
  }};
}
