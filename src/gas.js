// The hot gas over a wood fire, simulated in earnest on a small grid: gas leaves the logs, mixes with air, burns, grows
// hot and light, rises, drags fresh air in from all sides and tears itself into tongues. No flame is drawn or animated
// anywhere – shape, flicker, height and lean all come out of this. flames.js makes it visible, hearth.js feeds it.
//
// Stable fluids (Stam) with an incompressible flow that swells where gas burns, buoyancy, and a push for the small eddies
// a coarse grid would lose. `fuel` is the unburnt share of a cell, `heat` its temperature, 0 for the evening air to 1 for about 1900 K.
const RISE = 13, BURN = .8, MIXED = 5.0, WARM = 3.3, COOL = .5, GLOW = 1.5, SWELL = .62, EDDY = .9, STIR = 14, SWEEPS = 7;

/** Swirls to knock the flow about with: a block of noise that repeats, turned so that it neither gathers nor thins the gas. */
const S = 32, swirl = (() => {
  let seed = 77; const R = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; }, f = t => t * t * t * (t * (t * 6 - 15) + 10), pot = [0, 1, 2].map(() => new Float32Array(S ** 3)), out = [0, 1, 2].map(() => new Float32Array(S ** 3));
  for (const field of pot) for (const [cells, much] of [[4, 1], [8, .5]]) {
    const g = Array.from({ length: cells ** 3 }, () => { const z = R() * 2 - 1, a = R() * 6.283, r = Math.sqrt(1 - z * z); return [r * Math.cos(a), r * Math.sin(a), z]; }), k = cells / S, dot = (i, j, l, x, y, z) => { const q = g[(i % cells) + cells * ((j % cells) + cells * (l % cells))]; return q[0] * x + q[1] * y + q[2] * z; };
    for (let z = 0, c = 0; z < S; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++, c++) {
      const X = x * k, Y = y * k, Z = z * k, i = X | 0, j = Y | 0, l = Z | 0, a = X - i, b = Y - j, d = Z - l, u = f(a), v = f(b), w = f(d); let sum = 0;
      for (let q = 0; q < 8; q++) { const e = q & 1, h = q >> 1 & 1, o = q >> 2; sum += (e ? u : 1 - u) * (h ? v : 1 - v) * (o ? w : 1 - w) * dot(i + e, j + h, l + o, a - e, b - h, d - o); } field[c] += sum * much;
    }
  }
  const at = (x, y, z) => (x & S - 1) + S * ((y & S - 1) + S * (z & S - 1));
  for (let z = 0, c = 0; z < S; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++, c++) for (let q = 0; q < 3; q++) { const s = [[x, y, z], [x, y, z]], A = pot[(q + 2) % 3], B = pot[(q + 1) % 3], move = (axis, by) => { const p = [x, y, z]; p[axis] += by; return at(...p); }; out[q][c] = (A[move((q + 1) % 3, 1)] - A[move((q + 1) % 3, -1)] - B[move((q + 2) % 3, 1)] + B[move((q + 2) % 3, -1)]) * 2.2; }
  return out;
})();
/** For the graphics card: a noise value and the swirl, as bytes. */
export function swirlBytes() { const out = new Uint8Array(S ** 3 * 4); for (let c = 0; c < S ** 3; c++) { for (let q = 0; q < 3; q++) out[c * 4 + q] = Math.max(0, Math.min(255, 127.5 + swirl[q][c] * 90)); out[c * 4 + 3] = Math.max(0, Math.min(255, 127.5 + swirl[0][(c + S * S * 13 + S * 7) % S ** 3] * 90)); } return { data: out, size: S }; }

