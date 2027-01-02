// Building blocks for the village, on top of the carpentry in joinery.js: walls with real openings, gabled roofs in tile
// or tin, windows, ramps, and pieces painted in any colour. Everything is laid out in a site's own metres (y 0 is the
// ground, +z the front), in two weights: `c` is what makes a building from afar, `f` what one only sees from close by.
import * as THREE from 'three';
import { known } from './objects.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { timber, slab, turned, sweep, tiledSlope, soffit, ridge, kit, buildingMaterials, weathered, between, chance } from '../joinery.js';
import { scan } from '../materials.js';
import { build } from '../performance.js';
import { shared, extend, hashGLSL, windGLSL, sunlit } from '../shared.js';

const C = new THREE.Color();
/** Give a piece one colour of its own, a little different every time. */
export function paint(g, color, vary = .06) { const v = 1 + between(-vary, vary); C.set(color); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = C.r * v; a[i * 3 + 1] = C.g * v; a[i * 3 + 2] = C.b * v; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
export const box = (w, h, d, color, vary) => paint(slab(w, h, d), color, vary);
export const pipe = (r, h, color, sides = 8) => paint(turned([[0, 0], [r, 0], [r, h], [0, h]], sides), color);
export const round = (profile, color, sides = 12) => paint(turned(profile, sides), color);
export const strand = (points, r, color = '#1f1f1f', sides = 4) => paint(sweep(Array.from({ length: sides }, (_, i) => [Math.cos(i / sides * 6.283) * r, Math.sin(i / sides * 6.283) * r]), points), color, 0);

let more = null;
/** Cloth and matting: threads up close, wear and creases from further off, and dyes that are never quite pure. */
const woven = (m, key, code) => extend(m, `woven-${key}`, {}, shader => {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot=(modelMatrix*vec4(position,1.)).xyz;');
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSpot;${hashGLSL}`)
    .replace('#include <color_fragment>', `#include <color_fragment>\nfloat weave=1.;vec2 bump=vec2(0.);vec3 tone=vec3(1.);{${code}}float worn=vnoise(vSpot.xz*3.1+vSpot.y*4.)*.6+vnoise(vSpot.zx*13.+vSpot.y*9.)*.4;diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),diffuseColor.rgb,.70)*tone*weave*(.78+.44*worn);`)
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+(viewMatrix*vec4(bump.x,0.,bump.y,0.)).xyz);');
});
/** Awning canvas: a heavy plain weave sewn in widths, bleached by years of sun, marked where rain stood in it and ran off it. It lifts
 *  in the wind, all of it with the same gust as the grass below, and a little daylight comes through it. `uv` is the cloth's own metres. */
