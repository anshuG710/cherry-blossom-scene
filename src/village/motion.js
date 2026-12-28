// Movements of real people (scripts/village/build-motion.py; CMU and 100STYLE motion capture), played back as poses. A walk is a
// blend of strides captured at different speeds, all in step; everything else is a take that can loop, be scrubbed or be entered
// at whichever moment lies closest to how the body already is.
import table from '../assets/real/motion.json' with { type: 'json' };
import { SIZE, HIP, PELVIS, TRUNK, HEAD, FOOT, HAND, CHEST, SHRUG, POLE, CURL, THUMB, ANKLE, lerp, sm, clamp } from './skeleton.js';

// The walkers who were filmed had other hips and thighs than ours. Feet moved this much forward and hips this much up give our legs
// the knee of a healthy walk: nearly straight at heel-strike, some 17° as the weight comes on, straight again before push-off.
const FIT = { walk: [.030, .015], stroll: [.055, -.010], brisk: [.095, .015], stride: [.030, .025], hurry: [.080, .010], jog: [-.060, .025], run: [-.045, .020] };
const CH = table.channels, N = CH.length, W = N + 2, clips = {}; let data = null;
export function useMotion(buffer) { data = buffer; for (const k in clips) delete clips[k]; }
export const known = name => name in table.clips, names = Object.keys(table.clips);
export function clip(name) {
  if (clips[name]) return clips[name]; const r = table.clips[name], low = new Float32Array(data, r.at, W), span = new Float32Array(data, r.at + W * 4, W), raw = new Uint16Array(data, r.at + W * 8, r.n * W), F = new Float32Array(r.n * W);
  for (let i = 0; i < r.n; i++) for (let k = 0; k < W; k++) F[i * W + k] = low[k] + raw[i * W + k] / 65535 * span[k];
  const fit = FIT[name]; if (fit) for (let i = 0; i < r.n; i++) for (const [k, d] of [[FOOT[0] + 2, fit[0]], [FOOT[1] + 2, fit[0]], [HIP + 1, fit[1]], [HAND[0] + 1, fit[1]], [HAND[1] + 1, fit[1]]]) F[i * W + CH.indexOf(k)] += d;
  return clips[name] = { name, F, n: r.n, fps: r.fps, loop: !!r.loop, stride: r.stride, seconds: r.loop ? r.n / r.fps : (r.n - 1) / r.fps, speed: r.stride ? r.stride / (r.n / r.fps) : 0 };
}
/** Pose of `c` at frame `f` (fractions welcome) into P; smooth through four frames. Returns how firmly each foot stands in `load`. */
function read(c, f, P, load, weight = 1, add = false) {
  const n = c.n, F = c.F; let i = Math.floor(f), t = f - i, a, b, d, e; if (c.loop) { i = ((i % n) + n) % n; a = (i + n - 1) % n; b = i; d = (i + 1) % n; e = (i + 2) % n; } else { if (f <= 0) { i = 0; t = 0; } if (i >= n - 1) { i = n - 1; t = 0; } a = Math.max(0, i - 1); b = i; d = Math.min(n - 1, i + 1); e = Math.min(n - 1, i + 2); }
  const t2 = t * t, t3 = t2 * t, wa = (-t3 + 2 * t2 - t) * .5, wb = (3 * t3 - 5 * t2 + 2) * .5, wd = (-3 * t3 + 4 * t2 + t) * .5, we = (t3 - t2) * .5; a *= W; b *= W; d *= W; e *= W;
  for (let k = 0; k < N; k++) { const v = (F[a + k] * wa + F[b + k] * wb + F[d + k] * wd + F[e + k] * we) * weight; if (add) P[CH[k]] += v; else P[CH[k]] = v; }
  if (load) for (let k = 0; k < 2; k++) { const v = lerp(F[b + N + k], F[d + N + k], t) * weight; load[k] = add ? load[k] + v : v; }
}
/** A take at `seconds`. */
export function play(name, seconds, P, load = null) { const c = clip(name); P.fill(0); read(c, seconds * c.fps, P, load); relax(P); return c; }
/** Lay a take over P: only `channels`, by `w`. Hands and hips move by what the take adds to `base`, its first frame, when `relative`. */
const scratch = new Float32Array(SIZE);
export function overlay(name, seconds, P, channels, w = 1, load = null) { const c = clip(name); scratch.fill(0); read(c, seconds * c.fps, scratch, load); relax(scratch); for (const k of channels) P[k] += (scratch[k] - P[k]) * w; return scratch; }
export function relax(P, curl = .30) { P[CURL] = P[CURL + 1] = curl; P[THUMB] = P[THUMB + 1] = .25; }

