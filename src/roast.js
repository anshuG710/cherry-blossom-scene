// How a fish on a skewer browns beside an open fire. Each flank counts on its own: 0 raw, 1 golden, 2 charcoal.
export const GOLDEN = .80, DARK = 1.45, BURNT = 1.70;
export const newRoast = (length = 28) => ({ left: 0, right: 0, facing: 'left', pace: 1 / (6.5 + length * .10) });
const away = f => f.facing === 'left' ? 'right' : 'left';
/** `heat` 1 is a lively fire. The side turned away only warms through; skin that is dark already burns quickly. */
export function roast(f, dt, heat = 1) {
  f[f.facing] = Math.min(2, f[f.facing] + dt * heat * f.pace * (f[f.facing] > DARK ? 1.3 : 1)); f[away(f)] = Math.min(2, f[away(f)] + dt * heat * f.pace * .06);
}
export const turnOver = f => { f.facing = away(f); };
/** What to do now: 'wait', 'turn' it, or it is 'ready'; 'late' when the side by the fire is getting too dark. */
export function advice(f) {
  const here = f[f.facing], there = f[away(f)]; if (here >= GOLDEN && there >= GOLDEN * .9) return here > DARK ? 'late' : 'ready'; return here > DARK ? 'late' : here >= GOLDEN ? 'turn' : 'wait';
}
/** The angler's own opinion, once it is eaten. */
export function verdict({ left, right }) {
  const least = Math.min(left, right), most = Math.max(left, right);
  if (most >= BURNT) return least >= BURNT ? 'burnt to charcoal. The next one will be better' : 'black on one side, but fine on the other';
  if (most < .45) return 'nearly raw. Give the next one more time'; if (least < .55) return 'crisp on one side, still pale on the other'; if (most > DARK) return 'very dark and smoky, but good';
  return 'golden on both sides, crisp and salty. Delicious!';
}
