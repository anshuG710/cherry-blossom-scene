// The station that films the valley, and the set that shows it. Nothing here is a recording: the lens stands in the living village,
// and what it sees is drawn into the picture tube while it happens. broadcast.js says what is worth looking at; here the camera
// goes there, waits until everything is in the picture, dissolves over to it, and the graphics are laid on top.
import * as THREE from 'three';
import { ground } from './landscape.js';
import { CHANNELS, STATION, nextShot, viewOf, ticker, skyWord } from './broadcast.js';
import { hashGLSL } from './shared.js';
import { clamp } from './village/random.js';

const { lerp, smoothstep } = THREE.MathUtils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ease = u => u * u * (3 - 2 * u);
const SETTLE = .30, DISSOLVE = .55, HISS = .42, WARM = 1.5, STRIP = 2048, BAND = 44;   // seconds: until a new place is all there, over to it, between two channels, and until the set is warm; the running line in pixels

/** Whoever is filmed can be in a house, behind a tree or gone home by now: `sight(from, to)` tells whether nothing stands between two points. */
export function makeTelevision(renderer, { world, actors, sight = () => true, wide = 1280, samples = 4 }) {
  const W = wide, H = Math.round(W * 9 / 16), plain = { depthBuffer: false, magFilter: THREE.LinearFilter };
  // The valley's own materials think that this is the screen, so each of them prints its picture with the same film as always.
  const tube = () => { const t = new THREE.WebGLRenderTarget(W, H, { samples, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter }); t.isXRRenderTarget = true; t.texture.colorSpace = THREE.SRGBColorSpace; t.texture.internalFormat = 'RGBA8'; return t; };
  let live = tube(), held = tube(); const picture = new THREE.WebGLRenderTarget(W, H, { ...plain, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true }), dot = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const map = new THREE.CanvasTexture(c); map.premultiplyAlpha = true; map.minFilter = THREE.LinearFilter; map.generateMipmaps = false; return { c, map, pen: c.getContext('2d') }; }, card = sheet(W, H), strip = sheet(STRIP, BAND);
  const quad = new THREE.Mesh(new THREE.BufferGeometry(), null), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), stage = new THREE.Scene(); quad.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); quad.geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); quad.frustumCulled = false; stage.add(quad);
  const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
  const air = pass(`varying vec2 vUv;uniform sampler2D live,held,card,strip;uniform float over,title,power,hiss,time,line,run;${hashGLSL}
    void main(){vec3 c=mix(texture2D(held,vUv).rgb,texture2D(live,vUv).rgb,over);
     // Behind the words the picture steps back a little.
     float low=smoothstep(.34,.0,vUv.y);c*=1.-.42*low*max(title,line*.8);
     vec4 g=texture2D(card,vUv);g*=vUv.y<.5?title*smoothstep(0.,.25,title-(vUv.x-.05)*.35):1.;c=c*(1.-g.a)+g.rgb;
     float y=vUv.y*${H.toFixed(1)}/${(BAND * W / 1280).toFixed(1)};if(y<1.&&line>0.){vec2 q=vec2((vUv.x*1280.+run)/${STRIP}.,y);vec4 s=q.x>0.&&q.x<1.?texture2D(strip,q):vec4(0.);c=mix(c,c*.22+vec3(.012,.020,.022),line*.92);c=c*(1.-s.a*line)+s.rgb*line;}
     if(hiss>0.){vec2 p=floor(vUv*vec2(320.,180.));float n=hash21(p+floor(time*31.)*vec2(17.,59.)),bar=smoothstep(.10,.0,abs(fract(vUv.y+time*1.7)-.5));c=mix(c,vec3(n*n*.62+bar*.10),hiss);}
     c*=power;gl_FragColor=vec4(c,1.);}`, { live: { value: null }, held: { value: null }, card: { value: card.map }, strip: { value: strip.map }, over: { value: 1 }, title: { value: 0 }, power: { value: 0 }, hiss: { value: 0 }, time: { value: 0 }, line: { value: 0 }, run: { value: 0 } });
  const mean = pass('varying vec2 vUv;uniform sampler2D map;void main(){vec3 s=vec3(0.);for(int x=0;x<4;x++)for(int y=0;y<3;y++)s+=pow(textureLod(map,(vec2(float(x),float(y))+.5)/vec2(4.,3.),6.).rgb,vec3(2.2));gl_FragColor=vec4(sqrt(s/12.),1.);}', { map: { value: picture.texture } });
  const draw = (material, target) => { quad.material = material; const before = renderer.getRenderTarget(); renderer.setRenderTarget(target); renderer.render(stage, flat); renderer.setRenderTarget(before); };

  let on = false, channel = 0, shot = null, age = 0, since = 9, hiss = 0, warm = 0, clock = 0, fresh = true, told = '', words = 0, saying = -1, saidAt = 0, length = 0, hidden = 0, look = 0; const seen = [], bad = new Map(), from = V(), at = V(), aim = V(), goal = V(), want = V(), off = V(), colour = new THREE.Color(.1, .1, .1), answer = new Uint8Array(4), actor = id => actors.find(a => a.p.id === id);
  let reading = false;
  /** A clear line from somebody to a camera, felt for at the head and at the hip. */
  const clear = (a, b) => sight(a, b) && sight(goal.set(a.x, a.y - .55, a.z), want.set(b.x, b.y - .25, b.z)), fit = id => (bad.get(id) ?? -99) < clock - 40;
  /** How near somebody stands to the line from a to b, seen from above. */
  const between = (a, b, o) => { const dx = b.x - a.x, dz = b.z - a.z, u = clamp(((o.x - a.x) * dx + (o.z - a.z) * dz) / (dx * dx + dz * dz || 1), .12); return Math.hypot(a.x + dx * u - o.x, a.z + dz * u - o.z); };
  function find() {
    for (let n = 0; n < 7; n++) {
      const next = nextShot(world, CHANNELS[channel].id, seen, Math.random, fit); if (!next.who) return next; const a = actor(next.who), p = next.who && world.people.find(p => p.id === next.who);
      const free = (h, c) => clear(h, c) && !actors.some(o => o !== a && o.here && !o.p.hidden && between(h, c, o) < .55), spot = p && viewOf({ x: a?.here ? a.x : p.x, y: a?.here ? a.y : undefined, z: a?.here ? a.z : p.z, turn: a?.here ? a.yaw : p.turn }, free); if (spot) return { ...next, spot }; bad.set(next.who, clock);
    }
    return nextShot(world, 'river', seen);
  }
  /** On to the next picture; what was on stays there until the new place is all there. */
  function cut() { [live, held] = [held, live]; shot = find(); seen.unshift(shot.id); seen.length = Math.min(seen.length, 8); age = 0; since = 0; hidden = 0; look = 0; fresh = true; place(0, true); }
  function place(dt, now = false) {
    const u = clamp(age / shot.long); if (shot.from) { from.fromArray(shot.from); at.fromArray(shot.to); at.lerpVectors(from, at, ease(u) * .6 + u * .4); aim.fromArray(shot.look); }
    else {
      const a = actor(shot.who), p = world.people.find(p => p.id === shot.who), s = shot.spot, x = a?.here ? a.x : p.x, z = a?.here ? a.z : p.z, y = a?.here ? a.y : ground(x, z), k = now ? 1 : 1 - Math.exp(-dt * 2.6), turn = (u - .5) * .34, c = Math.cos(turn), d = Math.sin(turn);
      goal.set(x, y + (a?.sits ? .82 : 1.12) * (a?.size ?? 1), z); want.set(x + s.dx * c + s.dz * d, y + s.dy, z + s.dz * c - s.dx * d); want.y = Math.max(want.y, ground(want.x, want.z) + 1.1); if (now) { aim.copy(goal); at.copy(want); } else { aim.lerp(goal, 1 - Math.exp(-dt * 4)); at.lerp(want, k); }
    }
  }
  const font = (size, weight = 500) => `${weight} ${Math.round(size * W / 1280)}px "DM Sans", system-ui, sans-serif`, px = v => v * W / 1280;
  /** The graphics: station and clock above, who or what one sees below. Painted anew only when a word of it changes. */
  function graphics() {
    const h = Math.floor(world.now.hour), m = Math.floor(world.now.minute % 60 / 5) * 5, time = `${h}:${String(m).padStart(2, '0')}`, c = world.climate, sky = `${Math.round(c.temperature)}°  ${skyWord(c)}`, name = CHANNELS[channel].name, key = [time, sky, name, shot.title, shot.line].join('|'); if (key === told) return; told = key;
    const { pen } = card; pen.clearRect(0, 0, W, H); pen.textBaseline = 'alphabetic'; pen.shadowColor = 'rgba(0,0,0,.55)'; pen.shadowBlur = px(10);
    pen.fillStyle = '#e5533f'; pen.beginPath(); pen.arc(px(60), px(79), px(6.5), 0, 7); pen.fill(); pen.fillStyle = '#fff'; pen.font = font(19, 600); pen.fillText('LIVE', px(76), px(86)); const wide = pen.measureText('LIVE').width; pen.font = font(19); pen.globalAlpha = .82; pen.fillText(name, px(92) + wide, px(86)); pen.globalAlpha = 1;
    pen.textAlign = 'right'; pen.font = font(30, 500); pen.fillText(time, W - px(54), px(94)); pen.font = font(17); pen.globalAlpha = .82; pen.fillText(sky, W - px(54), px(121)); pen.globalAlpha = .55; pen.font = font(15, 600); pen.fillText(STATION, W - px(54), H - px(64)); pen.globalAlpha = 1; pen.textAlign = 'left';
    pen.fillStyle = '#efb9c1'; pen.fillRect(px(54), H - px(172), px(4), px(72)); pen.fillStyle = '#fff'; pen.font = font(38, 500); pen.fillText(shot.title, px(74), H - px(137)); pen.font = font(22); pen.globalAlpha = .92; pen.fillText(shot.line, px(74), H - px(104)); pen.globalAlpha = 1; pen.shadowBlur = 0; card.map.needsUpdate = true;
  }
  function say() { const { pen } = strip, text = ticker(world, ++saying); pen.clearRect(0, 0, STRIP, BAND); pen.font = '500 21px "DM Sans", system-ui, sans-serif'; pen.textBaseline = 'middle'; pen.fillStyle = '#f4eee2'; pen.fillText(text, 8, BAND / 2 + 1, STRIP - 16); length = Math.min(STRIP, pen.measureText(text).width + 16); strip.map.needsUpdate = true; saidAt = clock; }

  return {
    picture: picture.texture, colour, W, H, at, aim, get on() { return on; }, get shot() { return shot; }, get channel() { return CHANNELS[channel]; }, get power() { return warm; },
    /** True once after every cut: eyes, shadows and mirrors have to begin afresh. */
    get fresh() { const f = fresh; fresh = false; return f; },
    get target() { return live; },
    start() { on = true; warm = 0; clock = Math.max(clock, .01); saidAt = clock - 6; if (!shot) { cut(); } since = 9; }, stop() { on = false; warm = 0; shot = null; told = ''; seen.length = 0; },
    /** On to another channel; `step` is 1 or -1. */
    turn(step = 1) { channel = (channel + step + CHANNELS.length) % CHANNELS.length; seen.length = 0; cut(); hiss = 1; return CHANNELS[channel]; },
    cut,
    /** Moves the camera of the station. Runs in the valley's time, as whoever it films does. */
    update(dt) {
      if (!on || !shot) return; clock += dt; age += dt; since += dt; warm = Math.min(1, warm + dt / WARM); hiss = Math.max(0, hiss - dt / HISS);
      if (shot.who) { const a = actor(shot.who); if (!a?.here || a.p.hidden || a.p.away) hidden += dt * 2; else if ((look -= dt) < 0) { look = .5; const y = a.y + (a.sits ? .9 : 1.3) * a.size; hidden = sight({ x: a.x, y, z: a.z }, at) ? 0 : hidden + .5; } }
      if (age > shot.long || hidden > 1.6 && age > 1.5) { if (hidden > 1.6) bad.set(shot.who, clock); cut(); return; } place(dt);
    },
    /** The picture on air, laid together from what the lens has seen and what is written over it. */
    compose() {
      if (!shot) return; graphics(); const u = air.uniforms, gone = clock - saidAt; if (gone > 26) say(); const pace = 92, out = (length + 1280) / pace;
      u.live.value = live.texture; u.held.value = held.texture; u.over.value = hiss > 0 ? 1 : ease(clamp((since - SETTLE) / DISSOLVE)); u.title.value = smoothstep(age, 1.1, 1.8) * (1 - smoothstep(age, shot.long - 1.6, shot.long - .8)); u.hiss.value = hiss > 0 ? .25 + .75 * hiss : 0; u.time.value = clock; u.power.value = on ? smoothstep(warm, .35, 1) : 0;
      u.line.value = saying < 0 ? 0 : smoothstep(gone, 0, .7) * (1 - smoothstep(gone, out - .4, out + .3)); u.run.value = gone * pace - 1280; draw(air, picture); words++;
      // What the set throws into the room: one colour, asked for now and then and never waited for.
      if (words % 4 === 1 && !reading) { draw(mean, dot); reading = true; const got = () => { colour.setRGB((answer[0] / 255) ** 2, (answer[1] / 255) ** 2, (answer[2] / 255) ** 2); reading = false; }; if (renderer.readRenderTargetPixelsAsync) renderer.readRenderTargetPixelsAsync(dot, 0, 0, 1, 1, answer).then(got, () => { reading = false; }); else { renderer.readRenderTargetPixels(dot, 0, 0, 1, 1, answer); got(); } }
    },
  };
}
