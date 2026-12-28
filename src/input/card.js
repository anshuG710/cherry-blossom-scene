// The card where visitors fit the controls to their hands: how the camera turns, how quickly, which key does what, and a test
// that tells whether their laptop switches the touchpad off while a key is down.
import './input.css';
import { ACTIONS, SLOTS, bindable, keyName, learnLayout } from './bindings.js';
import { LIMITS } from './settings.js';
import { advice, systemOf } from './touchpad.js';

const h = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== null && v !== undefined && v !== false) e.setAttribute(k, v === true ? '' : v); e.append(...kids.filter(k => k !== null && k !== undefined)); return e; };
const WAYS = { drag: ['Drag', 'Hold a button and drag to look around.'], walk: ['While walking', 'Drag to look around. While you walk, moving the pointer is enough, or two fingers sideways on a touchpad.'], free: ['Free look', 'On foot, click the scene: the pointer disappears and every movement turns the view. Esc gives it back.'] };
const times = v => `${v.toFixed(v < 1 ? 2 : 1)}×`, SLIDES = [['pointer', 'Mouse and touchpad', times], ['touch', 'Finger on the screen', times], ['turn', 'Keys and gamepad stick', times], ['smoothing', 'Camera smoothing', v => v < .01 ? 'Off' : `${Math.round(v * 100)}%`], ['deadzone', 'Gamepad dead zone', v => `${Math.round(v * 100)}%`]];

