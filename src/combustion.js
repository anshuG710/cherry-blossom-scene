// What becomes of the wood. Each log dries, gives off gas that burns as flame, turns to charcoal from its hot end, glows
// away and falls into the bed of embers, which ends as ash. Rain soaks and cools it, wind fans it, a new log feeds it.
// Only numbers here: gas.js turns the gas into flames, hearth.js shows the wood.
const { min, max, sqrt, sin } = Math, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), rise = (x, a, b) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const FLAMES = 170, GLOW = 230, EMBERS = 300;                   // seconds a dry log flames, its charcoal lasts, an ember lives
const pole = (deg, r, top, off, thick, split) => { const a = deg * Math.PI / 180, b = a + Math.PI * .96; return { a: [Math.cos(a) * r, thick * .8, Math.sin(a) * r], b: [Math.cos(b) * off, top, Math.sin(b) * off], r: thick, split }; };
/** The lay: five logs lean together over two that cross on the ground. From the cool outer end `a` to the hot one `b`, in metres from the middle. */
export const FIREWOOD = [
  { a: [-.235, .045, .120], b: [.190, .075, -.085], r: .041, split: 1 }, { a: [.060, .050, .255], b: [-.055, .115, -.200], r: .036, split: 0 },
  pole(18, .275, .315, .050, .040, 1), pole(96, .262, .345, .035, .034, 0), pole(163, .280, .300, .060, .043, 1), pole(236, .268, .330, .040, .037, 1), pole(309, .272, .355, .030, .035, 0),
];
/** Where a spot on a log is now: `t` 0 to 1 along it. Burnt wood is shorter, thinner and has sunk. hearth.js says the same to the graphics card. */
export function onLog({ a, b, r }, mass, t, into = [0, 0, 0]) {
  const long = .42 + .58 * rise(mass, 0, .85), low = .30 + .70 * rise(mass, .10, .60); for (let i = 0; i < 3; i++) into[i] = a[i] + (b[i] - a[i]) * t * long; into[1] = max(r * .4, into[1] * low); return into;
}

export function makeCombustion(random = Math.random) {
  const wood = () => ({ mass: 1, wet: .10 + .10 * random(), char: 0, heat: 0, gas: 0 }), logs = FIREWOOD.map(wood);
  const s = { logs, coals: 0, coalHeat: 0, ash: 0, stain: .35, power: 0, smoke: 0, steam: 0, stones: 0, burning: false, pops: [] }; let kindling = 0, clock = 0, tended = 0, due = 1;
  Object.defineProperty(s, 'fuel', { get: () => logs.reduce((sum, log) => sum + log.mass, 0) / logs.length });
  Object.assign(s, {
    light() { if (s.burning) return; if (s.fuel < .3) logs.forEach((log, i) => Object.assign(log, wood())); s.burning = true; kindling = 1; },
    /** A fresh log goes where the most has burnt away; what was left of the old one joins the embers. */
    feed() { const log = logs.reduce((a, b) => a.mass <= b.mass ? a : b); s.coals = min(1.2, s.coals + log.mass * .12); Object.assign(log, wood()); log.heat = .2 * s.coalHeat; if (s.burning) kindling = max(kindling, .45); return logs.indexOf(log); },
    /** Somebody minds the fire: they spread it so that it lasts. */
    tend() { tended = 1; },
    step(dt, { rain = 0, air = 0 } = {}) {
      clock += dt; s.pops.length = 0; tended = max(0, tended - dt * .5); kindling = max(0, kindling - dt / 24); let sum = 0, damp = 0, steam = 0, share = 0; for (const log of logs) sum += log.gas; const flames = sum / logs.length, slow = tended ? s.fuel < .40 ? 0 : .30 : 1, fan = .7 + .5 * min(1.2, air);
      logs.forEach((log, i) => {
        // Warmed by the others, by the embers and at first by twigs; cooled by what water has to boil away first.
        const around = s.burning ? clamp(.95 * flames + .62 * s.coalHeat + kindling * rise(clock, 0, 1) * 1.15 + .22 * log.heat - .30 * rain, 0, 1.15) : .4 * s.coalHeat, goal = around * (1 - .75 * log.wet); log.heat += (goal - log.heat) * min(1, dt * (goal > log.heat ? .85 : .16 + .25 * rain));
        const boil = log.heat * log.wet; log.wet = clamp(log.wet - dt * boil * .11 + dt * rain * .010 * (1 - .6 * log.heat), 0, .65); steam += boil * log.mass;
        log.gas = s.burning && log.mass > .06 ? rise(log.heat, .22, .62) * (1 - .85 * log.wet) * max(0, 1 - log.char) ** .55 * (.35 + .65 * rise(log.mass, .05, .5)) : 0;
        const glow = log.mass > 0 ? log.char * log.heat * fan * rise(log.mass, 0, .25) : 0; log.char = min(1, log.char + dt * slow * log.gas / FLAMES * 1.15); const gone = dt * slow * (log.gas * .55 / FLAMES + glow / GLOW); log.mass = max(0, log.mass - gone);
        s.coals = min(1.2, s.coals + dt * glow * (.25 + .75 * slow) / GLOW * 1.8 + (log.gas > .3 ? dt / 210 : 0)); damp += log.gas * log.wet; share += log.gas;
        if (log.mass < .06 && log.mass > 0) { log.mass = 0; s.coals = min(1.2, s.coals + .05); s.pops.push({ log: i, t: .5, strength: 1 }); }
        // Trapped steam and sap burst the wood: that is the crack one hears, and the sparks one sees.
        if (random() < dt * log.gas * (.16 + 1.5 * log.wet + .10 * log.char)) s.pops.push({ log: i, t: .25 + .75 * random(), strength: random() ** 2 });
      });
      if (s.coalHeat > .3 && random() < dt * .35 * s.coalHeat) s.pops.push({ log: -1, t: random(), strength: .3 * random() });
      const goal = s.burning ? min(1, sqrt(s.coals) * (.62 + .30 * fan) + .45 * flames) * (1 - .45 * rain) : 0; s.coalHeat += (goal - s.coalHeat) * min(1, dt * (goal > s.coalHeat ? .22 : .05 + .10 * rain)); const eaten = min(s.coals, dt * slow * (.30 + .85 * s.coals) * min(1, .15 + s.coalHeat) * fan / EMBERS); s.coals -= eaten; s.ash = min(1, s.ash + eaten * .8 + dt * flames / 900); s.stain = min(1, s.stain + dt * flames / 160);
      const draught = 1 - .28 * rain, twigs = kindling * rise(clock, .1, 1.1) * .55; if (s.burning) { due -= dt; } s.power = s.burning ? (share / logs.length * 1.12 + twigs) * draught : 0; s.twigs = twigs * draught;
      // Clean flames hardly smoke. Damp wood, rain and a fire that starves do.
      s.smoke = s.burning ? clamp(.10 + damp * .55 + .45 * rain * rise(s.coalHeat + flames, .05, .5) + .5 * rise(s.fuel, .02, .3) * (1 - rise(s.power, .05, .45)) + kindling * .15) : clamp(s.coalHeat * .8) * .5;
      s.stones += (min(1, .9 * flames + .5 * s.coalHeat) - s.stones) * dt / 26; s.steam = clamp(steam * .16 + rain * (.35 * s.coalHeat + .5 * s.stones)); if (s.burning && clock > 8 && s.power < .03 && s.coalHeat < .12) { s.burning = false; }
      if (!s.burning && !s.coalHeat) clock = 0; return s;
    },
  }); return s;
}
