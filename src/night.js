import * as THREE from 'three';
import { ground } from './landscape.js';
import { shared } from './shared.js';

export function makeNight(scene) {
  const moonMaterial = new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {night: {value: 0}},
    vertexShader: 'varying vec3 p;varying vec3 n;void main(){p=position;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 p;varying vec3 n;uniform float night;void main(){
      float craters=sin(p.x*4.+sin(p.y*3.))*sin(p.z*3.7+p.y*2.);
      float phase=smoothstep(-.4,.6,dot(normalize(n),normalize(vec3(-.6,.3,1.))));
      gl_FragColor=vec4(vec3(.71,.80,1.)*(.5+phase*.9)*(1.-max(0.,craters)*.2),night);}`});
  const moon = new THREE.Mesh(new THREE.SphereGeometry(13,32,24),moonMaterial);
  moon.frustumCulled=false;scene.add(moon);const aim=new THREE.Vector3(0,.4,-1);
  const fireflyPositions=[], phases=[];
  for(let i=0;i<70;i++){
    const x=-18+(i*7.31%40),z=-18+(i*6.71%38);fireflyPositions.push(x,Math.max(ground(x,z),.2)+.35+(i*1.31%2.2),z);phases.push(i*1.37);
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
      gl_Position=pulse>.004?projectionMatrix*mv:vec4(2.,2.,2.,1.);gl_PointSize=clamp(uView*.17/-mv.z,3.,64.);}`,
    fragmentShader:`varying float pulse;void main(){float d=length(gl_PointCoord-.5)*2.;float halo=exp(-d*d*7.)*.34,core=exp(-d*d*90.)*1.6;
      gl_FragColor=vec4(mix(vec3(.78,1.,.30),vec3(1.,1.,.72),core*.5)*(halo+core)*pulse*smoothstep(1.,.75,d),1.);
      #include <colorspace_fragment>
      }`});
  const fireflies=new THREE.Points(fireflyGeometry,fireflyMaterial);fireflies.name='fireflies';fireflies.frustumCulled=false;fireflies.layers.set(2);scene.add(fireflies);
  return {set(value,direction){aim.copy(direction);moon.visible=value>.01;moonMaterial.uniforms.night.value=value;fireflies.visible=value>.01;fireflyMaterial.uniforms.night.value=value;},
    update(time,camera){fireflyMaterial.uniforms.time.value=time;moon.position.copy(camera.position).addScaledVector(aim,900);}};
}
