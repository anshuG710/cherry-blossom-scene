import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ground, riverX, riverWidth } from './landscape.js';
import { torii, pagoda } from './places.js';
import { build } from './performance.js';
import { extend } from './shared.js';
import { haloCards } from './haloes.js';
import { makeTorches } from './fire.js';
import { timber, slab, turned, sweep, tiledSlope, soffit, ridge, kit, buildingMaterials } from './joinery.js';

function merged(scene, parts, material, shadow = true) {
  const mesh = new THREE.Mesh(mergeGeometries(parts), material);
  parts.forEach(g => g.dispose());
  mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.userData.still = true; scene.add(mesh);
  return mesh;
}

const gateFoot = () => Math.min(...[-1, 1].map(s => ground(torii.x + s * torii.span * Math.sin(torii.angle), torii.z + s * torii.span * Math.cos(torii.angle))));
/** Lanterns on the gate: a large red one under each end of the tie beam, small ones in a row beneath the lintel. */
function gateLanterns() {
  const foot = gateFoot(), at = (along, y, size, red, cord) => ({ x: torii.x + along * Math.sin(torii.angle), y: foot + y, z: torii.z + along * Math.cos(torii.angle), size, red, cord });
  return [-1, 1].flatMap(s => [at(s * 2.33, 2.16, 1.65, true, .14), at(s * .58, 3.09, .78, false, .12), at(s * 1.12, 3.10, .78, true, .12)]);
}

