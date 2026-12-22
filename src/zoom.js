// Zoom that goes where you point. Pinch or scroll on a flower, a lantern or a deer and the camera travels to it, slowing
// down as it arrives, close enough to count petals. Zooming out drifts back to the view you came from.
import * as THREE from 'three';

/** `home()` {target, far} is the view to return to; `pick(ray)` {point, near} what lies under the fingers. */
export function makeZoom({ camera, controls, canvas, home, pick, ready }) {
  const V = () => new THREE.Vector3(), point = V(), offset = V(), forward = V(), pull = V(), want = V(), swing = new THREE.Quaternion(), still = new THREE.Quaternion(), mouse = new THREE.Vector2(), ray = new THREE.Raycaster(), fingers = new Map();
  let pending = 0, near = 1, aimed = false, aimedAt = -1e9, spread = 0, wheelAt = -1e9, wheelX = 0, wheelY = 0;
  controls.enableZoom = false; controls.minDistance = .1;      // this file moves the camera nearer; the controls only turn it

  function aim(x, y) {
    controls.dispatchEvent({ type: 'start' }); pending = 0; mouse.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); camera.updateMatrixWorld(); ray.setFromCamera(mouse, camera);
    // Several pinches in a row are one journey: stay with the flower already chosen unless the fingers clearly mean another.
    const now = performance.now(), going = near < .5 && now - aimedAt < 6000, distance = offset.copy(point).sub(camera.position).length(), aside = offset.angleTo(ray.ray.direction);
    if (going && distance < 2.5 && aside < .35) { aimedAt = now; return; }
    const hit = pick(ray); if (going && distance < 30 && aside < .5 && !(hit?.near < .5)) { aimedAt = now; return; }
    if (hit) { point.copy(hit.point); near = hit.near; aimedAt = now; }
    else { const view = home(); point.copy(ray.ray.direction).multiplyScalar(camera.position.distanceTo(view.target)).add(ray.ray.origin); near = view.far * .6; }   // open sky: only a little nearer
    want.set(mouse.x * .3, mouse.y * .3, .5).unproject(camera).sub(camera.position).normalize().applyQuaternion(still.copy(camera.quaternion).invert()); aimed = false;
  }
  /** Turn around what is being looked at from now on: slide the pivot along the line of sight, which moves nothing on screen. */
  function hold() { if (aimed) return; aimed = true; camera.getWorldDirection(forward); controls.target.copy(camera.position).addScaledVector(forward, Math.max(near * .8, offset.copy(point).sub(camera.position).dot(forward))); }

  canvas.addEventListener('wheel', event => {
    event.preventDefault(); if (!ready()) return;
    const now = performance.now(), step = event.deltaY * (event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? 400 : 1) * (event.ctrlKey ? 5 : 1);
    if (now - wheelAt > 280 || Math.hypot(event.clientX - wheelX, event.clientY - wheelY) > 24) { aim(event.clientX, event.clientY); wheelX = event.clientX; wheelY = event.clientY; }
    wheelAt = now; pending += THREE.MathUtils.clamp(-step * .0024, -.7, .7);
  }, { passive: false });
  const gap = () => { const [a, b] = [...fingers.values()]; return Math.max(12, Math.hypot(a.x - b.x, a.y - b.y)); };
  canvas.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch') return; fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (fingers.size === 2 && ready()) { const [a, b] = [...fingers.values()]; controls.enableRotate = false; aim((a.x + b.x) / 2, (a.y + b.y) / 2); spread = gap(); }
  }, true);
  canvas.addEventListener('pointermove', event => {
    const finger = fingers.get(event.pointerId); if (!finger) return; finger.x = event.clientX; finger.y = event.clientY;
    if (fingers.size !== 2 || !spread) return; const now = gap(); if (ready()) pending += Math.log(now / spread) * 1.4; spread = now;
  }, true);
  const lift = event => { if (!fingers.delete(event.pointerId)) return; if (fingers.size < 2) { spread = 0; controls.enableRotate = true; } };
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(name, lift, true);

  const zoom = {
    /** 0 far away … 1 within arm's reach. */
    get closeness() { return 1 - THREE.MathUtils.smoothstep(camera.position.distanceTo(controls.target), 2, 9); },
    get point() { return point; },
    stop() { pending = 0; },
    update(dt) {
      if (!ready()) { pending = 0; return; }
      if (Math.abs(pending) < 1e-4) return;
      const step = pending * (1 - Math.exp(-dt * 11)); pending -= step;
      if (step > 0) {
        hold(); const distance = camera.position.distanceTo(point); if (distance <= near) { pending = 0; return; }
        const s = Math.max(Math.exp(-step), near / distance); camera.position.sub(point).multiplyScalar(s).add(point); controls.target.sub(point).multiplyScalar(s).add(point);
        // Let the thing being approached drift in toward the middle of the picture on the last few steps.
        offset.copy(point).sub(camera.position).normalize(); pull.copy(want).applyQuaternion(camera.quaternion); swing.setFromUnitVectors(pull, offset); still.identity().slerp(swing, Math.min(1, (1 - s) * 1.4) * THREE.MathUtils.smoothstep(-distance, -5, -1.5));
        controls.target.sub(camera.position).applyQuaternion(still).add(camera.position); return;
      }
      aimed = false; const view = home(), was = Math.max(.05, camera.position.distanceTo(controls.target)), most = was < view.far ? view.far : Math.max(was, controls.maxDistance), now = Math.min(most, was * Math.exp(-step));
      if (now <= was) { if (was >= controls.maxDistance) pending = 0; else if (most === view.far) camera.position.sub(controls.target).multiplyScalar(1.001).add(controls.target); return; }
      camera.position.sub(controls.target).multiplyScalar(now / was).add(controls.target);
      // Slide home in step with the growing distance, so leaving a flower never jerks sideways.
      pull.copy(view.target).sub(controls.target).multiplyScalar(was < view.far ? Math.min(1, (now - was) / (view.far - was)) : Math.min(1, -step * 2)); camera.position.add(pull); controls.target.add(pull);
    },
    /** Someone walks on while the camera is off admiring a flower: bring it back behind them. */
    follow(dt) {
      const view = home(), away = controls.target.distanceTo(view.target), distance = camera.position.distanceTo(controls.target); if (away < .02 && distance >= 3.99) return;
      pending = 0; aimed = false; const k = 1 - Math.exp(-dt * 4.5); offset.copy(camera.position).sub(controls.target); if (offset.lengthSq() < 1e-6) offset.set(0, .3, 1);
      const reach = distance < 4 ? THREE.MathUtils.lerp(distance, 4.3, k) : distance; offset.normalize(); offset.y += (Math.max(offset.y, .25) - offset.y) * k; offset.normalize().multiplyScalar(reach);
      controls.target.lerp(view.target, k); camera.position.copy(controls.target).add(offset);
    },
  };
  return zoom;
}
