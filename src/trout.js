// The fish of a clear mountain stream, small enough for a skewer: ayu (sweetfish), yamame (cherry trout, with
// the dark thumbprints along its flanks) and iwana (char, sprinkled with pale spots). Head towards +z, 1.06 long, as in koi.js.
import * as THREE from 'three';
import { fishGeometry, foldGLSL, koiGeometry, koiMaterial } from './koi.js';
import { shared, extend, hashGLSL } from './shared.js';
import { KOI, isKoi } from './angling.js';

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
 * waves of a skewer), how far each flank is grilled (0 raw, 1 golden, 2 charcoal) and how many bites are gone.
 */
export function troutMaterial() {
  const material = new THREE.MeshStandardMaterial({ roughness: .22, metalness: .10, side: THREE.DoubleSide });
  return extend(material, 'stream fish', { uTime: shared.uTime }, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
        attribute vec3 kind,part;attribute vec4 state;uniform float uTime;varying vec3 vScale,vPart;varying vec2 vKind;varying vec4 vState;${foldGLSL}
        // The backbone bends and everything on it turns along: xyz moved, w the angle.
        vec4 bent(vec3 p){if(state.x>.01){float a=p.z*state.x,R=1./state.x;return vec4(R-(R-p.x)*cos(a),p.y,(R-p.x)*sin(a),a);}
          float swim=.46-p.z,off=state.x<-.01?-state.x*sin(p.z*8.4+.6)*smoothstep(.40,.18,p.z):sin(swim*6.4-uTime*(6.+kind.y*2.)*(.6+.4*max(1.,kind.z))+kind.y*40.)*swim*swim*.11*kind.z;return vec4(p.x+off,p.y,p.z,state.x<-.01?-state.x*8.4*cos(p.z*8.4+.6)*smoothstep(.40,.18,p.z):0.);}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n{float a=bent(position).w;objectNormal=vec3(cos(a)*objectNormal.x+sin(a)*objectNormal.z,objectNormal.y,cos(a)*objectNormal.z-sin(a)*objectNormal.x);}')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vScale=position;vPart=part;vKind=kind.xy;vState=state;
        if(part.z==1.&&state.x>=-.01){float f=part.x*part.x*(.5+.5*kind.z),w=sin(uTime*6.3+part.y*4.+position.z*9.);if(abs(position.x)>.02)transformed.y+=w*f*.010;else transformed.x+=w*f*.010;}
        if(part.z==1.&&state.x>.01)transformed=folded(transformed);transformed=bent(transformed).xyz;`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vScale,vPart;varying vec2 vKind;varying vec4 vState;float done;${hashGLSL}
        float spots(vec2 p,float size,float share){vec2 c=floor(p),f=fract(p)-.5;float r=fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5),s=fract(r*57.3);return step(1.-share,s)*smoothstep(size,size*.55,length(f-vec2(r-.5,fract(r*91.7)-.5)*.5));}`)
      .replace('#include <color_fragment>', `
        // Bites are taken out of the back, one beside the other, until head, tail and bones are left.
        for(int i=0;i<4;i++)if(vState.w>float(i)+.5){vec2 c=vec2(.150-.125*float(i),.060);float d=length((vScale.zy-c)*vec2(1.,.80))+.012*sin(vScale.z*160.+float(i)*2.)*step(-.02,vScale.y);if(d<.088&&vPart.z<1.5)discard;}
        if(vState.w>1.5&&vPart.z>.5&&vPart.z<1.5&&vScale.y>.0&&vScale.z>-.20)discard;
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
        if(vState.x<-.01){float grain=vnoise(vScale.zy*150.)*.6+vnoise(vScale.yz*70.)*.4,crust=isFin>.5?smoothstep(.02,.30,t)*(.50+.55*smoothstep(.35,.65,grain)):.22*smoothstep(.52,.64,grain);skin=mix(skin,vec3(.86,.84,.79)*mix(1.,.55,smoothstep(.5,1.5,done)),crust*mix(1.,.62,smoothstep(.4,1.,done)));}   // coarse salt, thick on the fins so they do not burn
        if(!gl_FrontFacing&&vPart.z<.5)skin=mix(vec3(.62,.46,.36),vec3(.80,.72,.58),smoothstep(.2,.8,done))*(.8+.35*vnoise(vScale.zy*vec2(40.,160.)));
        diffuseColor.rgb=skin;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vPart.z>1.5?mix(.07,.6,min(1.,done)):mix(isFin>.5?.40:roughness,.52,smoothstep(.1,.6,done));')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metalness*(1.-smoothstep(.0,.4,done));');
  });
}

/**
 * Every fish that can be seen apart from the shoal, in two draws, one for each build: stream fish in the river, the tub, the hand or
 * over the fire, and koi that are kept in a tub. `add` returns a body to place freely; `seed` is the pattern it wears.
 */
export function makeStreamFish(scene, most = 40, fewer = 16) {
  const m = new THREE.Matrix4(), size = new THREE.Vector3(), bodies = [];
  function crowd(name, geometry, material, most, extra, each) {
    const kind = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3), state = new THREE.InstancedBufferAttribute(new Float32Array(most * each), each); geometry.setAttribute('kind', kind); geometry.setAttribute(extra, state);
    const mesh = new THREE.InstancedMesh(geometry, material, most); mesh.name = name; mesh.frustumCulled = false; mesh.count = 1; mesh.visible = false; scene.add(mesh); return { mesh, kind, state, most, of: [] };
  }
  const stream = crowd('stream fish', troutGeometry(), troutMaterial(), most, 'state', 4), koi = crowd('kept koi', koiGeometry(), koiMaterial(true), fewer, 'curl', 1), crowds = [stream, koi], where = body => isKoi(body.species) ? koi : stream;
  return {
    mesh: stream.mesh, bodies,
    add(species, length, seed = Math.random()) { const body = { species, length, seed, scale: length / 106, position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), vigour: 1, bend: 0, left: 0, right: 0, bites: 0 }, { of, most } = where(body); if (of.length < most) { of.push(body); bodies.push(body); } return body; },
    remove(body) { for (const list of [bodies, where(body).of]) { const i = list.indexOf(body); if (i >= 0) list.splice(i, 1); } },
    update() {
      for (const { mesh, kind, state, of } of crowds) {
        mesh.visible = of.length > 0; mesh.count = Math.max(1, of.length); if (!of.length) continue;
        of.forEach((b, i) => { mesh.setMatrixAt(i, m.compose(b.position, b.quaternion, size.setScalar(b.scale))); kind.setXYZ(i, b.species, b.seed, b.vigour); if (state.itemSize === 4) state.setXYZW(i, b.bend, b.left, b.right, b.bites); else state.setX(i, Math.max(0, b.bend)); });
        mesh.instanceMatrix.needsUpdate = kind.needsUpdate = state.needsUpdate = true;
      }
    },
  };
}