// Paper lanterns strung on sagging ropes between posts along both riverbanks; they glow from dusk. The gate's own are lit after dark only.
function makeLanternStrings(scene) {
  const posts = [], rope = [], red = [], cream = [], caps = [], lamps = [], gate = { red: [], cream: [], lamps: [] };
  // Washi over hoops of split bamboo: every rib catches a little light.
  const belly = t => .075 + .085 * Math.sin(Math.PI * (.08 + .84 * t)) ** .75;
  const shape = (hoops, sides) => turned([[.07, -.185], ...Array.from({ length: hoops * 2 + 1 }, (_, i) => [belly(i / (hoops * 2)) - (i % 2 ? .006 : 0), -.18 + .18 * i / hoops]), [.07, .185]], sides, 1);
  const paper = build.lite ? shape(3, 18) : shape(8, 14), band = turned([[0, -.018], [.078, -.018], [.08, .018], [0, .018]], build.lite ? 18 : 12, 1), tassel = turned([[0, 0], [.012, -.02], [.02, -.16], [0, -.16]], 6, 1);
  for (const side of [-1, 1]) {
    let previous = null;
    for (let z = -40; z <= 32; z += 4.6) {
      if (Math.abs(z - 9) < 3.4) { previous = null; continue; }   // leave the bridge clear
      const x = riverX(z) + side * (riverWidth(z) + .22), y = ground(x, z);
      posts.push(turned([[0, -.3], [.052, -.3], [.046, .9], [.04, 2.18], [.0, 2.22]], 8).translate(x, y, z));
      const top = new THREE.Vector3(x, y + 2.1, z);
      if (previous) {
        const sag = .38;
        for (let i = 0; i < 12; i++) {
          const a = i / 12, b = (i + 1) / 12;
          const p = previous.clone().lerp(top, a); p.y -= sag * 4 * a * (1 - a);
          const q = previous.clone().lerp(top, b); q.y -= sag * 4 * b * (1 - b);
          rope.push(p.x, p.y, p.z, q.x, q.y, q.z);
        }
        [.25, .5, .75].forEach((t, k) => {
          const p = previous.clone().lerp(top, t); p.y -= sag * 4 * t * (1 - t) + .24;
          ((k + Math.round(z)) % 2 ? red : cream).push(paper.clone().rotateY(k + z).translate(p.x, p.y, p.z));
          for (const dy of [-.19, .19]) caps.push(band.clone().translate(p.x, p.y + dy, p.z));
          caps.push(tassel.clone().translate(p.x, p.y - .2, p.z));
          lamps.push({ x: p.x, y: p.y, z: p.z, power: .5, reach: 3.4, tall: 1.1, color: (k + Math.round(z)) % 2 ? [1, .24, .10] : [1, .66, .34], glow: 1.5 });
        });
      }
      previous = top;
    }
  }
  // The large ones are seen from close by: a rounder body, with its bamboo ribs drawn on it.
  const round = build.lite ? shape(6, 36) : shape(10, 30), rib = t => new THREE.TorusGeometry(belly(t) + .001, .0022, 4, build.lite ? 20 : 30).rotateX(Math.PI / 2);
  for (const { x, y, z, size, red: isRed, cord } of gateLanterns()) {
    const place = (g, dy = 0) => g.scale(size, size, size).translate(x, y + dy * size, z);
    (isRed ? gate.red : gate.cream).push(place((size > 1 ? round : paper).clone()));
    for (const dy of [-.19, .19]) caps.push(place(band.clone(), dy));
    if (size > 1) {
      caps.push(place(tassel.clone(), -.2));
      for (const t of [.14, .26, .38, .5, .62, .74, .86]) { const g = place(rib(t), -.18 + .36 * t); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); caps.push(g); }
    }
    caps.push(turned([[0, 0], [.009, 0], [.009, cord], [0, cord]], 6, 1).translate(x, y + .2 * size, z));
    gate.lamps.push({ x, y, z, afterDark: true, power: .15 * size, reach: 3.4, tall: 1.1, color: isRed ? [1, .24, .10] : [1, .66, .34], glow: 1.5 * Math.min(size, 1.2) });
  }
  merged(scene, posts, buildingMaterials().wood);
  merged(scene, caps, buildingMaterials().black, false);
  const ropeGeometry = new THREE.BufferGeometry(); ropeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(rope, 3));
  scene.add(new THREE.LineSegments(ropeGeometry, new THREE.LineBasicMaterial({ color: '#4a4038', transparent: true, opacity: .75 })));
  // The candle sits low in the middle: paper glows most where it faces the eye and fades towards the rims.
  const washi = (color, emissive) => extend(new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: 0, roughness: .8 }), 'candle', {}, shader => { shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', 'float across=abs(dot(normalize(vNormal),normalize(vViewPosition)));totalEmissiveRadiance*=.22+1.25*pow(across,1.7);'); });
  const [redPaper, redGate] = [0, 1].map(() => washi('#b92f22', '#ff1c04')), [creamPaper, creamGate] = [0, 1].map(() => washi('#e8dabd', '#ff8c30'));
  merged(scene, red, redPaper, false); merged(scene, cream, creamPaper, false); merged(scene, gate.red, redGate, false); merged(scene, gate.cream, creamGate, false);
  const [haloes, gateHaloes] = [haloCards(lamps, 'string haloes'), haloCards(gate.lamps, 'gate haloes')]; for (const cards of [haloes, gateHaloes]) { cards.layers.set(2); scene.add(cards); }
  return { lamps: [...lamps, ...gate.lamps], haloes, update(dusk, time, dark) {
    const flicker = 1 + Math.sin(time * 2.3) * .03;
    haloes.visible = dusk > .01; haloes.material.uniforms.shine.value = dusk * (build.lite ? .62 : .11) * flicker;
    redPaper.emissiveIntensity = (.04 + dusk * .62) * flicker;
    creamPaper.emissiveIntensity = (.03 + dusk * .95) * flicker;
    gateHaloes.visible = dark > .01; gateHaloes.material.uniforms.shine.value = dark * (build.lite ? .62 : .11) * flicker;
    redGate.emissiveIntensity = dark * .66 * flicker; creamGate.emissiveIntensity = dark * .98 * flicker;
  } };
}