const sailcloth = m => { m.userData.own = true; return extend(m, 'canvas', { uTime: shared.uTime, uWind: shared.uWind, uWet: shared.uWet }, shader => {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vSpot;varying vec2 vCloth;${windGLSL}`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>\nvSpot=(modelMatrix*vec4(position,1.)).xyz;vCloth=uv;{float u=uv.x/1.325,w=uv.y/.89,lift=w<=1.?(1.-w*w)*(.4+.6*(1.-u*u)):(w-1.)*7.;vec3 air=windAt(vSpot.xz);float gust=length(air.xz),beat=sin(uTime*(2.1+gust)+vSpot.x*2.1+vSpot.z*1.3)+.5*sin(uTime*4.7+vSpot.x*5.3+vSpot.z*3.1);transformed.y+=lift*gust*(.012+.018*beat)*step(w,1.);transformed.xz+=air.xz*lift*(.004+.011*beat*step(1.,w));}`);
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSpot;varying vec2 vCloth;uniform float uWet;${hashGLSL}`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 q=vec2(vSpot.x+vSpot.y*.7,vSpot.z+vSpot.y*.7);float seen=smoothstep(.006,.0012,fwidth(q.x)+fwidth(q.y)),thread=sin(q.x*1200.)*sin(q.y*1200.)*.5+.5;
      float blot=vnoise(vSpot.xz*1.9+vSpot.y)*.6+vnoise(vSpot.xz*7.3+vSpot.y*3.)*.4,fine=vnoise(vSpot.xz*37.+vSpot.y*29.),w=vCloth.y/.89,pool=w<=1.?1.-w*w:0.;
      float run=vnoise(vec2(vCloth.x*23.,vCloth.y*1.7+3.))*vnoise(vec2(vCloth.x*5.,7.)),seam=abs(fract((vCloth.x+1.325)/.33+.5)-.5)*.33,stitch=smoothstep(.013,.008,seam)*smoothstep(.003,.006,seam)*step(.45,fract(vCloth.y*70.))*seen;
      vec3 faded=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1)))*vec3(1.05,1.,.9)+.05,.26+.34*blot);
      float grime=clamp(.6*smoothstep(.48,.9,blot)*(.35+.65*pool)+.55*smoothstep(.14,.42,run)+.4*smoothstep(.85,1.25,w),0.,.8);
      diffuseColor.rgb=mix(faded,faded*vec3(.44,.37,.27),grime)*mix(.84,.70+.30*thread,seen)*(.86+.28*fine)*(1.-.32*stitch)*(1.-.38*uWet);
      vec2 bump=vec2(cos(q.x*1200.),cos(q.y*1200.))*.2*seen+(vec2(vnoise(vSpot.xz*19.+vSpot.y*17.),vnoise(vSpot.zx*23.+7.))-.5)*.5;`)
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+(viewMatrix*vec4(bump.x,0.,bump.y,0.)).xyz);')
    .replace('#include <opaque_fragment>', sunlit('outgoingLight+=diffuseColor.rgb*directionalLights[0].color*max(0.,-dot(normal,directionalLights[0].direction))*.2*lit;') + '#include <opaque_fragment>');
}); };
/** Things laid piece by piece: a pattern in world metres, along the wall or over the ground, with its own small relief. */
const laid = (m, key, code) => extend(m, `laid-${key}`, { uSeason: shared.uSeason }, shader => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uSeason;').replace('#include <color_fragment>', `#include <color_fragment>\nvec2 bump=vec2(0.);float along=abs(vFace.x)>.5?vPlace.z:vPlace.x;{${code}}`)
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nvec3 lean=abs(vFace.y)>.5?vec3(bump.x,0.,bump.y):abs(vFace.x)>.5?vec3(0.,bump.y,bump.x):vec3(bump.x,bump.y,0.);normal=normalize(normal+(viewMatrix*vec4(lean,0.)).xyz);');
});
export function villageMaterials() {
  if (more) return more; const base = buildingMaterials(), std = options => new THREE.MeshStandardMaterial({ vertexColors: true, ...options });
  more = {
    ...base, lit: base.paper,
    paint: weathered(std({ roughness: .66, side: THREE.DoubleSide }), 'painted', { dirt: .5, streak: .45, foot: .4, tint: '#5a5344' }),
    tin: weathered(std({ roughness: .58, metalness: .16, side: THREE.DoubleSide }), 'tin', { dirt: .5, streak: .5, foot: 0, tint: '#5c3a24' }),
    metal: std({ roughness: .42, metalness: .8 }),
    concrete: weathered(scan('masonry', { color: new THREE.Color(1.9, 1.9, 1.85), size: 3.4, normal: .35, vertexColors: true }), 'concrete', { dirt: .45, streak: .4, foot: .5, tint: '#4c4c3c' }),
    tatami: woven(std({ roughness: .9 }), 'tatami', 'float strandY=vSpot.x*330.,rush=.5+.5*sin(strandY),knot=smoothstep(.93,1.,sin(vSpot.z*44.));float seen=smoothstep(.02,.004,fwidth(vSpot.x));weave=mix(.72,.60+.36*rush-.18*knot,seen);bump=vec2(cos(strandY)*.35*seen,0.);tone=vec3(1.,.97,.86);'),
    glass: std({ color: '#cfe0dc', roughness: .06, metalness: 0, transparent: true, opacity: .2, depthWrite: false }),
    solar: std({ roughness: .16, metalness: .35 }),
    soft: woven(std({ roughness: .97, side: THREE.DoubleSide }), 'soft', 'vec2 q=vec2(vSpot.x+vSpot.y*.7,vSpot.z+vSpot.y*.7);float seen=smoothstep(.006,.0012,fwidth(q.x)+fwidth(q.y));weave=mix(.80,.66+.34*(sin(q.x*1500.)*sin(q.y*1500.)*.5+.5),seen);bump=vec2(cos(q.x*1500.),cos(q.y*1500.))*.22*seen+(vec2(vnoise(vSpot.xz*21.+vSpot.y*17.),vnoise(vSpot.zy*23.+7.))-.5)*.34;tone=vec3(1.);'),
    sign: std({ roughness: .7 }),
    canvas: sailcloth(std({ roughness: .95, side: THREE.DoubleSide })),
    // Old brick with hair-thin joints, flags with moss between them, small roof tiles of burnt clay, copper gilt long ago.
    brick: weathered(laid(std({ roughness: .8 }), 'brick', 'vec2 q=vec2(along,vPlace.y)/vec2(.205,.056);float row=floor(q.y);q.x+=.5*mod(row,2.);vec2 id=vec2(floor(q.x),row),e=abs(fract(q)-.5);float seen=smoothstep(.030,.010,fwidth(vPlace.y)),joint=max(smoothstep(.47,.495,e.x),smoothstep(.41,.47,e.y));float t=hash21(id);vec3 body=mix(vec3(.20,.060,.035),vec3(.33,.115,.060),t);body=mix(body,vec3(.13,.045,.035),step(.86,hash21(id+7.)));body*=.82+.36*vnoise(vec2(along,vPlace.y)*31.);diffuseColor.rgb*=mix(vec3(.235,.079,.046),mix(body,vec3(.19,.135,.10),joint),seen);bump=vec2(smoothstep(.42,.5,e.x)*sign(fract(q.x)-.5),smoothstep(.36,.48,e.y)*sign(fract(q.y)-.5))*.55*seen+(vec2(hash21(id+3.),hash21(id+5.))-.5)*.16*seen;'), 'brick', { dirt: .3, streak: .22, foot: .45, tint: '#4a4a30' }),
    paving: weathered(laid(std({ roughness: .82 }), 'paving', 'vec2 q=vec2(vPlace.x,vPlace.z)/vec2(.92,.58);float row=floor(q.y);q.x+=.5*mod(row,2.)+.21*sin(row*2.3);vec2 id=vec2(floor(q.x),row),e=abs(fract(q)-.5);float joint=max(smoothstep(.484,.497,e.x),smoothstep(.475,.495,e.y)),t=hash21(id),worn=vnoise(vPlace.xz*1.1),grain=vnoise(vPlace.xz*38.)*.5+vnoise(vPlace.xz*11.)*.5;vec3 body=mix(vec3(.20,.185,.16),vec3(.32,.30,.265),t)*(.74+.34*grain)*(.86+.24*worn);vec3 moss=mix(vec3(.10,.085,.06),vec3(.075,.10,.035),uSeason.y);diffuseColor.rgb*=mix(body,moss,joint*.9);diffuseColor.rgb=mix(diffuseColor.rgb,moss*1.2,smoothstep(.62,.86,vnoise(vPlace.xz*.7+4.))*.35*grain);bump=(vec2(vnoise(vPlace.xz*24.),vnoise(vPlace.zx*24.+9.))-.5)*.35+vec2(smoothstep(.47,.5,e.x)*sign(fract(q.x)-.5),smoothstep(.45,.5,e.y)*sign(fract(q.y)-.5))*.5;'), 'paving', { dirt: .3, streak: .1, foot: 0, tint: '#54513e' }),
    terracotta: weathered(std({ color: '#74432f', roughness: .84, side: THREE.DoubleSide }), 'terracotta', { dirt: .6, streak: .35, foot: 0, tint: '#46482c' }),
    carved: weathered(laid(std({ roughness: .86 }), 'carved', 'vec2 q=abs(vFace.y)>.7?vPlace.xz:vec2(along,vPlace.y);float g=vnoise(q*26.)*.45+vnoise(q*7.+3.)*.35+vnoise(q*1.7)*.35;diffuseColor.rgb*=vec3(.47,.44,.385)*(.62+.6*g);bump=(vec2(vnoise(q*44.+3.),vnoise(q.yx*44.+8.))-.5)*.5;'), 'carved', { dirt: .45, streak: .25, foot: .4, tint: '#454a30' }),
    gilt: std({ roughness: .34, metalness: .86, side: THREE.DoubleSide }),
  };
  for (const [name, m] of Object.entries(more)) m.name ||= name; more.glass.userData.glass = true; for (const m of [more.brick, more.paving, more.carved, more.gilt]) m.userData.own = true;          // too much their own to be merged with plain paint on small machines
  more.sign.map = signSheet(); return more;
}

