// The shape of the walkable valley. Everything that stands on it, and the shaders in shared.js, agree on these curves.
export const riverX = z => 5 + 6*Math.sin(z*.031+.4)+2.2*Math.sin(z*.081);
export const riverWidth = z => 3.6 + 1.5*(Math.sin(z*.024+1)+1);
/** How far the river drifts sideways per metre downstream. */
export const riverSlope = z => .186*Math.cos(z*.031+.4)+.1782*Math.cos(z*.081);
const noise = (x,z) => Math.sin(x*.21+Math.sin(z*.13))*Math.cos(z*.19)+.45*Math.sin(x*.63+z*.37)+.18*Math.cos(x*1.4-z*.87);
export function ground(x,z) {
  const bank=Math.abs(x-riverX(z))-riverWidth(z);
  return .22 + Math.min(1,Math.max(0,bank)*.35) * (1.25 + noise(x,z)*.52 + Math.max(0,-z-22)*.033);
}
