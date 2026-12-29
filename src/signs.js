// What a rod needs, written over its float: "Strike!", "Reel!", "Let go!". Plain elements of the page that follow a point in the valley.
import * as THREE from 'three';

export function makeSigns(camera, count) {
  const layer = document.createElement('div'); layer.id = 'rod-signs'; layer.setAttribute('aria-hidden', 'true'); document.body.append(layer);   // the pad and the line of text say the same aloud
  const at = new THREE.Vector3(), signs = Array.from({ length: count }, () => { const e = document.createElement('div'); e.hidden = true; e.append(document.createElement('span')); layer.append(e); return e; });
  const hide = i => { if (!signs[i].hidden) signs[i].hidden = true; };
  return {
    hide, clear() { signs.forEach((_, i) => hide(i)); },
    /** `loud` 2 for something to do now; `kind` picks the colour (style.css). */
    show(i, point, words, kind, loud) {
      const e = signs[i]; camera.updateMatrixWorld(); at.copy(point).project(camera); if (at.z > 1) return hide(i); const half = 58, x = Math.min(innerWidth - half, Math.max(half, (at.x * .5 + .5) * innerWidth)), y = Math.min(innerHeight * .72, Math.max(118, (.5 - at.y * .5) * innerHeight));
      if (e.firstChild.textContent !== words) e.firstChild.textContent = words; if (e.dataset.sign !== kind) e.dataset.sign = kind; e.classList.toggle('now', loud > 1); e.hidden = false; e.style.transform = `translate(-50%,-100%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    },
  };
}
