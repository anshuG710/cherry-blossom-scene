// The cotton rope below the temple bell. It is a row of beads on a thread: each has its weight, the wind pushes it, and all it
// keeps is its length. So it hangs in a loose line, sways, and whips after whoever has pulled it. `hangRope` is plain numbers;
// `ropeSkin` lays three twisted strands, two bindings and a tassel round them.
import * as THREE from 'three';

const { sin, cos, abs, min, max, floor, ceil, hypot, exp, sqrt, PI } = Math, G = 9.81, STEP = 1 / 240, ROUNDS = 6;

/**
 * `long`: metres from the knot at the bell to the end of the tassel. `drag`: what the air takes from every swing, a second.
 * `catches`: how much of the wind it feels. `set`: how steeply it winds at rest.
 * Cotton keeps a little of the shape it was coiled in; without that a rope in still air is a ruler.
 */
export function hangRope({ long = .82, beads = 15, drag = .62, catches = 1.45, set = .19 } = {}) {
  const n = beads - 1, seg = long / n, p = new Float64Array(beads * 3), v = new Float64Array(beads * 3), was = new Float64Array(beads * 3), last = [0, 0, 0], light = Array.from({ length: beads }, (_, i) => i === 0 ? 0 : i > n - 2 ? .5 : 1);
  // The push on each bead that holds that shape against its weight. Together they cancel out: it hangs straight below its knot.
  const curl = [[1, 6.7, .5], [.8, 5.3, 2.3]].map(([much, turns, from]) => { const out = new Float64Array(beads); let below = 0, weight = 0; for (let i = n; i > 0; i--) { weight += 1 / light[i]; const now = i > 1 ? set * much * sin(i / n * turns + from) * weight * G : 0; out[i] = (now - below) * light[i]; below = now; } return out; });
  let clock = 0, hung = false, grips = [];
  function straight(top) { for (let i = 0; i < beads; i++) { p[i * 3] = top.x; p[i * 3 + 1] = top.y - i * seg; p[i * 3 + 2] = top.z; } v.fill(0); hung = true; }
  /** The piece of rope nearest to a hand, in metres from the top. */
  function nearest(h) { let best = 0, far = Infinity; for (let i = 2; i < n; i++) { const d = hypot(p[i * 3] - h.x, p[i * 3 + 1] - h.y, p[i * 3 + 2] - h.z); if (d < far) { far = d; best = i; } } return best * seg; }
  function link(i) {
    const a = i * 3, b = a + 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], l = hypot(dx, dy, dz) || 1e-9, k = (l - seg) / l / (light[i] + light[i + 1]), s = k * light[i], t = k * light[i + 1];
    p[a] += dx * s; p[a + 1] += dy * s; p[a + 2] += dz * s; p[b] -= dx * t; p[b + 1] -= dy * t; p[b + 2] -= dz * t;
  }
  /** Where piece `s` of the rope is now, into `out`. */
  function piece(s, out) { const i = min(n - 1, floor(s / seg)), f = s / seg - i; for (let q = 0; q < 3; q++) out[q] = p[i * 3 + q] * (1 - f) + p[i * 3 + 3 + q] * f; return out; }
  function held(g, u) {
    const i = min(n - 1, floor(g.at / seg)), f = g.at / seg - i, a = i * 3, k = 1 / ((1 - f) ** 2 + f * f);
    for (let q = 0; q < 3; q++) { const d = (g.from[q] + (g.to[q] - g.from[q]) * u - p[a + q] * (1 - f) - p[a + 3 + q] * f) * k; p[a + q] += d * (1 - f); p[a + 3 + q] += d * f; }
  }
  return {
    beads, long, seg, /** x y z of every bead, from the top. */ at: p,
    /** On by `dt` seconds. `top`: where it is tied. `wind`: { x, z } in the same axes. `tug`: an arm that pulls towards +z, though no hand is seen on the rope. `hands`: points that hold it, the upper one first. */
    move(dt, top, { wind = null, tug = 0, hands = [] } = {}) {
      if (!hung || hypot(top.x - last[0], top.y - last[1], top.z - last[2]) > .6) { straight(top); last[0] = top.x; last[1] = top.y; last[2] = top.z; } if (!(dt > 0)) return p;
      dt = min(dt, .1); const steps = ceil(dt / STEP - 1e-6), h = dt / steps, wx = wind?.x ?? 0, wz = wind?.z ?? 0, force = hypot(wx, wz), still = exp(-drag * h), from = [...last], to = [top.x, top.y, top.z];
      // A hand closes round the piece of rope it meets, and draws it in over a moment. From then on the rope runs through until it is taut above the hand.
      grips.length = min(grips.length, hands.length); hands.forEach((hand, j) => {
        const at = [hand.x, hand.y, hand.z]; let g = grips[j]; if (!g) { g = grips[j] = { at: nearest(hand), from: [0, 0, 0], to: [0, 0, 0], gap: [0, 0, 0] }; if (j) g.at = max(g.at, grips[j - 1].at + seg); piece(g.at, g.to); for (let q = 0; q < 3; q++) g.gap[q] = g.to[q] - at[q]; }
        const up = j ? hands[j - 1] : top, above = j ? grips[j - 1].at : 0, fade = exp(-dt * 9); for (let q = 0; q < 3; q++) { g.from[q] = g.to[q]; g.to[q] = at[q] + (g.gap[q] *= fade); }
        const taut = above + hypot(hand.x - up.x, hand.y - up.y, hand.z - up.z) + .004; g.at = min(long - seg, max(seg * 1.5, taut, taut + (g.at - taut) * exp(-dt * 7)));
      });
      for (let s = 1; s <= steps; s++) {
        clock += h; was.set(p); for (let q = 0; q < 3; q++) p[q] = from[q] + (to[q] - from[q]) * s / steps;
        // Gusts come in slow breaths, and a ripple runs down the rope with them. Under the bell there is less wind than below it.
        const breath = .45 + .55 * sin(clock * 2.3) * sin(clock * .61 + 1.1) + .22 * sin(clock * 3.9 + 2);
        for (let i = 1; i < beads; i++) {
          const a = i * 3, u = i / n, open = catches * (.45 + .75 * u), ripple = force * open * .55 * sin(clock * 5.2 - i * .85), pull = tug * min(1, u * 1.8);
          v[a] += h * (wx * open * breath - (force ? wz / force : 0) * ripple + curl[0][i]); v[a + 1] -= h * (G + pull * 3); v[a + 2] += h * (wz * open * breath + (force ? wx / force : 0) * ripple + curl[1][i] + pull * 7.5);
        }
        // Neighbours drag at each other: that is what makes it limp, and not a chain that rattles.
        for (let i = 1; i < n; i++) for (let q = 0; q < 3; q++) { const a = i * 3 + q; v[a] += ((v[a - 3] + v[a + 3]) / 2 - v[a]) * .05; }
        for (let a = 3; a < p.length; a++) { v[a] = max(-9, min(9, v[a] * still)); p[a] += v[a] * h; }
        for (let r = 0; r < ROUNDS; r++) { for (const g of grips) held(g, s / steps); for (let i = 0; i < n; i++) link(i); }
        for (let i = 1; i < beads; i++) for (let q = 0; q < 3; q++) v[i * 3 + q] = (p[i * 3 + q] - was[i * 3 + q]) / h; for (let q = 0; q < 3; q++) v[q] = (to[q] - from[q]) / dt;
      }
      last[0] = top.x; last[1] = top.y; last[2] = top.z; return p;
    },
  };
}

