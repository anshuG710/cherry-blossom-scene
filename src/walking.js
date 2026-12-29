// The visitor on foot: walking, running and jumping wherever input/ says, or along a path to where somebody tapped. Which
// device it came from makes no difference here, and turning the camera meanwhile is none of this file's business.
import * as THREE from 'three';
import { walkHeight, canWalk, clearWalk, walkingPath } from './navigation.js';
import { keyName } from './input/bindings.js';

const WALK = 3.2, RUN = 5.8, LEAP = 3.3, FALL = 9.8;            // metres a second; what a jump starts with, and what ends it
const SOON = .15, STEP = .16;                                  // a jump asked for this shortly before landing still counts; metres felt for at a time

/** The nearest place to stand for somebody who has ended up where nobody can. */
export function backOn(p) {
  if (canWalk(p.x, p.z)) return null; for (let r = .15; r < 2.5; r += .15) for (let a = 0; a < 6.28; a += .39) { const to = { x: p.x + Math.sin(a) * r, z: p.z + Math.cos(a) * r }; if (canWalk(to.x, to.z)) return to; } return null;
}
const TURNS = [.5, .95, 1.35, 1.75];
/** The first way past an obstacle, turning a little more each time and to the left first, as everybody here does. `side` is the side already chosen: 1 left, -1 right. */
export function stepAround(from, move, free, side = 0) {
  for (const turn of side ? [...TURNS.map(a => a * side), ...TURNS.map(a => -a * side)] : TURNS.flatMap(a => [a, -a])) { const c = Math.cos(turn), s = Math.sin(turn), to = { x: from.x + move.x * c + move.z * s, z: from.z + move.z * c - move.x * s, side: Math.sign(turn) }; if (free(to)) return to; } return null;
}