export function makeControlCard({ input, settings }) {
  const system = systemOf(), hand = matchMedia('(any-pointer: fine)').matches, openers = [...document.querySelectorAll('[data-controls]')], toggle = document.getElementById('look-toggle'); let wait = null, chip = null, trial = null, shown = '', due = 0, from = null;
  const looks = Object.entries(WAYS).map(([way, [name]]) => h('button', { type: 'button', 'data-way': way, onclick: () => { if (way === 'free') input.freeLook(true); else { input.freeLook(false); settings.set('look', way); } } }, name)), lookNote = h('p', { class: 'c-note' });
  const slides = SLIDES.map(([name, words, text]) => { const out = h('output'), range = h('input', { type: 'range', 'aria-label': words, min: LIMITS[name][0], max: LIMITS[name][1], step: .01, oninput: () => settings.set(name, +range.value) }); return { name, text, out, range, row: h('label', {}, h('span', {}, words), out, range) }; });
  const invert = h('button', { type: 'button', role: 'switch', class: 'c-switch', onclick: () => settings.set('invert', !settings.invert) }, h('span', { class: 'toggle' }, h('i')), 'Up and down the other way round'), padNote = h('p', { class: 'c-note' }), keyNote = h('p', { class: 'c-note', role: 'status' }), usual = 'Choose a key to change it. Escape and the browser’s own shortcuts stay as they are.';
  const keys = h('div', { class: 'c-keys' }), test = h('button', { type: 'button', class: 'c-button', onclick: () => trial ? endTrial('') : startTrial() }, 'Test my touchpad'), testNote = h('p', { class: 'c-note', role: 'status' }), walkOn = h('p', { class: 'c-tip' }), help = h('ul', { class: 'c-help', hidden: true }, ...(advice[system] ?? advice.other).map(text => h('li', {}, text)));
  const card = h('section', { id: 'controls-card', class: 'feature-card controls-card', 'aria-label': 'Controls', hidden: true },
    h('div', { class: 'v-head' }, h('div', {}, h('p', { class: 'v-eyebrow' }, 'Keys, pointer, touch, gamepad'), h('h2', {}, 'Controls')), h('button', { class: 'icon-button', type: 'button', 'aria-label': 'Close', onclick: () => shut() }, '×')),
    hand ? h('h3', {}, 'Looking around') : null, hand ? h('div', { class: 'c-ways', role: 'group', 'aria-label': 'How the pointer turns the view' }, ...looks) : null, hand ? lookNote : null,
    h('h3', {}, 'How quickly'), h('div', { class: 'c-slides' }, ...slides.map(s => s.row)), invert, h('h3', {}, 'Gamepad'), padNote,
    h('details', { open: hand }, h('summary', {}, 'Keys'), keyNote, keys),
    hand ? h('details', { class: 'c-touchpad' }, h('summary', {}, 'The view stops while I hold a key'), h('p', { class: 'c-note' }, 'Many laptops switch the touchpad off while a key is down, against stray palms. That happens before the browser hears of it, so no website can undo it. But nobody has to hold a key here:'), walkOn, h('p', { class: 'c-note' }, 'This test shows whether your laptop does it.'), test, testNote, help) : null,
    h('button', { type: 'button', class: 'c-reset', onclick: () => { input.freeLook(false); settings.reset(); say(usual); } }, 'Back to the usual settings'));
  const line = h('div', { class: 'c-hint', role: 'status', hidden: true }), dress = () => { for (const b of openers) b.setAttribute('aria-expanded', String(!card.hidden)); }; document.body.append(card, line);
  const say = text => { keyNote.textContent = text; };

  // ── Keys ──
  function drawKeys() {
    keys.replaceChildren(...Object.entries(ACTIONS).map(([action, { name }]) => h('div', { class: 'c-key', role: 'group', 'aria-label': name }, h('span', {}, name), ...Array.from({ length: SLOTS }, (_, slot) => {
      const code = settings.keys(action)[slot], b = h('button', { type: 'button', 'aria-label': `${name}: ${keyName(code) || 'no key'}. Change`, 'data-at': `${action}/${slot}`, onclick: () => listen(action, slot) }, keyName(code) || '·'); if (chip === `${action}/${slot}`) { b.textContent = '…'; b.classList.add('waiting'); } return b;
    }))));
  }
  function listen(action, slot) {
    hushKeys(); chip = `${action}/${slot}`; const { name } = ACTIONS[action]; say(`Press the new key for “${name}”. Backspace leaves it empty, Escape changes nothing.`);
    wait = input.keyboard.learn(code => {
      wait = chip = null; const again = () => keys.querySelector(`[data-at="${action}/${slot}"]`)?.focus({ preventScroll: true });
      if (code === 'Escape') say(usual); else if (code === 'Backspace' || code === 'Delete') { settings.bind(action, slot, null); say(`“${name}” has one key fewer.`); }
      else if (!bindable(code)) say(`${keyName(code)} belongs to the browser. Please choose another key.`);
      else { const lost = settings.bind(action, slot, code); say(lost ? `${keyName(code)} is now “${name}” and no longer “${ACTIONS[lost].name}”.` : `${keyName(code)} is now “${name}”.`); }
      drawKeys(); again();
    }); drawKeys(); keys.querySelector('.waiting')?.focus({ preventScroll: true });
  }
  function hushKeys() { wait?.(); wait = null; if (chip) { chip = null; drawKeys(); } }

  // ── The touchpad ──
  const tip = () => { const [on, left, right] = ['forward', 'lookLeft', 'lookRight'].map(action => keyName(settings.keys(action).find(Boolean))); return on ? `Tap ${on} twice and let go: you walk on by yourself, and the touchpad turns the view. ${on} once more stops.` : left && right ? `${left} and ${right} turn the view too.` : ''; }, advise = () => { walkOn.textContent = tip(); };
  function startTrial() { help.hidden = true; trial = input.touchpad.trial(); test.textContent = 'Stop the test'; testNote.textContent = 'Circle with one finger on the touchpad…'; }
  function endTrial(text) { trial?.stop(); trial = null; test.textContent = text ? 'Test again' : 'Test my touchpad'; testNote.textContent = text; }
  function follow() {
    if (!trial) return; const { alone } = trial.state, answer = trial.read(performance.now());
    if (answer === 'both') endTrial('Both arrive together: this touchpad stays awake while a key is down.');
    else if (answer === 'silent') { endTrial(`While the key was down nothing came from the pointer. If you kept circling, your system had switched it off. ${tip()} To walk with the key held instead:`); help.hidden = false; }
    else if (alone >= 8) testNote.textContent = 'Go on circling, and hold W down for three seconds.';
  }

  // ── The card and the hint ──
  function draw() {
    for (const b of looks) b.setAttribute('aria-pressed', String(b.dataset.way === settings.look)); lookNote.textContent = settings.look === 'free' && input.lock.hopeless ? 'This browser does not hand over the pointer. The view follows it anyway, and goes on turning at the edge of the window.' : WAYS[settings.look][1];
    for (const { name, text, out, range } of slides) { const value = settings[name]; if (+range.value !== value) range.value = value; out.value = text(value); range.style.setProperty('--value', `${(value - range.min) / (range.max - range.min) * 100}%`); }
    invert.setAttribute('aria-checked', String(settings.invert)); toggle?.setAttribute('aria-pressed', String(settings.look === 'free'));
  }
  function show(open = '') {
    from = document.activeElement; line.hidden = true; card.hidden = false; input.lock.leave(); say(usual); draw(); drawKeys(); advise(); dress(); card.querySelector('.icon-button').focus({ preventScroll: true }); if (open) { const part = card.querySelector(open); part.open = true; part.scrollIntoView({ block: 'start' }); }
  }
  function shut() { if (card.hidden) return; hushKeys(); endTrial(''); card.hidden = true; dress(); if (card.contains(document.activeElement) || document.activeElement === document.body) from?.focus?.({ preventScroll: true }); }
  for (const b of openers) b.addEventListener('click', () => card.hidden ? show() : shut()); toggle?.addEventListener('click', () => input.freeLook());
  settings.onChange(name => { draw(); if (name === 'keys' || name === 'all') { drawKeys(); advise(); } }); learnLayout().then(() => { if (!card.hidden) drawKeys(); });
  input.when('cancel', () => { if (card.hidden) return false; shut(); return true; }, 20);
  input.when('silent', () => {
    if (settings.hinted) return; settings.set('hinted', true);
    line.replaceChildren(h('p', {}, `Does the view stand still while you hold a key? Your laptop may be switching the touchpad off as you type. ${tip()}`), h('button', { type: 'button', class: 'c-button', onclick: () => show('.c-touchpad') }, 'What helps'), h('button', { type: 'button', class: 'icon-button', 'aria-label': 'Close', onclick: () => { line.hidden = true; } }, '×')); line.hidden = false;
  });
  draw();

  return {
    get open() { return !card.hidden; }, show, shut,
    update(dt) { follow(); if ((due -= dt) > 0) return; due = .4; const name = input.gamepad; if (name !== shown || !padNote.textContent) { shown = name; padNote.textContent = name ? `Connected: ${name.replace(/\s*\((STANDARD GAMEPAD )?.*$/i, '') || name}. Left stick walks, right stick looks, A jumps, X does what is close by, RB runs, the triggers zoom.` : 'Connect one and press any of its buttons.'; } },
  };
}
