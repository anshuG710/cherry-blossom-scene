import * as THREE from 'three';
import { ground } from './landscape.js';
import { bridge, bridgeHeight } from './navigation.js';
import lanternShape from './assets/blender/lantern.json' with { type: 'json' };
import { hutPlaces } from './places.js';
import { turned, buildingMaterials, between } from './joinery.js';
import { farmhouse } from './farmhouse.js';
import { build } from './performance.js';
import lanternLite from './assets/blender/lantern-lite.json' with { type: 'json' };

export function makeScenery(scene, secondBench) {
  const lanterns=[];
  const iron=new THREE.MeshStandardMaterial({color:'#343c35',metalness:.72,roughness:.34});
  const warm=new THREE.MeshStandardMaterial({color:'#ffe5b8',roughness:.24,emissive:'#ffbd61',emissiveIntensity:.2});
  // Shared radial halo stays visible even when postprocessing is disabled.
  const pixels=new Uint8Array(64*64*4);
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const r=Math.hypot((x-31.5)/31.5,(y-31.5)/31.5),i=(y*64+x)*4;
    pixels[i]=pixels[i+1]=pixels[i+2]=255;
    pixels[i+3]=Math.round(255*Math.exp(-r*r*7)*Math.pow(Math.max(0,1-r),2));
  }
  const haloTexture=new THREE.DataTexture(pixels,64,64);
  haloTexture.magFilter=haloTexture.minFilter=THREE.LinearFilter;haloTexture.needsUpdate=true;
  const haloMaterial=new THREE.SpriteMaterial({map:haloTexture,color:'#ffc477',transparent:true,
    opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
  function lantern(parent,x,y,z,illuminate=true){
    const root=new THREE.Group();root.position.set(x,y,z);parent.add(root);
    const halo=new THREE.Object3D();halo.position.set(-.48,2.4,0);root.add(halo);
    if(!build.lite){const glow=new THREE.Sprite(haloMaterial);glow.position.copy(halo.position);glow.scale.set(1.65,1.65,1);root.add(glow);}
    const light=illuminate&&!build.lite?new THREE.PointLight('#ffd095',0,8,2):null;if(light){light.position.copy(halo.position);root.add(light);}
    lanterns.push({root,light});return root;
  }
  for(const side of [-1,1])for(const t of [-.8,0,.8]){const x=bridge.x+t*bridge.halfLength;lantern(scene,x,bridgeHeight(x),bridge.z+side*(bridge.halfWidth+.12));}
  lantern(secondBench,1.9,0,-.65);
  // Path lamps share geometry; only four extra light sources keep lighting affordable.
  const stones=[];
  for(const side of [-1,1])for(let i=0;i<7;i++){
    const z=12-i*9,x=side<0?-26+Math.sin((20-z)/1.8*.22)*3:22+Math.sin(z*.05)*3;
    lantern(scene,x+side*1.5,ground(x+side*1.5,z),z,i===1||i===4);
    if(side>0)for(let j=0;j<10;j++){const pz=z-j*.9;stones.push([22+Math.sin(pz*.05)*3+between(-.16,.16),pz]);}
  }
  for(let i=0;i<70;i++)stones.push([-26+Math.sin(i*.11)*3+between(-.16,.16),20-i*.9]);
  scene.updateMatrixWorld(true);
  for(const [geometry,material] of [['lanternMetal',iron],['lanternGlass',warm]].map(([name,material])=>[build.lite?simpler(lanternLite[name]):new THREE.BufferGeometryLoader().parse(lanternShape[name]),material])){
    const mesh=new THREE.InstancedMesh(geometry,material,lanterns.length);lanterns.forEach(({root},i)=>mesh.setMatrixAt(i,root.matrixWorld));
    mesh.castShadow=material===iron;mesh.receiveShadow=true;mesh.name='lanterns';mesh.userData.still=true;mesh.computeBoundingSphere();scene.add(mesh);
  }
  const shelf=buildingMaterials(),paper=shelf.paper.clone();paper.emissive.set('#ffab55');
  const home=farmhouse(),pieces=home.merge(),place3=new THREE.Object3D();
  for(const [name,geometry] of Object.entries(pieces)){
    const mesh=new THREE.InstancedMesh(geometry,name==='paper'?paper:shelf[name],hutPlaces.length);
    hutPlaces.forEach((place,i)=>{place3.position.set(place.x,ground(place.x,place.z)-.15,place.z);place3.rotation.set(0,place.angle,0);place3.scale.set(1,1,1);place3.updateMatrix();mesh.setMatrixAt(i,place3.matrix);});
    mesh.castShadow=mesh.receiveShadow=true;mesh.name=`farmhouse ${name}`;mesh.userData.still=true;mesh.computeBoundingSphere();scene.add(mesh);
  }
  for(const place of hutPlaces)for(let j=1;j<=5;j++){const r=2.7+j*.72;stones.push([place.x+Math.sin(place.angle)*r+between(-.1,.1),place.z+Math.cos(place.angle)*r+between(-.1,.1)]);}
  // Stepping stones: one worn, uneven slab turned and stretched a different way each time.
  const worn=turned([[0,.07],[.52,.062],[.86,.045],[.98,.0],[1.0,-.22]],13,1),wp=worn.attributes.position;
  for(let i=0;i<wp.count;i++){const a=Math.atan2(wp.getZ(i),wp.getX(i)),q=1+.10*Math.sin(a*2+1)+.07*Math.sin(a*3+2.2)+.03*Math.sin(a*7);wp.setXYZ(i,wp.getX(i)*q,wp.getY(i)*(1+.25*Math.sin(a*2.0+wp.getX(i)*3)),wp.getZ(i)*q);worn.attributes.uv.setXY(i,wp.getX(i)*.5,wp.getZ(i)*.5+wp.getY(i)*.6);}worn.computeVertexNormals();
  const slabs=new THREE.InstancedMesh(worn,shelf.stone,stones.length),tint=new THREE.Color();
  stones.forEach(([x,z],i)=>{const s=between(.34,.48);place3.position.set(x,ground(x,z)+.045,z);place3.rotation.set(Math.atan((ground(x,z+.3)-ground(x,z-.3))/.6),0,-Math.atan((ground(x+.3,z)-ground(x-.3,z))/.6));place3.rotateY(between(0,6.28));place3.scale.set(s*between(1,1.25),between(.75,1),s*between(.85,1.05));place3.updateMatrix();slabs.setMatrixAt(i,place3.matrix);const v=between(.78,1.2);slabs.setColorAt(i,tint.setRGB(v*1.02,v,v*.96));});
  slabs.castShadow=slabs.receiveShadow=true;slabs.name='stepping stones';slabs.userData.still=true;slabs.computeBoundingSphere();scene.add(slabs);
  // Where light falls: around each lantern, and in front of every paper window.
  const spot=new THREE.Vector3(),lamps=lanterns.map(({root})=>{root.localToWorld(spot.set(-.48,2.4,0));return {x:spot.x,y:spot.y,z:spot.z,power:1.5,reach:7.5};});
  for(const h of hutPlaces)for(const side of [-1.3,1.3]){const x=h.x+Math.cos(h.angle)*side+Math.sin(h.angle)*3.4,z=h.z-Math.sin(h.angle)*side+Math.cos(h.angle)*3.4;lamps.push({x,z,y:ground(x,z)+1.6,power:.55,reach:5,tall:1.8,color:[1,.60,.27]});}
  const haloes=build.lite?haloCards(lamps.slice(0,lanterns.length)):null;if(haloes)scene.add(haloes);
  return {lamps,iron,haloes,update(day,time){
    const dusk=THREE.MathUtils.smoothstep(day,.56,.9);
    warm.emissiveIntensity=.12+dusk*5;
    haloMaterial.opacity=dusk*.65;if(haloes){haloes.visible=dusk>.01;haloes.material.uniforms.shine.value=dusk*.65;}
    paper.emissiveIntensity=dusk*.72;
    for(let i=0;i<lanterns.length;i++){
      const {light}=lanterns[i];
      if(light){light.visible=dusk>.01;
      light.intensity=dusk*12*(1+Math.sin(time*2.1+i*1.7)*.015);}
    }
  }};
}

// ── Light build ──
function simpler({position,normal,index}){
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));g.setIndex(index);return g;
}
/** Every lantern's halo in one draw instead of one each. */
function haloCards(lamps){
  const position=[],corner=[],index=[];lamps.forEach(({x,y,z},i)=>{for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){position.push(x,y,z);corner.push(a,b);}index.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3);});
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));g.setAttribute('corner',new THREE.Float32BufferAttribute(corner,2));g.setIndex(index);
  const mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({name:'haloes',transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{shine:{value:0}},
    vertexShader:'attribute vec2 corner;varying vec2 at;void main(){at=corner;vec4 p=viewMatrix*vec4(position,1.);p.xy+=corner*.825;gl_Position=projectionMatrix*p;}',
    fragmentShader:'uniform float shine;varying vec2 at;void main(){float r=length(at);gl_FragColor=vec4(1.,.77,.47,shine*exp(-r*r*7.)*pow(max(0.,1.-r),2.));}'}));
  mesh.frustumCulled=false;mesh.visible=false;return mesh;
}
