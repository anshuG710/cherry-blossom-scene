// Into the river. The visitor looks out of their own eyes: a leap from the bank or a slow slide in from wherever the camera is, then
// they swim wherever they look, over the stones, between the water plants, beside the fish. The current takes them along a little.
// Up for air the eye floats just above the water. Out again, everything stands where it stood before.
import * as THREE from 'three';
import { riverX, riverWidth, waterAt, flood, FLOOD } from './landscape.js';
import { bedAt } from './riverbed.js';

const { clamp, lerp } = THREE.MathUtils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ease = u => u * u * u * (u * (u * 6 - 15) + 10);
/** How far up and down the river one may swim. */
export const SWIM = { from: -42, to: 62 };
const LOW = .17, HIGH = .10, LEAST = LOW + HIGH + .05, FLOAT = .26, PACE = 1.05, FAST = 2.0;   // metres over the bed and under the surface; the shallowest one can swim in; the eye out of the water; metres a second

/** The nearest place with enough water for somebody who has got to `p`. Moves `p` there and says whether it had to. */
export function keepIn(p, out = false) {
  let moved = false; const z = clamp(p.z, SWIM.from, SWIM.to); if (z !== p.z) { p.z = z; moved = true; }
  const c = riverX(p.z), side = Math.sign(p.x - c) || 1; let off = Math.min(Math.abs(p.x - c), riverWidth(p.z)); if (off !== Math.abs(p.x - c)) moved = true; while (off > .05 && waterAt(p.z) - bedAt(c + side * off, p.z) < LEAST) { off -= .04; moved = true; } p.x = c + side * off;
  const top = waterAt(p.z), low = bedAt(p.x, p.z) + LOW; p.y = out ? top + FLOAT : clamp(p.y, low, top - HIGH); return moved;
}