/** How many circles describe the outline of the flames, from the lowest to the highest. */
export const BANDS = 16;
export function makeGas({ nx, ny, nz, h }) {
  const n = nx * ny * nz, up = nx, back = nx * ny, field = () => new Float32Array(n);
  let u = field(), v = field(), w = field(), fuel = field(), heat = field(), u1 = field(), v1 = field(), w1 = field(), fuel1 = field(), heat1 = field();
  let clock = 0; const p = field(), swell = field(), cx = field(), cy = field(), cz = field(), cm = field(), at = (i, j, k) => i + nx * (j + ny * k), state = { power: 0, x: 0, y: .2, z: 0, tall: 0, low: [0, 0, 0], high: [0, 0, 0], bands: new Float32Array(BANDS * 4) }, rowX = new Float32Array(ny), rowZ = new Float32Array(ny), rowR = new Float32Array(ny);

  // The outermost cells belong to the world outside: air goes in and out there, and the ground lies under the lowest ones.
  function rims() {
    for (const f of [u, v, w]) { const down = f === v ? -1 : 1;
      for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { f[at(i, 0, k)] = down * f[at(i, 1, k)]; f[at(i, ny - 1, k)] = f[at(i, ny - 2, k)]; }
      for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) { f[at(0, j, k)] = f[at(1, j, k)]; f[at(nx - 1, j, k)] = f[at(nx - 2, j, k)]; }
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { f[at(i, j, 0)] = f[at(i, j, 1)]; f[at(i, j, nz - 1)] = f[at(i, j, nz - 2)]; } }
  }
  function advect(dt) {
    const s = dt / h, X = nx - 1.001, Y = ny - 1.001, Z = nz - 1.001;
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1, c = at(1, j, k); i < nx - 1; i++, c++) {
      let x = i - s * u[c], y = j - s * v[c], z = k - s * w[c]; x = x < 0 ? 0 : x > X ? X : x; y = y < .5 ? .5 : y > Y ? Y : y; z = z < 0 ? 0 : z > Z ? Z : z;
      const a = x | 0, b = y | 0, d = z | 0, fx = x - a, fy = y - b, fz = z - d, o = a + nx * (b + ny * d), gx = 1 - fx, gy = 1 - fy, gz = 1 - fz, q = gx * gy, r = fx * gy, e = gx * fy, m = fx * fy;
      const q0 = q * gz, q1 = r * gz, q2 = e * gz, q3 = m * gz, q4 = q * fz, q5 = r * fz, q6 = e * fz, q7 = m * fz, o1 = o + 1, o2 = o + up, o3 = o2 + 1, o4 = o + back, o5 = o4 + 1, o6 = o4 + up, o7 = o6 + 1;
      u1[c] = q0 * u[o] + q1 * u[o1] + q2 * u[o2] + q3 * u[o3] + q4 * u[o4] + q5 * u[o5] + q6 * u[o6] + q7 * u[o7];
      v1[c] = q0 * v[o] + q1 * v[o1] + q2 * v[o2] + q3 * v[o3] + q4 * v[o4] + q5 * v[o5] + q6 * v[o6] + q7 * v[o7];
      w1[c] = q0 * w[o] + q1 * w[o1] + q2 * w[o2] + q3 * w[o3] + q4 * w[o4] + q5 * w[o5] + q6 * w[o6] + q7 * w[o7];
      const t = q0 * heat[o] + q1 * heat[o1] + q2 * heat[o2] + q3 * heat[o3] + q4 * heat[o4] + q5 * heat[o5] + q6 * heat[o6] + q7 * heat[o7]; heat1[c] = t;
      fuel1[c] = t > .001 ? q0 * fuel[o] + q1 * fuel[o1] + q2 * fuel[o2] + q3 * fuel[o3] + q4 * fuel[o4] + q5 * fuel[o5] + q6 * fuel[o6] + q7 * fuel[o7] : 0;
    }
    [u, u1, v, v1, w, w1, fuel, fuel1, heat, heat1] = [u1, u, v1, v, w1, w, fuel1, fuel, heat1, heat];
  }
  /** Gas burns where it has met air: slowly in the rich core, quickly at the edges. Soot glows its heat away. Whatever is heated swells. */
  function burn(dt) {
    for (let c = 0; c < n; c++) {
      let f = fuel[c], t = heat[c]; const before = t; if (t < 1e-3) { swell[c] = 0; heat[c] = fuel[c] = 0; continue; }
      const gone = Math.min(f, dt * f * (BURN + MIXED * f * (1 - f)) * (t > .12 ? 1 : t * 8)); f -= gone; if (f < .012) f = 0; t += gone * WARM; t -= dt * t * (COOL + GLOW * t * t * t); if (t > 1.2) t = 1.2;
      fuel[c] = f; heat[c] = t; swell[c] = SWELL * 5 * (t - before) / dt / (1 + 5 * t);
    }
  }
  function eddies(dt) {
    const s = .5 / h;
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1, c = at(1, j, k); i < nx - 1; i++, c++) {
      if (heat[c] < .008) { cm[c] = 0; continue; }
      const x = s * ((w[c + up] - w[c - up]) - (v[c + back] - v[c - back])), y = s * ((u[c + back] - u[c - back]) - (w[c + 1] - w[c - 1])), z = s * ((v[c + 1] - v[c - 1]) - (u[c + up] - u[c - up])); cx[c] = x; cy[c] = y; cz[c] = z; cm[c] = Math.sqrt(x * x + y * y + z * z);
    }
    // Eddies the grid cannot hold ride up with the gas and grow with its speed.
    const e = EDDY * h * dt, ride = clock * 1.3 / h, near = 32 * h / .62, lift = Math.floor(ride * near), stir = STIR * dt;
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1, c = at(1, j, k); i < nx - 1; i++, c++) {
      const t = heat[c]; if (t < .02) continue; let gx = cm[c + 1] - cm[c - 1], gy = cm[c + up] - cm[c - up], gz = cm[c + back] - cm[c - back]; const l = e / (Math.sqrt(gx * gx + gy * gy + gz * gz) + 1e-3); gx *= l; gy *= l; gz *= l;
      const q = ((i * near) & 31) + 32 * (((j * near - lift) & 31) + 32 * ((k * near + (clock * 5 | 0)) & 31)), m = stir * (t < .5 ? t * 2 : 1);
      u[c] += gy * cz[c] - gz * cy[c] + swirl[0][q] * m; v[c] += gz * cx[c] - gx * cz[c] + swirl[1][q] * m * .6; w[c] += gx * cy[c] - gy * cx[c] + swirl[2][q] * m;
    }
  }
  /** Pressure keeps the flow whole. */
  function project() {
    const s = .5 * h, over = 1.65 / 6, wide = h * h;
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1, c = at(1, j, k); i < nx - 1; i++, c++) cm[c] = (u[c + 1] - u[c - 1] + v[c + up] - v[c - up] + w[c + back] - w[c - back]) * s - swell[c] * wide;
    for (let sweep = 0; sweep < SWEEPS; sweep++) for (let k = 1; k < nz - 1; k++) { for (let i = 1; i < nx - 1; i++) p[at(i, 0, k)] = p[at(i, 1, k)];
      for (let j = 1; j < ny - 1; j++) for (let i = 1, c = at(1, j, k); i < nx - 1; i++, c++) p[c] += (p[c - 1] + p[c + 1] + p[c - up] + p[c + up] + p[c - back] + p[c + back] - cm[c] - 6 * p[c]) * over; }
    const g = .5 / h; for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1, c = at(1, j, k); i < nx - 1; i++, c++) { u[c] -= g * (p[c + 1] - p[c - 1]); v[c] -= g * (p[c + up] - p[c - up]); w[c] -= g * (p[c + back] - p[c - back]); }
  }
  function drive(dt, windX, windZ) {
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) {
      const open = Math.min(1, j * h / .45), gx = windX * (.25 + .75 * open), gz = windZ * (.25 + .75 * open), rim = k < 3 || k > nz - 4;
      for (let i = 1, c = at(1, j, k); i < nx - 1; i++, c++) { v[c] += dt * RISE * heat[c]; const hold = rim || i < 3 || i > nx - 4 ? .2 : dt * .8; u[c] += (gx - u[c]) * hold; w[c] += (gz - w[c]) * hold; }
    }
  }
  /** The outline: a circle around whatever can be seen in each row of cells, gathered into bands that overlap. */
  function outline(y1) {
    for (let j = 0; j < ny; j++) {
      let a0 = nx, a1 = -1, b0 = nz, b1 = -1; if (j <= y1 + 1) for (let k = 0; k < nz; k++) for (let i = 0, c = at(0, j, k); i < nx; i++, c++) if (fuel[c] > .045 && heat[c] > .2) { if (i < a0) a0 = i; if (i > a1) a1 = i; if (k < b0) b0 = k; if (k > b1) b1 = k; }
      if (a1 < 0) { rowR[j] = -1; continue; } const mx = (a0 + a1) / 2, mz = (b0 + b1) / 2; let far = 0; for (let k = b0; k <= b1; k++) for (let i = a0, c = at(a0, j, k); i <= a1; i++, c++) if (fuel[c] > .045 && heat[c] > .2) far = Math.max(far, (i - mx) ** 2 + (k - mz) ** 2);
      rowX[j] = (mx + .5 - nx / 2) * h; rowZ[j] = (mz + .5 - nz / 2) * h; rowR[j] = (Math.sqrt(far) + .9) * h;
    }
    const span = (state.high[1] - state.low[1]) / (BANDS - 1), { bands } = state;
    for (let i = 0; i < BANDS; i++) { const from = Math.max(0, Math.floor((state.low[1] + span * (i - 1)) / h)), to = Math.min(ny - 1, Math.ceil((state.low[1] + span * (i + 1)) / h) + 1); let x0 = 9, x1 = -9, z0 = 9, z1 = -9;
      for (let j = from; j <= to; j++) if (rowR[j] > 0) { x0 = Math.min(x0, rowX[j] - rowR[j]); x1 = Math.max(x1, rowX[j] + rowR[j]); z0 = Math.min(z0, rowZ[j] - rowR[j]); z1 = Math.max(z1, rowZ[j] + rowR[j]); }
      const x = (x0 + x1) / 2, z = (z0 + z1) / 2; let r = 0; for (let j = from; j <= to; j++) if (rowR[j] > 0) r = Math.max(r, Math.hypot(rowX[j] - x, rowZ[j] - z) + rowR[j]); bands.set(r > 0 ? [x, z, r, 0] : [0, 0, 0, 0], i * 4); }
  }
  /** Adds up what glows: how much, where its middle is, how high it reaches, and the box around it. */
  function measure() {
    let sum = 0, X = 0, Y = 0, Z = 0, top = 0, x0 = nx, x1 = 0, y1 = 0, z0 = nz, z1 = 0;
    for (let k = 0, c = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, c++) { const f = fuel[c]; if (f < .03) continue; const t = heat[c], e = Math.min(1, f * 3) * t * t * t; sum += e; X += e * i; Y += e * j; Z += e * k; if (f > .10 && j > top) top = j; if (i < x0) x0 = i; if (i > x1) x1 = i; if (k < z0) z0 = k; if (k > z1) z1 = k; if (j > y1) y1 = j; }
    const mid = (g, m) => (g + .5 - m / 2) * h; state.power = sum * h * h * h * 60; if (sum > 0) { state.x = mid(X / sum, nx); state.y = (Y / sum - .5) * h; state.z = mid(Z / sum, nz); } state.tall = sum > 0 ? top * h : 0;
    const grow = 1.6, set = (a, x, y, z) => { a[0] = x; a[1] = y; a[2] = z; }; if (sum > 0) { set(state.low, Math.max(-nx / 2, x0 - nx / 2 - grow) * h, 0, Math.max(-nz / 2, z0 - nz / 2 - grow) * h); set(state.high, Math.min(nx / 2, x1 + 1 - nx / 2 + grow) * h, Math.min(ny - 1, y1 + grow) * h, Math.min(nz / 2, z1 + 1 - nz / 2 + grow) * h); } else { set(state.low, 0, 0, 0); set(state.high, 0, 0, 0); }
    outline(y1);
  }
  return {
    nx, ny, nz, h, state, size: [nx * h, ny * h, nz * h], get fuel() { return fuel; }, get heat() { return heat; }, get v() { return v; },
    /** Where gas comes out: cells and how much of it each one gets, for a point on a log (metres from the middle of the ash). */
    port(x, y, z, share = 1) {
      const X = x / h + nx / 2 - .5, Y = Math.max(1, y / h + .5), Z = z / h + nz / 2 - .5, a = Math.floor(X), b = Math.floor(Y), d = Math.floor(Z), cells = [];
      for (let q = 0; q < 8; q++) { const i = a + (q & 1), j = b + (q >> 1 & 1), k = d + (q >> 2), s = (q & 1 ? X - a : 1 - X + a) * (q >> 1 & 1 ? Y - b : 1 - Y + b) * (q >> 2 ? Z - d : 1 - Z + d); if (s > .02 && i >= 0 && k >= 0 && i < nx && k < nz && j < ny) cells.push({ c: at(i, j, k), s: s * share }); } return cells;
    },
    /** Gas from a port for one step: `flow` 0 to about 1.5, `hot` how hot it is when it leaves, and a jet of its own. */
    release(cells, flow, dt, hot = .55, jx = 0, jy = 0, jz = 0) { const k = dt * 30 * (.0622 / h) ** 3; for (const { c, s } of cells) { const more = flow * s * k; fuel[c] = Math.min(1, fuel[c] + more); if (heat[c] < hot) heat[c] += (hot - heat[c]) * Math.min(1, more * 6); u[c] += jx * s; v[c] += jy * s; w[c] += jz * s; } },
    step(dt, windX = 0, windZ = 0) { clock += dt; drive(dt, windX, windZ); rims(); eddies(dt); project(); rims(); advect(dt); burn(dt); measure(); },
    clear() { for (const f of [u, v, w, fuel, heat, p, swell]) f.fill(0); measure(); },
    /** Flow (m/s) and heat at a place, metres from the middle of the ash; null outside. */
    sample(x, y, z, into) { const i = Math.floor(x / h + nx / 2), j = Math.floor(y / h + 1), k = Math.floor(z / h + nz / 2); if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) return null; const c = at(i, j, k); into.x = u[c]; into.y = v[c]; into.z = w[c]; into.heat = heat[c]; into.fuel = fuel[c]; return into; },
    /** For the graphics card: fuel, heat, and how fast it rises (0 to 5 m/s). */
    pack(out) { for (let c = 0, o = 0; c < n; c++, o += 4) { const f = fuel[c], t = heat[c]; out[o] = f * 255; out[o + 1] = t >= 1 ? 255 : t * 255; const s = v[c] * 51; out[o + 2] = s < 0 ? 0 : s > 255 ? 255 : s; } },
  };
}
