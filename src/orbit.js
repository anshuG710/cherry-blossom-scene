// The camera on its arm: it looks at `target` from wherever `turn` has brought it, and glides there. It listens to nobody but
// its callers – what turns it is gathered in input/ – and it moves the same way at thirty frames a second as at a hundred and forty.
import * as THREE from 'three';

const ROUND = Math.PI * 2;

export function makeOrbit(camera) {
  const target = new THREE.Vector3(), arm = new THREE.Vector3(), place = new THREE.Spherical(), side = new THREE.Vector3(), glide = new THREE.Vector3(); let yaw = 0, pitch = 0, fed = false, busy = false, quiet = 0, roam = 0;
  const controls = Object.assign(new THREE.EventDispatcher(), {
    target, enabled: true, enablePan: false, autoRotate: false, autoRotateSpeed: 2, minDistance: 0, maxDistance: Infinity, minPolarAngle: 0, maxPolarAngle: Math.PI,
    /** Seconds until about two thirds of a turn are done; 0 follows the hand at once. */
    smoothing: .36,
    getAzimuthalAngle: () => place.theta, getPolarAngle: () => place.phi,
    /** Turn round the target by so many radians. The first movement after a rest is announced as 'start': cameras that steer themselves let go then. */
    turn(across, up) { if (!controls.enabled || !across && !up) return; begin(); yaw += across; pitch += up; },
    /** Slide the picture along with a drag of so many pixels. */
    slide(x, y, height) { if (!controls.enabled || !controls.enablePan) return; begin(); const k = 2 * camera.position.distanceTo(target) * Math.tan(camera.fov * Math.PI / 360) / height; glide.addScaledVector(side.setFromMatrixColumn(camera.matrix, 0), -x * k).addScaledVector(side.setFromMatrixColumn(camera.matrix, 1), y * k); },
    /** Stop where it is. */
    settle() { yaw = pitch = 0; glide.set(0, 0, 0); },
    update(dt = 1 / 60) {
      if (fed) quiet = 0; else if (busy && (quiet += dt) > .25) { busy = false; controls.dispatchEvent({ type: 'end' }); } fed = false; if (!controls.enabled) controls.settle();
      const share = controls.smoothing > 1e-3 ? 1 - Math.exp(-dt / controls.smoothing) : 1; place.setFromVector3(arm.copy(camera.position).sub(target));
      roam += (Number(controls.autoRotate && !busy) - roam) * (1 - Math.exp(-dt / .4)); place.theta += yaw * share - ROUND / 60 * controls.autoRotateSpeed * roam * dt; yaw -= yaw * share;
      // At the end of its way up or down the rest of the turn is dropped, so that turning back answers at once.
      const want = place.phi + pitch * share; place.phi = Math.min(controls.maxPolarAngle, Math.max(controls.minPolarAngle, want)); pitch = Math.abs(want - place.phi) > 1e-6 ? 0 : pitch - pitch * share;
      place.makeSafe(); place.radius = Math.min(controls.maxDistance, Math.max(controls.minDistance, place.radius)); if (glide.lengthSq() > 1e-12) { target.addScaledVector(glide, share); glide.multiplyScalar(1 - share); }
      camera.position.setFromSpherical(place).add(target); camera.lookAt(target);
    },
  });
  function begin() { fed = true; if (busy) return; busy = true; controls.dispatchEvent({ type: 'start' }); }
  return controls;
}
