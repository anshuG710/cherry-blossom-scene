// Nandi, the bull before the temple: one block of dark stone, sculpted and measured in scripts/realism/build-nandi.py.
import table from '../assets/real/nandi.json' with { type: 'json' };
import { carving, polished, about } from './stone.js';
import { build } from '../performance.js';

let buffer = null, relief = null, stone = null;
export function useNandi(data) { buffer = data.nandi; relief = data.nandiRelief; }
/** Where a string of marigolds comes to lie on him, in his own metres: x to his left, y up from his slab, z the way he looks. */
export const GARLAND = table.garland;
/** How far the slab reaches down below y 0. */
export const SLAB = .1;
export const nandiShape = () => carving(table[build.lite ? 'far' : 'near'], buffer);
/** Hands have rubbed his muzzle, forehead, hump and back, and one knee; somebody has put vermilion on his brow. */
export const nandiStone = () => stone ??= polished('nandi', relief, {
  touch: `${about([0, .70, .735], [.10, .085, .085])}+${about([0, .845, .575], [.085, .075, .085])}+${about([0, .745, .055], [.10, .085, .12])}+.85*${about([0, .50, -.30], [.16, .07, .40])}+.6*${about([.208, .31, .47], [.07, .06, .07])}`,
  paint: `vec3 fromBrow=(vHere-vec3(${table.brow.map(v => v.toFixed(3))}))*vec3(1.15,.80,.80);powder=smoothstep(.030,.012,length(fromBrow)+(vnoise(flat1*95.)-.5)*.017);body=mix(body,vec3(.235,.017,.010)*(.70+.6*speck),powder*.85);`,
  outdoors: { dirt: .10, streak: .16, foot: .22, tint: '#4d5038' },
});
