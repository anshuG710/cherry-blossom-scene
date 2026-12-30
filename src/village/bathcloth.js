// What people bathe in at the temple steps. Men wear a dhoti or a checked gamchha from the waist to below the knee; everybody else a long
// cloth wound round the body from under the arms to below the knee, with its end over one shoulder. Like the apron (apron.js) it is a sheet
// sewn onto the rest pose. The same shape is painted on the body underneath (`bathed`), so that far away, in a mirror of water or at
// the seam of a deep bend there is cloth and never anything else.
import * as THREE from 'three';
import { tailor } from './apron.js';
import { smooth, clamp } from './random.js';

const { sin, cos, round, PI } = Math;
/** Top and hem of each, on the figure as it was sculpted. */
export const CLOTH = { dhoti: { top: 1.115, hem: .47 }, wrap: { top: 1.415, hem: .43 } };
/** Half width, half depth and middle of the body at a height, with a finger's breadth of air. */
const ROUND = [[1.42, .172, .130, -.004], [1.34, .172, .132, 0], [1.24, .166, .126, .003], [1.16, .160, .124, .003], [1.10, .182, .133, 0], [1.02, .206, .144, -.002], [.88, .216, .150, 0], [.70, .222, .146, .006], [.55, .224, .154, .006], [.42, .232, .170, .004]];
const shape = y => { let i = 0; while (i < ROUND.length - 2 && y < ROUND[i + 1][0]) i++; const a = ROUND[i], b = ROUND[i + 1], t = clamp((a[0] - y) / (a[0] - b[0])); return [1, 2, 3].map(k => a[k] + (b[k] - a[k]) * t); };

/** Which bones the skin of the trunk hangs on at a point: those of the nearest point of the body that is not an arm. `p`, `j`, `w` are its places, joints and weights. */
export function hangsOn(p, j, w) {
  const list = []; for (let i = 0; i < p.count; i++) { let arm = p.getY(i) < .9; for (let k = 0; k < 4; k++) if (w.array[i * 4 + k] && j.array[i * 4 + k] > 9 && j.array[i * 4 + k] !== 16) arm = true; if (!arm) list.push(i); }
  return (x, y, z) => { let best = 0, least = Infinity; for (const i of list) { const d = (p.getX(i) - x) ** 2 + (p.getY(i) - y) ** 2 + (p.getZ(i) - z) ** 2; if (d < least) { least = d; best = i; } } return [0, 4].map((_, n) => Array.from((n ? w : j).array.subarray(best * 4, best * 4 + 4))); };
}
/** `trunk(x, y, z)` says which bones the skin of the trunk hangs on there: cloth over it goes with it. */
export function sewBathCloth(kind, trunk) {
  const { top, hem } = CLOTH[kind], { sheet, done } = tailor((x, y, z) => {
    if (y > 1.03) return trunk(x, y, z); const right = smooth(-.11, .11, x), legs = smooth(1.05, .84, y), shins = .5 * smooth(.68, .46, y);
    if (shins > 0) { const s = round(255 * shins), l = 255 - s, a = round(l * right), b = round(s * right); return [[4, 5, 6, 7], [l - a, a, s - b, b]]; } const l = round(255 * legs), a = round(l * right); return [[0, 4, 5, 0], [255 - l, l - a, a, 0]];
  });
  const at = (t, y, out = 0) => { const [w, d, m] = shape(y), low = smooth(top - .15, hem, y), fold = low * (.010 * sin(t * 11 + .7) + .006 * sin(t * 23 + 2)); return [sin(t) * (w + fold + out), y, m + cos(t) * (d + fold + out)]; };
  sheet(44, 12, (u, v) => at((u * 2 - 1) * PI, top + (hem - top) * v), 255);
  sheet(44, 1, (u, v) => at((u * 2 - 1) * PI, hem + .050 - .046 * v, .003), 0); sheet(40, 1, (u, v) => at((u * 2 - 1) * PI, top + .004 - .040 * v, .005), kind === 'dhoti' ? 200 : 120);
  // Pleats gathered in front and tucked in at the waist; the wound cloth shows its loose edge there instead.
  if (kind === 'dhoti') sheet(14, 7, (u, v) => { const x = (u * 2 - 1) * (.030 + .052 * v), y = top - .01 + (hem + .03 - top) * v, [, d, m] = shape(y); return [x, y, m + d + .010 + (.007 + .006 * v) * sin(u * PI * 7)]; }, 235);
  else { sheet(3, 9, (u, v) => { const y = top - .02 + (hem + .02 - top) * v, t = .52 + .05 * sin(v * 5) + (u - .5) * .16, p = at(t, y, .008); return p; }, 60); }
  return done();
}
/** GLSL: how much of the bathing cloth covers the body at a rest height `y`, `x` to the side: `kind` 1 dhoti, 2 wrap. */
export const bathed = `float bathed(float kind,vec3 p,float arm){if(arm>.5)return 0.;if(kind<1.5)return step(${CLOTH.dhoti.hem + .03},p.y)*step(p.y,${CLOTH.dhoti.top - .01});return max(step(${CLOTH.wrap.hem + .03},p.y)*step(p.y,${(CLOTH.wrap.top - .008).toFixed(3)}),step(1.38,p.y)*step(.066,p.x)*step(p.x,.158));}
/** The edge of the end that goes over the shoulder is woven darker, like the hem. */
float woven(float kind,vec3 p){return kind<1.5||p.y<1.41?1.:step(.074,p.x)*step(p.x,.150);}`;
/** GLSL: a neck where the collar was and a wrist where the cuff was, as far as the clothes are `gone`. */
export const slimmer = `vec3 slimmer(vec3 at,vec3 p,float arm,float gone,float loose){
  float neck=smoothstep(1.592,1.645,p.y)*(1.-smoothstep(1.69,1.71,p.y))*step(abs(p.x),.135),cuff=step(.5,arm)*smoothstep(1.17,1.00,p.y);
  at.xz=mix(at.xz,vec2(0.,-.018),.37*neck*gone);at.xz=mix(at.xz,vec2(.272*sign(p.x),mix(-.004,.032,smoothstep(1.12,.98,p.y))),.36*loose*cuff*gone);return at;}`;
