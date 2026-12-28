import { ground, riverX, riverWidth } from './landscape.js';
import { secondTree, benchPlaces, hutPlaces, torii, torches, shelterPlaces, shelterPosts, intoShelter, hearth, byHearth } from './places.js';
export { secondTree } from './places.js';

export const bridge = { z: 9, x: riverX(9), halfLength: riverWidth(9) + 4, halfWidth: 1.65 };
export function bridgeHeight(x) {
  const t = Math.max(0, Math.min(1, (x - bridge.x + bridge.halfLength) / (2 * bridge.halfLength)));
  const left = ground(bridge.x - bridge.halfLength, bridge.z);
  const right = ground(bridge.x + bridge.halfLength, bridge.z);
  return left * (1 - t) + right * t + Math.sin(t * Math.PI) * 1.3 + .12;
}
export function onBridge(x, z) {
  return Math.abs(x - bridge.x) <= bridge.halfLength && Math.abs(z - bridge.z) <= bridge.halfWidth;
}
export const walkHeight = (x, z) => onBridge(x, z) ? bridgeHeight(x) : ground(x, z);
/** Logs to sit on around the fire: where, seen from it, and which way they lie. */
export const logs = [{ at: [0, -1.85], along: 0 }, { at: [-1.75, .1], along: Math.PI / 2 }];
export function canWalk(x, z) {
  if (!Number.isFinite(x + z) || x < -42 || x > 44 || z < -48 || z > 40) return false;
  if (onBridge(x, z)) return Math.abs(z - bridge.z) < bridge.halfWidth - .3;
  if (Math.abs(x - riverX(z)) < riverWidth(z) + .35) return false;
  for (const s of [-1, 1]) if (Math.hypot(x - torii.x - s * torii.span * Math.sin(torii.angle), z - torii.z - s * torii.span * Math.cos(torii.angle)) < .45) return false;
  for (const torch of torches) if (Math.hypot(x - torch.x, z - torch.z) < .55) return false;
  if (Math.hypot(x + 2, z + 3) < 1.8 || Math.hypot(x - secondTree.x, z - secondTree.z) < 1.6) return false;
  for(const hut of hutPlaces){const dx=x-hut.x,dz=z-hut.z;
    if(Math.abs(dx*Math.cos(hut.angle)-dz*Math.sin(hut.angle))<3.1&&Math.abs(dx*Math.sin(hut.angle)+dz*Math.cos(hut.angle))<3.1)return false;}
  // Exterior walls, porch, bench and garden fence remain solid.
  const dx = x + 18, dz = z + 18;
  const localX = dx * Math.cos(.3) - dz * Math.sin(.3);
  const localZ = dx * Math.sin(.3) + dz * Math.cos(.3);
  if (Math.abs(localX) < 4.65 && Math.abs(localZ) < 4.4) return false;
  const gardenX=-18+Math.sin(.3)*5.8,gardenZ=-18+Math.cos(.3)*5.8;
  if(Math.abs(x-gardenX)<4.35&&z>gardenZ-1.85&&z<gardenZ+2.85)return false;
  for(const bench of benchPlaces){const dx=x-bench.x,dz=z-bench.z;const bx=dx*Math.cos(bench.angle)-dz*Math.sin(bench.angle),bz=dx*Math.sin(bench.angle)+dz*Math.cos(bench.angle);if(Math.abs(bx)<1.95&&Math.abs(bz)<.95)return false;}
  if (Math.hypot(x - hearth.x, z - hearth.z) < .62) return false;
  for (const { at: [left, front], along } of logs) { const p = byHearth(left, front), dx = Math.abs(x - p.x), dz = Math.abs(z - p.z), turned = Math.abs(Math.sin(hearth.yaw + along)) > .7; if ((turned ? dz : dx) < .82 && (turned ? dx : dz) < .34) return false; }
  // The deer shelters are open: only their posts and the back wall stand in the way.
  for(const shelter of shelterPlaces){const p=intoShelter(shelter,x,z);if(Math.abs(p.x)<shelterPosts.x+.3&&Math.abs(p.z+shelterPosts.z)<.3)return false;
    if(Math.hypot(Math.abs(p.x)-shelterPosts.x,Math.abs(p.z)-shelterPosts.z)<.3)return false;}
  return true;
}
/** `open` says where one may go; the deer keep to stricter rules than visitors. */
export function clearWalk(a, b, open = canWalk) {
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .2);
  for (let i = 0; i <= steps; i++) {
    const t = steps ? i / steps : 0;
    if (!open(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
  }
  return true;
}
// Bounded one-metre grid, searched only on a click. It routes across the bridge.
export function walkingPath(start, end, open = canWalk) {
  if (!open(end.x, end.z)) return [];
  if (clearWalk(start, end, open)) return [end];
  const key = p => `${p.x},${p.z}`;
  const origin = { x: Math.round(start.x), z: Math.round(start.z) };
  if (!clearWalk(start, origin, open)) return [];
  const queue = [origin], parents = new Map([[key(origin), null]]);
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i];
    if (Math.hypot(p.x - end.x, p.z - end.z) < 1.5 && clearWalk(p, end, open)) {
      const path = [end];
      for (let at = p; at; at = parents.get(key(at))) path.push(at);
      path.reverse();
      const smooth = []; let from = start;
      for (let n = 0; n < path.length;) {
        let far = n;
        while (far + 1 < path.length && clearWalk(from, path[far + 1], open)) far++;
        smooth.push(path[far]); from = path[far]; n = far + 1;
      }
      return smooth;
    }
    for (const [dx, dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]) {
      const next = { x: p.x + dx, z: p.z + dz };
      if (!parents.has(key(next)) && clearWalk(p, next, open)) { parents.set(key(next), p); queue.push(next); }
    }
  }
  return [];
}
