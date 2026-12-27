// Blossom within arm's reach. From afar a spray is a picture on a card; near the camera those cards fold away and
// modelled flowers open in their place: five petals, stamens, stalks, and twigs that join the real branches.
import * as THREE from 'three';
import { shared, windGLSL, hashGLSL, lightGLSL, leafUniforms, leafEnd } from './shared.js';
import { swayGLSL } from './cherry.js';
import { build } from './performance.js';

const TAU = Math.PI * 2, GOLDEN = 2.39996, CELL = .7;

// ── Shapes: every vertex says which part it belongs to, the shader bends it ──
const PETAL = 0, STAMEN = 1, STALK = 2, SEPAL = 3;
function flowerGeometry(columns, rows, stamens, sides, steps) {
  const part = [], at = [], round = [], index = [], add = (kind, a, b, c, x = 0, y = 0, z = 0, n = [0, 1, 0]) => { part.push(kind, a, b, c); at.push(x, y, z); round.push(...n); return at.length / 3 - 1; };
  for (let k = 0; k < 5; k++) {
    const first = at.length / 3, n = columns.length; for (const t of rows) for (const s of columns) add(PETAL, s, t, k);
    for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < n - 1; i++) { const a = first + r * n + i; index.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
  }
  for (let i = 0; i < stamens; i++) {
    const a = i * GOLDEN, reach = Math.sqrt((i + .6) / stamens), long = .30 + .17 * ((i * 7) % 5) / 5, x = Math.cos(a) * reach * .34, z = Math.sin(a) * reach * .34, w = .009;
    const root = [Math.cos(a) * .035, .03, Math.sin(a) * .035], tip = [x, long, z], sx = -Math.sin(a) * w, sz = Math.cos(a) * w;
    const f = [add(STAMEN, 0, 0, i, root[0] - sx, root[1], root[2] - sz), add(STAMEN, 0, 0, i, root[0] + sx, root[1], root[2] + sz), add(STAMEN, 0, 1, i, tip[0], tip[1], tip[2])]; index.push(f[0], f[1], f[2]);
    // The pollen tip: a small bean lying across the end of its thread.
    const fine = columns.length > 5, m = fine ? 6 : 4, turn = i * 1.7, g = .019, ball = (up, a) => { const n = [Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up)], u = n[0] * 1.7, v = n[2]; return add(STAMEN, 1, .75 + .25 * n[1], i, tip[0] + g * (u * Math.cos(turn) - v * Math.sin(turn)), tip[1] + g * n[1], tip[2] + g * (u * Math.sin(turn) + v * Math.cos(turn)), n); };
    const top = ball(Math.PI / 2, 0), rings = (fine ? [.55, -.45] : [-.1]).map(up => Array.from({ length: m }, (_, k) => ball(up, k / m * TAU)));
    for (let k = 0; k < m; k++) { const l = (k + 1) % m, [r, q] = rings; index.push(r[k], r[l], top); if (q) index.push(q[k], q[l], r[k], q[l], r[l], r[k]); }
  }
  const tube = at.length / 3; for (let j = 0; j <= steps; j++) for (let i = 0; i <= sides; i++) add(STALK, i / sides * TAU, j / steps, 0);
  for (let j = 0; j < steps; j++) for (let i = 0; i < sides; i++) { const a = tube + j * (sides + 1) + i; index.push(a, a + sides + 1, a + 1, a + 1, a + sides + 1, a + sides + 2); }
  for (let k = 0; k < 5; k++) { const a = add(SEPAL, -1, 0, k), b = add(SEPAL, 1, 0, k), c = add(SEPAL, 0, 1, k); index.push(a, b, c); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(part, 4)); g.setAttribute('normal', new THREE.Float32BufferAttribute(round, 3)); g.setIndex(index); g.instanceCount = 0; return g;
}
function tubeGeometry(sides, steps) {
  const at = [], index = []; for (let j = 0; j <= steps; j++) for (let i = 0; i <= sides; i++) at.push(i / sides * TAU, j / steps, 0);
  for (let j = 0; j < steps; j++) for (let i = 0; i < sides; i++) { const a = j * (sides + 1) + i; index.push(a, a + sides + 1, a + 1, a + 1, a + sides + 1, a + sides + 2); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(index); g.instanceCount = 0; return g;
}
function leafGeometry() {
  const at = [], index = [], S = [-1, -.5, 0, .5, 1], T = [0, .2, .45, .7, .88, 1]; for (const t of T) for (const s of S) at.push(s, t, 0);
  for (let r = 0; r < T.length - 1; r++) for (let i = 0; i < 4; i++) { const a = r * 5 + i; index.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(index); g.instanceCount = 0; return g;
}

// ── Shading ──
const common = () => `${windGLSL}${hashGLSL}${swayGLSL}${lightGLSL()}
uniform vec4 uSight;varying vec3 vN;varying vec3 vW;varying vec4 vS;varying vec3 vTone;varying vec2 vLit;
/** How far something at p has opened: nothing beyond arm's reach, nothing pressed against the lens. */
float grown(vec3 p){float d=distance(p,cameraPosition),k=(1.-smoothstep(uClose.w*.72,uClose.w,distance(p,uClose.xyz)))*smoothstep(.09,.15,d);
 if(uSight.w>0.){vec3 line=uSight.xyz-cameraPosition,off=p-cameraPosition;float along=clamp(dot(off,line)/dot(line,line),0.,1.);k*=1.-uSight.w*(1.-smoothstep(1.1,2.1,length(off-line*along)+along*along*.7))*step(along,.98);}
 return k;}
mat3 facing(vec3 y){vec3 x=normalize(cross(y,abs(y.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.)));return mat3(x,y,cross(x,y));}`;
const flowerVertex = () => `${common()}
uniform float ample;attribute vec4 part;attribute vec4 bloomAt;attribute vec4 bloomFace;attribute vec4 bloomSpur;attribute vec4 bloomLife;
float open,seed;
vec3 petal(float s,float t,float k){
 float h=fract(sin(k*12.9898+seed*78.233)*43758.5453),g=fract(h*17.13),past=max(0.,(t-.62)/.38),wide=.46*(.17+.83*pow(sin(min(1.,t/.62)*1.5708),1.25))*sqrt(max(0.,1.-.90*pow(past,2.2)));
 float edge=.06+t-(.17*pow(max(0.,1.-abs(s)*1.8),1.1)+.10*s*s)*past*past;
 float lift=mix(mix(1.38,.62,open),mix(1.72,.02+.42*h,open),t*.55),x=s*wide*mix(.62,1.,open);
 float r=edge*cos(lift),y=edge*sin(lift)+.24*s*s*wide*(1.15-t)*mix(2.2,1.,open)+x*.20+.018*sin(s*6.+g*20.)*t+.022*sin(t*7.+g*9.+s*2.)*t;
 float a=k*1.2566+.16*(g-.5);return vec3(x*cos(a)+r*sin(a),y,r*cos(a)-x*sin(a));}
void main(){
 seed=bloomSpur.w;open=bloomFace.w;float k=grown(bloomAt.xyz),size=bloomAt.w*(1.+ample*smoothstep(.6,uClose.w,distance(bloomAt.xyz,uClose.xyz)));vec3 face=normalize(bloomFace.xyz),spur=bloomSpur.xyz;
 float shake=sin(uTime*(3.+seed*2.)+seed*40.)*uWind;face=normalize(face+vec3(shake,.0,cos(uTime*2.7+seed*30.)*uWind)*.07);
 vec3 centre=mix(spur,bloomAt.xyz,k)+cross(face,vec3(0.,1.,0.))*shake*.004,drift=sway(spur,bloomLife.x,bloomLife.y);
 mat3 turn=facing(face);float spin=seed*6.283,cs=cos(spin),sn=sin(spin);turn=turn*mat3(cs,0.,-sn,0.,1.,0.,sn,0.,cs);
 vec3 p=vec3(0.),n=face;float shade=1.;vS=vec4(part.y,part.z,part.x,seed);vTone=vec3(1.);
 if(part.x<.5){float s=part.y,t=part.z;vec3 q=petal(s,t,part.w),qs=petal(s+(s>0.?-.05:.05),t,part.w),qt=petal(s,t+(t>.5?-.04:.04),part.w);
  n=turn*normalize(cross((qt-q)*(t>.5?-1.:1.),(qs-q)*(s>0.?-1.:1.)));p=centre+turn*q*size*k;shade=mix(.50,1.,smoothstep(0.,.55,t))*mix(.72,1.,open);}
 else if(part.x<1.5){float shut=smoothstep(.3,.75,open);vec3 q=position*vec3(mix(.3,1.,open),1.,mix(.3,1.,open))*shut;q.y*=.85+.3*fract(seed*7.+part.w*.37);p=centre+turn*q*size*k;n=turn*(part.y>.5?normal:normalize(vec3(q.x,.6,q.z)));
  vTone=part.y>.5?mix(vec3(.90,.58,.12),vec3(.62,.30,.10),fract(part.w*.41+seed)):mix(vec3(.80,.24,.40),vec3(.97,.80,.84),part.z);shade=mix(.55,1.,part.z);}
 else if(part.x<2.5){float t=part.z,u=1.-t;vec3 a=centre-face*size*.02,b=centre-face*distance(centre,spur)*.6;p=a*u*u+b*2.*u*t+spur*t*t;vec3 dir=normalize((b-a)*u+(spur-b)*t+vec3(1e-5));mat3 f=facing(dir);
  float cup=smoothstep(.26,.0,t),r=(.0021+.0062*cup*(1.-.35*cup)+.0014*smoothstep(.8,1.,t))*min(1.,size*21.)*k;n=f*vec3(cos(part.y),0.,sin(part.y));if(t<.001){r=0.;n=face;}p+=n*r;
  vTone=mix(mix(vec3(.24,.25,.07),vec3(.34,.20,.09),fract(seed*5.)),vec3(.34,.09,.09),cup);shade=.8;}
 else{float a=(part.w+.5)*1.2566,out1=part.z*mix(.16,.46,open),w=part.y*.055*(1.-part.z);vec3 q=vec3(sin(a)*out1+cos(a)*w,-.03+part.z*mix(.42,.06,open),cos(a)*out1-sin(a)*w);p=centre+turn*q*size*k;n=-turn*vec3(0.,1.,0.);vTone=vec3(.36,.13,.10);shade=.75;}
 p+=drift;vW=p;vN=n;
 float depth=bloomLife.z;vLit=vec2(shadeAt(bloomAt.xyz+uSunDir*.32),shade*mix(.58,1.,smoothstep(.15,1.02,depth)));
 // Lantern light soaks through a petal, so both faces share it.
 vLight=mix(lampLight(p,n),lampLight(p,-n),part.x<2.5?.45:.3);vAdd=vec3(0.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const flowerFragment = () => `${common()}
void main(){
 vec3 n=normalize(vN),V=normalize(cameraPosition-vW);if(dot(n,V)<0.)n=-n;vec3 c=vTone;float thin=.12;
 if(vS.z<.5){float s=vS.x,t=vS.y;thin=1.;
  c=mix(vec3(.60,.09,.22),vec3(.86,.36,.50),smoothstep(.0,.15,t));c=mix(c,vec3(.95,.69,.78),smoothstep(.10,.38,t));c=mix(c,vec3(.975,.855,.90),smoothstep(.30,.85,t));
  c*=mix(vec3(1.,.985,.985),vec3(1.,.87,.92),vS.w);
  // Fine veins fan out from the claw, forking once on the way.
  float fan=s*(2.6+1.5*t),w=fwidth(fan)+.05,fork=smoothstep(.42,.6,t),v=1.-smoothstep(0.,w*1.6,abs(fract(fan+.5)-.5)),v2=(1.-smoothstep(0.,w*2.2,abs(fract(fan*2.+.5)-.5)))*fork*.6;
  c*=1.-vec3(.05,.17,.12)*max(v,v2)*(1.-smoothstep(.75,1.,t)*.7)*clamp(1.2-w*4.,0.,1.);
  c*=1.-vec3(.02,.06,.04)*smoothstep(.86,1.,max(abs(s),t));}
 float toSun=dot(n,uSunDir),front=max(0.,(toSun+.22)/1.22),behind=max(0.,(.18-toSun)/1.18);
 vec3 sun=uSun*.31831*vLit.x,sky=(skyAt(n)*vec3(1.08,1.,.88)+(skyAt(vec3(0.,1.,0.))+uSun*.06)*vec3(.34,.25,.27))*vLit.y,through=skyAt(-n)*vLit.y;
 vec3 lit=c*(sun*front+sky)+c*c*vec3(1.02,.80,.82)*(sun*behind*1.05+through*.38)*thin+c*vLight;
 float rim=pow(1.-max(0.,dot(n,V)),3.);lit+=(sky+sun*front)*(.018+.05*rim);
 gl_FragColor=vec4(lit,1.);${leafEnd}}`;
const twigVertex = () => `${common()}
attribute vec4 from;attribute vec4 to;attribute vec4 life;
void main(){vec3 axis=to.xyz-from.xyz;float t=position.y,k=grown(mix(from.xyz,to.xyz,.5));mat3 f=facing(normalize(axis+vec3(1e-5)));vec3 n=f*vec3(cos(position.x),0.,sin(position.x));
 float knot=1.+.16*sin(t*19.+life.w*40.)*life.w;vec3 p=from.xyz+axis*mix(-.02,1.02,t)+n*mix(from.w,to.w,t)*knot*smoothstep(0.,.3,k);p+=sway(p,life.x,life.y);
 vW=p;vN=n;vS=vec4(position.x,t*length(axis),0.,life.w);vTone=vec3(1.);vLit=vec2(shadeAt(p+uSunDir*.3),.35+.6*life.z);vLight=lampLight(p,n);vAdd=vec3(0.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const twigFragment = () => `${common()}
uniform float uWet;
void main(){vec3 n=normalize(vN);float grain=vnoise(vec2(vS.x*2.,vS.y*90.)+vS.w*50.),fine=vnoise(vec2(vS.x*5.+vS.w*30.,vS.y*34.));vec2 at=vec2(vS.x*1.27+vS.w*7.,vS.y*62.),cell=floor(at),q=(fract(at)-.5)*vec2(2.2,3.4);float ring=step(.55,hash21(cell))*smoothstep(1.,.4,length(q)+.7*(fine-.5));
 vec3 c=mix(vec3(.105,.064,.050),vec3(.21,.142,.112),grain*.6+fine*.4);c=mix(c,vec3(.36,.27,.21),ring*.55);c*=1.-.35*uWet;
 vec3 lit=c*(uSun*.31831*max(0.,dot(n,uSunDir))*vLit.x+skyAt(n)*vLit.y+vLight);float rim=pow(1.-max(0.,dot(n,normalize(cameraPosition-vW))),3.);lit+=skyAt(n)*vLit.y*(.02+.05*rim);
 gl_FragColor=vec4(lit,1.);${leafEnd}}`;
const leafVertex = () => `${common()}
attribute vec4 leafAt;attribute vec4 leafDir;attribute vec4 life;
vec3 blade(float s,float t){float w=.30*pow(max(0.,sin(3.1416*pow(t,.78))),.85)*(1.-.25*t);return vec3(s*w,abs(s)*w*.75+.26*t*t-.05*sin(t*9.)*s*s,t);}
void main(){float k=grown(leafAt.xyz);vec3 d=normalize(leafDir.xyz),x=normalize(cross(vec3(0.,1.,0.),d)+vec3(1e-4)),y=cross(d,x);float s=position.x,t=position.y;mat3 f=mat3(x,y,d);
 vec3 q=blade(s,t);float m=clamp(t,.08,.9);vec3 o=blade(s,m),qs=blade(s+(s>0.?-.05:.05),m);vN=f*normalize(cross((blade(s,m+.04)-o),(qs-o)*(s>0.?-1.:1.)));
 vec3 p=leafAt.xyz+f*q*leafAt.w*k+sway(leafAt.xyz,life.x,life.y)+y*sin(uTime*3.4+life.w*30.)*uWind*.006*t;vW=p;vS=vec4(s,t,0.,life.w);vTone=vec3(1.);
 vLit=vec2(shadeAt(leafAt.xyz+uSunDir*.32),.4+.6*life.z);vLight=lampLight(p,vN);vAdd=vec3(0.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const leafFragment = () => `${common()}
void main(){vec3 n=normalize(vN),V=normalize(cameraPosition-vW);if(dot(n,V)<0.)n=-n;float s=abs(vS.x),t=vS.y;
 vec3 c=mix(vec3(.30,.115,.045),vec3(.24,.225,.045),smoothstep(.1,.9,vS.w+.3*t));float rib=1.-smoothstep(.0,.06+fwidth(s),s),side=1.-smoothstep(0.,.12+fwidth(t)*9.,abs(fract((t-s*.22)*9.)-.5)*2.);c*=1.+.55*rib+.16*side;
 float a=dot(n,uSunDir);vec3 sun=uSun*.31831*vLit.x,sky=skyAt(n)*vLit.y;vec3 h=normalize(V+uSunDir);
 vec3 lit=c*(sun*max(0.,a)+sky+vLight)+c*vec3(1.5,1.2,.5)*sun*max(0.,-a)*.9+sun*pow(max(0.,dot(n,h)),38.)*.35+sky*.03;
 gl_FragColor=vec4(lit,1.);${leafEnd}}`;

/** Deterministic little random numbers: a spray looks the same each time you come back to it. */
const dice = seed => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

export function makeCloseup(scene, cherries) {
  const lite = build.lite, REACH = lite ? 2.2 : 2.4, FINE = lite ? [.5, 1] : [.9, 1.5], MOST = lite ? [100, 320, 1300, 800, 220] : [360, 900, 2200, 1300, 380];
  const uniforms = { ...leafUniforms(), uClose: shared.uClose, uSight: shared.uSight, ample: { value: lite ? .7 : .1 } }, V = () => new THREE.Vector3();
  const shader = (name, vertexShader, fragmentShader) => new THREE.ShaderMaterial({ name, vertexShader, fragmentShader, uniforms, side: THREE.DoubleSide });
  const petals = shader('close blossom', flowerVertex(), flowerFragment()), wood = shader('close twigs', twigVertex(), twigFragment()), green = shader('young leaves', leafVertex(), leafFragment());
  const kinds = [
    [flowerGeometry([-1, -.8, -.56, -.36, -.17, 0, .17, .36, .56, .8, 1], [0, .15, .34, .52, .67, .79, .87, .93, .97, 1], 19, 6, 6), petals, ['bloomAt', 'bloomFace', 'bloomSpur', 'bloomLife']],
    [flowerGeometry([-1, -.32, 0, .32, 1], [0, .3, .72, 1], 6, 3, 2), petals, ['bloomAt', 'bloomFace', 'bloomSpur', 'bloomLife']],
    [flowerGeometry([-1, 0, 1], [0, .5, 1], 0, 3, 1), petals, ['bloomAt', 'bloomFace', 'bloomSpur', 'bloomLife']],
    [tubeGeometry(5, 3), wood, ['from', 'to', 'life']], [leafGeometry(), green, ['leafAt', 'leafDir', 'life']],
  ].map(([geometry, material, names], i) => {
    const rows = names.map(name => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MOST[i] * 4), 4).setUsage(THREE.DynamicDrawUsage); geometry.setAttribute(name, a); return a; });
    const mesh = new THREE.Mesh(geometry, material); mesh.name = material.name; mesh.frustumCulled = false; mesh.visible = false; mesh.layers.set(2); mesh.userData.keep = true; scene.add(mesh);
    let n = 0; return { mesh, clear() { n = 0; }, add(source, at) { if (n >= MOST[i]) return; rows.forEach((row, k) => { for (let j = 0; j < 4; j++) row.array[n * 4 + j] = source[at + k * 4 + j]; }); n++; }, done() { geometry.instanceCount = n; mesh.visible = n > 0; for (const row of rows) { row.clearUpdateRanges(); row.addUpdateRange(0, n * 4); row.needsUpdate = true; } } };
  });
  const [near, mid, far, twigs, leaves] = kinds;

  // Where every spray and every twig is, in the world.
  scene.updateMatrixWorld(true);
  const crowns = cherries.map(cherry => {
    const { tree, data, root } = cherry, p = V(), n = data.cluster.length / 4, at = new Float32Array(n * 3), m = root.matrixWorld;
    for (let i = 0; i < n; i++) p.set(...[0, 1, 2].map(k => tree.low[k] + data.cluster[i * 4 + k] / 65535 * tree.size[k])).applyMatrix4(m).toArray(at, i * 3);
    const nodes = new Float32Array(data.count * 3); for (let i = 0; i < data.count; i++) p.fromArray(data.at, i * 3).applyMatrix4(m).toArray(nodes, i * 3);
    const centre = V().set(...tree.centre).applyMatrix4(m), wide = Math.hypot(...tree.size) / 2 * root.scale.x + 1;
    // Wood sorted into boxes, so that looking around one flower does not mean walking the whole tree.
    const boxes = new Map(), box = (x, y, z) => Math.floor(x / CELL) * 73856093 ^ Math.floor(y / CELL) * 19349663 ^ Math.floor(z / CELL) * 83492791;
    const around = (x, y, z) => { const near = new Set(); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) for (const node of boxes.get(box(x + i * CELL, y + j * CELL, z + k * CELL)) || []) near.add(node); return near; };
    for (let i = 1; i < data.count; i++) { const j = i * 3, key = box(nodes[j], nodes[j + 1], nodes[j + 2]); if (!boxes.has(key)) boxes.set(key, []); boxes.get(key).push(i); }
    return { cherry, data, at, nodes, n, around, centre, wide, scale: root.scale.x, turn: new THREE.Matrix3().setFromMatrix4(m), grown: new Map() };
  });

  /** One spray, worked out once and remembered: flowers, the twigs that carry them, a leaf or two. */
  function grow(crown, i) {
    const known = crown.grown.get(i); if (known) return known;
    const { data, nodes, scale } = crown, roll = dice(i * 7919 + 13), o = V().fromArray(crown.at, i * 3), dir = V().set(data.aim[i * 4], data.aim[i * 4 + 1], data.aim[i * 4 + 2]).applyMatrix3(crown.turn).normalize();
    const size = data.cluster[i * 4 + 3] / 65535 * 1.3 * scale, depth = data.aim[i * 4 + 3] / 127 * 1.2, flex = data.flex[i * 2] / 255, phase = data.flex[i * 2 + 1] / 255;
    // The nearest piece of young wood.
    let best = 1e9, node = 1, foot = V(); const a = V(), b = V(), c = V();
    for (const k of crown.around(o.x, o.y, o.z)) {
      if (data.radius[k] > .04) continue; const j = k * 3, q = data.parent[k] * 3;
      a.fromArray(nodes, q); b.fromArray(nodes, j).sub(a); const t = THREE.MathUtils.clamp(c.copy(o).sub(a).dot(b) / Math.max(1e-6, b.lengthSq()), 0, 1); c.copy(a).addScaledVector(b, t); const d = c.distanceTo(o); if (d < best) { best = d; node = k; foot.copy(c); }
    }
    const some = () => V().set(roll() - .5, roll() - .5, roll() - .5).normalize(), wood = [], leafy = [], blooms = [], tip = V().copy(o).addScaledVector(dir, .07 * size);
    const branch = (p, r, q, s, id) => wood.push({ id, row: [p.x, p.y, p.z, r, q.x, q.y, q.z, s, flex, phase, Math.min(1, depth), roll()] });
    const bend = V().lerpVectors(foot, tip, .5).addScaledVector(some(), .02); branch(foot, .0062, bend, .0052, -1); branch(bend, .0052, tip, .0038, -1);
    // Wood the bark mesh left out because it is thin: follow it back to a limb that is drawn.
    for (let k = node, steps = 0; k > 0 && steps < 14 && !crown.cherry.drawn[k]; k = data.parent[k], steps++) branch(a.fromArray(nodes, data.parent[k] * 3), Math.max(.006, data.radius[data.parent[k]] * scale), b.fromArray(nodes, k * 3), Math.max(.005, data.radius[k] * scale), k);
    const clumps = roll() < .4 ? [.25, .65, 1] : [.45, 1];
    for (const t of clumps) {
      const spur = V().copy(t < .5 ? foot : bend).lerp(t < .5 ? bend : tip, t < .5 ? t * 2 : t * 2 - 1).addScaledVector(some(), .006), axis = V().copy(dir).multiplyScalar(.65).add(some()).normalize(), many = 4 + Math.floor(roll() * 2);
      for (let f = 0; f < many; f++) {
        let way, at, tries = 0; do { way = V().copy(axis).addScaledVector(some(), 1.05).add(V().set(0, -.22, 0)).normalize(); at = V().copy(spur).addScaledVector(way, (.062 + .055 * roll()) * size); } while (++tries < 16 && blooms.some(x => Math.hypot(x[0] - at.x, x[1] - at.y, x[2] - at.z) < .084 * size));
        const life = roll(), open = life < .08 ? .06 + .14 * roll() : life < .2 ? .42 + .28 * roll() : .84 + .16 * roll(), face = way.addScaledVector(some(), .38).normalize(), wide = (.052 + .010 * roll()) * size * (open < .3 ? .74 : 1);
        blooms.push([at.x, at.y, at.z, wide, face.x, face.y, face.z, open, spur.x, spur.y, spur.z, roll(), flex, phase, depth, 0]);
      }
      if (roll() < .3) { const way = V().copy(dir).add(some()).normalize(); leafy.push([spur.x, spur.y, spur.z, (.055 + .05 * roll()) * size, way.x, way.y + .3, way.z, 0, flex, phase, Math.min(1, depth), roll()]); }
    }
    const spray = { blooms, wood, leafy }; crown.grown.set(i, spray); return spray;
  }

  const eyeward = V(), line = new THREE.Line3(), spot = V(), limbA = V(), limbB = V();
  /** Is there room for a camera in front of this flower, looking back at it from where the visitor is? */
  function clear(crown, flower, way) {
    const reach = Math.min(.55, way.length()); way.normalize();
    for (let t = .06; t <= reach; t += .07) {
      spot.copy(flower).addScaledVector(way, t);
      for (const k of crown.around(spot.x, spot.y, spot.z)) { if (!crown.cherry.drawn[k]) continue; line.set(limbA.fromArray(crown.nodes, crown.data.parent[k] * 3), limbB.fromArray(crown.nodes, k * 3)).closestPointToPoint(spot, true, limbA); if (limbA.distanceTo(spot) < crown.data.radius[k] * crown.scale + (t > .2 ? .09 : .015)) return false; }
    }
    return true;
  }
  /** How much neighbouring petals and stalks push into a flower or cross in front of it. */
  function crowd(row, others, way) {
    let sum = 0; for (const other of others) if (other !== row) for (let i = 0; i < 4; i++) {
      const f = i / 3, x = other[0] + (other[8] - other[0]) * f - row[0], y = other[1] + (other[9] - other[1]) * f - row[1], z = other[2] + (other[10] - other[2]) * f - row[2], t = x * way.x + y * way.y + z * way.z, d = x * x + y * y + z * z;
      if (!i) sum += Math.max(0, .088 - Math.sqrt(d)) * 9; if (t > .004 && t < .6 && d - t * t < (i ? .03 : .055) ** 2) sum += .3;
    }
    return sum;
  }
  const eye = V(), ahead = V(), was = V().set(1e6, 0, 0), wasAhead = V(), p = V(), seen = new Set();
  return {
    kinds, reach: REACH,
    update(camera) {
      camera.getWorldPosition(eye); camera.getWorldDirection(ahead); const flowering = shared.uYear.value.x > .5; shared.uClose.value.set(eye.x, eye.y, eye.z, flowering ? REACH : .01);
      const by = crowns.filter(crown => eye.distanceTo(crown.centre) < crown.wide + REACH);
      if (!by.length || !flowering) { for (const k of kinds) k.mesh.visible = false; was.x = 1e6; return; }
      if (eye.distanceTo(was) < .09 && ahead.dot(wasAhead) > .993) return; was.copy(eye); wasAhead.copy(ahead);
      const half = Math.tan(camera.fov * Math.PI / 360), cone = Math.cos(Math.min(1.5, Math.atan(half * Math.hypot(1, camera.aspect)) + .16)); for (const k of kinds) k.clear(); seen.clear();
      for (const crown of by) {
        const list = [], { at } = crown;
        for (let i = 0; i < crown.n; i++) { const x = at[i * 3] - eye.x, y = at[i * 3 + 1] - eye.y, z = at[i * 3 + 2] - eye.z, d = x * x + y * y + z * z; if (d < (REACH + .1) ** 2 && x * ahead.x + y * ahead.y + z * ahead.z > Math.sqrt(d) * cone - .28) list.push([d, i]); }
        list.sort((a, b) => a[0] - b[0]);
        for (const [, i] of list) {
          const spray = grow(crown, i);
          for (const row of spray.blooms) { const d = eye.distanceTo(p.fromArray(row)); (d < FINE[0] ? near : d < FINE[1] ? mid : far).add(row, 0); }
          for (const { id, row } of spray.wood) { if (id > 0) { const key = crown.scale + id; if (seen.has(key)) continue; seen.add(key); } twigs.add(row, 0); }
          for (const row of spray.leafy) leaves.add(row, 0);
        }
      }
      for (const k of kinds) k.done();
    },
    /** The flower a ray meets first, or, given `lenient` radians, the one it passes closest to: open, facing you, with no branch in the way. */
    pick(ray, lenient = 0) {
      const found = [], { origin: s, direction: d } = ray;
      for (const crown of crowns) {
        if (ray.distanceToPoint(crown.centre) > crown.wide) continue;
        for (let i = 0; i < crown.n; i++) {
          const x = crown.at[i * 3] - s.x, y = crown.at[i * 3 + 1] - s.y, z = crown.at[i * 3 + 2] - s.z, t = x * d.x + y * d.y + z * d.z; if (t < .2) continue;
          const off = Math.sqrt(Math.max(0, x * x + y * y + z * z - t * t)); if (off < .2) found.push([t, crown, i]); else if (lenient && off / t < lenient) found.push([1e4 * off / t + 1e3, crown, i]);
        }
      }
      if (!found.length) return null; found.sort((a, b) => a[0] - b[0]);
      const flowers = [], first = found[0][0], chosen = found.slice(0, 10).filter(([t]) => t < first + 1.4 || first >= 1e3); for (const [, crown, i] of chosen) { for (const row of grow(crown, i).blooms) { p.fromArray(row); flowers.push([ray.distanceToPoint(p) * .6 + .22 * p.distanceTo(s) + .5 * (row[4] * d.x + row[5] * d.y + row[6] * d.z) - .3 * row[14] + (row[7] < .8 ? .3 : 0), row, crown]); } }
      flowers.sort((a, b) => a[0] - b[0]); // Of the likeliest, take the one with the most room around it.
      let best = flowers[0][1], least = Infinity; const beside = new Map();
      for (const [score, row, crown] of flowers.slice(0, 60)) {
        if (score >= least) break; if (!clear(crown, p.fromArray(row), eyeward.copy(s).sub(p))) continue;
        const key = row.slice(8, 11).map(v => Math.round(v * 3)).join(); let near = beside.get(key);
        if (!near) { near = []; for (let i = 0; i < crown.n; i++) if (Math.hypot(crown.at[i * 3] - row[0], crown.at[i * 3 + 1] - row[1], crown.at[i * 3 + 2] - row[2]) < .5) near.push(...grow(crown, i).blooms); beside.set(key, near); }
        const total = score + crowd(row, near, eyeward); if (total < least) { least = total; best = row; }
      }
      return new THREE.Vector3().fromArray(best);
    },
  };
}
