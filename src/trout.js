// The fish of a clear mountain stream, small enough for a skewer: ayu (sweetfish), yamame (cherry trout, with
// the dark thumbprints along its flanks) and iwana (char, sprinkled with pale spots). Head towards +z, 1.06 long, as in koi.js.
import * as THREE from 'three';
import { fishGeometry, foldGLSL, koiGeometry, koiMaterial } from './koi.js';
import { build } from './performance.js';
import { shared, extend, hashGLSL } from './shared.js';
import { KOI, isKoi } from './angling.js';
import { UNEATEN, HEADWARD, TAILWARD } from './mouthfuls.js';

const OUTLINE = [[0, .009, .012, .010], [.012, .018, .020, .019], [.04, .031, .032, .030], [.09, .048, .046, .043], [.17, .067, .065, .054], [.27, .081, .080, .061], [.39, .087, .087, .062], [.52, .082, .083, .056], [.66, .068, .067, .044], [.80, .049, .048, .028], [.92, .038, .037, .017], [1, .041, .039, .009]];
export const troutGeometry = (light = false) => fishGeometry({
  light, outline: OUTLINE, eye: { x: .0375, y: .014, z: .398, r: .0150 },
  fins(fin, back, belly, n) {
    fin([[0, .039, -.400], [0, .016, -.412], [0, -.014, -.412], [0, -.037, -.400]], [[0, .128, -.580], [0, .100, -.596], [0, .048, -.552], [0, .002, -.530], [0, -.044, -.552], [0, -.096, -.594], [0, -.122, -.578]], [.006, 0, 0], n(16), 6);
    fin([.085, .04, -.01, -.055].map(z => [0, back(z), z]), [[0, .158, .035], [0, .166, .0], [0, .142, -.05], [0, .112, -.100]], [.005, 0, 0], n(12));
    fin([[0, back(-.245), -.245], [0, back(-.275), -.275]], [[0, .082, -.288], [0, .084, -.305], [0, .070, -.318], [0, .054, -.312]], [.002, 0, 0], n(4), 3);   // the little fatty fin that marks the family
    fin([[0, belly(-.185), -.185], [0, belly(-.255), -.255]], [[0, -.128, -.225], [0, -.130, -.262], [0, -.098, -.300], [0, -.062, -.305]], [.004, 0, 0], n(8));
    for (const s of [-1, 1]) {
      fin([[s * .050, -.040, .230], [s * .053, -.050, .212], [s * .052, -.056, .196]], [[s * .098, -.078, .190], [s * .122, -.094, .140], [s * .112, -.100, .096], [s * .082, -.092, .098]], [0, .008, 0], n(9));
      fin([[s * .030, -.078, -.020], [s * .029, -.078, -.050]], [[s * .062, -.116, -.050], [s * .072, -.124, -.086], [s * .056, -.120, -.112], [s * .036, -.098, -.098]], [0, .005, 0], n(6));
    }
  },
});

/**
 * Per instance, `kind`: species, seed, how hard it swims. `state`: how its body is bent (above 0 round a tub, below 0 in the
 * waves of a skewer) and how far each flank is grilled (0 raw, 1 golden, 2 charcoal). `spice`: what it is seasoned with (seasoning.js),
 * which of that is just falling, how far along the first flank that has got and how far all of it on the second. `eaten`: the bites
 * gone, and with them where they are (mouthfuls.js).
 */
// The backbone bends and everything on it turns along: xyz moved, w the angle.
const BENT = `vec4 bent(vec3 p,float curl,vec3 kind,float time){if(curl>.01){float a=p.z*curl,R=1./curl;return vec4(R-(R-p.x)*cos(a),p.y,(R-p.x)*sin(a),a);}
          float swim=.46-p.z,off=curl<-.01?-curl*sin(p.z*8.4+.6)*smoothstep(.40,.18,p.z):sin(swim*6.4-time*(6.+kind.y*2.)*(.6+.4*max(1.,kind.z))+kind.y*40.)*swim*swim*.11*kind.z;return vec4(p.x+off,p.y,p.z,curl<-.01?-curl*8.4*cos(p.z*8.4+.6)*smoothstep(.40,.18,p.z):0.);}`;
