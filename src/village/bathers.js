// Whoever stands in the river at the temple steps. The pose says what the body does (rites.js); what the water makes of it is
// here: rings and drops when a head goes under and comes up again, a handful flung by a child, the splash that is heard, and
// clothes that stay dark and heavy for a while afterwards.
import { waterAt } from '../landscape.js';
import { shared } from '../shared.js';
import { build } from '../performance.js';
import { makeSpray } from '../spray.js';
import { clamp, smooth } from './random.js';

/** Village minutes until somebody who has bathed is dry again. */
export const DRIES = 55;
/** How wet somebody is, 0 to 1. The sun and the wind see to it, or a towel (`p.dried`) does. */
export const soaked = (p, t) => p.dipped === undefined || t < p.dipped ? 0 : (1 - smooth(DRIES * .35, DRIES, t - p.dipped)) * (p.dried > p.dipped ? 1 - smooth(0, 2, t - p.dried) : 1);

/** `on.ring` and `on.heard` are the anglers' own: the river has one surface for everybody. */
export function makeBathers(parent, on) {
  const spray = makeSpray(parent, build.lite ? 70 : 170), at = { x: 0, y: 0, z: 0 }, out = { x: 0, z: 0 }; let level = waterAt(-31), river = null;
  return {
    spray, set river(r) { river = r; },
    /** Someone in the water, as drawn just now. `head` is the middle of their head in the valley. */
    see(a, head, dt) {
      const p = a.p, w = level = waterAt(a.z), deep = w - a.y, under = head.y + .09 < w, near = a.near < 34, sx = Math.sin(a.yaw), sz = Math.cos(a.yaw);
      if (near && a.wading === undefined) a.wading = 0; const body = a.base;
      // Legs push the water aside as they go; standing still, one makes hardly a ring.
      if (deep > .12 && near && (a.wading = (a.wading ?? 0) - dt * (.25 + a.speed * 1.6)) < 0) { a.wading = .62; on.ring(a.x + sx * .12, a.z + sz * .12, clamp(.25 + a.speed * .9, .25, 1)); if (a.speed > .25 && deep < .7) on.heard(a.trod % 2 ? 'plop' : 'wade', head); }
      if (body === 'dubki' && a.under !== undefined && under !== a.under && near) {
        on.ring(head.x, head.z, under ? 1.9 : 2.4); at.x = head.x; at.z = head.z; at.y = w + .01; spray.splash(at.x, at.y, at.z, build.lite ? 10 : under ? 18 : 30, under ? .62 : .95, .16); on.heard(under ? 'under' : 'splash', head); a.shed = under ? 0 : 1.6;
      } a.under = under;
      if (a.shed > 0 && !under) { a.shed -= dt; if (Math.random() < dt * (build.lite ? 14 : 34) * a.shed) { at.x = head.x + (Math.random() - .5) * .26; at.y = head.y - .05 - Math.random() * .35; at.z = head.z + (Math.random() - .5) * .26; spray.drip(at); } }
      // Water let go from joined hands, and water flung for fun.
      if (a.lets > 0 && near && Math.random() < dt * (build.lite ? 16 : 46) * a.lets) { at.x = a.x + (sx * (.36 + Math.random() * .1) + sz * (Math.random() - .5) * .16) * a.size; at.z = a.z + (sz * (.36 + Math.random() * .1) - sx * (Math.random() - .5) * .16) * a.size; at.y = a.y + (a.letsAt - Math.random() * .1) * a.size; spray.drip(at); if (Math.random() < .14) on.ring(at.x, at.z, .3); }
      if (a.fling && near) { a.fling = false; out.x = sx * 1.5; out.z = sz * 1.5; spray.splash(a.x + sx * .45, w + .02, a.z + sz * .45, build.lite ? 9 : 22, .85, .16, out); on.ring(a.x + sx * .6, a.z + sz * .6, 1.3); on.heard('splash', head); }
    },
    end(dt) { if (!river) return; spray.light(river.uniforms.ambient.value, shared.uSunColor.value); spray.update(dt, level, (x, z) => on.ring(x, z, .22)); },
  };
}