const smooth = (a, b, t) => { t = min(1, max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); }, luck = n => (sin(n * 127.1 + 3.7) * 43758.5453 % 1 + 1) % 1;

/** The rope to look at: one mesh whose rings ride on the beads. `lite` halves its sides and its rings. */
export function ropeSkin(rope, { thick = .0135, lite = false, strands = ['#9a382d', '#a64438', '#8d3027'], thread = '#d8c8a4' } = {}) {
  const { long, seg, beads } = rope, tail = long - .125, pitch = lite ? .125 : .088, tied = [.046, .076], bound = [tail - .014, tail + .006], C = new THREE.Color(), D = new THREE.Color(), rings = [], index = [], shape = [], color = [];
  const turn = s => s / pitch * 2 * PI, between = ([a, b], s) => smooth(a - .003, a, s) * (1 - smooth(b, b + .003, s)), wrapped = s => max(between(tied, s), between(bound, s));
  /** How thick the rope is at `s` metres, on the side `f`: three strands with grooves between them, and smooth thread over the bindings. */
  const twisted = (f, s) => { const wrap = wrapped(s), worn = 1 + .07 * sin(s * 23) + .05 * sin(s * 61 + 1); return thick * (worn * (.78 + .27 * sqrt(abs(cos(1.5 * (f - turn(s)))))) * (1 - wrap) + 1.14 * wrap); };
  /** The tassel: every thread a fold of its own, a little nearer or further out, all of them gathered under the binding. */
  const threads = lite ? 9 : 17, tassel = (f, s) => { const k = f / (2 * PI) * threads, own = luck(((floor(k) % threads) + threads) % threads + 11), u = (s - tail) / (long - tail); return thick * (.80 + .72 * smooth(0, .42, u) + .20 * u) * (1 + (own - .5) * .34 * smooth(.1, .7, u)) * (.80 + .22 * sqrt(abs(sin(PI * k)))); };
  /** A sleeve of rings: at `s` metres each, `sides` corners round it, `start(s)` the angle of the first. */
  function sleeve(list, sides, radius, start, paint, uneven = () => 0) {
    const first = shape.length / 6; list.forEach((s, r) => {
      const i = min(beads - 2, floor(s / seg)), t = s / seg - i; rings.push({ i, sides, w: [(-t + 2 * t * t - t ** 3) / 2, (2 - 5 * t * t + 3 * t ** 3) / 2, (t + 4 * t * t - 3 * t ** 3) / 2, (-t * t + t ** 3) / 2, (-1 + 4 * t - 3 * t * t) / 2, (-10 * t + 9 * t * t) / 2, (1 + 8 * t - 9 * t * t) / 2, (-2 * t + 3 * t * t) / 2] });          // Catmull-Rom through the beads: place, then direction
      for (let k = 0; k < sides; k++) {
        const f = start(s) + k / sides * 2 * PI, R = radius(f, s), e = 1e-3, df = (radius(f + e, s) - radius(f - e, s)) / (2 * e) / R, ds = (radius(f, s + e) - radius(f, s - e)) / (2 * e), l = hypot(1, df, ds); shape.push(cos(f) * R, sin(f) * R, uneven(s, k), (cos(f) + df * sin(f)) / l, (sin(f) - df * cos(f)) / l, -ds / l); paint(s, k, r); color.push(C.r, C.g, C.b);
        if (r) { const a = first + (r - 1) * sides + k, b = first + (r - 1) * sides + (k + 1) % sides, c = a + sides, d = b + sides; index.push(a, b, c, b, d, c); }
      }
    });
  }
  const sides = lite ? 6 : 12, per = sides / 3, by = lite ? .0145 : .0058, list = []; for (let s = 0; s < bound[1]; s += by) list.push(s); list.push(...tied, tied[1] + .003, bound[0], bound[1], bound[1] + .003); list.sort((a, b) => a - b);
  // Each strand a little different, dark in the grooves, paler where fibres stand off.
  sleeve(list, sides, twisted, s => turn(s) + PI / 3, (s, k, r) => C.set(strands[floor(k / per)]).multiplyScalar((k % per ? 1.06 : .52) * (.90 + .22 * luck(r * 3.1 + k * 7.7))).lerp(D.set(thread).multiplyScalar(.78 + .24 * (r % 2)), wrapped(s)));
  const drop = long - tail, ends = lite ? [0, .22, .6, 1] : [0, .10, .22, .40, .60, .80, 1], sheet = threads * 2; sleeve(ends.map(u => tail + u * drop), sheet, tassel, () => 0, (s, k) => C.set(strands[(k >> 1) % 3]).multiplyScalar((k % 2 ? 1.16 : .46) * (.86 + .28 * luck((k >> 1) * 5.3 + 2)) * (.86 + .2 * (s - tail) / drop)), (s, k) => -.034 * luck((k >> 1) + 5) * smooth(tail + drop * .5, long, s));
  const count = shape.length / 6, g = new THREE.BufferGeometry(), moving = () => new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage), place = moving(), facing = moving(); g.setAttribute('position', place); g.setAttribute('normal', facing); g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); g.setIndex(index); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), long * 1.6);
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide })), form = new Float32Array(shape), c = [0, 0, 0], t = [0, 0, 0]; mesh.name = 'bell rope'; mesh.castShadow = !lite; mesh.receiveShadow = true;
  /** Lay the rings where the beads are now. The side vector is carried along from ring to ring, so nothing twists that should not. */
  function lay() {
    const b = rope.at, P = place.array, N = facing.array; let ux = 1, uy = 0, uz = 0, o = 0, a = 0; g.boundingSphere.center.set(b[0], b[1] - long / 2, b[2]);
    for (const { i, sides, w } of rings) {
      for (let q = 0; q < 3; q++) { const p1 = b[i * 3 + q], p2 = b[i * 3 + 3 + q], p0 = i ? b[i * 3 - 3 + q] : 2 * p1 - p2, p3 = i < beads - 2 ? b[i * 3 + 6 + q] : 2 * p2 - p1; c[q] = w[0] * p0 + w[1] * p1 + w[2] * p2 + w[3] * p3; t[q] = w[4] * p0 + w[5] * p1 + w[6] * p2 + w[7] * p3; }
      const l = hypot(t[0], t[1], t[2]) || 1, tx = t[0] / l, ty = t[1] / l, tz = t[2] / l, d = ux * tx + uy * ty + uz * tz; ux -= d * tx; uy -= d * ty; uz -= d * tz; const m = hypot(ux, uy, uz) || 1; ux /= m; uy /= m; uz /= m; const wx = ty * uz - tz * uy, wy = tz * ux - tx * uz, wz = tx * uy - ty * ux;
      for (let k = 0; k < sides; k++, o += 6, a += 3) { const x = form[o], y = form[o + 1], z = form[o + 2], nx = form[o + 3], ny = form[o + 4], nz = form[o + 5]; P[a] = c[0] + ux * x + wx * y + tx * z; P[a + 1] = c[1] + uy * x + wy * y + ty * z; P[a + 2] = c[2] + uz * x + wz * y + tz * z; N[a] = ux * nx + wx * ny + tx * nz; N[a + 1] = uy * nx + wy * ny + ty * nz; N[a + 2] = uz * nx + wz * ny + tz * nz; }
    }
    place.needsUpdate = facing.needsUpdate = true;
  }
  return { mesh, lay };
}