// ── Signs ────────────────────────────────────────────────────────────────────
const WORDS = ['よろづ屋', '診療所', '山里学校', '公民館', '消防団', 'バスのりば', '資源回収', '木工・鍛冶', '水車小屋', '郵便', '朝市', '飲める水', 'お知らせ', '火の用心', '給水塔', '米倉', '水力発電所', '野菜', '果物', '鮮魚', '茶店', '竹細工', '鍛冶', '物々交換', 'शिव मन्दिर', 'ॐ', 'चिया', '本日休', '干物', '豆腐・味噌', '蜂蜜', '卵と乳'];
function signSheet() {
  if (typeof document === 'undefined') return null; const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 512; c.height = 2048; g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 2048);
  g.textAlign = 'center'; g.textBaseline = 'middle'; WORDS.forEach((word, i) => { const x = (i % 2) * 256 + 128, y = Math.floor(i / 2) * 128 + 64; g.fillStyle = '#17120e'; let size = 74; do g.font = `600 ${size -= 4}px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","Noto Serif CJK JP","Noto Serif Devanagari","Kohinoor Devanagari","Nirmala UI",serif`; while (g.measureText(word).width > 236); g.fillText(word, x, y + 4); });
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; return map;
}
/** A board with a word on it, painted `color`; the writing is dark on light, or the other way round where the board is dark. */
export function sign(word, w, h, color = '#d9c7a2') { const g = new THREE.PlaneGeometry(w, h), i = Math.max(0, WORDS.indexOf(word)), uv = g.attributes.uv; for (let k = 0; k < 4; k++) uv.setXY(k, ((i % 2) + uv.getX(k)) / 2, 1 - (Math.floor(i / 2) + 1 - uv.getY(k)) / 16); return paint(g, color, 0); }

