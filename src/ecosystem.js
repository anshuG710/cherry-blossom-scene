import * as THREE from 'three';
import { build } from './performance.js';
import { fuse, footShadow } from './lite.js';
import { ground, riverX, riverWidth } from './landscape.js';
import { daylight, sampleWind } from './weather.js';
import { straw } from './places.js';
import { herd, makeDeer, stepDeer, takeCover } from './herd.js';
import { creature, deerCoat } from './creatures.js';
import * as koiNear from './koi.js';
import { shared, extend, hashGLSL } from './shared.js';

export function fishPosition(time, index) {
  const phase = time * .12 + index * 1.37;
  const z = -6 + Math.sin(phase) * 16 + index * 1.1;
  return new THREE.Vector3(riverX(z) + Math.sin(phase * 1.6 + index) * riverWidth(z) * .48,
    -.22 + Math.sin(phase * 2) * .06, z);
}

// A koi seen from above: rounded back, tapering tail, veil-like fins. The shader makes it swim. (koi.js has the one for close by.)
function koiGeometry() {
  const position = [], index = [], rings = 13, sides = 10, girth = t => .118 * Math.pow(Math.sin(Math.PI * t ** .56), .78) + .004;
  for (let j = 0; j <= rings; j++) for (let i = 0; i < sides; i++) { const t = (j / rings) ** 1.5, a = i / sides * Math.PI * 2, r = girth(t); position.push(Math.cos(a) * r * .82, Math.sin(a) * r * 1.08, .46 - t * .84); }
  for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) { const q = j * sides + i, n = j * sides + (i + 1) % sides; index.push(q, q + sides, n, n, q + sides, n + sides); }
  const fan = (root, points) => { const first = position.length / 3; position.push(...root); for (const p of points) position.push(...p); for (let i = 1; i < points.length; i++) index.push(first, first + i, first + i + 1); };
  fan([0, 0, -.33], [[0, .15, -.60], [0, .10, -.58], [0, .02, -.50], [0, -.08, -.57], [0, -.12, -.58]]);
  for (const s of [-1, 1]) { fan([s * .075, -.03, .20], [[s * .21, -.06, .20], [s * .27, -.07, .12], [s * .24, -.07, .05], [s * .12, -.05, .09]]); fan([s * .055, -.05, -.10], [[s * .14, -.08, -.12], [s * .15, -.08, -.18], [s * .08, -.06, -.20]]); }
  fan([0, .10, .14], [[0, .19, .04], [0, .17, -.08], [0, .10, -.16], [0, .07, -.06]]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
}
function koiMaterial() {
  const material = new THREE.MeshStandardMaterial({ roughness: .3, metalness: .05, side: THREE.DoubleSide });
  return extend(material, 'koi', { uTime: shared.uTime }, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 kind;uniform float uTime;varying vec3 vScale;varying vec2 vKind;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvScale=position;vKind=kind.xy;float along=.46-position.z;transformed.x+=sin(along*5.2-uTime*(5.+kind.y*2.)*(.6+.4*max(1.,kind.z))+kind.y*40.)*along*along*.13*kind.z;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vScale;varying vec2 vKind;${hashGLSL}`)
      .replace('#include <color_fragment>', `vec2 q=vec2(vScale.x*5.+vKind.y*31.,vScale.z*3.4+vKind.y*57.);float patch1=smoothstep(.47,.53,vnoise(q*1.7)*.7+vnoise(q*4.)*.3),ink=smoothstep(.66,.70,vnoise(q*3.1+9.));
        vec3 pearl=vec3(.78,.74,.68),red=vec3(.72,.13,.030),gold=vec3(.74,.38,.055),slate=vec3(.17,.20,.19);vec3 skin=vKind.x<.5?mix(pearl,red,patch1):vKind.x<1.5?mix(mix(pearl,red,patch1),vec3(.02),ink):vKind.x<2.5?gold:mix(slate,slate*1.7,patch1);
        vec2 net=vec2(vScale.z*52.,(vScale.x+vScale.y*sign(vScale.x))*46.);skin*=.80+.28*abs(sin(net.x+net.y))*abs(sin(net.x-net.y));skin=mix(skin,vec3(.01),step(length(vec3(abs(vScale.x)-.062,vScale.y-.028,vScale.z-.375)),.016));
        diffuseColor.rgb=skin;`);
  });
}
// A crane on the wing: long neck and legs, black trailing feathers, a touch of red on the crown.
function craneGeometry() {
  const position = [], color = [], wing = [], index = [], white = [.86, .85, .82], ink = [.025, .025, .03];
  const tube = (points, tint, sides = 7) => points.forEach(([y, z, r], j) => { const first = position.length / 3; for (let i = 0; i < sides; i++) { const a = i / sides * Math.PI * 2; position.push(Math.cos(a) * r, y + Math.sin(a) * r, z); color.push(...(typeof tint === 'function' ? tint(z, Math.sin(a)) : tint)); wing.push(0, 0); } if (j) for (let i = 0; i < sides; i++) { const a = first - sides + i, b = first - sides + (i + 1) % sides; index.push(a, b, a + sides, b, b + sides, a + sides); } });
  tube([[.0, -.50, .012], [.0, -.40, .06], [.01, -.18, .125], [.0, .06, .14], [.02, .24, .10], [.05, .36, .055], [.075, .55, .036], [.085, .74, .030], [.10, .84, .036], [.105, .90, .040], [.10, .955, .024], [.092, 1.0, .012], [.082, 1.13, .003]], (z, up) => z > .97 ? [.35, .33, .24] : z > .86 && up > .4 ? [.55, .04, .03] : z > .42 && z < .88 ? ink : white);
  for (const s of [-1, 1]) { const at = position.length; tube([[-.03, -.34, .016], [-.05, -.62, .011], [-.055, -.95, .008], [-.06, -1.08, .012], [-.06, -1.14, .003]], ink, 4); for (let i = at; i < position.length; i += 3) position[i] += s * .035; }
  // Each wing: a cambered sheet with separate primaries at the tip.
  for (const s of [-1, 1]) {
    const first = position.length / 3, U = 9, W = 4;
    for (let i = 0; i <= U; i++) for (let j = 0; j <= W; j++) { const u = i / U, w = j / W, lead = .16 + .10 * Math.sin(u * Math.PI * .8) - .16 * u * u, chord = (.46 - .10 * u) * (1 - .25 * u * u), x = .07 + u * .86; position.push(s * x, .06 + .055 * Math.sin(w * Math.PI) * (1 - u * .5), lead - w * chord); wing.push(s * x, u); const dark = w > .7 && u < .62; color.push(...(dark ? ink : white)); }
    for (let i = 0; i < U; i++) for (let j = 0; j < W; j++) { const a = first + i * (W + 1) + j, b = a + W + 1; s > 0 ? index.push(a, a + 1, b, a + 1, b + 1, b) : index.push(a, b, a + 1, a + 1, b, b + 1); }
    for (let k = 0; k < 6; k++) { const n = position.length / 3, root = [.92, .06, .08 - k * .058], reach = .40 - .035 * k * k * .35, a = .16 - k * .17, tip = [root[0] + Math.cos(a) * reach, .075, root[2] + Math.sin(a) * reach]; for (const [p, dz] of [[root, .034], [root, -.034], [[(root[0] + tip[0]) / 2, .085, (root[2] + tip[2]) / 2], .034], [[(root[0] + tip[0]) / 2, .085, (root[2] + tip[2]) / 2], -.028], [tip, 0]]) { position.push(s * p[0], p[1], p[2] + dz); wing.push(s * p[0], p[0]); color.push(...white); } index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2, n + 2, n + 3, n + 4); }
  }
  const g = new THREE.BufferGeometry(); for (const [name, data, n] of [['position', position, 3], ['color', color, 3], ['wing', wing, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, n)); g.setIndex(index); g.computeVertexNormals(); return g;
}
function craneMaterial() {
  const material = new THREE.MeshStandardMaterial({ roughness: .8, vertexColors: true, side: THREE.DoubleSide });
  return extend(material, 'crane', {}, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 wing;attribute vec2 beat;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float span=abs(wing.x);if(span>0.){float s=sign(wing.x),inner=min(span,.48),outer=max(0.,span-.48),a=beat.x,b=beat.x*.55+beat.y;transformed.x=s*(cos(a)*inner+cos(b)*outer);transformed.y+=sin(a)*inner+sin(b)*outer;transformed.z-=outer*.12;}else transformed.y-=beat.x*.07;`);
  });
}

