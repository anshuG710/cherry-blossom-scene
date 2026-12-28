// What does a ray hit among everything that stands still? Testing each triangle of the valley takes long enough to feel
// when a pinch begins, so they are boxed up in small runs beforehand and only the boxes on the ray are opened.
import * as THREE from 'three';

const RUN = 96;
export function makeSolids() {
  const boxes = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), at = new THREE.Vector3(), queue = [];
  const corner = (one, k, out) => out.fromBufferAttribute(one.position, one.index ? one.index.getX(k) : k).applyMatrix4(one.object.matrixWorld);
  function pack(object) {
    object.updateWorldMatrix(true, false); const { index, attributes: { position } } = object.geometry, one = { object, index, position }, total = index ? index.count : position.count;
    for (let from = 0; from < total; from += RUN * 3) {
      const box = new THREE.Box3(), to = Math.min(total, from + RUN * 3); for (let k = from; k < to; k++) box.expandByPoint(corner(one, k, a)); boxes.push({ one, box, from, to });
    }
  }
  return {
    add(...objects) { queue.push(...objects); },
    /** Pack one more object if any is waiting; call it when there is a moment to spare. */
    prepare() { const object = queue.shift(); if (object) pack(object); return queue.length; },
    /** The nearest thing hit; `inside` says that its surface was met from behind. */
    cast(ray, far = 120) {
      while (this.prepare()); let best = null, nearest = far;
      const met = []; for (const one of boxes) { if (!one.one.object.visible || !one.one.object.parent) continue; const enter = one.box.containsPoint(ray.origin) ? 0 : ray.intersectBox(one.box, at) ? at.distanceTo(ray.origin) : Infinity; if (enter < far) met.push([enter, one]); }
      met.sort((x, y) => x[0] - y[0]);
      for (const [enter, { one, from, to }] of met) {
        if (enter > nearest) break;
        for (let k = from; k < to; k += 3) if (ray.intersectTriangle(corner(one, k, a), corner(one, k + 1, b), corner(one, k + 2, c), false, at)) { const d = at.distanceTo(ray.origin); if (d < nearest) { nearest = d; best = { point: at.clone(), distance: d, object: one.object, inside: b.sub(a).cross(c.sub(a)).dot(ray.direction) > 0 }; } }
      }
      return best;
    },
  };
}
