// The round button for whatever the visitor's hands are doing, with a ring that shows a strained line or a browning fish,
// a small second button for the other choice, and − and + where there is a number to settle first. Fishing and the fire share it.
//
// Reeling can be held or switched. Hold the button or Space and let go, as on a phone; or, as a touchpad cannot hold well,
// click once to begin and once more to stop. Which of the two it was is told by how long the first press lasted.
const QUICK = 260;                                             // milliseconds: anything shorter was a click, not a hold

export function makePad(input) {
  const status = document.getElementById('activity-status'), touch = matchMedia('(pointer: coarse)').matches;
  const root = document.createElement('div'); root.className = 'fishing-pad'; root.hidden = true;
  // `data-play`: Space goes to the rod even while this button has the focus.
  root.innerHTML = '<p id="fish-distance"></p><div id="fish-count" role="group" aria-label="How many" hidden><button type="button" aria-label="One less">−</button><output></output><button type="button" aria-label="One more">+</button></div><button id="fish-other" type="button" hidden></button><button id="fish-action" type="button" data-play><span></span></button><meter aria-label="Line tension" min="0" max="1.2" low=".55" high=".9" optimum=".4" value="0"></meter>'; status.insertAdjacentElement('afterend', root);
  const action = root.querySelector('#fish-action'), label = action.firstChild, other = root.querySelector('#fish-other'), note = root.querySelector('p'), meter = root.querySelector('meter');
  const counter = root.querySelector('#fish-count'), [less, more] = counter.querySelectorAll('button'), number = counter.querySelector('output'), sum = { n: 0, most: 0, change: null };
  let owner = null, grabbed = null, latched = false;

  function grab(id, at) {
    if (!owner || grabbed) return; if (latched) { latched = false; grabbed = { id, at: -1e9 }; owner.press(false); return; }
    grabbed = { id, at: owner.holds() ? at : -1e9 }; owner.press(true);
  }
  function drop(id, at) {
    if (!grabbed || grabbed.id !== id) return; const quick = at - grabbed.at < QUICK; grabbed = null; if (!owner) return;
    if (quick && owner.holds()) latched = true; else owner.press(false);
  }
  const release = () => { grabbed = null; latched = false; owner?.press(false); };
  const choose = () => { owner?.other?.(); if (owner) action.focus({ preventScroll: true }); };

  action.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); action.focus({ preventScroll: true }); try { action.setPointerCapture(e.pointerId); } catch { /* a made-up pointer */ } grab(e.pointerId, e.timeStamp); });
  action.addEventListener('pointerup', e => drop(e.pointerId, e.timeStamp));
  for (const name of ['pointercancel', 'lostpointercapture']) action.addEventListener(name, e => { if (grabbed?.id === e.pointerId) release(); });
  action.addEventListener('contextmenu', e => e.preventDefault());
  // Screen readers and the Enter key click without a pointer: that is always a click, never a hold.
  action.addEventListener('keydown', e => { if (e.key === 'Enter' && e.repeat) e.preventDefault(); });
  action.addEventListener('click', e => { if (e.detail) return; grab('click', 0); drop('click', 1); });
  other.addEventListener('click', choose);
  // Clicked, the big button has the keys again. Whoever goes from button to button by keyboard stays, until there is no more to add or take.
  for (const [button, by] of [[less, -1], [more, 1]]) button.addEventListener('click', e => { const n = sum.n + by; if (n < 1 || n > sum.most) return; sum.change?.(n); if (owner && (e.detail || button.disabled)) action.focus({ preventScroll: true }); });
  // Space, or A on a gamepad, belongs to the rod for as long as there is one, whichever button was clicked last.
  input.when('reel', (down, { source, at, lost }) => { if (down) { if (!owner) return false; grab(source, at); return true; } if (lost) { if (grabbed?.id === source) release(); } else drop(source, at); }, 10);
  for (const name of ['other', 'interact']) input.when(name, down => { if (!down || !owner) return false; if (name === 'interact' && owner.more?.()) return true; if (!other.hidden) choose(); return true; }, 10);
  input.when('release', () => { release(); });

  return {
    root, touch, get short() { return innerWidth <= 480; }, get latched() { return latched; }, say(text) { if (status.textContent !== text) status.textContent = text; }, clear(text = '') { status.textContent = text; },
    /** `who` answers to press(down), holds() – is this a moment for holding on? –, other() and, where there is something to count, more(). */
    claim(who) { if (owner && owner !== who) release(); owner = who; root.hidden = false; action.focus({ preventScroll: true }); },
    leave(who) { if (owner !== who) return; release(); owner = null; root.hidden = true; root.className = 'fishing-pad'; this.note(''); this.ring(0); this.offer(''); this.count(0); },
    /** A click somewhere else that means the same as the button. */
    tap() { grab('tap', 0); drop('tap', 1); },
    /** The hand lets go by itself, because the moment for holding has passed. */
    loose() { latched = false; },
    label(text) { if (label.textContent === text) return; label.textContent = text; action.classList.toggle('busy', text === '…'); },
    offer(text) { if (other.textContent !== text) other.textContent = text; other.hidden = !text; },
    /** `n` out of `most`, and `change(n)` for whoever wants another number. Nothing to choose from: no − and +. */
    count(n, most = 0, change = null) { Object.assign(sum, { n, most, change }); counter.hidden = !(n && most > 1); if (counter.hidden) return; const text = `${n} of ${most}`; if (number.textContent !== text) number.textContent = text; less.disabled = n <= 1; more.disabled = n >= most; },
    note(text) { if (note.textContent !== text) note.textContent = text; }, ring(part, value = part) { root.style.setProperty('--strain', Math.min(1, Math.max(0, part)).toFixed(3)); meter.value = Math.min(1.2, value); },
    mark(name, on) { root.classList.toggle(name, on); },
  };
}
