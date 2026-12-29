// Home. The visitor walks back to the old inn, sits down on the sofa and switches on the television, and on it is the village: the
// one outside, just now, with everybody in it. While they watch, the valley's own camera belongs to the station and draws into the
// set; the room is a picture of its own around it. The window, the lamps and the clock follow the time of day out there.
import * as THREE from 'three';
import { walkHeight } from './navigation.js';
import { shared } from './shared.js';
import { makeLivingRoom, HOME, ROOM, SEAT, TV } from './living-room.js';
import { makeTelevision } from './television.js';
import { CHANNELS } from './broadcast.js';
import { clamp } from './village/random.js';

const { lerp, smoothstep, degToRad } = THREE.MathUtils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ease = u => u * u * u * (u * (u * 6 - 15) + 10);
/** The one place before the door where somebody can stand, and which way they look when they come out. */
export const DOOR = { x: -13.81, z: -14.48, yaw: .3 };
const NEAR = 2.4, ASIDE = V(1.28, 1.60, 2.72), RISE = .16;       // metres from the door for the offer to go in; where the eye is, behind the sofa; and where one stands before sitting down

/** `film(target, still)` draws the valley into a picture; `fit()` sizes it for the window or for the set; `daylight()` is what comes in at the window. */
export function makeHome({ renderer, scene, camera, controls, input, pad, avatar, walking, world, crowd, lite, sight, film, fit, cut, daylight, appear, begin, before, after, sound, calm = () => false, veil = document.getElementById('veil') }) {
  const view = new THREE.PerspectiveCamera(34, 1, .05, 30), set = makeTelevision(renderer, { world, actors: crowd.actors, sight, wide: lite ? 960 : 1280, samples: 4 }), room = makeLivingRoom(renderer, set.picture), button = document.getElementById('home-toggle'), ray = new THREE.Raycaster(), spot = new THREE.Vector2();
  let phase = '', going = false, turn = 0, t = 0, k = 0, yaw = 0, pitch = 0, wishYaw = 0, wishPitch = 0, close = 0, wishClose = 0, wish = null, lamp = 0, frames = 0, held = 0, idle = 14, bright = 1, was = null, laid = false, filled = false; const eye = V(), aim = V(), far = V(), near = V(), dir = V(), size = new THREE.Vector2(), quiet = {};
  const pause = ms => new Promise(done => setTimeout(done, ms)), root = avatar.root;
  const owner = { press(down) { if (down && phase === 'on') next(1); }, holds: () => false, other: () => leave() };
  function words() { button.textContent = phase ? 'Go out' : going ? 'Be there now' : 'Go home'; button.setAttribute('aria-pressed', String(!!phase)); if (phase) { pad.label(phase === 'on' ? 'Next channel' : '…'); pad.offer('Go out'); } }
  function next(step) { const c = set.turn(step); sound('click', .8); pad.say(`${CHANNELS.indexOf(c) + 1} · ${c.name}`); }

  /** Home on foot, if there is a way; asked a second time, at once. */
  function go() {
    if (phase) return leave(); if (going) { walking.goTo(null); return enter(); } appear(); begin(); const p = root.position; if (Math.hypot(p.x - DOOR.x, p.z - DOOR.z) < .4) return enter();
    if (walking.goTo(DOOR, enter)) { going = true; pad.say('Walking home. Press once more to be there at once.'); words(); } else enter();
  }
  async function enter() {
    if (phase) return; going = false; phase = 'in'; const mine = ++turn; before(); words(); veil.classList.add('drawn'); await pause(calm() ? 60 : 460); if (mine !== turn) return veil.classList.remove('drawn');
    try {
      room.prepare(1e9); was = { p: camera.position.clone(), t: controls.target.clone(), fov: camera.fov, near: camera.near }; walking.set(false); walking.setAvailable(false); controls.enabled = false; input.available = true; document.body.classList.add('at-home');
      room.root.add(root); root.position.set(SEAT.x, 0, RISE); root.rotation.set(0, SEAT.yaw, 0); avatar.attend(null); avatar.lounge(0, { high: SEAT.high }); t = k = 0; yaw = pitch = wishYaw = wishPitch = 0; close = wishClose = 0; phase = 'sit'; laid = false; wish = null; lamp = daylight().lamp; pad.claim(owner); words();
      set.start(); fit(); look(0); if (renderer.extensions.has('KHR_parallel_shader_compile')) await Promise.race([dressed(() => renderer.compileAsync(room.scene, view)), pause(2500)]); if (mine === turn) pad.say(input.device === 'touch' ? 'It is the village, live. Tap the screen for another channel, pinch to come closer.' : 'It is the village, live. Space for another channel, scroll to come closer, Esc to go out.');
    } finally { veil.classList.remove('drawn'); }
  }
  async function leave() { if (!phase || phase === 'out') return; if (phase === 'in') return quit(); phase = 'out'; words(); const mine = ++turn; sound('click', .6); veil.classList.add('drawn'); await pause(calm() ? 60 : 460); try { if (mine === turn) done(true); } finally { veil.classList.remove('drawn'); } }
  function done(back) {
    const inside = laid || root.parent === room.root; phase = ''; going = false; if (!inside) { words(); return; } laid = false; set.stop(); pad.leave(owner); document.body.classList.remove('at-home', 'at-set'); filled = false; scene.add(root); root.position.set(DOOR.x, walkHeight(DOOR.x, DOOR.z), DOOR.z); root.rotation.set(0, outward(), 0); avatar.walk(0, false);
    camera.fov = was.fov; camera.near = was.near; camera.position.copy(was.p); controls.target.copy(was.t); controls.enabled = true; controls.settle(); fit(); words(); after(back);
  }
  /** Which way one looks on stepping out: the walking eye comes to stand behind, so as straight ahead as leaves it on this side of the wall. */
  function outward() {
    const p = root.position, clear = turned => { const s = Math.sin(DOOR.yaw + turned), c = Math.cos(DOOR.yaw + turned); return [-.6, 0, .6].every(aside => sight({ x: p.x, y: p.y + 1.1, z: p.z }, { x: p.x - s * 6.2 + c * aside, y: p.y + 3.1, z: p.z - c * 6.2 - s * aside })); };
    return DOOR.yaw + ([0, .4, -.4, .8, -.8, 1.2, -1.2, 1.6, -1.6, 2, -2, 2.4, -2.4].find(clear) ?? 1.6);
  }
  /** At once and without a word: something else has begun. */
  function quit() { if (going) { going = false; words(); } if (!phase) return; turn++; done(false); }

  /** The room's own eye: behind the sofa, and nearer and nearer until there is only the picture. */
  function look(dt) {
    const wide = innerWidth / innerHeight, tall = smoothstep(.95 - wide, 0, .45), f = 1 - Math.exp(-dt * 7), g = 1 - Math.exp(-dt * 5); yaw += (wishYaw - yaw) * f; pitch += (wishPitch - pitch) * f; close += (wishClose - close) * g; const u = ease(close), fov = lerp(lerp(36, 56, tall), 34, u);
    if (view.aspect !== wide || Math.abs(view.fov - fov) > .01) { view.aspect = wide; view.fov = fov; view.updateProjectionMatrix(); }
    const h = Math.tan(degToRad(34) / 2), d = Math.max(TV.h / 2 / h, TV.w / 2 / (h * wide)) * 1.05; near.set(TV.x, TV.y, Math.min(ROOM.back - .25, TV.z + d)); far.copy(ASIDE); if (tall) far.lerp(dir.set(.72, 1.62, 2.86), tall); eye.lerpVectors(far, near, u); eye.y += Math.sin(u * Math.PI) * .10; aim.set(lerp(-.12, -.10, tall), lerp(1.02, .98, tall), -.9).lerp(dir.set(TV.x, TV.y, TV.z), u);
    // Turning the head: a full look round the room from the sofa's back, hardly any with the nose at the screen.
    dir.subVectors(aim, eye); const a = Math.atan2(-dir.x, -dir.z) + yaw * (1 - u * .85), b = clamp(Math.atan2(dir.y, Math.hypot(dir.x, dir.z)) + pitch * (1 - u * .85), -1.1, 1); view.rotation.set(b, a, 0, 'YXZ'); if (!calm()) { eye.x += Math.sin(t * .37) * .010 * (1 - u); eye.y += Math.sin(t * .53) * .006 * (1 - u); } view.position.set(HOME.x + eye.x, HOME.y + eye.y, HOME.z + eye.z); if (phase && u > .6 !== filled) { filled = u > .6; document.body.classList.toggle('at-set', filled); }
  }
  /** What the valley's weather does to a surface has no business in here: the figure on the sofa is drawn without it. */
  function dressed(work) {
    const u = shared, w = ['uFogReach', 'uSeason', 'uFire', 'uSight'], tone = renderer.toneMapping, shine = renderer.toneMappingExposure; for (const n of w) { quiet[n] = u[n].value.w; u[n].value.w = 0; } const [air, a, b, lamps, wet, z] = [u.uAir.value.x, u.uAir.value.y, u.uAir.value.w, u.uLamps.value, u.uWet.value, u.uFrame.value.z], fx = u.uFrame.value.x, fy = u.uFrame.value.y;
    u.uAir.value.x = u.uAir.value.y = u.uAir.value.w = 0; u.uLamps.value = u.uWet.value = 0; renderer.getDrawingBufferSize(size); u.uFrame.value.x = 1 / size.x; u.uFrame.value.y = 1 / size.y; u.uFrame.value.z = lerp(.34, .04, close); renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = bright;
    try { return work(); } finally { for (const n of w) u[n].value.w = quiet[n]; u.uAir.value.x = air; u.uAir.value.y = a; u.uAir.value.w = b; u.uLamps.value = lamps; u.uWet.value = wet; u.uFrame.value.x = fx; u.uFrame.value.y = fy; u.uFrame.value.z = z; renderer.toneMapping = tone; renderer.toneMappingExposure = shine; }
  }

  button.addEventListener('click', go); document.getElementById('home-look').addEventListener('click', () => { if (!phase) { appear(); begin(); enter(); } });
  input.when('cancel', () => { if (!phase) return false; leave(); return true; }, 12); input.when('photo', () => !!phase, 12); input.when('zoom', ({ step }) => { if (!phase) return false; wishClose = clamp(wishClose + step * .55); return true; }, 12); input.when('pinch', ({ grow }) => { if (!phase) return false; wishClose = clamp(wishClose + Math.log(grow) * .9); return true; }, 12);
  input.when('tap', ({ x, y, ms = 0 }) => {
    if (!phase) return false; if (ms > 600 || phase !== 'on') return true; ray.setFromCamera(spot.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), view); const hit = ray.intersectObjects(room.meshes, false)[0]; if (!hit) return true;
    if (hit.object.name === 'screen') next(1); else if (hit.object.name === 'lamp') { wish = lamp > .5 ? 0 : 1; sound('click', .6); } return true;
  }, 12);

  const api = {
    go, enter, leave, quit, set, room, view, get on() { return !!phase; }, get inside() { return laid; }, get going() { return going; }, get close() { return close; },
    /** For the pictures and the checks: how near the eye is, where it looks, and on which channel. */
    pose(c = 0, y = 0, p = 0) { close = wishClose = c; yaw = wishYaw = y; pitch = wishPitch = p; },
    watch(id) { const n = CHANNELS.findIndex(c => c.id === id); if (!phase || n < 0) return; while (set.channel.id !== id) set.turn(1); set.cut(); },
    here(p) { const d = Math.hypot(p.x - DOOR.x, p.z - DOOR.z); return !phase && d < NEAR ? { far: d, words: 'Go in and watch TV', act: enter } : null; },
    update(dt, real) {
      if (going) { if (!walking.pending && !phase) { going = false; words(); } } if (going || phase === 'in') room.prepare(lite ? 5 : 8); if (!phase || root.parent !== room.root) return; laid = true; t += real;
      // Down on the sofa, and then the remote control.
      if (phase === 'sit') { if (t > .5) k = Math.min(1, k + real / 1.25); if (k === 1) { phase = 'on'; words(); } } const s = smoothstep(k, .05, .85); root.position.set(SEAT.x, 0, lerp(RISE, SEAT.z, s)); avatar.live(real); avatar.lounge(k, { high: SEAT.high });
      if (phase === 'on' && (idle -= real) < 0) { idle = 18 + Math.random() * 30; avatar.act(['nod', 'laugh', 'nod', 'cheer'][Math.floor(Math.random() * (world.festival ? 4 : 3))], 1.7); }
      wishYaw = clamp(wishYaw + input.look.yaw, -2.2, 2.2); wishPitch = clamp(wishPitch - input.look.pitch, -.8, .8);
      // The walking keys: nearer and further off, and one channel after the other.
      const { x, y } = input.move; if (Math.abs(y) > .3) wishClose = clamp(wishClose + y * real * .8); const side = Math.abs(x) > .6 ? Math.sign(x) : 0; if (side && side !== held && phase === 'on') next(side); held = side;
      set.update(t < 1.1 ? 0 : dt); if (set.shot) { if (set.fresh) cut(); camera.position.copy(set.at); controls.target.copy(set.aim); camera.lookAt(controls.target); if (Math.abs(camera.fov - set.shot.fov) > .01) { camera.fov = set.shot.fov; camera.updateProjectionMatrix(); } } look(real);
      const day = daylight(); lamp += ((wish ?? day.lamp) - lamp) * (1 - Math.exp(-real * 5)); if (wish !== null && Math.abs(wish - day.lamp) < .05) wish = null;
      room.update(real, { ...day, lamp, seen: set.colour, on: set.power, eye: view.position }); const l = room.look.sky.value, lit = .30 * (l.r + l.g + l.b) / 3 + .055 * lamp + .02, want = clamp(1.66 * lit ** -.177, .8, 3); bright += (want - bright) * (t < .4 ? 1 : 1 - Math.exp(-real * 1.4));
    },
    /** Every other picture is one of the valley, for the set; the room around it is drawn every time. */
    draw(still = false) { if (still || frames++ % 2 === 0) { film(set.target, still); set.compose(); } dressed(() => { renderer.setRenderTarget(null); renderer.render(room.scene, view); }); },
  };
  words(); return api;
}