// ── Walls ────────────────────────────────────────────────────────────────────
/** A wall from one corner to the next with holes left for doors and windows: [from, to, sill, head] along its length. */
export function wall(k, [x0, z0], [x1, z1], y0, y1, { skin = 'plaster', base = null, baseTop = 0, holes = [], thick = .12, tone = 1, color = null } = {}) {
  const l = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / l, dz = (z1 - z0) / l, ry = Math.atan2(-dz, dx);
  const piece = (a, b, p, q, name) => { if (b - a < .01 || q - p < .01) return; const g = slab(b - a, q - p, thick, tone); k.add(name, color && name === 'paint' ? paint(g, color, .02) : g, x0 + dx * (a + b) / 2, (p + q) / 2, z0 + dz * (a + b) / 2, ry); };
  const rect = (a, b, p, q) => { if (base && p < baseTop) { piece(a, b, p, Math.min(q, baseTop), base); if (q > baseTop) piece(a, b, baseTop, q, skin); } else piece(a, b, p, q, skin); };
  let at = 0; for (const [a, b, sill = y0, head = y1] of [...holes].sort((p, q) => p[0] - q[0])) { rect(at, a, y0, y1); rect(a, b, y0, sill); rect(a, b, head, y1); at = b; } rect(at, l, y0, y1);
}
/** A window in a timber frame: glass, bars, and paper or a curtain drawn part of the way. */
export function windowIn(c, f, x, y, z, w, h, { ry = 0, bars = 2, rows = 2, shade = .5, wood = 'wood' } = {}) {
  const put = (k, name, g, dx, dy, dz) => { const co = Math.cos(ry), s = Math.sin(ry); k.add(name, g.rotateY(ry), x + dx * co + dz * s, y + dy, z - dx * s + dz * co); };
  for (const s of [-1, 1]) { put(c, wood, timber(.07, h + .14, .17), s * (w / 2 + .03), h / 2, 0); put(c, wood, timber(w + .14, .07, .18), 0, s < 0 ? -.03 : h + .03, 0); }
  put(c, 'glass', slab(w, h, .012), 0, h / 2, .02); if (shade > 0) put(c, 'lit', slab(w * shade, h, .01), -w * (1 - shade) / 2, h / 2, -.03);
  for (let i = 1; i < bars; i++) put(f, wood, timber(.028, h, .04, { bevel: .002 }), -w / 2 + w * i / bars, h / 2, .03); for (let j = 1; j < rows; j++) put(f, wood, timber(w, .024, .04, { bevel: .002 }), 0, h * j / rows, .03);
}

