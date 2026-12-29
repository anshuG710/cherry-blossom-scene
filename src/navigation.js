import { findPath } from './village/paths.js';
import { ground, brookNear, slabTop, riverX, riverWidth, bedAt } from './landscape.js';
import { sites, toLocal, paddies, pond, reedbed, pasture, plaza, hydrants, stalls, blocks, compost, orchard, hives, pier, slabs, carts, parkBenches, taps, plots, ridge, waterBoxes, POLES, siteAt, court, inCourt, courtBoxes, shrineFloor, shrineOpen, pati, onGhat, ghatHeight, ghat, onBath } from './village/plan.js';
import { stoneAt, wayUp } from './bellhill.js';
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
export const onPier = (x, z) => Math.abs(z - pier.z) < pier.half && x > pier.from && x < pier.end;
/** Floors lie above the ground around them. */
export function floorAt(x, z) {
  if (inCourt(x, z)) { if (within(pati, x, z, -.05)) return court.rise + pati.floor; const p = toLocal(sites.mandir, x, z); return court.rise + shrineFloor(p.x, p.z); }
  { const d = Math.abs(x - bridge.x) - bridge.halfLength; if (d > 0 && d < .65 && Math.abs(z - bridge.z) < bridge.halfWidth + .35) return Math.max(0, ground(bridge.x + Math.sign(x - bridge.x) * (bridge.halfLength + .1), bridge.z) + .11 - ground(x, z)); }     // the threshold stones of the bridge
  for (const s of STEPPED) { if (Math.abs(x - s.x) > 9 || Math.abs(z - s.z) > 9) continue; const p = toLocal(s, x, z); for (const t of s.treads) if (Math.abs(p.x - t.x) < t.w / 2 && Math.abs(p.z - t.z) < t.d / 2) return t.top + ground(s.x, s.z) - ground(x, z); }
  const id = siteAt(x, z, .1); if (id) { const s = sites[id]; if (s.core) { const p = toLocal(s, x, z); if (Math.max(Math.abs(p.x), Math.abs(p.z)) > s.core) return 0; } return s.floor + ground(s.x, s.z) - ground(x, z); }     // the farmhouses are smaller than their plots
  for (const s of RAMPS) { const p = toLocal(s, x, z), up = p.z - s.d / 2 - .1; if (up < s.ramp.long && up > -.1 && Math.abs(p.x - s.ramp.x) < s.ramp.wide / 2) return Math.max(0, s.floor * (1 - Math.max(0, up) / s.ramp.long) + (ground(s.x, s.z) - ground(x, z)) * (1 - Math.max(0, up) / s.ramp.long)); }
  for (const s of taps) { if (Math.abs(x - s.x) > 2 || Math.abs(z - s.z) > 2) continue; const p = toLocal(s, x, z); if (Math.abs(p.x) < .85 && Math.abs(p.z - .5) < .65) return .10 + ground(s.x, s.z) - ground(x, z); }     // the paving at the fountains
  for (const s of plots) if (within(s, x, z, -.1)) return Math.max(0, ridge(s, toLocal(s, x, z).x) + ground(s.x, s.z) - ground(x, z));
  for (const s of slabs) if (within(s, x, z)) return slabTop(s) - ground(x, z); return 0;
}
/** Doors that everybody can roll or walk up to; the handrails on both sides are solid. */
const RAMPS = Object.values(sites).filter(s => s.ramp), STEPPED = Object.values(sites).filter(s => s.treads);
/** Somebody's veranda: open to all, but not a way through for whoever is only passing. */
export const onVeranda = (x, z) => STEPPED.some(s => { if (s.kind !== 'home' || s.core || Math.abs(x - s.x) > 9 || Math.abs(z - s.z) > 9) return false; const p = toLocal(s, x, z), t = s.treads[0]; return Math.abs(p.x - t.x) < t.w / 2 + .25 && p.z > s.d / 2 && p.z < t.z + t.d / 2 + .3; });
export const PIER = .62;
/** Up the hill of the bell the stairs carry whoever climbs them, and the terrace lies above the hilltop. */
export const walkHeight = (x, z) => stoneAt(x, z) ?? (onBridge(x, z) ? bridgeHeight(x) : onPier(x, z) ? Math.max(PIER, ground(x, z)) : onGhat(x, z) ? ghatHeight(x) : onBath(x, z) ? Math.max(bedAt(x, z), ghatHeight(x)) : ground(x, z) + floorAt(x, z));
/** Where a foot comes down: the same, but on the stairs each foot has a stone of its own under it. */
export const footHeight = (x, z) => stoneAt(x, z, true) ?? walkHeight(x, z);
const within = (s, x, z, grow = 0) => { const p = toLocal(s, x, z); return Math.abs(p.x) < s.w / 2 + grow && Math.abs(p.z) < s.d / 2 + grow; };
/** The village's walls, water and fences. Buildings with an open front can be entered, but only through their door. */
function openGround(x, z) {
  for (const id in sites) {
    const s = sites[id], p = toLocal(s, x, z), ex = Math.abs(p.x) - s.w / 2, ez = Math.abs(p.z) - s.d / 2;
    if (ex > 1.4 || ez > 1.4) continue; if (s.kind === 'mandir') { if (!shrineOpen(p.x, p.z)) return false; continue; } for (const [x0, z0, x1, z1] of s.solid) if (p.x > x0 - .18 && p.x < x1 + .18 && p.z > z0 - .18 && p.z < z1 + .18) return false;
    if (ex > .35 || ez > .35) continue;
    if (!s.gap) return false;
    const door = p.x > s.gap[0] + .25 && p.x < s.gap[1] - .25;
    if (p.z > s.d / 2 - .45) { if (!door) return false; } else if (ex > -.45 || ez > -.45) return false;
    else if (p.z < s.d * -.12 && s.kind !== 'barn') return false;                     // furniture stands along the back
  }
  for (const s of RAMPS) { const p = toLocal(s, x, z), up = p.z - s.d / 2 - .1; if (up > 0 && up < s.ramp.long && Math.abs(Math.abs(p.x - s.ramp.x) - s.ramp.wide / 2) < .16) return false; }
  for (const p of paddies) if (within(p, x, z, -.2)) return false;
  { const { off, width } = brookNear(x, z); if (off < width / 2 + .12 && !slabs.some(s => within(s, x, z, .02))) return false; }
  for (const b of waterBoxes) if (within(b, x, z, .18)) return false;
  for (const p of POLES) if (Math.abs(x - p.x) < .32 && Math.abs(z - p.z) < .32) return false;
  if (within(pond, x, z, .2) || within(reedbed, x, z, -.3) || within(compost, x, z)) return false;
  { const p = toLocal(pasture, x, z), ex = Math.abs(p.x) - pasture.w / 2, ez = Math.abs(p.z) - pasture.d / 2; if (Math.max(ex, ez) > -.3 && Math.max(ex, ez) < .3 && !(ex > -.3 && p.x > 0 && Math.abs(p.z + 4.4) < 1.2)) return false; }
  if (Math.hypot(x - plaza.tree.x, z - plaza.tree.z) < 1.1) return false;
  for (const h of hydrants) if (Math.hypot(x - h.x, z - h.z) < .45) return false;
  for (const h of hives) if (Math.hypot(x - h.x, z - h.z) < .7) return false;
  for (const s of stalls) if (within({ ...s, w: 2.5, d: 1.1 }, x, z)) return false;
  for (const b of blocks) if (within(b, x, z)) return false;
  for (const b of courtBoxes) if (within(b, x, z, .16)) return false;
  for (const c of carts) { const p = toLocal(c, x, z); if (Math.abs(p.x) < .6 && p.z > -.8 && p.z < 2.1) return false; }
  for (const b of parkBenches) if (within({ ...b, w: 1.7, d: .5 }, x, z)) return false;
  for (const t of orchard.trees) if (Math.hypot(x - t.x, z - t.z) < .5) return false;
  return true;
}
/** Logs to sit on around the fire: where, seen from it, and which way they lie. */
export const logs = [{ at: [0, -1.85], along: 0 }, { at: [-1.75, .1], along: Math.PI / 2 }];
export function canWalk(x, z) {
  if (!Number.isFinite(x + z) || x < -62.5 || x > 62.5 || z > 50.5) return false; if (z < -58) return wayUp(x, z);          // beyond the last fields only the way to the bell
  // The four end posts of the bridge, and the stones they stand on where these stick out beside the deck.
  { const e = Math.abs(x - bridge.x) - bridge.halfLength, f = Math.abs(z - bridge.z) - bridge.halfWidth; if (Math.hypot(e, f) < .3 || e <= 0 && e > -.62 && f > 0 && f < .5) return false; }
  if (onBridge(x, z)) return Math.abs(z - bridge.z) < bridge.halfWidth - .3;
  if (onPier(x, z)) return true;
  if (onGhat(x, z)) return x > ghat.last && Math.abs(z - ghat.z) < ghat.half - .2;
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
/** The way there for the visitor: the same path finder the villagers use, kept only where every step is clear. */
export function walkingPath(start, end, open = canWalk) {
  if (open !== canWalk) return pastureWay(start, end, open);
  if (!canWalk(end.x, end.z)) return [];
  if (clearWalk(start, end)) return [end];
  return findPath(start, end, { clear: clearWalk }) ?? [];
}
// The deer have stricter rules of their own, and never go far: a plain one-metre grid does for them.
function pastureWay(start, end, open) {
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
