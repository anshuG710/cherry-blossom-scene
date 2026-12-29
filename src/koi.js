// The one koi that is seen up close: rounded lips and barbels, gill covers, overlapping scales, and fins with rays that flutter.
// It wears the same pattern as when it swam in the shoal (ecosystem.js); head towards +z, 1.06 long.
import * as THREE from 'three';
import { build } from './performance.js';
import { shared, extend, hashGLSL } from './shared.js';

// From lips to the root of the tail: where, height above and below the middle, half the width.
const FORM = [[0, .010, .012, .013], [.012, .020, .020, .024], [.04, .036, .031, .039], [.09, .058, .047, .055], [.17, .083, .069, .074], [.27, .101, .087, .089], [.39, .112, .099, .096], [.52, .107, .093, .088], [.66, .087, .073, .067], [.80, .060, .051, .042], [.92, .045, .040, .025], [1, .046, .042, .013]];
const NOSE = .46, ROOT = -.415;
function outline(FORM, t) { let k = 0; while (k < FORM.length - 2 && t > FORM[k + 1][0]) k++; const p = [FORM[Math.max(0, k - 1)], FORM[k], FORM[k + 1], FORM[Math.min(FORM.length - 1, k + 2)]], u = (t - p[1][0]) / (p[2][0] - p[1][0]); return [1, 2, 3].map(i => { const m = (p[2][i] - p[0][i]) / (p[2][0] - p[0][0]) * (p[2][0] - p[1][0]), n = (p[3][i] - p[1][i]) / (p[3][0] - p[1][0]) * (p[2][0] - p[1][0]), u2 = u * u, u3 = u2 * u; return p[1][i] * (2 * u3 - 3 * u2 + 1) + m * (u3 - 2 * u2 + u) + p[2][i] * (3 * u2 - 2 * u3) + n * (u3 - u2); }); }
/** A smooth way through a few points, for the edges of fins. */
const along = (points, u) => { const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))); return curve.getPoint(u); };

/** A fish from its outline, its fins and its eyes; `fins(fin, back, belly, n)` lays the sheets. koi.js and trout.js draw their own. */
export function fishGeometry({ outline: FORM, fins, eye, barbels = [], light = false }) {
  const form = t => outline(FORM, t);
  // `part`: across the body x is lips to tail and y once around; on fins x runs out along the rays, y across them; z says which.
  const position = [], part = [], index = [], rings = light ? 14 : build.lite ? 38 : 60, sides = light ? 10 : build.lite ? 20 : 32, [ER, ES] = light ? [2, 6] : [6, 10];
  for (let j = 0; j <= rings; j++) { const t = (j / rings) ** 1.35, [up, down, wide] = form(t); for (let i = 0; i <= sides; i++) { const a = i / sides * Math.PI * 2 - Math.PI / 2, s = Math.sin(a), c = Math.cos(a); position.push(Math.sign(c) * Math.abs(c) ** .92 * wide, (s > 0 ? up : down) * s, NOSE - t * (NOSE - ROOT)); part.push(t, i / sides, 0); } }
  const row = sides + 1; for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) { const q = j * row + i; index.push(q, q + row, q + 1, q + 1, q + row, q + row + 1); }
  for (const j of [0, rings]) { const n = position.length / 3; position.push(0, -.001, j ? ROOT - .006 : NOSE - .012); part.push(j ? 1 : 0, .5, 0); for (let i = 0; i < sides; i++) j ? index.push(j * row + i, n, j * row + i + 1) : index.push(i + 1, n, i); }
  // Fins: a sheet between a root line and an outer edge, bowed a little so it catches the light like cloth.
  const fin = (root, edge, bow, rays, out = 6) => { if (light) out = 2; const n = position.length / 3; for (let v = 0; v <= rays; v++) { const a = along(root, v / rays), b = along(edge, v / rays); for (let u = 0; u <= out; u++) { const k = u / out, lift = Math.sin(k * Math.PI) + .35 * Math.sin(v * 2.1) * k * k; position.push(a.x + (b.x - a.x) * k + bow[0] * lift, a.y + (b.y - a.y) * k + bow[1] * lift, a.z + (b.z - a.z) * k + bow[2] * lift); part.push(k, v / rays, 1); } } for (let v = 0; v < rays; v++) for (let u = 0; u < out; u++) { const q = n + v * (out + 1) + u; index.push(q, q + 1, q + out + 1, q + 1, q + out + 2, q + out + 1); } };
  const back = z => form((NOSE - z) / (NOSE - ROOT))[0] - .006, belly = z => -form((NOSE - z) / (NOSE - ROOT))[1] + .008, fine = light ? .34 : build.lite ? 1 : 1.6, n = k => Math.max(2, Math.round(k * fine));
  fins(fin, back, belly, n);
  for (const s of [-1, 1]) {
    // Eyes stand a little proud of the head.
    const e = position.length / 3, R = eye.r; for (let j = 0; j <= ER; j++) for (let i = 0; i <= ES; i++) { const a = j / ER * Math.PI * .5, b = i / ES * Math.PI * 2, d = new THREE.Vector3(Math.cos(a) * s, Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b)); position.push(s * eye.x + d.x * R * .75, eye.y + d.y * R, eye.z + d.z * R); part.push(Math.sin(a), i / ES, 2); }
    for (let j = 0; j < ER; j++) for (let i = 0; i < ES; i++) { const w = ES + 1, q = e + j * w + i; index.push(q, q + 1, q + w, q + 1, q + w + 1, q + w); }
    for (const [x, y, z, l] of barbels) { const b = position.length / 3; for (let j = 0; j <= 4; j++) { const k = j / 4, r = .0024 * (1 - k * .75); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; position.push(s * (x + l * .45 * k) + Math.cos(a) * r, y - l * k * (.6 + .4 * k), z + Math.sin(a) * r - .004 * k); part.push(k, i / 5, 3); } } for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) { const q = b + j * 5 + i, m = b + j * 5 + (i + 1) % 5; index.push(q, q + 5, m, m, q + 5, m + 5); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(part, 3)); g.setIndex(index); g.computeVertexNormals();
  // The seam along the belly closes without a crease.
  const m = g.attributes.normal; for (let j = 0; j <= rings; j++) { const a = j * row, b = a + sides, x = m.getX(a) + m.getX(b), y = m.getY(a) + m.getY(b), z = m.getZ(a) + m.getZ(b), l = Math.hypot(x, y, z) || 1; for (const i of [a, b]) m.setXYZ(i, x / l, y / l, z / l); } return g;
}