// ── Roofs ────────────────────────────────────────────────────────────────────
/** Ridge along x. `top` is the height of the walls, `rise` of the ridge above them. Gives back a way to lay things on the slope. */
export function gable(c, { w, d, top, rise, over = .75, end = .5, kind = 'tile', ends = 'plaster', x = 0, z = 0, sag = .04, color = '#7b8a86', rusty = 1 }) {
  const Z = d / 2 + over, X = w / 2 + end, s = rise / (d / 2), H = t => top + .16 + rise - s * Z * t - sag * rise * Math.sin(Math.PI * t), slope = { half: () => X, at: t => [H(t), Z * t] }, put = (name, g) => c.add(name, g, x, 0, z);
  for (const turn of [0, Math.PI]) {
    if (kind === 'tile') { put('tile', tiledSlope({ ...slope, tile: .33, course: .37, detail: 4 }).rotateY(turn)); }
    else {
      const N = Math.round(X * 2 / .19), T = 4, position = [], color_ = [], uv = [], index = []; C.set(color);
      for (let j = 0; j <= T; j++) for (let i = 0; i <= N * 2; i++) { const t = j / T, px = -X + i / (N * 2) * X * 2, sheet = Math.floor((px + X) / .76), tone = .8 + .35 * (Math.sin(sheet * 12.9 + turn) * .5 + .5), rust = Math.max(0, Math.sin(sheet * 5.1 + turn * 2) - .55) * (.4 + t) * rusty; position.push(px, H(t) + (i % 2 ? .016 : -.012), Z * t); uv.push(px, t); color_.push(C.r * tone + rust * .22, C.g * tone * (1 - rust * .5), C.b * tone * (1 - rust * .7)); }
      for (let j = 0; j < T; j++) for (let i = 0; i < N * 2; i++) { const a = j * (N * 2 + 1) + i, b = a + N * 2 + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(color_, 3)); g.setIndex(index); g.computeVertexNormals(); put('tin', g.rotateY(turn));
    }
    if (!build.lite) for (const g of soffit({ ...slope, from: .62, step: .55, rafter: .07 })) put('wood', g.rotateY(turn)); put('wood', timber(X * 2, .15, .05).translate(0, H(1) - .07, Z - .03).rotateY(turn));
  }
  if (kind === 'tile') put('tile', ridge([[-X - .05, H(0) + .02, 0], [0, H(0) - .02, 0], [X + .05, H(0) + .02, 0]], .15, .34)); else put('tin', paint(sweep([[-.22, -.1], [0, .05], [.22, -.1], [0, -.02]], [[-X, H(0) + .02, 0], [X, H(0) + .02, 0]]), color));
  for (const e of [-1, 1]) {
    for (const q of [-1, 1]) put('wood', sweep([[-.03, -.13], [.03, -.13], [.03, .07], [-.03, .07]], [[e * (X - .04), H(0) - .1, 0], [e * (X - .04), H(.5) - .1, q * Z * .5], [e * (X - .04), H(1) - .06, q * Z]], { tone: .85 }));
    const y1 = top + rise, px = e * w / 2; if (ends === 'boards') { for (let i = -Math.floor(d / 2 / .3); i <= d / 2 / .3; i++) { const h = rise * (1 - Math.abs(i * .3) / (d / 2)); if (h > .1) put('cladding', slab(.06, h, .3, between(.8, 1.2)).translate(px, top + h / 2, i * .3)); } }
    else { const tri = new THREE.BufferGeometry(), h = d / 2; tri.setAttribute('position', new THREE.Float32BufferAttribute([px, top, h * e, px, top, -h * e, px, y1, 0], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, d, 0, h, rise], 2)); tri.setIndex([0, 1, 2]); tri.computeVertexNormals(); put('plaster', tri); put('wood', timber(.1, rise * .92, .12).translate(px + e * .03, top + rise * .46, 0)); put('wood', timber(.1, .12, d * .56).translate(px + e * .03, top + rise * .44, 0)); }
  }
  /** Lay a piece on the slope: `u` metres along the ridge, `t` down it. */
  const lay = (k, name, g, u, t, front = true, lift = .1) => k.add(name, g.rotateX(Math.atan(s)).translate(x + u, H(t) + lift, z + Z * t).rotateY(front ? 0 : Math.PI));
  return { H, Z, X, lay, slope: s };
}
/** Panels in a frame; the sim counts their kilowatts, so their number follows `kw`. */
export function solarPanels(c, roof, kw, { front = true, u0 = -roof.X + 1, rows = 2 } = {}) { const n = Math.ceil(kw / .42 / rows); for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) { const u = u0 + i * 1.08, t = .3 + r * (1.72 / roof.Z) * .92; if (u > roof.X - .5 || t > .93) continue; roof.lay(c, 'metal', box(1.06, .035, 1.66, '#8b9094', .02), u, t, front, .13); roof.lay(c, 'solar', box(1.0, .012, 1.6, '#0d1a30', .15), u, t, front, .155); } }

