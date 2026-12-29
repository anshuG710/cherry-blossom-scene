// Every bird is the same net of points, pulled into the shape of its kind: a body turned along a curved spine, wings whose
// feathers hang on arm and hand, a fan of tail feathers, legs, bill and eyes. Because the net is the same for all, one
// draw call serves every bird in the valley; where each point goes is looked up in a table, once per posture.
const { PI, sin, cos, min, max, abs, atan2, hypot } = Math;
export const POSES = ['sit', 'fly', 'feed'], BODY = 0, COVERT = 1, FEATHER = 2, TAIL = 3, BILL = 4, LEG = 5, EYE = 6;
const mix = (a, b, t) => a + (b - a) * t, ease = t => { t = min(1, max(0, t)); return t * t * (3 - 2 * t); };
const along = (list, t) => { const f = min(1, max(0, t)) * (list.length - 1), i = min(list.length - 2, Math.floor(f)); return mix(list[i], list[i + 1], ease(f - i) * .5 + (f - i) * .5); };
export const DETAIL = { full: { trunk: 13, neck: 9, head: 10, round: 16, eye: 9, primaries: 10, secondaries: 8, rows: 4, span: 8, chord: 6, tail: 6, leg: 5 }, lite: { trunk: 7, neck: 5, head: 6, round: 8, eye: 5, primaries: 6, secondaries: 5, rows: 3, span: 5, chord: 4, tail: 3, leg: 4 } };

/** The net itself: which points make a triangle, and what each point belongs to. `part`: kind of part, side, place along it, weight of the head; `uv` in the kind's picture. */
export function net(d) {
  const part = [], uv = [], index = [], lips = []; let n = 0;
  const add = (p, side, t, w, u, v) => { part.push(p, side, t, w); uv.push(u, v); return n++; };
  const quads = (first, rows, cols, flip = false) => { for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) { const a = first + r * cols + c, b = a + 1, e = a + cols, f = e + 1; flip ? index.push(a, e, b, b, e, f) : index.push(a, b, e, b, f, e); } };
  // Body: rings from the root of the tail to the root of the bill. The picture holds one half, belly to back.
  const rings = d.trunk + d.neck + d.head; { const first = n; for (let r = 0; r < rings; r++) for (let c = 0; c <= d.round; c++) { const a = c / d.round, v = ringV(d, r), w = r < d.trunk ? 0 : min(1, (r - d.trunk + 1) / d.neck); add(BODY, 0, r, w, (1 - abs(1 - 2 * a)) * .5 * .97 + .0075, v); } quads(first, rings, d.round + 1); const end = add(BODY, 0, rings, 1, .25, .995), last = first + (rings - 1) * (d.round + 1); for (let c = 0; c < d.round; c++) index.push(last + c, last + c + 1, end); }
  for (const s of [-1, 1]) {
    // Forewing: one sheet wrapped round the leading edge, underside first.
    { const first = n; for (let i = 0; i < d.span; i++) for (let j = 0; j < d.chord; j++) { const u = i / (d.span - 1), v = d.chord === 6 ? [-.62, -.3, 0, .22, .6, 1][j] : [-.6, 0, .45, 1][j]; add(COVERT, s, u, v, v < 0 ? .56 + .06 * (v + 1) : .51 + u * .48, v < 0 ? .94 : .015 + v * .345); } quads(first, d.span, d.chord, s > 0); }
    const feathers = (kind, count, u0) => { for (let i = 0; i < count; i++) { const first = n; for (let r = 0; r < d.rows; r++) for (const c of [0, 1]) add(kind, s, i / (count - 1), 0, u0(i) + .004 + c * .117, .385 + (r / (d.rows - 1)) * .48); quads(first, d.rows, 2, s > 0); } };
    feathers(FEATHER, d.primaries, () => .5); feathers(FEATHER, d.secondaries, () => .625); feathers(TAIL, d.tail, i => i === d.tail - 1 ? .875 : .75);
    { const first = n; for (let r = 0; r < d.leg; r++) for (let c = 0; c < 5; c++) add(LEG, s, r / (d.leg - 1) * 2, 0, .77, .90 + .08 * r / d.leg); quads(first, d.leg, 5); for (let toe = 0; toe < 4; toe++) { const a = n; for (let r = 0; r < 3; r++) for (const c of [0, 1]) add(LEG, s, 2 + r * .25, toe * 10 + c, .77, .985); quads(a, 3, 2); } }
    { const first = n; const E = d.eye; add(EYE, s, 0, 1, .845, .94); for (let r = 0; r < 2; r++) for (let c = 0; c < E; c++) add(EYE, s, r ? 1 : .6, 1, r ? .875 : .85, .94); for (let c = 0; c < E; c++) { const e = (c + 1) % E, a = first + 1 + c, b = first + 1 + e; s > 0 ? index.push(first, b, a, a, b, a + E, b, b + E, a + E) : index.push(first, a, b, a, a + E, b, b, a + E, b + E); } }
  }
  for (const jaw of [1, -1]) { const first = n; for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) add(BILL, jaw, r / 3, 1, jaw > 0 ? .64 + .05 * c / 4 : .70 + .05 * c / 4, .90 + .08 * r / 3); quads(first, 4, 5, jaw < 0); lips.push(first); }
  return { part: new Float32Array(part), uv: new Float32Array(uv), index: new Uint16Array(index), count: n };
}
const ringV = (d, r) => r < d.trunk ? r / (d.trunk - 1) * .5 : r < d.trunk + d.neck ? .5 + (r - d.trunk + 1) / d.neck * .12 : .62 + (r - d.trunk - d.neck + 1) / d.head * .36;