export const koiGeometry = () => fishGeometry({
  outline: FORM, eye: { x: .0455, y: .022, z: .392, r: .0130 }, barbels: [[.0225, -.012, .444, .036], [.0265, -.004, .437, .020]],   // two each side of the mouth
  fins(fin, back, belly, n) {
    fin([[0, .044, -.400], [0, .018, -.412], [0, -.016, -.412], [0, -.041, -.400]], [[0, .158, -.600], [0, .118, -.602], [0, .050, -.545], [0, .004, -.512], [0, -.046, -.542], [0, -.106, -.592], [0, -.140, -.588]], [.010, 0, 0], n(18), 7);
    fin([.14, .07, -.02, -.10, -.18].map(z => [0, back(z), z]), [[0, .186, .085], [0, .194, .03], [0, .168, -.05], [0, .146, -.13], [0, .120, -.235]], [.007, 0, 0], n(16));
    fin([[0, belly(-.20), -.20], [0, belly(-.28), -.28]], [[0, -.135, -.262], [0, -.142, -.305], [0, -.112, -.345], [0, -.075, -.345]], [.006, 0, 0], n(8));
    for (const s of [-1, 1]) {
      fin([[s * .070, -.038, .212], [s * .077, -.050, .190], [s * .078, -.058, .165]], [[s * .172, -.072, .186], [s * .216, -.090, .130], [s * .212, -.104, .070], [s * .166, -.104, .036], [s * .108, -.086, .070]], [0, .014, 0], n(12));
      fin([[s * .046, -.082, -.010], [s * .044, -.082, -.045]], [[s * .098, -.130, -.040], [s * .116, -.142, -.085], [s * .094, -.138, -.122], [s * .056, -.112, -.105]], [0, .008, 0], n(8));
    }
  },
});