export function makeEcosystem(scene, bench, mobile) {
  mobile ||= build.lite;
  const sphere = new THREE.SphereGeometry(1, 16, 10), pose = new THREE.Object3D(), away = new THREE.Matrix4().makeScale(0, 0, 0);
  function oval(parent, material, position, scale) {
    const mesh = new THREE.Mesh(sphere, material); mesh.position.set(...position); mesh.scale.set(...scale);
    parent.add(mesh); return mesh;
  }
  const flock = (geometry, material, count, attribute, fill, size = 2) => { geometry.setAttribute(attribute, new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: count }, (_, i) => fill(i)).flat()), size)); const mesh = new THREE.InstancedMesh(geometry, material, count); mesh.frustumCulled = false; scene.add(mesh); return mesh; };
  const fish = Array.from({ length: mobile ? 8 : 14 }, () => ({ position: new THREE.Vector3(), full: 0 })), kindOf = i => [[0, 1, 3, 0, 2, 0, 3][i % 7], (i * .618) % 1, 1], bulk = i => .54 + .36 * ((i * .618) % 1), shoal = flock(koiGeometry(), koiMaterial(), fish.length, 'kind', kindOf, 3); shoal.name = 'koi';
  // The koi that comes to the angler's bait leaves the shoal and is drawn on its own, finer.
  const guest = { i: -1 }, solo = flock(koiNear.koiGeometry(), koiNear.koiMaterial(), 1, 'kind', () => [0, 0, 1], 3); solo.name = 'visiting koi'; solo.visible = false;
  const birds = mobile ? 4 : 7, cranes = flock(craneGeometry(), craneMaterial(), birds, 'beat', () => [0, 0]); cranes.name = 'cranes';
  // Deer wander a few steps, crop the grass, and now and then look up to listen. At night and in the rain they stand under a roof (herd.js).
  const coat = deerCoat(), chain = [-1, 0, 1, 0, 0, 0, 0, 3, 4, 5, 6, 0];
  const deer = herd.slice(0, mobile ? 3 : 6).map(({ size }, i) => { const one = creature('deer', coat, chain); one.root.name = 'Grazing deer';one.root.scale.setScalar(size); scene.add(one.root); if (build.lite) { one.mesh.castShadow = false; footShadow(one.root, .8, 1.5); }
    return { ...one, ...makeDeer(i) }; });
  let covered = false;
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
  const lamp = new THREE.PointLight('#ffc078',0,16,2);if(!build.lite){lamp.userData.keep=true;lantern.add(lamp);}
  if(build.lite)fuse(hanging);
  const wind={};let sway=0,velocity=0,fishClock=0,lastTime=0;
  const koiAt = new THREE.Matrix4(), ahead = new THREE.Vector3(), level = new THREE.Vector3(0, 1, 0), origin = new THREE.Vector3();
  // Koi on the lines and in the hands of friends (company/friend.js), as finely drawn as the visitor's own.
  let lent = null; const lentTo = [false, false, false, false];
  return { deer:deer.map(one=>one.root),
  lend(kind, length, dress = () => {}) {
    if (!lent) { lent = flock(koiNear.koiGeometry(), koiNear.koiMaterial(), lentTo.length, 'kind', () => [0, 0, 1], 3); lent.name = 'visiting koi'; lentTo.forEach((_, i) => lent.setMatrixAt(i, away)); dress(lent); }
    const i = lentTo.indexOf(false), scale = length / 106, at = lent.geometry.attributes.kind; if (i < 0) return { scale, place() {}, farewell() {} }; lentTo[i] = true; lent.visible = true; at.setXYZ(i, kind, .37 + i * .2, 1);
    return { scale,
      place(position, heading, pitch = 0, roll = 0, vigour = 1) { pose.position.copy(position); pose.rotation.set(-pitch, heading, roll, 'YXZ'); pose.scale.setScalar(scale); pose.updateMatrix(); lent.setMatrixAt(i, pose.matrix); lent.instanceMatrix.needsUpdate = true; at.setZ(i, vigour); at.needsUpdate = true; },
      farewell() { lentTo[i] = false; lent.setMatrixAt(i, away); lent.instanceMatrix.needsUpdate = true; lent.visible = lentTo.includes(true); } };
  },
  /** The nearest hungry koi turns towards the bait. Until `farewell` its body is placed by whoever called it. */
  lure(target) {
    let best = -1; for (const hungry of [true, false]) if (best < 0) fish.forEach((f, i) => { if (f.full <= lastTime === hungry && (best < 0 || f.position.distanceToSquared(target) < fish[best].position.distanceToSquared(target))) best = i; });
    if (best < 0) return null; const kind = kindOf(best), scale = bulk(best); guest.i = best; solo.geometry.attributes.kind.setXYZ(0, ...kind); solo.geometry.attributes.kind.needsUpdate = true;
    return { kind: kind[0], scale, length: Math.round(scale * 106), position: fish[best].position.clone(), heading: fish[best].heading ?? 0, home: () => fish[best].position,
      /** heading, pitch and roll in radians; `vigour` 1 is an easy swim, 0 still, 2 a struggle. */
      place(position, heading, pitch = 0, roll = 0, vigour = 1) { ahead.set(Math.sin(heading) * Math.cos(pitch), Math.sin(pitch), Math.cos(heading) * Math.cos(pitch)); pose.position.copy(position); pose.up.copy(level); pose.scale.setScalar(scale); koiAt.lookAt(ahead, origin, level); pose.quaternion.setFromRotationMatrix(koiAt); pose.rotateZ(roll); pose.updateMatrix(); solo.setMatrixAt(0, pose.matrix); solo.instanceMatrix.needsUpdate = true; solo.visible = true; solo.geometry.attributes.kind.setZ(0, vigour); solo.geometry.attributes.kind.needsUpdate = true; },
      farewell(rest = 0) { if (guest.i !== best) return; fish[best].full = lastTime + rest; guest.i = -1; solo.visible = false; } };
  }, update(dt,time,settings) {
    lastTime=time;
    const {night}=daylight(settings.day), activity=1-night*.65;
    fishClock+=dt*activity*(.65+settings.river*.35);
    fish.forEach((f,i)=>{
      const p=fishPosition(fishClock,i), next=fishPosition(fishClock+.04,i);f.position.copy(p);
      f.heading=Math.atan2(next.x-p.x,next.z-p.z);if(i===guest.i){shoal.setMatrixAt(i,away);return;}
      pose.position.copy(p);pose.scale.setScalar(bulk(i));pose.up.set(0,1,0);pose.lookAt(next);pose.updateMatrix();shoal.setMatrixAt(i,pose.matrix);
    });
    shoal.instanceMatrix.needsUpdate=true;
    // The cranes leave for their roost at nightfall and stay under cover in heavy rain.
    const gone=Math.max(THREE.MathUtils.smoothstep(night,.35,.9),settings.rain??0),beat=cranes.geometry.attributes.beat;cranes.visible=gone<.98;
    if(cranes.visible){for(let i=0;i<birds;i++){
      const a=time*(.062+i*.0011)+i*.21+(i>3?2.6:0),R=22+i*2.4+gone*120,x=-6+Math.cos(a)*R,z=-26+Math.sin(a)*R*.72;
      sampleWind(time,x,z,settings.wind,wind);const glide=THREE.MathUtils.smoothstep(Math.sin(time*.31+i*1.9),-.2,.55),flap=Math.sin(time*7.4+i*2.1)*(1-glide*.93);
      pose.position.set(x+wind.x*.6,17+i*.7+Math.sin(a*2+i)*1.8+gone*30-flap*.05,z+wind.z*.6);pose.rotation.set(Math.cos(a*2+i)*-.05,Math.atan2(-Math.sin(a)*R,Math.cos(a)*R*.72),.24*(1-.5*glide),'YXZ');pose.scale.setScalar(1.05);pose.updateMatrix();cranes.setMatrixAt(i,pose.matrix);
      beat.setXY(i,.10+flap*.62,-.05+.32*Math.cos(time*7.4+i*2.1)*(1-glide*.95)+.10*glide);
    }cranes.instanceMatrix.needsUpdate=true;beat.needsUpdate=true;}
    covered=takeCover(covered,night,settings.rain??0);const haste=Math.max(.3,settings.rain??0);
    deer.forEach((d,i)=>{
      stepDeer(d,dt,covered,haste,deer);
      const sx=Math.sin(d.angle)*.4,sz=Math.cos(d.angle)*.4,slope=(ground(d.x+sx,d.z+sz)-ground(d.x-sx,d.z-sz))/.8;
      d.root.position.set(d.x,ground(d.x,d.z)+straw(d.x,d.z),d.z);d.root.rotation.set(-Math.atan(slope)*.8,d.angle,0,'YXZ');
      const b=d.bones,low=THREE.MathUtils.smoothstep(d.down,0,1),nibble=Math.sin(time*5.2+i*2)*.03*low,look=(1-low)*(1-d.pace);
      b[0].position.y=.85+Math.abs(Math.sin(d.gait))*(.012+.03*d.hurry)*d.pace-.035*low;b[0].rotation.x=.045*low;b[0].rotation.z=Math.sin(d.gait)*.012*d.pace;
      b[1].rotation.x=.40+1.22*low+.12*d.pace+Math.sin(d.gait*2)*.03*d.pace;b[1].rotation.y=Math.sin(time*.33+i*2.1)*.30*(.35+look*.8);
      b[2].rotation.x=-.24+.60*low-.06*d.pace+nibble;b[2].rotation.y=Math.sin(time*.41+i)*.42*look;b[2].rotation.z=Math.sin(time*.27+i*3)*.10*look;
      b[11].rotation.x=-.15-.5*Math.max(0,Math.sin(time*.9+i*4)-.93)*14*Math.sin(time*30);
      // Four-beat walk: each leg swings with its own quarter of the stride. In a hurry it becomes a trot, legs in diagonal pairs.
      [[3,0],[4,.5],[5,.75-.25*d.hurry],[6,.25-.25*d.hurry]].forEach(([leg,shift])=>{const a=d.gait+shift*6.2832,swing=Math.sin(a),lift=Math.max(0,Math.cos(a)),front=leg<5;
        b[leg].rotation.x=-swing*(.34+.14*d.hurry)*d.pace+(front?.05*low:0);b[leg].rotation.z=front?(leg===3?-1:1)*.05*low:0;b[leg+4].rotation.x=(front?.95:-.42)*lift*d.pace+(front?0:.22*lift*d.pace)-(front?.05*low:0);});
    });
    sampleWind(time,-6,-4,settings.wind,wind);
    // Damped pendulum: gravity restores the lantern, wind supplies torque.
    velocity+=(wind.x*.55-9.81/.5*sway-2.4*velocity)*dt;sway+=velocity*dt;
    hanging.rotation.z=sway;hanging.rotation.x=wind.z*.025;
    const dusk=THREE.MathUtils.smoothstep(settings.day,.56,.88);
    lamp.intensity=dusk*14*(1+Math.sin(time*3.1)*.025);glow.emissiveIntensity=dusk*5;
  }};
}
