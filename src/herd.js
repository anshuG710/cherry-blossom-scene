// Where the deer go and when. They wander and graze around their homes, and at nightfall or when it rains they walk
// to the shelter on their own bank and stay there until it is over. Only positions and moods: ecosystem.js bends the legs.
import { canWalk, walkingPath } from './navigation.js';
import { hearth, shelterPlaces, outOfShelter, underRoof } from './places.js';

// Everyone has a place of their own under the roof. `side` is the open end it is entered from, `lane` how far forward it lies:
// the deer stand head to head and nobody has to push past anybody else. Those in front leave by the open front.
export const herd = [
  { home: { x: -13, z: 6.5 }, size: 1, shelter: 0, side: -1, front: true },
  { home: { x: -12.5, z: -1.5 }, size: .94, shelter: 0, side: 1, front: true },
  { home: { x: -12.5, z: -9.5 }, size: 1.04, shelter: 0, side: 1, front: false },
  { home: { x: 20, z: -9 }, size: .98, shelter: 1, side: -1, front: true },
  { home: { x: 25, z: -14 }, size: .80, shelter: 1, side: 1, front: false },
  { home: { x: -22, z: 9 }, size: .90, shelter: 0, side: -1, front: false },
];
const lane = d => d.front ? .55 : -.62, inShelter = (d, x, z) => outOfShelter(shelterPlaces[d.shelter], x, z);
/** In the open, not beneath a roof somebody may be resting under, and well away from the fire. */
export const pasture = (x, z) => canWalk(x, z) && !underRoof(x, z, .5) && Math.hypot(x - hearth.x, z - hearth.z) > 3.3;

/** Is it a time to be under a roof? Once inside, they wait until it is well over before they leave again. */
export const takeCover = (covered, night, rain) => covered ? night > .6 || rain > .15 : night > .9 || rain > .35;

export function makeDeer(i, random = Math.random) {
  const one = herd[i], door = inShelter(one, one.side * 3.4, lane(one)), stall = { ...inShelter(one, one.side * 1.32, lane(one)), angle: shelterPlaces[one.shelter].angle - one.side * Math.PI / 2 };
  return { ...one, random, x: one.home.x, z: one.home.z, angle: i * 1.7, mood: i % 3 ? 'graze' : 'look', wait: 2 + i * 2.3, down: i % 3 ? 1 : 0, pace: 0, hurry: 0, gait: 0, patience: 3,
    path: [], cover: false, setOff: 0, stall, door, way: one.front ? inShelter(one, one.side * 1.1, 3.1) : door };
}

const LOW = { graze: 1, rest: .24 };                           // how far each mood lets the head sink
const turnBetween = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** The way to a spot to graze within `reach` of home, where nobody else stands or is heading. */
function spotFor(d, others, from, reach) {
  for (let n = 0; n < 8; n++) {
    const a = d.random() * 6.283, r = Math.sqrt(d.random()) * reach, spot = { x: d.home.x + Math.cos(a) * r, z: d.home.z + Math.sin(a) * r };
    if (pasture(spot.x, spot.z) && others.every(o => o === d || [o, o.path.at(-1) ?? o].every(p => Math.hypot(p.x - spot.x, p.z - spot.z) > 2.6))) { const road = walkingPath(from, spot, pasture); if (road.length) return road; }
  }
  return [];
}
function setOut(d, others) {
  d.setOff = 0;
  if (d.cover) {
    const inside = underRoof(d.x, d.z), road = inside ? [] : walkingPath(d, d.door, pasture);
    d.path = [...(inside || road.length ? road : [d.door]), d.stall];
  } else {
    d.path = underRoof(d.x, d.z) ? [d.way] : [];
    d.path.push(...spotFor(d, others, d.path[0] ?? d, 3));
  }
  d.mood = 'walk';
}

/** One moment in the life of a deer. `cover`: time to be under the roof; `haste` 0 at leisure … 1 caught in the rain. */
export function stepDeer(d, dt, cover, haste = 0, others = []) {
  const { random } = d, near = Math.min(1, dt * 3);
  if (cover !== d.cover) { d.cover = cover; d.setOff = (cover ? d.front ? 1.6 : .2 : d.front ? .5 : 5) + random() * 1.5; }   // those at the back go in first and come out last
  if (d.setOff > 0 && (d.setOff -= dt) <= 0) setOut(d, others);
  const travelling = d.path.length > 0;
  if (!travelling && !d.setOff && (d.wait -= dt) < 0) {
    const roll = random();
    if (d.cover) { d.mood = roll < .6 ? 'rest' : roll < .85 ? 'look' : 'graze'; d.wait = d.mood === 'rest' ? 9 + random() * 14 : 3 + random() * 5; }
    else if (d.mood !== 'walk' && roll < .55) {
      d.path = spotFor(d, others, d, 4.4);
      d.mood = d.path.length ? 'walk' : 'graze'; d.wait = 6;
    } else { d.mood = roll < .8 ? 'graze' : 'look'; d.wait = d.mood === 'graze' ? 8 + random() * 12 : 3 + random() * 4; }
  }
  let goal = d.path[0], far = goal ? Math.hypot(goal.x - d.x, goal.z - d.z) : 0;
  if (goal && far <= (d.path.length > 1 ? .18 : .12)) {
    d.path.shift(); goal = d.path[0];
    if (goal) far = Math.hypot(goal.x - d.x, goal.z - d.z); else { d.mood = d.cover ? 'rest' : 'graze'; d.wait = 7 + random() * 10; }
  }
  d.hurry += ((goal && (d.cover || underRoof(d.x, d.z)) ? haste : 0) - d.hurry) * near;
  // Somebody is right in front: let them pass, but not for ever.
  const blocked = goal && others.some(o => { if (o === d) return false; const x = o.x - d.x, z = o.z - d.z, away = Math.hypot(x, z); return away < 2.1 && (x * Math.sin(d.angle) + z * Math.cos(d.angle)) / away > .75; });
  d.patience = blocked ? Math.max(-1, d.patience - dt) : Math.min(3, d.patience + dt);
  d.pace += ((goal && d.down < .35 && !(blocked && d.patience > 0) ? 1 : 0) - d.pace) * near;
  if (goal) {
    const off = turnBetween(d.angle, Math.atan2(goal.x - d.x, goal.z - d.z)), step = Math.min(far, dt * (.62 + d.hurry) * d.pace * Math.max(0, Math.cos(off)) ** 4);
    d.angle += Math.max(-1, Math.min(1, off)) * dt * (1.4 + d.hurry * 1.8) * d.pace;
    d.x += Math.sin(d.angle) * step; d.z += Math.cos(d.angle) * step; d.gait += (step + Math.abs(off) * dt * d.pace * .25) * (7.2 - 2 * d.hurry);
  } else if (d.cover && !d.setOff && Math.hypot(d.stall.x - d.x, d.stall.z - d.z) < .3) d.angle += turnBetween(d.angle, d.stall.angle) * Math.min(1, dt * .8);
  d.down += ((LOW[d.mood] ?? 0) - d.down) * Math.min(1, dt * 1.5);
}