export function troutMaterial() {
  const material = new THREE.MeshStandardMaterial({ roughness: .22, metalness: .10, side: THREE.DoubleSide });
  return extend(material, 'stream fish', { uTime: shared.uTime }, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
        attribute vec3 kind,part,eaten;attribute vec4 state,spice;uniform float uTime;varying vec3 vScale,vPart;varying vec2 vKind;varying vec4 vState;flat varying vec4 vSpice;flat varying vec3 vEaten;
        ${foldGLSL}${BENT}${UNEATEN}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n{float a=bent(position,state.x,kind,uTime).w;objectNormal=vec3(cos(a)*objectNormal.x+sin(a)*objectNormal.z,objectNormal.y,cos(a)*objectNormal.z-sin(a)*objectNormal.x);}')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vScale=position;vPart=part;vKind=kind.xy;vState=state;vSpice=spice;vEaten=eaten;
        // Where somebody has bitten, the back or the belly ends lower down.
        if(eaten.x>.5&&part.z<.5){vec2 left=uneaten(position.z,eaten);transformed.y=clamp(transformed.y,left.y,left.x);}
        if(part.z==1.&&state.x>=-.01){float f=part.x*part.x*(.5+.5*kind.z),w=sin(uTime*6.3+part.y*4.+position.z*9.);if(abs(position.x)>.02)transformed.y+=w*f*.010;else transformed.x+=w*f*.010;}
        if(part.z==1.&&state.x>.01)transformed=folded(transformed);transformed=bent(transformed,state.x,kind,uTime).xyz;`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vScale,vPart;varying vec2 vKind;varying vec4 vState;flat varying vec4 vSpice;flat varying vec3 vEaten;float done,flesh,wet;${hashGLSL}${UNEATEN}
        // How much of one seasoning has reached this place: it falls from head to tail, on one flank first.
        float strewn(float bit){float along=(.42-vScale.z)/.86,has=step(.5,mod(floor(vSpice.x/bit+.01),2.));return has*(vScale.x>0.?abs(vSpice.y-bit)<.5?smoothstep(along,along+.12,vSpice.z*1.14):1.:smoothstep(along,along+.12,vSpice.w*1.14));}
        float spots(vec2 p,float size,float share){vec2 c=floor(p),f=fract(p)-.5;float r=fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5),s=fract(r*57.3);return step(1.-share,s)*smoothstep(size,size*.55,length(f-vec2(r-.5,fract(r*91.7)-.5)*.5));}`)
      .replace('#include <color_fragment>', `
        // Bitten off is what lay above or below what is left; where both meet only the bones remain (they are drawn apart, see below).
        flesh=0.;wet=0.;if(vEaten.x>.5&&vPart.z<1.5){
          vec2 left=uneaten(vScale.z,vEaten);bool clean=vEaten.x>vEaten.z-.5&&vScale.z<${HEADWARD}&&vScale.z>${TAILWARD};
          if(clean||left.x<.09&&left.y>-.09&&left.x-left.y<.022+.022*vnoise(vScale.zy*vec2(60.,20.)))discard;if(vPart.z>.5){if(vScale.y>left.x||vScale.y<left.y)discard;}else flesh=smoothstep(.0,.005,max(vScale.y-left.x,left.y-vScale.y));
        }
        float isFin=step(.5,vPart.z)*step(vPart.z,1.5),isBody=step(vPart.z,.5),t=vPart.x,up=vScale.y;vec2 q=vScale.zy+vKind.y*7.;
        float soft=vnoise(q*34.)-.5,back1=smoothstep(.010,.062,up+soft*.016),under=smoothstep(-.030,-.062,up+soft*.010);vec3 skin,silver=vec3(.70,.74,.71);
        if(vKind.x<${KOI}.5){skin=mix(silver*vec3(1.02,1.02,.92),vec3(.17,.185,.095),back1);skin=mix(skin,vec3(.76,.54,.07),smoothstep(.040,.018,length((vScale.zy-vec2(.262,.006))*vec2(.55,1.)))*.85);}
        else if(vKind.x<${KOI + 1}.5){
          skin=mix(silver*vec3(1.06,.98,.90),vec3(.185,.170,.080),back1);skin=mix(skin,vec3(.74,.36,.29),smoothstep(.026,.0,abs(up+.002))*.40);
          float row=vScale.z*13.5+vKind.y*3.,m=length(vec2((fract(row)-.5)/.33,(up-.002)/.040));skin=mix(skin,vec3(.105,.135,.155),smoothstep(1.05,.80,m+soft*.3)*smoothstep(.30,.24,vScale.z)*.78);
          skin=mix(skin,vec3(.030),spots(vScale.zy*vec2(30.,34.)+vKind.y*50.,.26,.42)*smoothstep(.010,.030,up)*.9);
        }else if(vKind.x>${KOI + 2}.5){
          // Pond carp: bronze over old gold, in rows of big scales.
          skin=mix(vec3(.46,.33,.12),vec3(.105,.090,.042),back1);vec2 g=vScale.zy*vec2(30.,34.);g.y+=.5*mod(floor(g.x),2.);float d=length((fract(g)-vec2(.35,.5))*vec2(1.,.9));skin*=.72+.5*smoothstep(.62,.30,d);
        }else{skin=mix(vec3(.50,.34,.15),vec3(.150,.112,.065),smoothstep(-.03,.045,up+soft*.02));skin=mix(skin,vec3(.66,.62,.50),spots(vScale.zy*vec2(26.,29.)+vKind.y*50.,.24,.60)*smoothstep(-.045,-.020,up)*.85);}
        skin=mix(skin,vec3(.74,.72,.66),under*.9);
        if(isBody>.5){
          float bare=smoothstep(.190,.225,t);skin*=1.+(.20*fract(sin(dot(floor(vec2(t*74.,vPart.y*70.)),vec2(12.9898,78.233)))*43758.5)-.10)*bare;
          float gill=length(vec2((vScale.z-.385)*.92,up+.002));skin*=1.-.55*smoothstep(.0050,.0,abs(gill-.112))*step(vScale.z,.350)*smoothstep(.070,.045,up);
          skin*=mix(.30,1.,smoothstep(.0,.008,t));skin*=1.-.45*smoothstep(.004,.0,abs(up+.012+(vScale.z-.46)*.10))*step(.395,vScale.z);
        }else if(isFin>.5){float rays=.5+.5*cos(vPart.y*6.2832*13.);skin=mix(skin,vKind.x>${KOI + 1}.5?vec3(.62,.28,.10):vec3(.52,.50,.36),smoothstep(.02,.35,t)*.8)*(.72+.36*rays);if(vKind.x>${KOI + 1}.5&&up<.0)skin=mix(skin,vec3(.80,.77,.70),smoothstep(.90,.97,vPart.y)+smoothstep(.10,.03,vPart.y));}
        else skin=mix(vec3(.004),vec3(.46,.40,.20),smoothstep(.58,.68,t)*smoothstep(1.,.90,t));
        // Over the fire: the skin turns dull, then golden with dark blisters, at last to charcoal. The eye goes white.
        done=mix(vState.y,vState.z,smoothstep(-.020,.020,vScale.x))*(vState.x<-.01?1.:0.);
        if(done>.001){
          float patchy=vnoise(q*22.)*.6+vnoise(q*60.)*.4,d=done+(patchy-.5)*.55*smoothstep(.15,.6,done)+(isFin>.5?.30:0.)*smoothstep(.2,.6,done);
          vec3 pale=mix(skin,vec3(.50,.44,.31),.55),gold=mix(vec3(.40,.175,.038),vec3(.235,.080,.017),smoothstep(.35,.75,patchy))*(vPart.z>1.5?.6:1.),coal=vec3(.018,.014,.012);
          skin=mix(skin,pale,smoothstep(.0,.35,done));skin=mix(skin,gold,smoothstep(.40,.95,d));skin=mix(skin,vec3(.055,.028,.014),smoothstep(.98,1.30,d)*.85);skin=mix(skin,coal,smoothstep(1.40,1.80,d));
          if(vPart.z>1.5)skin=mix(skin,vec3(.62,.58,.48),smoothstep(.3,.7,done)*smoothstep(1.7,1.4,done));
        }
        // The seasoning lies on top and browns along: chilli goes nearly black, turmeric ochre, garlic golden, and in the end all of it is charcoal.
        if(vSpice.x>.5&&vPart.z<1.5){
          float far=smoothstep(.30,1.1,(fwidth(vScale.z)+fwidth(vScale.y))*62.),brown=smoothstep(.45,1.30,done),coal=smoothstep(1.40,1.85,done),s,few=isFin>.5?.45:1.;
          // Laid round the body, so that a grain is round on the back too, not a streak.
          vec2 g=vec2(vScale.z,isFin>.5?vScale.y+abs(vScale.x):atan(vScale.y*.55,abs(vScale.x)+.004)*.082)+vKind.y*3.;
          s=strewn(32.);if(s>.0){wet=s*(1.-.75*smoothstep(.2,.9,done));skin*=1.-.10*s*(1.-brown);skin=mix(skin,mix(mix(vec3(.80,.60,.05),vec3(.36,.17,.02),brown),vec3(.02),coal),s*mix(spots(g*vec2(44.,60.)+9.,.30,.30),.06,far));}
          s=strewn(8.);if(s>.0)skin=mix(skin,mix(mix(vec3(.78,.40,.012),vec3(.30,.115,.010),brown),vec3(.022,.016,.012),coal),s*(isFin>.5?.45:.52)*(.72+.56*vnoise(g*vec2(24.,90.))));
          s=strewn(16.);if(s>.0)skin=mix(skin,mix(mix(vec3(.80,.70,.46),vec3(.42,.19,.045),brown),vec3(.025,.018,.014),coal),s*mix(spots(g*vec2(66.,70.)+3.,.44,.46)*few,.20,far));
          s=strewn(1.);if(s>.0){float grain=vnoise(vScale.zy*150.)*.6+vnoise(vScale.yz*70.)*.4,crust=isFin>.5?smoothstep(.02,.30,t)*(.50+.55*smoothstep(.35,.65,grain)):max(.26*smoothstep(.52,.64,grain),.85*mix(spots(g*vec2(112.,116.),.36,.44),.12,far));skin=mix(skin,vec3(.86,.84,.79)*mix(mix(1.,.55,smoothstep(.5,1.5,done)),.12,coal),s*crust*mix(1.,.66,smoothstep(.4,1.,done)));}   // coarse salt, thick on the fins so they do not burn
          s=strewn(2.);if(s>.0){skin=mix(skin,skin*vec3(1.05,.66,.56),s*.26*few*(1.-coal));skin=mix(skin,mix(mix(vec3(.56,.030,.010),vec3(.135,.018,.008),brown),vec3(.014),coal),s*mix(spots(g*vec2(84.,112.)+5.,.42,.42)*few,.16*few,far));}
          s=strewn(4.);if(s>.0)skin=mix(skin,vec3(.022,.018,.015),s*mix(spots(g*vec2(122.,126.)+7.,.36,.44)*few,.12,far)*mix(1.,.8,brown));
        }
        // Inside it is pale and falls into flakes, hot and white when it is done, pink and glassy when it is not.
        if(flesh>.0){float ready=smoothstep(.35,.80,min(vState.y,vState.z)+.12),flake=.5+.5*sin((vScale.z+abs(vScale.x)*.9)*150.+vnoise(vScale.zy*40.)*5.),rim=1.-smoothstep(.0,.016,max(vScale.y-uneaten(vScale.z,vEaten).x,uneaten(vScale.z,vEaten).y-vScale.y));
          vec3 meat=mix(vec3(.66,.34,.27),vec3(.80,.71,.56),ready)*(.80+.26*flake)*(.90+.2*vnoise(vScale.xz*90.));meat=mix(meat,meat*vec3(.60,.42,.32),smoothstep(.016,.0,abs(vScale.x))*.45);skin=mix(skin,mix(meat,skin*.8,rim*.55),flesh);}
        if(!gl_FrontFacing&&vPart.z<.5)skin=mix(vec3(.62,.46,.36),vec3(.80,.72,.58),smoothstep(.2,.8,done))*(.8+.35*vnoise(vScale.zy*vec2(40.,160.)));
        diffuseColor.rgb=skin;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vPart.z>1.5?mix(.07,.6,min(1.,done)):mix(isFin>.5?.40:roughness,isFin>.5?.88:mix(.52,.80,smoothstep(1.2,1.7,done)),smoothstep(.1,.6,done));roughnessFactor=mix(mix(roughnessFactor,.12,wet*.8),.58,flesh);')
      .replace('#include <normal_fragment_maps>', 'if(flesh>.5){normal=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));normal=normalize(normal+(vec3(vnoise(vScale.zx*110.),vnoise(vScale.zx*90.+7.),.5)-.5)*.55);}')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metalness*(1.-smoothstep(.0,.4,done))*(1.-flesh);');
  });
}

/** What is left in the end: a backbone with its joints, thin spines above and below, ribs round the belly. In the fish's own measure, so that it lies hidden inside until somebody has bitten that far. */
function boneGeometry() {
  const position = [], index = [], a = new THREE.Vector3(), b = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), sides = build.lite ? 3 : 4;
  const bone = (points, thick, n = sides) => { const first = position.length / 3; points.forEach((p, j) => { a.fromArray(p); b.fromArray(points[Math.min(j + 1, points.length - 1)]).sub(u.fromArray(points[Math.max(0, j - 1)])).normalize(); u.set(1, 0, 0); if (Math.abs(b.x) > .8) u.set(0, 1, 0); u.cross(b).normalize(); v.crossVectors(b, u); for (let i = 0; i < n; i++) { const w = i / n * Math.PI * 2, r = thick(j); position.push(a.x + (u.x * Math.cos(w) + v.x * Math.sin(w)) * r, a.y + (u.y * Math.cos(w) + v.y * Math.sin(w)) * r, a.z + (u.z * Math.cos(w) + v.z * Math.sin(w)) * r); } }); for (let j = 0; j < points.length - 1; j++) for (let i = 0; i < n; i++) { const q = first + j * n + i, k = first + j * n + (i + 1) % n; index.push(q, k, q + n, k, k + n, q + n); } };
  const joints = build.lite ? 26 : 40; bone(Array.from({ length: joints * 2 + 1 }, (_, j) => [0, 0, .31 - .72 * j / (joints * 2)]), j => (j % 2 ? .0056 : .0078) * (1 - .35 * j / (joints * 2)), build.lite ? 5 : 7);
  const step = build.lite ? .046 : .031; for (let z = .265; z > -.34; z -= step) {
    const tall = .058 * Math.sin(Math.min(1, (z + .42) / .36) * Math.PI * .5); bone([[0, .004, z], [.001, tall * .55, z - .020], [0, tall, z - .046]], j => [.0048, .0038, .0018][j]);
    if (z < -.02) bone([[0, -.004, z], [0, -tall * .5, z - .018], [0, -tall * .92, z - .042]], j => [.0048, .0038, .0018][j]); else for (const s of [-1, 1]) bone([[s * .003, -.003, z], [s * .027, -.018, z - .012], [s * .032, -.044, z - .026], [s * .018, -.062, z - .036]], j => [.0045, .0041, .0033, .0016][j]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
}
function boneMaterial() {
  return extend(new THREE.MeshStandardMaterial({ color: '#d8ccae', roughness: .62 }), 'fish bones', {}, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nattribute float curl;varying float vAlong;${BENT}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlong=position.y;transformed=bent(transformed,curl,vec3(0.),0.).xyz;');
    // A little of the meat always stays on them.
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAlong;').replace('#include <color_fragment>', 'diffuseColor.rgb*=mix(vec3(.72,.50,.36),vec3(1.),smoothstep(.003,.024,abs(vAlong)));');
  });
}

const FEAST = 6;                                               // more than can sit round the fire
/**
 * Every fish that can be seen apart from the shoal, in two draws, one for each build: stream fish in the river, the tub, the hand or
 * over the fire, and koi that are kept in a tub. `add` returns a body to place freely; `seed` is the pattern it wears. The bones of
 * those being eaten are one draw more, only while there are any.
 */
export function makeStreamFish(scene, most = 40, dress = () => {}, fewer = 16) {
  const m = new THREE.Matrix4(), size = new THREE.Vector3(), bodies = []; let bones = null, curl = null;
  /** `sizes`: what each fish tells the shader about itself, and how many numbers that takes. */
  function crowd(name, geometry, material, most, sizes) {
    const told = Object.fromEntries(Object.entries({ kind: 3, ...sizes }).map(([key, n]) => [key, new THREE.InstancedBufferAttribute(new Float32Array(most * n), n)])); for (const key in told) geometry.setAttribute(key, told[key]);
    const mesh = new THREE.InstancedMesh(geometry, material, most); mesh.name = name; mesh.frustumCulled = false; mesh.count = 1; mesh.visible = false; scene.add(mesh); return { mesh, told, most, of: [] };
  }
  const stream = crowd('stream fish', troutGeometry(), troutMaterial(), most, { state: 4, spice: 4, eaten: 3 }), koi = crowd('kept koi', koiGeometry(), koiMaterial(true), fewer, { curl: 1 }), crowds = [stream, koi], where = body => isKoi(body.species) ? koi : stream;
  function drawBones() {
    const at = bodies.filter(b => b.bites > 0).slice(0, FEAST); if (!at.length) { if (bones) bones.visible = false; return; }
    if (!bones) { const shape = boneGeometry(); curl = new THREE.InstancedBufferAttribute(new Float32Array(FEAST), 1); shape.setAttribute('curl', curl); bones = new THREE.InstancedMesh(shape, boneMaterial(), FEAST); bones.name = 'fish bones'; bones.frustumCulled = false; bones.castShadow = !build.lite; dress(bones); scene.add(bones); }
    bones.visible = true; bones.count = at.length; at.forEach((b, i) => { bones.setMatrixAt(i, m.compose(b.position, b.quaternion, size.setScalar(b.scale))); curl.setX(i, b.bend); }); bones.instanceMatrix.needsUpdate = curl.needsUpdate = true;
  }
  return {
    mesh: stream.mesh, bodies,
    add(species, length, seed = Math.random()) { const body = { species, length, seed, scale: length / 106, position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), vigour: 1, bend: 0, left: 0, right: 0, bites: 0, mix: 0, strewn: null, meal: null }, { of, most } = where(body); if (of.length < most) { of.push(body); bodies.push(body); } return body; },
    remove(body) { for (const list of [bodies, where(body).of]) { const i = list.indexOf(body); if (i >= 0) list.splice(i, 1); } },
    update() {
      drawBones();
      for (const { mesh, told, of } of crowds) {
        mesh.visible = of.length > 0; mesh.count = Math.max(1, of.length); if (!of.length) continue; const { kind, state, spice, eaten, curl } = told;
        of.forEach((b, i) => {
          mesh.setMatrixAt(i, m.compose(b.position, b.quaternion, size.setScalar(b.scale))); kind.setXYZ(i, b.species, b.seed, b.vigour); if (curl) { curl.setX(i, Math.max(0, b.bend)); return; }
          state.setXYZW(i, b.bend, b.left, b.right, 0); const now = b.strewn; spice.setXYZW(i, now ? now.on : b.mix, now?.now ?? 0, now?.sweep ?? 1, now?.other ?? 1); eaten.setXYZ(i, b.bites, b.meal?.seed ?? 0, b.meal?.count ?? 6);
        });
        mesh.instanceMatrix.needsUpdate = true; for (const key in told) told[key].needsUpdate = true;
      }
    },
  };
}
