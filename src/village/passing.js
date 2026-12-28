// Villagers and visitors on the same way. Villagers' bodies step aside by themselves (actor.js); here they learn who else is on
// foot and how fast, and a visitor's own step is led round whoever stands there.
const GUEST = .3;
/** Half of someone's width with their arms, more behind a cart or in a wheelchair. */
const girth = a => .13 + .18 * a.size + (a.p.wheels || a.p.carry?.kind === 'cart' ? .16 : 0);

/** Everyone on foot who isn't a villager, { x, z, id }, as somebody to walk round: with the way they go and how fast. */
export function makeGuests() {
  const seen = new Map(), here = [];
  return (visitors, dt) => {
    here.length = 0; visitors.forEach((g, i) => {
      const key = g.id ?? i, b = seen.get(key) ?? { x: g.x, z: g.z, vx: 0, vz: 0, size: 1, speed: 0, way: 0, guest: true }, dx = g.x - b.x, dz = g.z - b.z, k = 1 - Math.exp(-dt * 6);
      if (Math.hypot(dx, dz) > 2) b.vx = b.vz = 0; else if (dt > 0) { b.vx += (dx / dt - b.vx) * k; b.vz += (dz / dt - b.vz) * k; } b.x = g.x; b.z = g.z; b.speed = Math.hypot(b.vx, b.vz); if (b.speed > .1) b.way = Math.atan2(b.vx, b.vz); seen.set(key, b); here.push(b);
    });
    for (const key of seen.keys()) if (!here.includes(seen.get(key))) seen.delete(key); return here;
  };
}

/** A visitor's step from `from` to `to` that leaves people standing: past them if there is room, otherwise null. `free(to)` is the ground. */
export function roundPeople(from, to, folk, free) {
  const mx = to.x - from.x, mz = to.z - from.z, long = Math.hypot(mx, mz); if (!long) return to;
  const blocks = (x, z) => folk.find(a => { const reach = girth(a) + GUEST - .06, d = Math.hypot(x - a.x, z - a.z); return d < reach && d < Math.hypot(from.x - a.x, from.z - a.z); }), who = blocks(to.x, to.z); if (!who) return to;
  // Along the edge of them, on the side one is already heading for, or else the left.
  let nx = from.x - who.x, nz = from.z - who.z; const d = Math.hypot(nx, nz) || 1; nx /= d; nz /= d; const way = mx * -nz + mz * nx, first = way < -long * .12 ? -1 : 1;
  for (const s of [first, -first]) { const next = { x: from.x + (-nz * s + nx * .06) * long, z: from.z + (nx * s + nz * .06) * long }; if (!blocks(next.x, next.z) && free(next)) return next; }
  return null;
}