/** Where the points of `net` lie on one kind of bird in one posture, with their normals, and the joints the shader turns them about. */
export function mould(kind, poseName, d, points) {
  const p = kind[poseName], [L, W, H] = kind.trunk, [nl, nr] = kind.neck, [hl, hr] = kind.head, [bl, bd, hook] = kind.bill, [span, broad, arm, point] = kind.wing, [tl, fork, streamer, tw] = kind.tail, [stand, thick] = kind.leg, flying = poseName === 'fly', at = new Float32Array(points.count * 4); let n = 0;
  const put = (x, y, z, w = 0) => { at.set([x, y, z, w], n++ * 4); };
  // ── The spine: a chain of short steps, each with its own slope. The body's middle stays at the origin. ──
  const steps = d.trunk + d.neck + d.head, spine = [], rad = [];
  { let y = 0, z = 0; const push = (a, side, up, down) => { spine.push([y, z, a]); rad.push([side, up, down]); };
    const breast = [.10, .46, .80, .98, 1, .88, .62], last = p.neck[0];
    for (let r = 0; r < d.trunk; r++) { const u = r / (d.trunk - 1), bend = ease((u - .72) / .5) * .45, a = mix(p.tilt, last, bend), g = along(breast, u), end = mix(g, max(g, nr / W), ease((u - .7) / .3)); if (r) { y += sin(a) * L / (d.trunk - 1); z += cos(a) * L / (d.trunk - 1); } push(a, W * end, H * end * .92, H * end * 1.06); }
    const foot = rad[d.trunk - 1];
    for (let r = 0; r < d.neck; r++) { const u = (r + 1) / d.neck, a = along([mix(p.tilt, last, .45), ...p.neck, p.head], u * .96), g = ease(min(1, u * (nl > L * .5 ? 1.75 : 1)) ** (nl > L * .5 ? .8 : 1)); y += sin(a) * nl / d.neck; z += cos(a) * nl / d.neck; push(a, mix(foot[0], nr, g), mix(foot[1], nr, g), mix(foot[2], nr * 1.03, g)); }
    const from = along([mix(p.tilt, last, .45), ...p.neck, p.head], .96);
    for (let r = 0; r < d.head; r++) { const u = (r + 1) / d.head, a = mix(from, p.head, ease(u * 2.2)), dome = Math.sqrt(max(0, 1 - ((u - .46) / .60) ** 2)), base = mix(nr, bd * 1.25, ease((u - .25) / .75)), k = max(base, hr * dome * (1 - .10 * u)); y += sin(a) * hl / d.head; z += cos(a) * hl / d.head; push(a, k * mix(.94, .82, u), k, k * mix(1, .90, u)); }
  }
  const mid = spine[Math.round((d.trunk - 1) * .52)], oy = mid[0], oz = mid[1]; for (const s of spine) { s[0] -= oy; s[1] -= oz; }
  const ring = (r, a) => { const [y, z, t] = spine[r], [side, up, down] = rad[r], c = -cos(a), k = c > 0 ? up : down; return [sin(a) * side, y + c * k * cos(t), z - c * k * sin(t)]; };
  for (let r = 0; r < steps; r++) for (let c = 0; c <= d.round; c++) { const [x, y, z] = ring(r, c / d.round * PI * 2); put(-x, y, z, rad[r][0]); }
  const beak = spine[steps - 1]; put(0, beak[0] + sin(beak[2]) * bd * .2, beak[1] + cos(beak[2]) * bd * .2, 0);
  // ── Skin of the body at `u` along the trunk (0 tail, 1 neck) and `a` around it (0 back, 90 side), for the closed wing to lie on. ──
  const skin = (u, a, lift) => { const f = u * (d.trunk - 1), i = min(d.trunk - 2, max(0, Math.floor(f))), t = f - i, A = spine[i], B = spine[i + 1], y = mix(A[0], B[0], t), z = mix(A[1], B[1], t), tilt = p.tilt, over = min(1, max(.12, 1 + u * 1.6)), side = (u < 0 ? rad[0][0] * over : mix(rad[i][0], rad[i + 1][0], t)) + lift, up = (u < 0 ? rad[0][1] * over : mix(rad[i][1], rad[i + 1][1], t)) + lift, c = cos(a); return [sin(a) * side, y + c * up * cos(tilt), z - c * up * sin(tilt)]; };
  const shoulder = [W * .62, H * .42, L * .20], wrist = [shoulder[0] + span * arm, shoulder[1] + span * .018, shoulder[2] + span * .055 * (1 + max(0, point))], tilted = (x, y, z) => { const t = p.tilt; return [x, y * cos(t) + z * sin(t), z * cos(t) - y * sin(t)]; };
  const rootY = spine[0][0], rootZ = spine[0][1], F = kind.fold / L, deg = PI / 180, drape = kind.drape ?? 0;
  for (const s of [-1, 1]) {
    const lead = u => { const e = u * 1.06, z = u < arm ? mix(shoulder[2] - span * .01, wrist[2], sin(u / arm * PI / 2)) : wrist[2] - span * (.05 + .12 * max(0, point)) * ((u - arm) / (1 - arm)) ** 1.7; return [shoulder[0] + span * u, shoulder[1] + span * .02 * sin(min(1, e) * PI), z]; };
    for (let i = 0; i < d.span; i++) for (let j = 0; j < d.chord; j++) {
      const u = i / (d.span - 1), v = points.part[n * 4 + 3], q = u * (arm + .24 * (1 - arm)), depth = broad * mix(.56, .30, u);
      if (flying) { const [x, y, z] = lead(q), c = abs(v); put(...((a) => [a[0] * s, a[1], a[2]])(tilted(x, y + broad * (v < 0 ? -.012 - .045 * sin(c * PI) : .075 * sin(min(1, c * 1.15) * PI * .92) + .010), z - c * depth)), u); }
      else { const front = [mix(.93, .93 - F * .47, max(0, u - .4) / .6) + .05 * sin(min(1, u / .4) * PI / 2), mix(34, 104, ease(min(1, u / .5))) - 6 * max(0, u - .5)], back = [.93 - F * mix(.36, .60, u), mix(20, 88, u)], e = min(1, abs(v)), a = mix(front[1], back[1], e), z = mix(front[0], back[0], e); const [x, y, w] = skin(z, a * deg, v < 0 ? -W * .25 * e : W * (.05 + .13 * sin(min(1, e + .12) * PI * .8))); put(x * s, y, w, u); }
    }
    // Quills. Each has a root on the arm or the hand and points its own way; closed, they lie one on the other like a fan.
    const vane = (root, tip, wide, up, lift) => { const dx = tip[0] - root[0], dy = tip[1] - root[1], dz = tip[2] - root[2]; let ax = up[1] * dz - up[2] * dy, ay = up[2] * dx - up[0] * dz, az = up[0] * dy - up[1] * dx; const l = hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l; for (let r = 0; r < d.rows; r++) { const t = r / (d.rows - 1), w = wide * (d.rows === 4 ? [.62, 1, .92, .24] : [.7, 1, .3])[r], b = lift * sin(t * PI); for (const c of [-1, 1]) put((root[0] + dx * t + ax * c * w + up[0] * b) * s, root[1] + dy * t + ay * c * w + up[1] * b, root[2] + dz * t + az * c * w + up[2] * b, t); } };
    const quills = (count, hand) => { for (let i = 0; i < count; i++) { const t = i / (count - 1);
      if (flying) {
        const u = hand ? mix(arm, mix(arm, 1, .30), t) : mix(arm, .03, t), [x, y, z] = lead(u), out = hand ? mix(12, 84, t ** .85) * deg : mix(10, -6, t) * deg, hollow = 1 - max(0, .2 - abs(t - .1)) * .4;
        const reach = hand ? mix(broad * .95, span * (1 - arm) * mix(1, .74, max(0, -point)), point > 0 ? t ** 1.3 : 1 - (1 - t) ** 2) * hollow * (point < 0 ? 1 - .10 * -point * max(0, t - .75) * 4 : 1) : broad * mix(.95, .80, t), wide = (hand ? broad * mix(.135, point < -.4 ? .070 : .085, t) : broad * .135) * (12 / (count + 2)) ** .8, back = broad * .10, lay = -.0045 * span * (hand ? -t : t) + .003 * span;
        const root = tilted(x, y + lay, z - back * (hand ? 1 - t * .8 : 1)), tip = tilted(x + sin(out) * reach, y + lay - span * .010 + (hand && point < -.4 ? span * .05 * t * t : 0), z - back - cos(out) * reach); vane(root, tip, wide, tilted(0, 1, 0), -broad * .03);
      } else {
        const far = hand ? .60 + .40 * t * (1 - drape) - drape * .12 : .60 - .06 * t + drape * (.50 - .22 * t + .05 * sin(i * 2.4)), root = [.93 - F * (hand ? .34 : mix(.30, .20, t)), hand ? 92 - 8 * t : mix(88, 30, t)], tip = [.93 - F * far, hand ? mix(66, 50, t) : mix(62, 16, t)], layer = W * (hand ? .055 - .03 * t : .075 + .05 * t), a = skin(root[0], root[1] * deg, layer), b = skin(tip[0], tip[1] * deg, layer), hang = hand ? 0 : drape * H * (1.05 - .35 * t); b[1] -= hang * cos(p.tilt); b[2] += hang * sin(p.tilt) * .4; const m = skin((root[0] + tip[0]) / 2, (root[1] + tip[1]) / 2 * deg, layer), up = [sin((root[1] + tip[1]) / 2 * deg), cos((root[1] + tip[1]) / 2 * deg) * cos(p.tilt), -cos((root[1] + tip[1]) / 2 * deg) * sin(p.tilt)], bow = (m[0] - (a[0] + b[0]) / 2) * up[0] + (m[1] - (a[1] + b[1]) / 2) * up[1] + (m[2] - (a[2] + b[2]) / 2) * up[2];
        vane(a, b, hand ? broad * .085 : broad * .15, up, max(0, bow));
      } } };
    quills(d.primaries, true); quills(d.secondaries, false);
    for (let i = 0; i < d.tail; i++) { const t = (i + .5) / d.tail, a = (flying ? 5 + 13 * t : 1 + 3.2 * t) * deg * (streamer ? .8 : 1), l = tl * (1 + fork * t * t) + (i === d.tail - 1 ? streamer : 0), wide = tw * (i === d.tail - 1 && streamer ? .62 : 1) * (6 / d.tail) ** .6, lay = (1 - t) * tw * .22, tilt = flying ? p.tilt : p.tilt * .72 + drape * .75, back = L * .16, q = (x, y, z) => [x, rootY + y * cos(tilt) + z * sin(tilt), rootZ + z * cos(tilt) - y * sin(tilt)]; const low = flying ? 0 : drape * H * .55; vane(q(tw * .18 * i, H * .06 + lay - low, back), q(tw * .18 * i + sin(a) * l, H * .02 + lay - low, back - cos(a) * (l + back)), wide, [0, cos(tilt), -sin(tilt)], 0); }
    // Legs: feathered thigh, ankle bent backwards, a thin shank, four toes. In the air small birds tuck them up, long-legged ones let them trail.
    { const trail = stand > L * .8, hip = [W * .42, -H * .55, -L * .04], ankle = flying ? trail ? [W * .36, rootY - H * .1, rootZ - stand * .28] : [W * .40, -H * .98, -L * .22] : [W * .44, mix(-H, -stand, trail ? .46 : .42), -L * (trail ? .10 : .20)], foot = flying ? trail ? [W * .32, rootY - H * .1 - stand * .05, rootZ - stand * .82] : [W * .34, -H * .86, -L * .42] : [W * .52, -stand, trail ? 0 : L * .03];
      for (let r = 0; r < d.leg; r++) { const t = r / (d.leg - 1) * 2, a = t < 1 ? hip : ankle, b = t < 1 ? ankle : foot, k = t < 1 ? t : t - 1, w = t < 1 ? mix(thick * 4.2 + W * .10, thick * 1.35, ease(k * 1.25)) : thick * mix(1.3, 1, sin(k * PI)), x = mix(a[0], b[0], k), y = mix(a[1], b[1], k), z = mix(a[2], b[2], k), sl = atan2(b[2] - a[2], a[1] - b[1]); for (let c = 0; c < 5; c++) { const q = c / 4 * PI * 2; put((x + cos(q) * w) * s, y + sin(q) * w * sin(sl), z + sin(q) * w * cos(sl), t); } }
      const long = stand * (trail ? .17 : .46) + thick * 3; for (let toe = 0; toe < 4; toe++) { const a = [-.42, 0, .42, PI][toe], l = long * [.85, 1, .85, .6][toe]; for (let r = 0; r < 3; r++) for (const c of [-1, 1]) { const w = thick * [1.3, 1.1, .5][r] * c, k = l * r / 2, sx = sin(a), cz = cos(a); flying ? put((foot[0] + w + sx * k * .3) * s, foot[1] - k * .25, foot[2] - k * .85, 2) : put((foot[0] + sx * k + cz * w) * s, foot[1] + thick * (.9 - r * .4), foot[2] + cz * k - sx * w, 2); } } }
    // Eyes: two dark beads, a little above the middle of the head.
    { const r = d.trunk + d.neck + Math.round(d.head * (kind.name === 'fukurou' ? .74 : .60)) - 1, owl = kind.name === 'fukurou', [y, z, t] = spine[r], w = rad[r][0], e = hr * (owl ? .17 : kind.big ? .20 : .27), a = owl ? .95 : 1.30, c = [sin(a) * w, y + cos(a) * rad[r][1] * cos(t), z - cos(a) * rad[r][1] * sin(t)], out = owl ? [.42, .05, .9] : [.93, .22, .22], len = hypot(...out), o = out.map(v => v / len), tx = [-o[2], 0, o[0]], ty = [o[1] * tx[2] - o[2] * tx[1], o[2] * tx[0] - o[0] * tx[2], o[0] * tx[1] - o[1] * tx[0]], bead = (a, k, h) => put(...[0, 1, 2].map(i => (c[i] + (tx[i] * cos(a) + ty[i] * sin(a)) * e * k + o[i] * e * h) * (i ? 1 : s)), 0); bead(0, 0, owl ? .85 : .62); for (const [k, h] of [[.62, .44], [1, -.12]]) for (let i = 0; i < d.eye; i++) bead(i / d.eye * PI * 2, k, h); }
  }
  // Bill: an upper and a lower half; the lower one knows how far it lies from the hinge, so that it can open.
  for (const jaw of [1, -1]) for (let r = 0; r < 4; r++) { const u = r / 3, k = (1 - u ** 1.6) * (1 - .12 * u) + .03, drop = hook * bd * (jaw > 0 ? 2.1 * u * u * u : .5 * u * u), len = bl * (jaw > 0 ? 1 : hook > .5 ? .72 : .97) * u - bd * .5, [y, z, a] = beak; for (let c = 0; c < 5; c++) { const q = c / 4 * PI, x = cos(q) * bd * .86 * k * (jaw > 0 ? 1 : .9), h = jaw * sin(q) * bd * k * (jaw > 0 ? 1.05 : .72) - drop; put(x, y + h * cos(a) + len * sin(a), z + len * cos(a) - h * sin(a), jaw < 0 ? max(0, len) : 0); } }
  // ── Normals, from the triangles that meet in a point; the seam under the belly is sewn up. ──
  const normal = new Float32Array(points.count * 4); { const ix = points.index; for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [ix[i] * 4, ix[i + 1] * 4, ix[i + 2] * 4], ux = at[b] - at[a], uy = at[b + 1] - at[a + 1], uz = at[b + 2] - at[a + 2], vx = at[c] - at[a], vy = at[c + 1] - at[a + 1], vz = at[c + 2] - at[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const q of [a, b, c]) { normal[q] += nx; normal[q + 1] += ny; normal[q + 2] += nz; } }
    for (let r = 0; r < steps; r++) { const a = r * (d.round + 1) * 4, b = a + d.round * 4; for (let k = 0; k < 3; k++) normal[a + k] = normal[b + k] = normal[a + k] + normal[b + k]; }
    for (let i = 0; i < normal.length; i += 4) { const l = hypot(normal[i], normal[i + 1], normal[i + 2]) || 1; normal[i] /= l; normal[i + 1] /= l; normal[i + 2] /= l; } }
  const throat = spine[d.trunk + Math.floor(d.neck * .35)], crown = spine[d.trunk + d.neck - 1];
  return { at, normal, joints: { shoulder: tilted(...shoulder), wrist: tilted(...wrist), tail: [0, rootY, rootZ, p.tilt], neck: [0, ...throat], head: [0, ...crown], jaw: [0, ...beak], hip: [W * .42, -H * .55, -L * .04], ankle: stand > L * .8 ? [W * .44, mix(-H, -stand, .46), -L * .10] : [W * .44, mix(-H, -stand, .42), -L * .2] } };
}
