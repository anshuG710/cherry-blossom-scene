// How high the river stands. Rain in the hills reaches it within the hour and leaves it again over an afternoon (climate.js keeps
// count). Here the picture follows: the level every wave, fish, boat and splash asks for, the silt that turns clear water brown,
// and the dark line it leaves on the banks after it has fallen.
import * as THREE from 'three';
import { flood, FLOOD } from './landscape.js';
import { shared } from './shared.js';

const { clamp, lerp, smoothstep } = THREE.MathUtils, DRIES = .0012;      // metres of wet bank a second that dry again

export function makeSpate(river) {
  const clear = new THREE.Color(), silt = new THREE.Color(), brown = new THREE.Color('#5d492a'); let thick = .52, night = 0;
  function mix() { const mud = smoothstep(flood.rise / FLOOD, .06, .85); river.uniforms.deep.value.copy(clear).lerp(silt.copy(brown).multiplyScalar(1 - night * .82), mud * .9); river.uniforms.thick.value = lerp(thick, Math.max(thick, 2.3), mud); }
  function put(rise) { flood.rise = rise; const u = shared.uFlood.value; u.x = flood.rise; u.y = Math.max(flood.rise, u.y); }
  return {
    /** The light has changed: these are the colours of the river when it runs clear. */
    light(dark) { clear.copy(river.uniforms.deep.value); thick = river.uniforms.thick.value; night = dark; mix(); },
    /** From one frame to the next towards `high`, 0 to 1. */
    update(dt, high) { const u = shared.uFlood.value; u.y = Math.max(flood.rise, u.y - dt * DRIES); const goal = FLOOD * clamp(high, 0, 1), rise = goal + (flood.rise - goal) * Math.exp(-dt * .45); put(goal === 0 && rise < .0015 ? 0 : rise); mix(); },   // down to nothing at last, but never held at nothing while it rises
    /** At once, while nobody is looking. */
    set(high) { flood.rise = FLOOD * clamp(high, 0, 1); shared.uFlood.value.set(flood.rise, flood.rise); mix(); },
    get much() { return flood.rise / FLOOD; },
  };
}
