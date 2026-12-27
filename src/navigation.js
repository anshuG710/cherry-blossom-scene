import { findPath } from './village/paths.js';
import { ground, brookNear, slabTop, riverX, riverWidth } from './landscape.js';
import { sites, toLocal, paddies, pond, reedbed, pasture, plaza, hydrants, stalls, compost, orchard, hives, pier, slabs, carts, parkBenches, siteAt } from './village/plan.js';
import { secondTree, benchPlaces, hutPlaces, torii, torches } from './places.js';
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
export const onPier = (x, z) => Math.abs(z - pier.z) < .75 && x > pier.from && x < pier.to;
/** Floors lie above the ground around them. */
export function floorAt(x, z) {
  const id = siteAt(x, z, .1); if (id) return sites[id].floor;
  for (const s of RAMPS) { const p = toLocal(s, x, z), up = p.z - s.d / 2 - .1; if (up < s.ramp.long && up > -.1 && Math.abs(p.x - s.ramp.x) < s.ramp.wide / 2) return s.floor * (1 - Math.max(0, up) / s.ramp.long); }
  for (const s of slabs) if (within(s, x, z)) return slabTop(s) - ground(x, z); return 0;
}
/** Doors that everybody can roll or walk up to; the handrails on both sides are solid. */
const RAMPS = Object.values(sites).filter(s => s.ramp);
export const PIER = .62;
export const walkHeight = (x, z) => onBridge(x, z) ? bridgeHeight(x) : onPier(x, z) ? PIER : ground(x, z) + floorAt(x, z);
const within = (s, x, z, grow = 0) => { const p = toLocal(s, x, z); return Math.abs(p.x) < s.w / 2 + grow && Math.abs(p.z) < s.d / 2 + grow; };
/** The village's walls, water and fences. Buildings with an open front can be entered, but only through their door. */
function openGround(x, z) {
  for (const id in sites) {
    const s = sites[id], p = toLocal(s, x, z), ex = Math.abs(p.x) - s.w / 2, ez = Math.abs(p.z) - s.d / 2;
    if (ex > .35 || ez > .35) continue;
    if (!s.gap) return false;
    const door = p.x > s.gap[0] + .25 && p.x < s.gap[1] - .25;
    if (p.z > s.d / 2 - .45) { if (!door) return false; } else if (ex > -.45 || ez > -.45) return false;
    else if (p.z < s.d * -.12 && s.kind !== 'barn') return false;                     // furniture stands along the back
  }
  for (const s of RAMPS) { const p = toLocal(s, x, z), up = p.z - s.d / 2 - .1; if (up > 0 && up < s.ramp.long && Math.abs(Math.abs(p.x - s.ramp.x) - s.ramp.wide / 2) < .16) return false; }
  for (const p of paddies) if (within(p, x, z, -.2)) return false;
  { const { off, width } = brookNear(x, z); if (off < width / 2 + .12 && !slabs.some(s => within(s, x, z, .02))) return false; }
  if (within(pond, x, z, .2) || within(reedbed, x, z, -.3) || within(compost, x, z)) return false;
  { const p = toLocal(pasture, x, z), ex = Math.abs(p.x) - pasture.w / 2, ez = Math.abs(p.z) - pasture.d / 2; if (Math.max(ex, ez) > -.3 && Math.max(ex, ez) < .3 && !(ex > -.3 && p.x > 0 && Math.abs(p.z + 4.4) < 1.2)) return false; }
  if (Math.hypot(x - plaza.tree.x, z - plaza.tree.z) < 1.1) return false;
  for (const h of hydrants) if (Math.hypot(x - h.x, z - h.z) < .45) return false;
  for (const h of hives) if (Math.hypot(x - h.x, z - h.z) < .7) return false;
  for (const s of stalls) if (within({ ...s, w: 2.5, d: 1.1 }, x, z)) return false;
  for (const c of carts) { const p = toLocal(c, x, z); if (Math.abs(p.x) < .6 && p.z > -.8 && p.z < 2.1) return false; }
  for (const b of parkBenches) if (within({ ...b, w: 1.7, d: .5 }, x, z)) return false;
  for (const t of orchard.trees) if (Math.hypot(x - t.x, z - t.z) < .5) return false;
  return true;
}
export function canWalk(x, z) {
  if (!Number.isFinite(x + z) || x < -62.5 || x > 62.5 || z < -58 || z > 50.5) return false;
  if (onBridge(x, z)) return Math.abs(z - bridge.z) < bridge.halfWidth - .3;
  if (onPier(x, z)) return true;
  if (Math.abs(x - riverX(z)) < riverWidth(z) + .35) return false;
  if (!openGround(x, z)) return false;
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
  return true;
}
export function clearWalk(a, b) {
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .2);
  for (let i = 0; i <= steps; i++) {
    const t = steps ? i / steps : 0;
    if (!canWalk(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
  }
  return true;
}
/** The way there for the visitor: the same path finder the villagers use, kept only where every step is clear. */
export function walkingPath(start, end) {
  if (!canWalk(end.x, end.z)) return [];
  if (clearWalk(start, end)) return [end];
  return findPath(start, end, { clear: clearWalk }) ?? [];
}
