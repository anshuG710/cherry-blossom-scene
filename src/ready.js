import * as THREE from 'three';

// ── Shaders, made ready before they are needed ───────────────────────────────
// The scene has about a hundred shader programs. Asked for one by one inside the first picture, a graphics driver
// makes each in turn while the page stands still: a minute and more on some computers, and it looks as if nothing
// loads. Here all are asked for at once, so the driver works on several side by side and the page stays awake.
const pause = ms => new Promise(done => setTimeout(done, ms));

export function makeReady(renderer, scene) {
  const picture = new THREE.WebGLRenderTarget(1, 1);
  /** Asks for what `camera` has before it. `into`: drawn into a picture first, where the film curve comes later or not at
   *  all. `hidden`: what is out of sight for now as well, such as snow and rain. */
  function ask(camera, into, hidden = false) {
    const before = renderer.getRenderTarget(), shown = { traverse: look => scene.traverseVisible(o => { if (o.layers.test(camera.layers)) look(o); }), traverseVisible() {} };
    renderer.setRenderTarget(into ? picture : null); if (hidden) renderer.compile(scene, camera); else renderer.compile(shown, camera, scene); renderer.setRenderTarget(before);
  }
  /** Waits for whatever has been asked for. `say` hears how far it is, 0 to 1. */
  async function wait(say) {
    for (;;) { const all = renderer.info.programs, open = all.filter(p => !p.isReady()).length; say?.(1 - open / Math.max(1, all.length)); if (!open) break; await pause(40); }
    // Looking a finished program up takes a moment too, and where the browser can't work side by side it is made only now.
    // It gets as long as the page took for its own things in between: where one picture takes a second, this would go on for minutes.
    let since = performance.now(), share = 14;
    for (const p of [...renderer.info.programs]) { p.getUniforms(); const now = performance.now(); if (now - since < share) continue; await pause(0); since = performance.now(); share = Math.min(1500, Math.max(14, since - now)); }
  }
  return { ask, wait };
}