// ── Walking ──────────────────────────────────────────────────────────────────
// Two people's worth of plain walks, so a crowd does not march in step; past 2.2 body units a second anyone breaks into a jog.
const LADDERS = [['amble', 'walk', 'brisk', 'hurry'], ['amble', 'stroll', 'stride', 'hurry']], RUNS = ['jog', 'run'];
const UP = [HIP, HIP + 1, HIP + 2, ...[0, 1, 2].flatMap(i => [PELVIS + i, TRUNK + i, HEAD + i, CHEST + i]), ...HAND.flatMap(h => [0, 1, 2, 3, 4, 5, 6].map(i => h + i)), ...SHRUG.flatMap(s => [s, s + 1]), ...POLE.flatMap(p => [p, p + 1])], styled = new Float32Array(SIZE), plain = new Float32Array(SIZE);
/** One moment of a walk. `v` body units a second, `phase` in strides, `style` { name: weight }. Returns the length of a stride. */
export function gait(P, load, v, phase, { ladder = 0, style = null, running = null } = {}) {
  P.fill(0); load[0] = load[1] = 0; const L = LADDERS[ladder % 2], run = running ?? sm((v - 2.15) / .22); let stride = 0;
  const pair = (list, w) => { if (w <= 0) return; let i = 0; while (i < list.length - 2 && v > clip(list[i + 1]).speed) i++; const a = clip(list[i]), b = clip(list[i + 1]), t = clamp((v - a.speed) / (b.speed - a.speed)); read(a, phase * a.n, P, load, w * (1 - t), true); read(b, phase * b.n, P, load, w * t, true); stride += w * lerp(a.stride, b.stride, t); };
  pair(L, 1 - run); pair(RUNS, run); const slow = clip('amble').speed; if (v < slow) stride *= lerp(.55, 1, sm(v / slow));
  if (style) { plain.fill(0); read(clip('amble'), phase * 32, plain, null); for (const name in style) { const w = style[name]; if (w < .01) continue; styled.fill(0); const c = clip(name); read(c, phase * c.n, styled, null); for (const k of UP) P[k] += (styled[k] - plain[k]) * w; } }
  // Slower than the slowest take: the same step, only shorter, lower and flatter.
  if (v < slow) { const k = lerp(.55, 1, sm(v / slow)), low = Math.max(k, .5 + .5 * k); for (const f of FOOT) { P[f + 2] *= k; P[f + 1] = ANKLE + (P[f + 1] - ANKLE) * low; P[f + 3] *= k; } for (const h of HAND) P[h + 2] = .03 + (P[h + 2] - .03) * k; P[HIP + 2] *= k; P[PELVIS + 1] *= k; }
  relax(P, .34 + run * .3); return stride;
}
/** Skipping and hopping keep their own legs. */
export function skip(P, load, phase) { const c = clip('skip'); P.fill(0); read(c, phase * c.n, P, load); relax(P); return c.stride; }

// ── Finding the right moment ─────────────────────────────────────────────────
// Matching: of all the frames a take could be entered at, the one whose feet, hands and hips are nearest to where they are and
// going where they are going. Features are worked out once per take.
const KEYS = [[HIP, 2], [HIP + 1, 2], [HIP + 2, 2], ...FOOT.flatMap(f => [[f, 3], [f + 1, 2], [f + 2, 3]]), ...HAND.flatMap(h => [[h, 1.2], [h + 1, 1.2], [h + 2, 1.2]]), [TRUNK, .5], [TRUNK + 1, .4], [HEAD + 1, .15]], K = KEYS.length;
function features(c) { if (c.keys) return c.keys; const at = KEYS.map(([k]) => CH.indexOf(k)), M = new Float32Array(c.n * K * 2); for (let i = 0; i < c.n; i++) { const p = c.loop ? (i + c.n - 1) % c.n : Math.max(0, i - 1), q = c.loop ? (i + 1) % c.n : Math.min(c.n - 1, i + 1); for (let k = 0; k < K; k++) { M[(i * 2) * K + k] = c.F[i * W + at[k]]; M[(i * 2 + 1) * K + k] = (c.F[q * W + at[k]] - c.F[p * W + at[k]]) * c.fps * .5; } } return c.keys = M; }
/** { name, seconds, cost } of the best entry into any of `list`, given the pose and its velocity; `from`..`to` limits it to part of each take. */
export function match(list, P, V, from = 0, to = 1) {
  let best = null, least = Infinity; for (const name of list) { const c = clip(name), M = features(c), a = Math.floor(from * (c.n - 1)), b = Math.floor(to * (c.n - 1)); for (let i = a; i <= b; i++) { let cost = 0; const o = i * 2 * K; for (let k = 0; k < K && cost < least; k++) { const [ch, w] = KEYS[k], d = (P[ch] - M[o + k]) * w, e = V ? (V[ch] - M[o + K + k]) * w * .12 : 0; cost += d * d + e * e; } if (cost < least) { least = cost; best = { name, seconds: i / c.fps, cost }; } } } return best;
}
