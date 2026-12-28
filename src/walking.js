import * as THREE from 'three';
import { walkHeight, clearWalk, walkingPath } from './navigation.js';

export function makeWalking({scene,camera,controls,canvas,avatar,onStart,onMove,bump=()=>false,pass=(from,to)=>to}) {
  let enabled=false,detour=false,felt=0,side=0,available=false,path=[],phase=0,pointer=null,arrive=null;
  const stick=new THREE.Vector2(),joystick=document.getElementById('joystick'),knob=document.getElementById('joystick-knob');let stickPointer=null;
  const touches=new Set();
  const keys=new Set(), status=document.getElementById('walk-status');
  const forward=new THREE.Vector3(),right=new THREE.Vector3(),move=new THREE.Vector3(),delta=new THREE.Vector3();
  const ray=new THREE.Raycaster(),mouse=new THREE.Vector2();
  const marker=new THREE.Mesh(new THREE.RingGeometry(.25,.36,24),new THREE.MeshBasicMaterial({color:'#ffe5a6',side:THREE.DoubleSide,depthWrite:false}));
  marker.rotation.x=-Math.PI/2;marker.visible=false;scene.add(marker);
  const surfaces=[];scene.traverse(o=>{if(o.userData.walkSurface)surfaces.push(o);});
  const codeMap={KeyW:'up',ArrowUp:'up',KeyS:'down',ArrowDown:'down',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right'};
  const editing=()=>document.activeElement?.matches('input,textarea,select,[contenteditable=true]')||!!document.querySelector('dialog[open]');
  function clear(){keys.clear();path=[];marker.visible=false;arrive=null;stick.set(0,0);knob.style.transform='translate(0,0)';stickPointer=null;}
  function steer(e){if(stickPointer!==e.pointerId)return;const r=joystick.getBoundingClientRect(),radius=r.width*.32;stick.set((e.clientX-r.left-r.width/2)/radius,(e.clientY-r.top-r.height/2)/radius);if(stick.length()>1)stick.normalize();knob.style.transform=`translate(${stick.x*radius}px,${stick.y*radius}px)`;path=[];arrive=null;marker.visible=false;}
  // While seated, touching the joystick or a movement key stands the avatar up and starts walking.
  const begin=()=>{if(!enabled&&available)onStart?.();return enabled;};
  joystick.addEventListener('pointerdown',e=>{e.preventDefault();if(!begin())return;stickPointer=e.pointerId;try{joystick.setPointerCapture(e.pointerId);}catch{}steer(e);});
  joystick.addEventListener('pointermove',steer);
  for(const name of ['pointerup','pointercancel','lostpointercapture'])joystick.addEventListener(name,()=>{stickPointer=null;stick.set(0,0);knob.style.transform='translate(0,0)';});
  window.addEventListener('keydown',e=>{if(!available||editing()||!codeMap[e.code]||!begin())return;e.preventDefault();keys.add(codeMap[e.code]);path=[];marker.visible=false;});
  window.addEventListener('keyup',e=>keys.delete(codeMap[e.code]));
  window.addEventListener('blur',clear);
  document.addEventListener('visibilitychange',clear);
  for(const button of document.querySelectorAll('[data-walk]')){
    button.addEventListener('pointerdown',e=>{e.preventDefault();if(!begin())return;button.setPointerCapture(e.pointerId);keys.add(button.dataset.walk);path=[];marker.visible=false;});
    for(const name of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(name,()=>keys.delete(button.dataset.walk));
  }
  canvas.addEventListener('pointerdown',e=>{touches.add(e.pointerId);pointer=touches.size===1?{x:e.clientX,y:e.clientY,id:e.pointerId}:null;});
  canvas.addEventListener('pointercancel',e=>{touches.delete(e.pointerId);pointer=null;});
  canvas.addEventListener('pointerup',e=>{
    touches.delete(e.pointerId);
    if(e.villager||!enabled||!pointer||pointer.id!==e.pointerId||Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)>7)return;
    pointer=null;const rect=canvas.getBoundingClientRect();
    mouse.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);
    ray.setFromCamera(mouse,camera);const hit=ray.intersectObjects(surfaces,false)[0];
    if(!hit)return;
    path=walkingPath(avatar.root.position,{x:hit.point.x,z:hit.point.z});
    marker.visible=path.length>0;
    if(marker.visible)marker.position.set(hit.point.x,walkHeight(hit.point.x,hit.point.z)+.08,hit.point.z);
    status.textContent=path.length?'Walking to your destination.':'Choose clear ground or the bridge.';
  });
  return {
    goTo(destination,onArrival){if(!destination){path=[];arrive=null;marker.visible=false;return false;}path=walkingPath(avatar.root.position,destination);arrive=path.length?onArrival:null;return path.length>0;},
    get enabled(){return enabled;},
    get pending(){return !!arrive;},
    setAvailable(on){available=on;document.getElementById('walk-pad').hidden=!on;if(!on)clear();},
    set(on){enabled=on;clear();document.body.classList.toggle('walking',on);
      const label=on?'Stop walking':'Walk around',toggle=document.getElementById('walk-toggle'),open=document.getElementById('walk-open');toggle.textContent=open.title=label;for(const button of [toggle,open])button.setAttribute('aria-pressed',String(on));
      if(on){status.textContent='WASD / arrows / joystick · tap ground to walk · drag to look';controls.maxDistance=18;
        // Start behind the avatar, so forward on the joystick or W walks the way it faces.
        const facing=avatar.root.rotation.y;controls.target.copy(avatar.root.position).add(new THREE.Vector3(0,1.1,0));camera.position.copy(controls.target).add(new THREE.Vector3(-Math.sin(facing)*5.6,2.0,-Math.cos(facing)*5.6));controls.update();}
      else{status.textContent='';controls.maxDistance=85;}
    },
    update(dt){
      if(!enabled)return;
      if(editing()){clear();avatar.walk(phase,false);return;}
      camera.getWorldDirection(forward);forward.y=0;forward.normalize();right.crossVectors(forward,camera.up).normalize();
      move.set(0,0,0);
      move.addScaledVector(forward,Number(keys.has('up'))-Number(keys.has('down'))-stick.y).addScaledVector(right,Number(keys.has('right'))-Number(keys.has('left'))+stick.x);
      const p=avatar.root.position;
      if(!move.lengthSq()&&path.length){move.set(path[0].x-p.x,0,path[0].z-p.z);if(move.length()<.12){path.shift();if(!path.length){marker.visible=false;const callback=arrive;arrive=null;if(callback){callback();return;}}move.set(0,0,0);}}
      const distance=Math.min(move.length(),dt*3.2);move.normalize().multiplyScalar(distance);
      // A wall or a table in the way: slide along it if there is room to either side of straight on.
      let next={x:p.x+move.x,z:p.z+move.z};const free=to=>clearWalk(p,to)&&!bump(p,to);
      // Somebody standing there: step past them, or wait until there is room.
      const past=distance>0?pass(p,next,free):next;if(past!==next){detour=true;if(path.length&&Math.hypot(path[0].x-p.x,path[0].z-p.z)<.7){
        path.shift();if(!path.length){marker.visible=false;const callback=arrive;arrive=null;if(callback){callback();return;}}}if(!past){avatar.walk(phase,false);return;}next=past;}
      let moving=distance>0&&free(next);
      if(distance>0&&!moving&&detour&&path.length){detour=false;const again=walkingPath(p,path.at(-1));if(again.length){path=again;avatar.walk(phase,false);return;}}
      // Something small that no map knows, a bucket or a post, on a way chosen by itself: feel along it to the nearer free side.
      if(moving){felt=Math.max(0,felt-dt*.5);if(!felt)side=0;}
      else if(distance>0&&path.length&&felt<3){
        felt+=dt;if(path.length>1&&Math.hypot(path[0].x-p.x,path[0].z-p.z)<.7)path.shift();const turns=[.5,.95,1.4,1.85],tries=side?[...turns.map(a=>a*side),...turns.map(a=>-a*side)]:turns.flatMap(a=>[a,-a]);
        for(const a of tries){const c=Math.cos(a),d=Math.sin(a),to={x:p.x+move.x*c+move.z*d,z:p.z+move.z*c-move.x*d};if(free(to)){next=to;moving=true;side=Math.sign(a);break;}}
      }
      if(distance>0&&!moving)for(const to of [{x:next.x,z:p.z},{x:p.x,z:next.z}])if(Math.hypot(to.x-p.x,to.z-p.z)>distance*.3&&free(to)){next=to;moving=true;path=[];marker.visible=false;arrive=null;break;}
      if(moving){delta.copy(p);p.set(next.x,walkHeight(next.x,next.z),next.z);delta.subVectors(p,delta);camera.position.add(delta);controls.target.add(delta);onMove(dt);
        const angle=Math.atan2(delta.x,delta.z);avatar.root.rotation.y+=Math.atan2(Math.sin(angle-avatar.root.rotation.y),Math.cos(angle-avatar.root.rotation.y))*Math.min(1,dt*12);phase+=dt;
      }else if(distance>0){path=[];marker.visible=false;status.textContent='Something is in the way here. Use the bridge to cross the river.';}
      avatar.walk(phase,moving);
    }
  };
}
