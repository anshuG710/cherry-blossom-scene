/** A well-damped spring: `object[key]` follows `to` without overshooting. `w` is how eagerly. */
export function spring(object, speeds, key, to, w, dt) {
  const f = Math.exp(-w * dt), d = object[key] - to, n = ((speeds[key] ?? 0) + w * d) * dt;
  object[key] = to + (d + n) * f; speeds[key] = ((speeds[key] ?? 0) - w * n) * f;
}
export const glide = (p, v, to, w, dt) => { for (const k of ['x', 'y', 'z']) spring(p, v, k, to[k], w, dt); };
