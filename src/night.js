import * as THREE from 'three';
import { ground, riverX, riverWidth } from './landscape.js';
import { shared } from './shared.js';

export function makeNight(scene) {
  const moonMaterial = new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {night: {value: 0}},
    vertexShader: 'varying vec3 p;varying vec3 n;void main(){p=position;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 p;varying vec3 n;uniform float night;void main(){
      // Dark seas over pale highlands, a few bright rays, and a limb that is only a little dimmer than the middle.
      vec3 q=p/13.;float seas=sin(q.x*3.1+sin(q.y*2.3+1.)*1.3)*sin(q.y*2.7+q.z*1.9)+.5*sin(q.x*6.3-q.y*4.7+2.)*sin(q.z*5.1+q.x*2.2);
      float phase=smoothstep(-.55,.45,dot(normalize(n),normalize(vec3(-.5,.35,1.))));
      gl_FragColor=vec4(vec3(.86,.90,1.)*(.35+phase*.85)*(1.-.15*smoothstep(-.2,1.,seas)),night);}`});
  const moon = new THREE.Mesh(new THREE.SphereGeometry(13,32,24),moonMaterial);
  moon.frustumCulled=false;scene.add(moon);const aim=new THREE.Vector3(0,.4,-1);
  const fireflyPositions=[], phases=[];
  // Most of them keep to the river, where fireflies live; the rest wander over the grass.
  for(let i=0;i<150;i++){
    const z=-26+(i*6.71%54),bank=i%3?(i%2*2-1)*(riverWidth(z)+(i*1.93%4.5)-1.2):0,x=i%3?riverX(z)+bank:-18+(i*7.31%50);
    fireflyPositions.push(x,Math.max(ground(x,z),.2)+.35+(i*1.31%2.2),z);phases.push(i*1.37);
  }
  const fireflyGeometry=new THREE.BufferGeometry();
  fireflyGeometry.setAttribute('position',new THREE.Float32BufferAttribute(fireflyPositions,3));
  fireflyGeometry.setAttribute('phase',new THREE.Float32BufferAttribute(phases,1));
  const fireflyMaterial=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{night:{value:0},time:{value:0},uView:shared.uView},
    // They wander in slow loops, dip and climb, light up in a swell and fade; each is a hot point inside a soft halo.
    vertexShader:`attribute float phase;uniform float time,night,uView;varying float pulse;void main(){
      vec3 p=position+vec3(sin(time*.23+phase)*1.4+sin(time*.61+phase*3.1)*.5,sin(time*.47+phase*1.7)*.35,cos(time*.3+phase)*1.4+cos(time*.53+phase*2.3)*.5);
      vec4 mv=modelViewMatrix*vec4(p,1.);float beat=fract(time*(.16+.05*sin(phase*7.))+phase*.37);pulse=smoothstep(0.,.16,beat)*smoothstep(.62,.2,beat)*night;
      gl_Position=pulse>.004?projectionMatrix*mv:vec4(2.,2.,2.,1.);gl_PointSize=clamp(uView*.21/-mv.z,3.5,64.);}`,
    fragmentShader:`varying float pulse;void main(){float d=length(gl_PointCoord-.5)*2.;float halo=exp(-d*d*7.)*.34,core=exp(-d*d*90.)*1.6;
      gl_FragColor=vec4(mix(vec3(.78,1.,.30),vec3(1.,1.,.72),core*.5)*(halo+core)*pulse*smoothstep(1.,.75,d),1.);
      #include <colorspace_fragment>
      }`});
  const fireflies=new THREE.Points(fireflyGeometry,fireflyMaterial);fireflies.name='fireflies';fireflies.frustumCulled=false;fireflies.layers.set(2);scene.add(fireflies);
  return {set(value,direction){aim.copy(direction);moon.visible=value>.01;moonMaterial.uniforms.night.value=value;fireflies.visible=value>.01;fireflyMaterial.uniforms.night.value=value;},
    update(time,camera){fireflyMaterial.uniforms.time.value=time;moon.position.copy(camera.position).addScaledVector(aim,900);}};
}