// Vermilion torii framing the path to the bridge, with a twisted straw rope and paper streamers.
function makeTorii(scene) {
  const k = kit(), { x, z, span, angle } = torii, lean = .05;
  // Built around the origin, then placed: pillars sit at ±span along the gate's local z axis.
  for (const s of [-1, 1]) {
    k.add('lacquer', turned([[.185, .1], [.18, 1.2], [.17, 2.4], [.158, 3.4], [0, 3.41]], 20), 0, 0, s * span, 0, -s * lean);
    k.add('black', turned([[.205, .02], [.215, .06], [.21, .42], [.2, .45], [.186, .455]], 20), 0, 0, s * span, 0, -s * lean);
    k.add('stone', turned([[.42, -.2], [.41, .0], [.34, .07], [.2, .09]], 18), 0, 0, s * span);
    k.add('black', turned([[.17, 0], [.24, .02], [.25, .09], [.19, .10]], 18), 0, 3.24, s * (span - .165));
    for (const q of [-1, 1]) k.add('lacquer', timber(.07, .06, .2), 0, 2.70 + (q > 0 ? .15 : -.15), s * (span - .13 - .16 * q));
  }
  k.add('lacquer', timber(.15, .25, span * 2 + 1.05, { bevel: .015 }), 0, 2.72, 0);                      // nuki, the tie beam
  k.add('lacquer', timber(.13, .42, .22), 0, 3.06, 0); k.add('black', slab(.05, .5, .34), .11, 3.05, 0);   // strut and its plaque
  // Shimaki and kasagi: the double lintel, its ends swept up.
  const curve = (reach, y, up) => Array.from({ length: 25 }, (_, i) => { const t = i / 12 - 1; return [0, y + up * Math.abs(t) ** 3.2, t * reach]; });
  k.add('lacquer', sweep([[-.13, -.13], [.13, -.13], [.15, .13], [-.15, .13]], curve(span + .95, 3.45, .26), { tone: 1 }));
  k.add('black', sweep([[-.2, -.08], [.2, -.08], [.25, .02], [.22, .06], [0, .15], [-.22, .06], [-.25, .02]], curve(span + 1.25, 3.66, .38), { tone: 1.1 }));
  // Shimenawa: two strands wound round each other, thicker in the middle, with zigzag shide.
  const hang = t => 2.42 - .20 * Math.cos(t * Math.PI / 2) ** 1;
  for (const phase of [0, Math.PI]) {
    const points = []; for (let i = 0; i <= 150; i++) { const t = i / 75 - 1, r = .028 + .045 * (1 - t * t), a = i * .62 + phase; points.push(new THREE.Vector3(Math.cos(a) * r * .75, hang(t) + Math.sin(a) * r * .75, t * (span - .1))); }
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), build.lite ? 120 : 300, .05, build.lite ? 3 : 6), p = tube.attributes.position; k.add('rope', tube);
  }
  const white = new THREE.MeshStandardMaterial({ color: '#efeae0', roughness: .9, side: THREE.DoubleSide, vertexColors: true });
  for (const t of [-.66, -.22, .22, .66]) {
    const verts = [], index = []; let y = hang(t) - .07; const zz = t * (span - .1);
    for (let i = 0; i < 4; i++) { const side = i % 2 ? .07 : 0, first = verts.length / 3, tilt = (i % 2 ? .02 : -.02); verts.push(tilt, y, zz - .06 + side, tilt, y - .02, zz + .05 + side, -tilt, y - .15, zz - .06 + side, -tilt, y - .17, zz + .05 + side); index.push(first, first + 1, first + 2, first + 1, first + 3, first + 2); y -= .115; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(verts.length / 3 * 2), 2)); g.setIndex(index); g.computeVertexNormals(); k.add('white', g);
    k.add('rope', turned([[0, 0], [.022, -.02], [.04, -.26], [0, -.26]], 7), 0, hang(t + .22 > 1 ? t : t + .11) - .04, (t + .11) * (span - .1));
  }
  const gate = new THREE.Group(); gate.name = 'torii'; k.build(gate, { ...buildingMaterials(), white }); gate.position.set(x, gateFoot(), z); gate.rotation.y = angle; scene.add(gate);
}