// ── Common parts ─────────────────────────────────────────────────────────────
/** Stone footing, floor, corner posts, wall plates and a ceiling that keeps the light in. */
export function shell(c, { w, d, F, top, floor = 'pale', bays = 3, deep = 2, ceiling = true, footing = 'stone', post = .16 }) {
  c.add(footing, slab(w + .3, F + .5, d + .3, .9), 0, F / 2 - .27, 0); c.add(floor, floor === 'tatami' ? box(w - .1, .05, d - .1, '#a9a368') : slab(w - .1, .05, d - .1), 0, F - .025, 0);
  for (let i = 0; i <= bays; i++) for (const s of [-1, 1]) c.add('wood', timber(post, top - F + .1, post), -w / 2 + i * w / bays, (top + F) / 2, s * d / 2); for (let j = 1; j < deep; j++) for (const s of [-1, 1]) c.add('wood', timber(post, top - F + .1, post), s * w / 2, (top + F) / 2, -d / 2 + j * d / deep);
  for (const s of [-1, 1]) { c.add('wood', timber(w + .5, .2, .15), 0, top, s * d / 2); c.add('wood', timber(.15, .2, d + .4), s * w / 2, top - .02, 0); } if (ceiling) c.add('wood', slab(w, .04, d, .55), 0, top - .06, 0);
}
/** A gentle ramp with a rail, 1 in 10 or flatter, so everybody comes in by the front door. */
export function ramp(c, f, { x, wide, long }, z, F, rail = true) {
  const g = new THREE.BufferGeometry(), a = wide / 2, y = F + .004, p = [[-a, y, 0], [a, y, 0], [a, .02, long], [-a, .02, long], [-a, -.3, 0], [a, -.3, 0], [a, -.3, long], [-a, -.3, long]], quad = [[0, 3, 2, 1], [0, 4, 7, 3], [1, 2, 6, 5], [3, 7, 6, 2]], position = [], uv = [], index = [];
  quad.forEach((q, n) => { q.forEach(i => { position.push(...p[i]); uv.push(p[i][0] + p[i][1] * (n ? 1 : 0), p[i][2]); }); index.push(n * 4, n * 4 + 1, n * 4 + 2, n * 4, n * 4 + 2, n * 4 + 3); }); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals(); c.add('concrete', g, x, 0, z);
  if (rail && F > .12) for (const s of [-1, 1]) { f.add('metal', strand([[x + s * a, F + .85, z], [x + s * a, .87, z + long]], .02, '#9aa09c', 6)); for (const t of [0, .5, 1]) f.add('metal', pipe(.018, .86, '#9aa09c', 6), x + s * a, F * (1 - t), z + long * t); }
}
/** Set down a scanned thing: its slot in models.json, where it stands, how it is turned and stretched. `light` things are too small to need full detail. */
export function thing(k, name, x, y, z, ry = 0, scale = 1, more) { const { rx = 0, rz = 0, tint = null, light = false, low = false } = more ?? {}; if (!known(name)) throw new Error(`no scan called ${name}`); (k.things ??= []).push({ name, x, y, z, ry, rx, rz, scale, tint, light, low }); }
/** What is built rather than scanned says itself where it rests on the ground: a soft patch `w` by `d` metres, so that it stands there and does not float. */
export function rest(k, x, z, w, d, ry = 0, dark = .5) { (k.rests ??= []).push({ x, z, w, d, ry, dark }); }
const pickOf = list => list[Math.floor(chance() * list.length)], PAPER = ['#a33f35', '#d9b65c', '#4a6b57', '#e2d8c3', '#395a7a', '#8a5a3c'];
/** Shelves with things on them. `stock` says what kind of place it is. */
export function shelves(f, x, y, z, w, h, d, { ry = 0, rows = 4, colors = PAPER, full = .85, wood = 'pale', stock = 'mixed' } = {}) {
  const c = Math.cos(ry), s = Math.sin(ry), at = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c], put = (name, g, dx, dy, dz) => { const [a, b] = at(dx, dz); f.add(name, g.rotateY(ry), a, y + dy, b); }, set = (name, dx, dy, dz, turn, scale, more) => { const [a, b] = at(dx, dz); thing(f, name, a, y + dy, b, ry + turn, scale, { light: true, ...more }); };
  for (const q of [-1, 1]) put(wood, timber(.035, h, d), q * w / 2, h / 2, 0); put(wood, slab(w, h, .02, .8), 0, h / 2, -d / 2);
  const gap = (h - .06) / rows, KINDS = { mixed: ['jars', 'jars', 'carton', 'basket', 'tins', 'books', 'pot'], food: ['jars', 'tins', 'tins', 'tray', 'jars', 'carton', 'basket'], books: ['books', 'books', 'books', 'basket', 'carton'], ware: ['pot', 'bowl', 'vase', 'jars', 'bowl', 'basket'], clinic: ['jars', 'tins', 'jars', 'carton', 'first-aid'], tools: ['carton', 'toolbox', 'tins', 'basket'] }[stock];
  for (let r = 0; r <= rows; r++) { const yy = .04 + r * gap; put(wood, timber(w, .028, d), 0, yy, 0); if (r === rows) break; const room = gap - .05, top = yy + .015; let u = -w / 2 + .05, kind = pickOf(KINDS), left = 0; while (u < w / 2 - .1) {
    if (left-- <= 0) { kind = pickOf(KINDS); left = 1 + Math.floor(chance() * 3); } if (chance() > full + .1) { u += .16; continue; }
    if (kind === 'books') { const k = Math.min(1.05, room / .26), long = .55 * k; if (u + long > w / 2) { kind = 'jars'; continue; } set('books', u + long / 2, top, .01, between(-.03, .03), [k, k * between(.9, 1), Math.min(k, d / .2)], { tint: pickOf([[1, 1, 1], [.75, .95, 1.1], [1.1, .8, .7], [.8, 1, .75]]) }); u += long + .03; left = 0; }
    else if (kind === 'carton') { const k = Math.min(.62, room / .36, d / .55), t = pickOf([[1, 1, 1], [.92, .86, .78]]); set('carton', u + .2 * k, top, 0, between(-.1, .1), k, { tint: t }); u += .42 * k; } else if (kind === 'basket') { const k = Math.min(1.1, room / .21, d / .22); set('basket', u + .11 * k, top, .01, between(0, 6), k); u += .24 * k; }
    else if (kind === 'tray') { const k = Math.min(.9, d / .3); if (u + .38 * k > w / 2) { kind = 'tins'; continue; } set('tray', u + .19 * k, top, 0, 0, k); const crop = pickOf(['apple', 'onion', 'sweet-potato']); for (let i = 0; i < 9; i++) set(crop, u + (.07 + (i % 4) * .082) * k, top + .055 + (i > 7 ? .05 : 0), (Math.floor(i / 4) - .9) * .09 * k, i * 2, .9); u += .42 * k; left = 0; }
    else if (['pot', 'bowl', 'vase'].includes(kind)) { const [wide, tall] = { pot: [.3, .29], bowl: [.31, .09], vase: [.2, .4] }[kind], k = Math.min(kind === 'bowl' ? .8 : .72, room / tall, d / wide); set(kind, u + wide * k / 2, top, 0, between(0, 6), k * between(.85, 1), { tint: kind === 'vase' ? pickOf([[1, 1, 1], [.45, .58, .72], [.62, .5, .36]]) : null }); if (kind === 'bowl' && chance() < .6) set('bowl', u + wide * k / 2, top + .035 * k, 0, between(0, 6), k * .92); u += (wide + .03) * k; }
    else if (kind === 'toolbox' || kind === 'first-aid') { const wide = kind === 'toolbox' ? .4 : .52, k = Math.min(.8, room / .3, d / .36); if (u + wide * k > w / 2) { kind = 'tins'; continue; } set(kind, u + wide * k / 2, top, 0, 0, k); u += (wide + .05) * k; left = 0; }
    else { const s2 = between(.075, .12), tall = Math.min(room * .8, between(.11, .2)), color = pickOf(colors); for (const back of [-.07, .055]) put('paint', kind === 'jars' ? round([[0, 0], [s2 * .42, 0], [s2 * .46, tall * .12], [s2 * .46, tall * .70], [s2 * .33, tall * .82], [s2 * .36, tall * .84], [s2 * .36, tall], [0, tall]], color, 9) : box(s2 * .86, tall, d * .26, color, .15), u + s2 / 2, top + (kind === 'jars' ? 0 : tall / 2), back * d / .3 + between(-.01, .01)); /* A paper label, and a lid or a printed band. */ { const front = .055 * d / .3 + (kind === 'jars' ? s2 * .46 : d * .13) + .012, tag = new THREE.PlaneGeometry(s2 * (kind === 'jars' ? .52 : .60), tall * (kind === 'jars' ? .30 : .38)); put('paint', paint(tag, pickOf(['#efe6cf', '#f3efe4', '#e2cf9c', '#d8c6a8']), .05), u + s2 / 2, top + tall * (kind === 'jars' ? .42 : .55), front); put('paint', paint(new THREE.PlaneGeometry(s2 * .34, tall * .05), pickOf(['#7b2f26', '#27405a', '#33553f', '#40352c']), .05), u + s2 / 2, top + tall * (kind === 'jars' ? .46 : .62), front + .002); put('paint', paint(new THREE.PlaneGeometry(s2 * .26, tall * .022), '#5a5148', .05), u + s2 / 2, top + tall * (kind === 'jars' ? .38 : .50), front + .002); if (kind === 'jars') put('paint', round([[0, tall * .84], [s2 * .38, tall * .84], [s2 * .38, tall * 1.0], [0, tall * 1.01]], pickOf(['#b9a266', '#7a2f28', '#c9ccca', '#4a5a4a']), 9), u + s2 / 2, top, .055 * d / .3); } u += s2 + .012; } } }
}
export function table(k, x, y, z, w, h, d, { ry = 0 } = {}) { if (h > .55) thing(k, 'table', x, y, z, ry, [w / 1.13, (h + .025) / .80, d / .71]); else { const n = Math.max(1, Math.round(w / d)); for (let i = 0; i < n; i++) thing(k, 'tea-table', x + (i - (n - 1) / 2) * w / n, y, z, ry, [w / n / .84, (h + .025) / .50, d / .84]); } }
const CROP = { '#c4572e': 'apple', '#c4682e': 'apple', '#7a3f61': 'sweet-potato', '#d8b34a': 'onion', '#e3dccb': 'onion' };
export const crate = (k, x, y, z, w = .55, h = .28, d = .38, fill = null, ry = 0) => { thing(k, 'trough', x, y, z, ry, [w / .92, h / .43, d / .42]); if (!fill) return; const c = Math.cos(ry), s = Math.sin(ry); for (let i = 0; i < 18; i++) { const a = (i % 6 - 2.5) * w * .15 + between(-.01, .01), b = (Math.floor(i / 6) - 1) * d * .26 + between(-.01, .01), up = h * .86 + .03 * Math.sin(i * 1.7); if (CROP[fill]) thing(k, CROP[fill], x + a * c + b * s, y + up, z - a * s + b * c, i * 1.3, 1.05, { light: true, rx: CROP[fill] === 'sweet-potato' ? 1.4 : 0 }); else k.add('soft', round([[0, 0], [.05, .012], [.065, .05], [.04, .085], [0, .09]], fill, 7), x + a * c + b * s, y + up, z - a * s + b * c); } };
export const pot = (k, x, y, z, r = .16, plant = '#4d6a35', bloom = null) => { const m = r * 2 / .27; thing(k, 'flowerpot', x, y, z, between(0, 6), m, { light: r < .17 }); for (let i = 0; i < 15; i++) { const a = i * 2.4, l = between(.7, 1.5) * r * 1.6, g = new THREE.PlaneGeometry(r * .42, l, 1, 3), p = g.attributes.position; for (let q = 0; q < p.count; q++) { const t = p.getY(q) / l + .5; p.setX(q, p.getX(q) * Math.sin(Math.PI * (.12 + .8 * t))); p.setZ(q, t * t * l * .35); } g.computeVertexNormals(); g.translate(0, l / 2, 0); k.add('soft', paint(g, i % 4 === 3 && bloom ? bloom : plant, .25), x + Math.sin(a) * r * .35, y + r * 1.4, z + Math.cos(a) * r * .35, a, between(.05, .5)); } };
/** Split firewood, stacked bark side up between two posts, ends to the front. */
export function woodstack(k, x, y, z, long, high, ry = 0) { const c = Math.cos(ry), s = Math.sin(ry), kinds = ['log-a', 'log-b', 'log-c', 'log-d', 'log-a', 'log-b'], step = .152, up = .118; for (let r = 0; r * up < high; r++) for (let u = (r % 2) * step / 2; u < long - .06; u += step) { const a = u - long / 2 + .07 + between(-.012, .012); thing(k, pickOf(kinds), x + a * c, y + .06 + r * up, z - a * s, ry + between(-.05, .05) + (chance() < .5 ? Math.PI : 0), [1, between(.9, 1.08), between(.9, 1.05)], { rz: between(-.5, .5) + (chance() < .4 ? Math.PI : 0), light: true }); } }

// ── Bringing it to the ground ────────────────────────────────────────────────
/** Move a local pile of pieces to where it stands. `base` remembers its ground, so damp climbs walls from there. */
export function settle(from, to, matrix, y) { const piles = from.merge(); for (const name in piles) { const g = piles[name]; g.applyMatrix4(matrix); g.setAttribute('base', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(y), 1)); (to[name] ??= []).push(g); } }
export function raise(parent, piles, { name = '', shadow = true, still = true } = {}) { const materials = villageMaterials(), out = []; for (const key in piles) { const mesh = new THREE.Mesh(piles[key].length > 1 ? mergeGeometries(piles[key]) : piles[key][0], materials[key]); if (piles[key].length > 1) piles[key].forEach(g => g.dispose()); mesh.name = `${name} ${key}`; mesh.castShadow = shadow && key !== 'glass'; mesh.receiveShadow = true; mesh.userData.still = still; parent.add(mesh); out.push(mesh); } return out; }
export { THREE, timber, slab, turned, sweep, kit, between, chance, shared, extend, build };
