// What is being said nearby, written above whoever says it. Only the closest voices, never more than one can read, and the
// words stay a moment longer than the voice. Nothing here is announced to a screen reader: the card of a person does that.
import * as THREE from 'three';
import { clamp, smooth } from './random.js';

const KEY = 'safe-place-subtitles';
export function makeSubtitles({ world, crowd, camera, lite = false, quiet = () => false }) {
  const layer = document.createElement('div'); layer.className = 'said-layer'; layer.setAttribute('aria-hidden', 'true'); document.body.append(layer);
  const most = lite ? 2 : 4, pool = Array.from({ length: most }, () => { const e = document.createElement('p'), name = document.createElement('b'), text = document.createElement('span'); e.append(name, text); e.hidden = true; layer.append(e); return { e, name, text, say: null, id: null, a: null, show: 0, x: 0, y: 0, w: 0, h: 0 }; }), v = new THREE.Vector3(), eye = new THREE.Vector3(); let on = true; try { on = localStorage.getItem(KEY) !== 'off'; } catch { /* private window */ }
  const reach = lite ? 11 : 15;
  function update(dt, ear) {
    const now = world.t, still = !on || quiet(); layer.hidden = still && pool.every(s => s.show < .02); camera.getWorldPosition(eye); const phone = innerWidth <= 700;
    // Who can be heard from here: the listener's own ears if there is a body to hear with, else the camera.
    const near = still ? [] : crowd.actors.filter(a => { const s = a.p.say; return a.seen && s && !a.p.hidden && !a.p.away && now >= s.from && now < s.until + .7; }).map(a => { const d = Math.min(ear ? Math.hypot(a.x - ear.x, a.z - ear.z) + 1 : 99, a.near); return { a, d: a.p.say.to === 'guest' ? d - 8 : a.p.inside && a.near > 9 ? 99 : d }; }).filter(q => q.d < reach).sort((p, q) => p.d - q.d).slice(0, most);
    for (const s of pool) { const mine = near.find(q => q.a === s.a); if (!mine) s.leaving = true; else { s.leaving = false; s.d = mine.d; near.splice(near.indexOf(mine), 1); } }
    for (const q of near) { const s = pool.find(s => !s.a || s.leaving && s.show < .05); if (!s) break; Object.assign(s, { a: q.a, d: q.d, leaving: false, show: 0, say: null, x: NaN }); }
    const put = []; for (const s of pool) {
      if (!s.a) continue; const a = s.a, line = a.p.say; if (line && s.say !== line && !s.leaving) { s.say = line; s.name.textContent = a.p.name.split(' ')[0]; s.text.textContent = line.text; s.e.classList.toggle('to-you', line.to === 'guest'); s.e.hidden = false; const r = s.e.getBoundingClientRect(); s.w = r.width; s.h = r.height; }
      s.show += ((s.leaving ? 0 : 1) - s.show) * (1 - Math.exp(-dt * (s.leaving ? 6 : 10))); v.set(a.x, a.y + a.size * (a.sits ? 1.7 : a.p.pose === 'sit' || a.p.pose === 'fish' ? 1.62 : a.p.pose === 'floor' ? 1.3 : 2.1) + .10, a.z); const far = v.distanceTo(eye); v.project(camera); const behind = v.z > 1 || Math.abs(v.x) > 1.02 || v.y < -1.05 || v.y > 1.25;
      if (s.leaving && s.show < .02) { s.a = null; s.say = null; s.e.hidden = true; continue; } if (behind) { s.e.style.opacity = 0; continue; }
      const m = 10, x = clamp((v.x * .5 + .5) * innerWidth, s.w / 2 + m, innerWidth - s.w / 2 - m), y = clamp((.5 - v.y * .5) * innerHeight, s.h + (phone ? 70 : 84), innerHeight - 90); put.push({ s, x, y, far });
    }
    // Two of them talking must not write over each other: the farther one moves up.
    put.sort((p, q) => p.far - q.far); put.forEach((p, i) => { for (let n = 0; n < 3; n++) for (let j = 0; j < i; j++) { const o = put[j]; if (Math.abs(p.x - o.x) < (p.s.w + o.s.w) / 2 + 6 && p.y > o.y - o.s.h - 5 && p.y - p.s.h < o.y + 5) p.y = o.y - o.s.h - 7; } const { s } = p, k = Number.isNaN(s.x) ? 1 : 1 - Math.exp(-dt * 16); s.x = Number.isNaN(s.x) ? p.x : s.x + (p.x - s.x) * k; s.y = k === 1 ? p.y : s.y + (p.y - s.y) * k; s.e.style.transform = `translate(${(s.x - s.w / 2).toFixed(1)}px,${(s.y - s.h).toFixed(1)}px)`; s.e.style.opacity = (s.show * (1 - .75 * smooth(reach * .6, reach, s.d))).toFixed(2); });
  }
  return { update, get on() { return on; }, set on(v) { on = !!v; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* not kept, then */ } }, layer, pool };
}
