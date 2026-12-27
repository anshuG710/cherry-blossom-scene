// How a fish on a skewer cooks beside an open fire. Each flank has its own skin temperature: heat from the flames and the
// embers warms it, air cools it, and as long as it is wet it cannot get much hotter than boiling water. Once dry it browns,
// faster the hotter it is, then chars. Browning runs from 0 raw over 1 golden to 2 charcoal.
export const GOLDEN = .80, DARK = 1.45, BURNT = 1.70;
const { min, max } = Math, AIR = 22;
export const newRoast = (length = 28) => ({ left: 0, right: 0, facing: 'left', pace: 1 / (6.6 + length * .10), skin: { left: 12, right: 12 }, wet: { left: 1, right: 1 }, steam: 0 });
const away = f => f.facing === 'left' ? 'right' : 'left';
/** `heat`: what falls on each flank, { left, right }, 1 being a lively fire a hand's breadth away; or one number for the flank that faces the fire. */
export function roast(f, dt, heat = 1) {
  const q = typeof heat === 'number' ? { [f.facing]: heat, [away(f)]: heat * .06 } : heat; f.steam = 0;
  for (const side of ['left', 'right']) {
    const goal = AIR + 168 * max(0, q[side]) ** .45; let t = f.skin[side]; t += (goal - t) * min(1, dt * (goal > t ? .85 : .5));
    // Water boils off first, and carries the heat away with it.
    if (f.wet[side] > 0 && t > 100) { const boil = min(f.wet[side], dt * (t - 100) / 62); f.wet[side] -= boil; t = 100 + (t - 100) * (1 - .8 * f.wet[side]); f.steam = max(f.steam, .35 + .65 * f.wet[side]); }
    f.skin[side] = t; const hot = max(0, t - 112) / 78; f[side] = min(2, f[side] + dt * f.pace * hot ** 1.3 * (f[side] > DARK ? .9 : f[side] > GOLDEN ? .5 : 1));                 // a crisp skin takes its time to darken
    if (hot > .5) f.steam = max(f.steam, f[side] > DARK ? .8 : .22);
  }
}
export const turnOver = f => { f.facing = away(f); };
/** What to do now: 'wait', 'turn' it, or it is 'ready'; 'late' when the side by the fire is getting too dark. */
export function advice(f) {
  const here = f[f.facing], there = f[away(f)]; if (here >= GOLDEN && there >= GOLDEN * .9) return here > DARK ? 'late' : 'ready'; return here > DARK ? 'late' : here >= GOLDEN ? 'turn' : 'wait';
}
/** The angler's own opinion, once it is eaten. */
export function verdict({ left, right }) {
  const least = min(left, right), most = max(left, right);
  if (most >= BURNT) return least >= BURNT ? 'burnt to charcoal. The next one will be better' : 'black on one side, but fine on the other';
  if (most < .45) return 'nearly raw. Give the next one more time'; if (least < .55) return 'crisp on one side, still pale on the other'; if (most > DARK) return 'very dark and smoky, but good';
  return 'golden on both sides, crisp and salty. Delicious!';
}