/** In a tub fins are laid close: `p` is where a point of one would be in open water. */
export const foldGLSL = 'vec3 folded(vec3 p){vec2 at=abs(p.xy),least=vec2(.075,.100);return vec3(sign(p.xy)*mix(at,least+(at-least)*.28,step(least,at)),p.z);}';
/** `kind` per instance: variety, seed, how hard it swims. With `kept`, `curl` says how it is bent to go round in a tub, as in trout.js. */
export function koiMaterial(kept = false) {
  const material = new THREE.MeshStandardMaterial({ roughness: .24, metalness: .04, side: THREE.DoubleSide });
  return extend(material, kept ? 'kept koi' : 'fine koi', { uTime: shared.uTime }, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 kind,part;uniform float uTime;varying vec3 vScale,vPart;varying vec2 vKind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vScale=position;vPart=part;vKind=kind.xy;float along=.46-position.z;transformed.x+=sin(along*5.2-uTime*(5.+kind.y*2.)*(.6+.4*max(1.,kind.z))+kind.y*40.)*along*along*.13*kind.z;
        if(part.z==1.){float f=part.x*part.x*(.5+.5*kind.z),w=sin(uTime*5.3+part.y*4.+position.z*9.);if(abs(position.x)>.03)transformed.y+=w*f*.012;else transformed.x+=w*f*.012;}`);
    if (kept) shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nattribute float curl;${foldGLSL}`).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n{float a=position.z*curl;objectNormal=vec3(cos(a)*objectNormal.x+sin(a)*objectNormal.z,objectNormal.y,cos(a)*objectNormal.z-sin(a)*objectNormal.x);}')
      .replace('#include <project_vertex>', 'if(curl>.01){transformed.x=mix(position.x,transformed.x,.3);if(part.z==1.)transformed=folded(transformed);float a=transformed.z*curl,R=1./curl,r=R-transformed.x;transformed=vec3(R-r*cos(a),transformed.y,r*sin(a));}\n#include <project_vertex>');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vScale,vPart;varying vec2 vKind;${hashGLSL}
        // Rows of rounded scales, each lying over the one behind it: x how near its free edge, y a tint of its own.
        vec2 scaleAt(vec2 p){float r=floor(p.x);for(int k=0;k<2;k++){float q=r-1.+float(k),y=p.y+.5*mod(q,2.),d=length(vec2((p.x-q-.30)/1.02,(fract(y)-.5)/.60));if(d<1.||k==1)return vec2(min(d,1.),fract(sin(q*12.9+floor(y)*78.2)*437.5));}return vec2(1.);}`)
      .replace('#include <color_fragment>', `
        vec3 pearl=vec3(.80,.76,.70),red=vec3(.74,.115,.022),gold=vec3(.76,.40,.055),blue=vec3(.085,.125,.165),dark=vec3(.018,.018,.022);float isFin=step(.5,vPart.z)*step(vPart.z,1.5),isBody=step(vPart.z,.5),t=vPart.x;
        vec2 q=vec2(vScale.x*5.+vKind.y*31.,vScale.z*3.4+vKind.y*57.);vec2 ragged=vec2(vnoise(vScale.zy*46.+3.),vnoise(vScale.yz*46.+17.))-.5;q+=ragged*.10;
        float patch1=smoothstep(.485,.515,vnoise(q*1.7)*.7+vnoise(q*4.)*.3),ink=smoothstep(.670,.690,vnoise(q*3.1+9.)),above=smoothstep(-.070,-.030,vScale.y+ragged.x*.02);
        vec3 skin;
        if(vKind.x<.5)skin=mix(pearl,red,patch1*above);else if(vKind.x<1.5)skin=mix(mix(pearl,red,patch1*above),dark,ink*above);else if(vKind.x<2.5)skin=mix(gold*1.12,gold,above);else skin=mix(mix(pearl,red,smoothstep(.40,.56,vnoise(vScale.zy*vec2(9.,20.)+vKind.y*9.))),blue,smoothstep(-.030,.012,vScale.y+ragged.x*.03));
        if(isBody>.5){
          float bare=smoothstep(.215,.255,t+abs(vPart.y-.5)*.03),flat1=smoothstep(.02,.09,vPart.y)*smoothstep(.98,.91,vPart.y);vec2 s=scaleAt(vec2(t*27.,vPart.y*34.));float edge=smoothstep(.62,1.,s.x)*bare*flat1;
          if(vKind.x>2.5)skin=mix(skin,mix(skin,vec3(.42,.50,.54),.75),edge*above);else skin*=1.-.34*edge;skin*=1.+(.16*s.y-.05+.12*(1.-s.x))*bare*flat1;
          // Head: smooth, a little rosy round the lips, the gill cover edged by a fine shadow.
          skin=mix(skin,skin*vec3(1.05,.80,.74),smoothstep(.045,.0,t)*.7);float gill=length(vec2((vScale.z-.385)*.92,vScale.y+.004)),line=smoothstep(.0055,.0,abs(gill-.128))*step(vScale.z,.345)*smoothstep(.085,.055,vScale.y);skin*=1.-.55*line;
          skin*=mix(.25,1.,smoothstep(.0,.010,t));skin*=1.-.5*smoothstep(.0030,.0,length(vec2(abs(vScale.x)-.021,vScale.z-.424)))*step(.0,vScale.y);
        }else if(isFin>.5){
          float rays=.5+.5*cos(vPart.y*6.2832*17.);vec3 web=vKind.x>2.5?mix(red*.9,pearl,smoothstep(.10,.55,t)):vKind.x>1.5?gold*1.15:mix(skin,pearl,smoothstep(.02,.30,t+ragged.x*.25));skin=web*(.74+.34*rays)*(1.04-.16*t);
        }else if(vPart.z<2.5)skin=mix(vec3(.004),vec3(.30,.20,.07),smoothstep(.58,.66,t)*smoothstep(1.,.90,t));else skin=pearl*vec3(1.,.82,.74);
        diffuseColor.rgb=skin;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vPart.z>1.5?.06:isFin>.5?.42:roughness;');
  });
}