// Five-storey pagoda on the far-left hillside, beneath Mount Fuji.
function makePagoda(scene) {
  const k = kit(), { x, z } = pagoda, paper = buildingMaterials().paper.clone(); paper.emissive.set('#ffa850');
  k.add('stone', slab(7.0, .9, 7.0, .95), 0, .3, 0); k.add('stone', slab(6.0, .4, 6.0, 1.05), 0, .9, 0);
  for (let i = 0; i < 4; i++) k.add('stone', slab(1.9, .22, .34, 1.1), 0, .12 + i * .22, 4.3 - i * .3);
  let y = 1.1;
  for (let i = 0; i < 5; i++) {
    const w = 2.05 - i * .24, tall = 1.62 - i * .09, eave = w + 1.42 - i * .07, rise = 1.0 - i * .03;
    k.add('plaster', slab(w * 2 - .1, tall, w * 2 - .1, 1.02), 0, y + tall / 2, 0);
    for (let side = 0; side < 4; side++) {
      const ry = side * Math.PI / 2, at = (name, g, dx, dy, dz) => { g.translate(dx, dy, dz); g.rotateY(ry); k.add(name, g, 0, y, 0); };
      for (const p of [-1, -.36, .36, 1]) at('lacquer', timber(.16, tall, .16, { bevel: .02 }), p * w, tall / 2, w);
      for (const h of [.1, tall - .1, tall * .62]) at('lacquer', timber(w * 2 + .2, h === .1 || h > tall * .8 ? .16 : .09, .14), 0, h, w + .01);
      for (const s of [-1, 1]) { at('lacquer', timber(w * .32, tall * .52, .06), s * w * .17, .18 + tall * .26, w + .02); for (let n = 0; n < 5; n++) at('lacquer', timber(.03, tall * .34, .04), s * w * (.52 + n * .08), tall * .4, w + .03); at('paper', slab(w * .5, tall * .34, .02), s * w * .68, tall * .4, w + .0); }
      // Bracket sets carry the deep eaves.
      for (const p of [-1, -.36, .36, 1]) for (let b = 0; b < 3; b++) at('lacquer', timber(.13, .11, .34 + b * .3), p * w, tall + .02 + b * .13, w + .12 + b * .14);
      if (i) { for (const h of [.18, .34, .46]) at('lacquer', timber(w * 2 + .75, .045, .05), 0, h, w + .34); for (let n = 0; n <= 8; n++) at('lacquer', timber(.05, .5, .05), (n / 4 - 1) * (w + .33), .25, w + .34); at('wood', timber(w * 2 + .7, .06, .42), 0, .02, w + .18); }
      const slope = { half: t => (w * .72) + (eave - w * .72) * t, at: t => [tall + .28 + rise * (1 - t) - .16 * Math.sin(Math.PI * t), w * .72 + (eave - w * .72) * t], lift: (px, t) => .34 * (Math.min(1, Math.abs(px) / eave)) ** 4 * t * t };
      k.add('tile', tiledSlope({ ...slope, tile: .34, course: .36, detail: 3, ends: false }).rotateY(ry), 0, y, 0);
      k.add('lacquer', soffit({ ...slope, from: .3, step: .3, rafter: .075 }).map(g => g.rotateY(ry)), 0, y, 0);
      const hip = Array.from({ length: 7 }, (_, n) => { const t = n / 6, h = slope.half(t); return [h, slope.at(t)[0] + slope.lift(h, t) + .03, slope.at(t)[1]]; }); k.add('tile', ridge(hip, .1, .2).rotateY(ry), 0, y, 0);
      k.add('bronze', turned([[0, 0], [.05, -.02], [.09, -.17], [.1, -.2], [0, -.2]], 8).translate(eave - .1, slope.at(1)[0] + .34 - .14, eave - .1).rotateY(ry), 0, y, 0);
    }
    y += tall + .28 + rise * .72;
  }
  // Sorin: the bronze finial with its nine rings.
  k.add('tile', slab(1.2, .5, 1.2), 0, y + .25, 0);
  k.add('bronze', turned([[.42, .4], [.44, .55], [.3, .8], [.12, .92], [.07, 1.0], [.055, 4.6], [.12, 4.7], [.16, 4.85], [.1, 5.0], [.04, 5.1], [.1, 5.2], [.08, 5.36], [0, 5.55]], 14), 0, y, 0);
  for (let r = 0; r < 9; r++) k.add('bronze', turned([[.05, 0], [.36 - r * .02, .0], [.38 - r * .02, .03], [.36 - r * .02, .06], [.05, .06]], 16), 0, y + 1.2 + r * .34, 0);
  const root = new THREE.Group(); root.name = 'pagoda'; root.position.set(x, ground(x, z), z); k.build(root, { ...buildingMaterials(), paper }); scene.add(root);
  return paper;
}

export function makeJapan(scene) {
  const strings = makeLanternStrings(scene);
  makeTorii(scene);
  const torches = makeTorches(scene), windows = makePagoda(scene);
  return { lamps: [...strings.lamps, ...torches.lamps], haloes: strings.haloes, update(day, time, dark) { const dusk = THREE.MathUtils.smoothstep(day, .5, .88); strings.update(dusk, time, dark); torches.update(dark, time); windows.emissiveIntensity = dusk * .8; } };
}