/** `ray(from, along, far)` says how far off something solid stands; `hide(on)` takes the visitor's own figure out of the picture. */
export function makeDive({ camera, controls, input, river, under, pad, sound, stones = [], ray = () => null, calm = () => false, before = () => {}, after = () => {} }) {
  let phase = '', t = 0, long = 1, yaw = 0, pitch = 0, wishYaw = 0, wishPitch = 0, up = false, air = false, breath = 3, seconds = 0, wet = false, bob = 0; const at = V(), speed = V(), want = V(), from = V(), look = V(), top = V(), goal = V(), dir = V(), side = V(), home = { p: V(), t: V() }, trial = V();
  const aim = (y, p, into) => into.set(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p));
  function plunge(hard = 1) { const p = camera.position; river.stir(p.x, p.z, hard); sound('splash', .5 + .5 * hard); if (under) under.breathe(p.x + dir.x * .5, waterAt(p.z) - .12, p.z + dir.z * .5, Math.round(46 * hard), .55); }
  function words() { pad.label(air ? 'Go under' : 'Up for air'); pad.offer('Get out'); }
  const owner = { press(down) { if (phase !== 'swim') return; if (down) { air = !air; words(); if (!air) { speed.y = -1.1; } } }, holds: () => false, other: () => api.leave() };

  /** `place` is where to go in; without one it is the water nearest to what the camera looks at. */
  function enter(place = null) {
    if (phase) return; before(); home.p.copy(camera.position); home.t.copy(controls.target); const near = place ?? controls.target; at.set(near.x, 0, clamp(near.z, -30, 40)); const c = riverX(at.z), w = riverWidth(at.z); at.x = clamp(at.x, c - w * .52, c + w * .52); at.y = waterAt(at.z) - .52; keepIn(at);
    // Facing the longer way, a little towards the middle.
    camera.getWorldDirection(dir); const south = Math.abs(dir.z) > .25 ? Math.sign(dir.z) : at.z > 6 ? -1 : 1; yaw = wishYaw = Math.atan2(riverX(at.z + south * 7) - at.x, south * 7); pitch = wishPitch = -.10; from.copy(camera.position); look.copy(controls.target); top.set(at.x, Math.max(from.y, waterAt(at.z) + 1.1), at.z).lerp(from, .22); top.y = Math.max(from.y, waterAt(at.z) + 1.2);
    phase = 'in'; t = calm() ? 1 : 0; long = clamp(1.3 + from.distanceTo(at) / 14, 1.5, 3.4); air = up = false; speed.set(0, 0, 0); controls.enabled = false; input.onFoot = true; input.available = true; seconds = 0; pad.claim(owner); words(); document.body.classList.add('diving'); document.getElementById('walk-pad').hidden = false;
  }
  function done(back) {
    if (!phase) return; phase = ''; pad.leave(owner); document.body.classList.remove('diving'); controls.enabled = true; input.onFoot = false; controls.settle(); if (back) { camera.position.copy(home.p); controls.target.copy(home.t); camera.lookAt(controls.target); } after(back);
  }
  function swim(dt) {
    const { yaw: turn, pitch: tip } = input.look, k = 1 - Math.exp(-dt * 9); wishYaw += turn; wishPitch = clamp(wishPitch - tip, -1.25, 1.35); yaw += (wishYaw - yaw) * k; pitch += (wishPitch - pitch) * k; aim(yaw, pitch, dir); side.set(-Math.cos(yaw), 0, Math.sin(yaw));
    const { x, y } = input.move, pace = input.run ? FAST : PACE; want.copy(dir).multiplyScalar(y * pace).addScaledVector(side, x * pace * .8); if (air) want.y = 0; want.z += (.05 + .30 * flood.rise / FLOOD) * (air ? 1.4 : 1); speed.lerp(want, 1 - Math.exp(-dt * 2.6));
    trial.copy(at).addScaledVector(speed, dt);
    // Stones and posts are swum round, not through.
    for (const s of stones) { const dx = trial.x - s.x, dz = trial.z - s.z, far = Math.hypot(dx, dz), r = s.r * 1.25 + .16; if (far < r && far > 1e-4) { trial.x = s.x + dx / far * r; trial.z = s.z + dz / far * r; } }
    side.subVectors(trial, at); const step = side.length(); if (step > 1e-5) { side.divideScalar(step); const hit = ray(at, side, step + .24); if (hit !== null) { trial.copy(at); speed.multiplyScalar(.2); } }
    at.copy(trial); const level = waterAt(at.z);
    if (air) { bob += dt; const y0 = at.y; keepIn(at, true); at.y = y0 + (level + FLOAT + Math.sin(bob * 1.7) * .022 + Math.sin(bob * 1.1) * .014 - y0) * (1 - Math.exp(-dt * 4.2)); }
    else { const y0 = at.y, over = y0 > level - HIGH; keepIn(at); if (over) at.y = y0 + (level - .42 - y0) * (1 - Math.exp(-dt * 3.6)); }
    camera.position.copy(at); controls.target.copy(at).addScaledVector(dir, 2.4); camera.lookAt(controls.target);
    // A breath let go now and then, and more of it with every hard stroke.
    seconds += dt; if (!air && (breath -= dt * (input.run ? 1.7 : 1)) < 0) { breath = 3.4 + Math.random() * 3; under?.breathe(at.x + dir.x * .32, at.y - .16, at.z + dir.z * .32, 9, .07); sound('bubbles', .6); }
  }
  input.when('cancel', () => { if (!phase) return false; api.leave(); return true; }, 12);
  const api = {
    enter, get on() { return !!phase; }, get swimming() { return phase === 'swim'; }, get air() { return air; }, at,
    /** Out of the water, the way they came. */
    leave() { if (!phase || phase === 'out') return; phase = 'out'; from.copy(camera.position); look.copy(controls.target); t = calm() ? 1 : 0; long = clamp(1.2 + from.distanceTo(home.p) / 14, 1.4, 3.2); },
    /** At once: something else has begun. */
    quit() { done(false); },
    update(dt) {
      if (!phase) return; const now = camera.position.y < waterAt(camera.position.z);
      if (phase === 'swim') swim(dt); else {
        t = Math.min(1, t + dt / long); const u = phase === 'in' ? ease(t) : ease(t);
        if (phase === 'in') { goal.lerpVectors(from, top, u); want.lerpVectors(top, at, u); camera.position.lerpVectors(goal, want, u); aim(yaw, pitch, dir); goal.copy(at).addScaledVector(dir, 2.4); controls.target.lerpVectors(look, goal, ease(clamp(t * 1.25, 0, 1))); if (t === 1) { phase = 'swim'; at.copy(camera.position); } }
        else { top.lerpVectors(from, home.p, .3); top.y = Math.max(home.p.y, waterAt(from.z) + 1.2); goal.lerpVectors(from, top, u); want.lerpVectors(top, home.p, u); camera.position.lerpVectors(goal, want, u); controls.target.lerpVectors(look, home.t, u); }
        camera.lookAt(controls.target); if (t === 1 && phase === 'out') { done(true); return; }
      }
      const after2 = camera.position.y < waterAt(camera.position.z); if (after2 !== now && phase) plunge(phase === 'in' ? 1 : .45);
    },
  };
  return api;
}