/** `bump(from, to)`: is something or somebody standing there. `onStart()` gets a seated visitor up. */
export function makeWalking({ scene, camera, controls, input, avatar, onStart, onMove, bump = () => false }) {
  let enabled = false, available = false, held = 0, asked = 0, side = 0, path = [], arrive = null, phase = 0, gait = 0, haste = 0, air = 0, rise = 0, wish = 0, moving = false, later = null;
  const status = document.getElementById('walk-status'), forward = new THREE.Vector3(), right = new THREE.Vector3(), move = new THREE.Vector3(), delta = new THREE.Vector3(), ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
  const marker = new THREE.Mesh(new THREE.RingGeometry(.25, .36, 24), new THREE.MeshBasicMaterial({ color: '#ffe5a6', side: THREE.DoubleSide, depthWrite: false })); marker.rotation.x = -Math.PI / 2; marker.visible = false; scene.add(marker);
  const surfaces = []; scene.traverse(o => { if (o.userData.walkSurface) surfaces.push(o); });
  /** No longer on the way to anywhere. */
  function forget() { path = []; arrive = later = null; held = asked = side = 0; marker.visible = false; }
  /** The next corner of the path. True once there is none left; whoever waited for that has then been told. */
  function onward() { path.shift(); if (path.length) return false; const callback = arrive, then = later; forget(); later = then; callback?.(); return true; }

  function words() {
    const { settings, device } = input, key = action => keyName(settings.keys(action)[0]);
    if (device === 'gamepad') return 'Left stick to walk · right stick to look · A to jump · RB to run';
    if (device === 'touch') return 'Joystick to walk, push it further to run · drag to look · tap the ground to go there';
    const look = settings.look === 'drag' ? 'drag to look' : settings.look === 'free' ? 'click the scene to look around freely, Esc to stop' : 'move the pointer to look · W twice to walk on without holding it';
    return `${['forward', 'left', 'back', 'right'].map(key).join('')} or arrows to walk · ${key('run')} to run · ${key('jump')} to jump · ${look}`;
  }

  // A tap on clear ground goes there. Whoever steers by hand at that moment has already said where to.
  input.when('tap', ({ x, y }) => {
    if (!enabled || input.move.far) return false; mouse.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(mouse, camera); const hit = ray.intersectObjects(surfaces, false)[0]; if (!hit) return false;
    forget(); path = walkingPath(avatar.root.position, { x: hit.point.x, z: hit.point.z }); marker.visible = path.length > 0; if (marker.visible) marker.position.set(hit.point.x, walkHeight(hit.point.x, hit.point.z) + .08, hit.point.z);
    status.textContent = path.length ? 'Walking to your destination.' : 'Choose clear ground or the bridge.'; return true;
  });
  input.settings.onChange(() => { if (enabled) status.textContent = words(); });
  input.when('jump', down => { if (!down || !enabled) return false; wish = SOON; return true; });

  /** How much of their usual pace somebody keeps on a slope: about half of it on the stairs up to the bell. */
  const steep = (p, d) => 1 / (1 + 1.6 * Math.max(0, Math.abs(walkHeight(p.x + d.x * .4, p.z + d.z * .4) - walkHeight(p.x - d.x * .4, p.z - d.z * .4)) / .8 - .4));
  /** One small step of the way. Says whether anybody got anywhere. */
  function stride(dt) {
    const p = avatar.root.position, steered = input.move.far > 0; let far = steered ? input.move.far : 1; move.set(0, 0, 0);
    if (steered) { forget(); move.addScaledVector(forward, input.move.y).addScaledVector(right, input.move.x); }
    else { while (path.length) { move.set(path[0].x - p.x, 0, path[0].z - p.z); if (move.length() >= .12) break; move.set(0, 0, 0); if (onward()) return false; } if (!path.length) return false; }
    haste += (Number(input.run) - haste) * (1 - Math.exp(-dt * 9)); const left = move.length(); move.normalize(); const reach = dt * THREE.MathUtils.lerp(WALK, RUN, haste) * far * steep(p, move), distance = steered ? reach : Math.min(left, reach); move.multiplyScalar(distance);
    let next = { x: p.x + move.x, z: p.z + move.z }, on; const free = to => clearWalk(p, to) && !bump(p, to); on = free(next);
    const astray = on ? null : backOn(p);
    if (astray) { const k = Math.min(1, distance / Math.hypot(astray.x - p.x, astray.z - p.z)); next = { x: p.x + (astray.x - p.x) * k, z: p.z + (astray.z - p.z) * k }; }
    else if (on) { held = asked = Math.max(0, held - dt * .5); if (!held) side = 0; }
    else if (!steered) {
      // On the way somewhere and somebody is standing there: step around them, wait a moment, or look for another way.
      // Whichever side they began with they keep to, or a post in the way would have them step left and right for ever.
      held += dt; if (path.length > 1 && Math.hypot(path[0].x - p.x, path[0].z - p.z) < .7) path.shift(); const to = stepAround(p, move, free, side); if (to) { next = to; on = true; side = to.side; } else if (held - asked > .9) { asked = held; const way = walkingPath(p, path.at(-1)); if (way.length) path = way; }
      if (held > 7) { forget(); status.textContent = 'There is no getting past just now. Try again in a moment.'; return false; } if (!on) return false;
    } else {
      // Steered into a wall, a table or a neighbour: slide along if there is room to either side of straight on.
      for (const to of [{ x: next.x, z: p.z }, { x: p.x, z: next.z }]) if (Math.hypot(to.x - p.x, to.z - p.z) > distance * .3 && free(to)) { next = to; on = true; break; }
      if (!on) { status.textContent = 'Something is in the way here. The bridge crosses the river.'; return false; }
    }
    // The camera keeps its place beside the visitor. It follows the ground, not the jump.
    delta.copy(p); p.set(next.x, walkHeight(next.x, next.z), next.z); delta.subVectors(p, delta); camera.position.add(delta); controls.target.add(delta);
    const angle = Math.atan2(delta.x, delta.z), root = avatar.root.rotation; root.y += Math.atan2(Math.sin(angle - root.y), Math.cos(angle - root.y)) * (1 - Math.exp(-dt * 13));
    if (!air) phase += dt * THREE.MathUtils.lerp(.55 + .45 * (steered ? far : 1), 1.3, haste); return true;
  }
  function hop(dt) {
    wish -= dt; if (!air && wish > 0) { wish = 0; rise = LEAP; air = 1e-6; } if (!air) return;
    air += rise * dt - FALL * dt * dt / 2; rise -= FALL * dt; if (air <= 0) { air = rise = 0; avatar.onStep?.(); }
  }

  return {
    /** Walk there by oneself, and call `onArrival` once there. Anybody who touches the walking keys on the way changes their mind. */
    goTo(destination, onArrival) { forget(); if (!destination) return false; input.hush(); path = walkingPath(avatar.root.position, destination); arrive = path.length ? onArrival : null; return path.length > 0; },
    /** Something has to be done first, over there: go and begin with it. Where they were going is not forgotten, and whoever waits for them there still does; `resume()` goes on, `drop()` does not. */
    detour(place, onArrival) { const p = avatar.root.position, was = later ?? (path.length ? { to: path.at(-1), arrive } : null); forget(); input.hush(); if (Math.hypot(place.x - p.x, place.z - p.z) < .2) { later = was; onArrival(); return true; } path = walkingPath(p, place); if (!path.length) return false; arrive = onArrival; later = was; return true; },
    resume() { const was = later; later = null; return !!was && this.goTo(was.to, was.arrive); }, drop() { later = null; },
    get enabled() { return enabled; }, get pending() { return !!arrive || !!later; }, get moving() { return moving; },
    /** Metres above the ground, in the middle of a jump. */
    get air() { return air; },
    setAvailable(on) { available = input.available = on; document.getElementById('walk-pad').hidden = !on; if (!on) forget(); },
    set(on) {
      enabled = on; forget(); moving = false; gait = haste = rise = wish = 0; if (air) { const p = avatar.root.position; p.y = walkHeight(p.x, p.z); air = 0; } input.onFoot = on; if (!on) input.hush(); document.body.classList.toggle('walking', on);
      const label = on ? 'Stop walking' : 'Walk around', toggle = document.getElementById('walk-toggle'), open = document.getElementById('walk-open'); toggle.textContent = open.title = label; for (const button of [toggle, open]) button.setAttribute('aria-pressed', String(on));
      controls.maxDistance = on ? 18 : 85; status.textContent = on ? words() : ''; if (!on) return;
      // Start behind the avatar, so forward on the joystick or W walks the way it faces.
      const facing = avatar.root.rotation.y; controls.settle(); controls.target.copy(avatar.root.position).add(new THREE.Vector3(0, 1.1, 0)); camera.position.copy(controls.target).add(new THREE.Vector3(-Math.sin(facing) * 5.6, 2.0, -Math.cos(facing) * 5.6)); controls.update();
    },
    update(dt) {
      // While seated, the joystick or a walking key gets the visitor up and going.
      if (!enabled && available && input.move.far) onStart?.(); if (!enabled) { moving = false; return; }
      camera.getWorldDirection(forward); forward.y = 0; forward.normalize(); right.crossVectors(forward, camera.up).normalize(); const p = avatar.root.position; p.y -= air; moving = false;
      // A slow frame is walked in as many small steps as it takes: nobody goes through a wall or arrives late because of it.
      for (let left = dt; left > 1e-6 && enabled;) { const part = Math.min(left, STEP / (input.run ? RUN : WALK)); left -= part; moving = stride(part) || moving; if (enabled) hop(part); }
      if (!enabled) return; p.y += air; if (moving) onMove(dt);
      const far = moving ? input.move.far || 1 : 0; gait += (far - gait) * (1 - Math.exp(-dt * 14)); if (!moving && gait < .02) gait = haste = 0; avatar.walk(phase, gait, haste, air);
    },
  };
}
