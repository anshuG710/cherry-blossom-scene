// Speech over people's heads, and their names: plain elements of the page that follow a point in the valley. Words are put in as
// text, never as markup.
import * as THREE from 'three';
import { linger } from './wire.js';

const EDGE = 12, TALL = 74;                                     // pixels kept free at the sides, and above for the header
const BARS = ['avatar-tools', 'walk-status', 'activity-status'];  // what else can be at the top of the page

export function makeBubbles({ camera, onTag = () => {} }) {
  const layer = document.createElement('div'); layer.id = 'company'; layer.setAttribute('aria-live', 'polite'); document.body.append(layer);
  const dock = document.createElement('div'); dock.className = 'said-dock'; layer.append(dock);
  const bars = BARS.map(id => document.getElementById(id)).filter(Boolean); let boxes = [], measured = 0, spoken = [];
  const people = new Map(), at = new THREE.Vector3(), eye = new THREE.Vector3();
  const make = (tag, className, text = '') => { const e = document.createElement(tag); e.className = className; e.textContent = text; return e; };
  function entry(id) {
    let p = people.get(id); if (p) return p; const tag = make('button', 'name-tag'), who = make('b', ''), what = make('span', ''); tag.type = 'button'; tag.append(who, what); tag.hidden = true; tag.addEventListener('click', () => onTag(id)); layer.append(tag);
    p = { tag, who, what, bubble: null, left: 0, size: null }; people.set(id, p); return p;
  }
  function hush(p) { if (!p.bubble) return; const old = p.bubble; p.bubble = null; old.classList.add('gone'); setTimeout(() => old.remove(), 420); }
  return {
    layer,
    /** Somebody speaks. `own` words are shown too, so that one sees what the others see; `who` is written over words that come from the dark. */
    say(id, text, { own = false, who = '' } = {}) {
      const p = entry(id); hush(p); const bubble = make('div', `said${own ? ' own' : ''}`); p.name = who; bubble.append(make('p', '', text)); p.bubble = bubble; p.left = linger(text); p.size = null; p.docked = null; layer.append(bubble); return p.left;
    },
    /** Name and what they are doing, on a tag that can be tapped. */
    name(id, who, what, colour) { const p = entry(id); if (p.who.textContent !== who) p.who.textContent = who; if (p.what.textContent !== what) p.what.textContent = what; if (colour) p.tag.style.setProperty('--shirt', colour); },
    forget(id) { const p = people.get(id); if (!p) return; hush(p); p.tag.remove(); people.delete(id); },
    /** `heads` are { id, at, tag }: where everybody's head is. Speakers without one are shown at the side of the page. */
    update(dt, heads) {
      const w = innerWidth, h = innerHeight; if ((measured -= dt) <= 0) { measured = .4; boxes = bars.map(e => e.getBoundingClientRect()).filter(r => r.width && r.height && r.bottom < h * .4); }
      camera.getWorldPosition(eye); camera.updateMatrixWorld(); for (const p of people.values()) p.seen = false; const covered = spoken; spoken = [];
      const across = heads.map(one => { at.copy(one.at).project(camera); return at.z > 1 ? NaN : (at.x * .5 + .5) * w; });
      for (const [i, { id, at: head, tag }] of heads.entries()) {
        const p = people.get(id); if (!p) continue; p.seen = true; const far = eye.distanceTo(head); at.copy(head).project(camera); const behind = at.z > 1, x = (at.x * .5 + .5) * w, y = (.5 - at.y * .5) * h, inside = !behind && x > -20 && x < w + 20 && y > -20 && y < h + 40;
        const named = tag && inside && !p.bubble && far < 70 && far > .8 && y > TALL + 30 && !boxes.some(r => y > r.top && y - 28 < r.bottom && x + 60 > r.left && x - 60 < r.right) && !covered.some(r => Math.abs(x - r.x) < r.half + 50 && y > r.top && y - 28 < r.bottom); if (p.tag.hidden === named) p.tag.hidden = !named; if (named) { p.tag.style.transform = `translate(-50%,-100%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; p.tag.style.opacity = Math.min(1, (70 - far) / 25).toFixed(2); p.tag.classList.toggle('far', far > 22); }
        if (!p.bubble) continue; if (p.docked !== false) { p.docked = false; layer.append(p.bubble); p.size = null; p.bubble.querySelector('b')?.remove(); }
        p.size ??= { w: p.bubble.offsetWidth, h: p.bubble.offsetHeight }; const half = p.size.w / 2, sx = behind ? (at.x < 0 ? w : 0) : x, held = X => Math.min(w - half - EDGE, Math.max(half + EDGE, X)); let X = held(sx), top = TALL; for (const r of boxes) if (X + half > r.left && X - half < r.right) top = Math.max(top, r.bottom + 8);
        // Where the buttons are in the way the words come lower, and make room for the face by moving to its side.
        const Y = Math.min(h - 150, Math.max(p.size.h + top, behind ? h * .4 : y)), low = behind ? 0 : Math.min(1, Math.max(0, (Y - y) / 34)); if (low) {
          const middle = sx < w * .5 ? 1 : -1, crowded = way => across.some((other, j) => j !== i && (other - sx) * way > 0 && (other - sx) * way < half * 2 + 70), way = crowded(middle) && !crowded(-middle) ? -middle : middle;
          p.way = p.way ? p.way + (way - p.way) * (1 - Math.exp(-dt * 6)) : way; X = held(sx + p.way * low * (half + Math.min(90, 46 + 60 / far)));
        } else p.way = 0;
        spoken.push({ x: X, half, top: Y - p.size.h, bottom: Y });
        p.bubble.style.transform = `translate(-50%,-100%) translate(${X.toFixed(1)}px,${Y.toFixed(1)}px)`; p.bubble.style.setProperty('--tail', `${Math.min(half - 18, Math.max(18 - half, sx - X)).toFixed(0)}px`); const away = !inside || low > .3; p.bubble.classList.toggle('away', away);
        if (away && !p.bubble.querySelector('b') && p.name) { p.bubble.prepend(make('b', '', p.name)); p.size = null; } else if (!away && p.bubble.querySelector('b')) { p.bubble.querySelector('b').remove(); p.size = null; }
      }
      for (const p of people.values()) {
        if (!p.seen && !p.tag.hidden) p.tag.hidden = true;
        if (p.bubble) { if (!p.seen && p.docked !== true) { p.docked = true; p.bubble.style.transform = ''; p.bubble.classList.remove('away'); if (p.name && !p.bubble.querySelector('b')) p.bubble.prepend(make('b', '', p.name)); dock.append(p.bubble); } if ((p.left -= dt) <= 0) hush(p); }
      }
    },
  };
}
