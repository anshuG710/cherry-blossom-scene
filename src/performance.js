export function initialQuality({ cores = 8, memory = 8, coarse = false, reduced = false } = {}) {
  return cores <= 4 || memory <= 4 || reduced ? 0 : coarse ? 1 : 2;
}
/** True where no graphics card helps, for instance with hardware acceleration switched off: only the light build moves there. */
export function drawnInSoftware() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2'), known = gl?.getExtension('WEBGL_debug_renderer_info'), name = known ? gl.getParameter(known.UNMASKED_RENDERER_WEBGL) : '';
    gl?.getExtension('WEBGL_lose_context')?.loseContext(); return /swiftshader|llvmpipe|softpipe|basic render/i.test(name);
  } catch { return false; }
}
export const qualityLevels = [
  { name: 'Eco', ratio: .75, density: .4, shadows: false, effects: false, reflectionEvery: 4 },
  { name: 'Balanced', ratio: 1, density: .7, shadows: true, effects: false, reflectionEvery: 3 },
  { name: 'High', ratio: 1.5, density: 1, shadows: true, effects: true, reflectionEvery: 2 },
];
export function adaptiveQuality(initial) {
  let level=initial, seconds=0, frames=0, good=0;
  return {
    reset(){seconds=0;frames=0;good=0;},
    sample(dt){
      if(dt<=0||dt>5)return null;
      seconds+=dt;frames++;
      if(seconds<4)return null;
      const fps=frames/seconds;seconds=0;frames=0;
      if(fps<32&&level>0){good=0;level=fps<14?0:level-1;return {level,fps};}   // far too slow: straight to the lightest
      good=fps>55?good+1:0;
      if(good>=4&&level<initial){good=0;return {level:++level,fps};}
      return {level,fps};
    }
  };
}

// ── The light build ──────────────────────────────────────────────────────────
// Phones and slow machines get their own version of the valley: same places, same light, far less work.
// main.js sets this before anything is built; every builder reads it.
export const build = { lite: false };

// What a phone may spend, richest first. Only sharpness and density move, so no shader is ever recompiled midway.
export const liteSteps = [
  { ratio: 2, density: 1 }, { ratio: 1.7, density: 1 }, { ratio: 1.45, density: .9 },
  { ratio: 1.25, density: .75 }, { ratio: 1, density: .6 }, { ratio: .8, density: .5 },
];
// Below this step a phone's fine screen shows blocks: rather 30 clear pictures a second than 60 coarse ones.
export const clearest = 3;
/**
 * Finds the richest step a phone can hold without stutter: 60 frames a second where it can, otherwise an even 30,
 * which looks calmer than an uneven 40 and keeps the phone cooler. (Battery savers cap phones at 30 by themselves.)
 * Sharpness is only given up as far as `clearest` for the sake of 60; the coarser steps are for phones that cannot hold 30.
 */
export function litePacer(start = 2, limit = 0) {
  const last = liteSteps.length - 1;
  let step = Math.max(start, limit), goal = 60, ceiling = limit, good = 0, rest = 0, seconds = 0, frames = 0, late = 0, retry = 60, cool = 90, stalls = 0;
  const clear = () => { seconds = frames = late = 0; };
  const state = fps => ({ step, goal, fps });
  return {
    get step() { return step; }, get goal() { return goal; },
    reset() { clear(); good = 0; },
    sample(dt) {
      if (dt <= 0 || dt > 5) { clear(); return null; }
      if (dt > .5) {                                           // one long pause is a hiccup, three in a row are a crawl
        clear(); if (++stalls < 3) return null;
        stalls = good = rest = 0; if (step < last) step = ceiling = last; else goal = 30;
        return state(1 / dt);
      }
      stalls = 0;
      seconds += dt; frames++; if (dt > (goal === 60 ? .0245 : .042)) late++;
      if (seconds < 1.5) return null;
      const fps = frames / seconds, uneven = late / frames; rest += seconds; clear();
      const slow = goal === 60 ? fps < 43 || uneven > .22 : fps < 26, smooth = goal === 60 ? fps > 55 && uneven < .06 : fps > 28.5 && uneven < .06;
      if (slow) {
        good = 0; rest = 0;
        const floor = goal === 60 ? Math.max(clearest, limit) : last;
        if (step < floor) { ceiling = step + 1; step = Math.min(floor, step + (fps < goal * .5 ? 2 : 1)); }
        else if (goal === 60) { goal = 30; ceiling = limit; }
      } else if (smooth) {
        // A step that proved too heavy is left alone until the phone has had time to cool.
        if (rest > cool && ceiling > limit) { ceiling--; rest = 0; cool *= 2; }
        if (++good >= 3 && step > ceiling) { good = 0; step--; }
        else if (goal === 30 && good * 1.5 > retry) { goal = 60; good = 0; retry *= 3; step = Math.max(step, Math.min(last, clearest)); ceiling = limit; }
      } else good = 0;
      return state(fps);
    },
  };
}
/** Fast screens refresh up to 120 times a second; the valley does not need that, and the battery notices. */
export function framePacer() {
  let last = -1e9;
  return (now, goal = 60) => { if (now - last < (goal === 60 ? 10.4 : 27)) return false; last = now; return true; };
}
