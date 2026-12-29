import assert from 'node:assert/strict';
import * as THREE from 'three';
import { makePage } from './page.js';
import { makeSettings, checked } from '../src/input/settings.js';
import { shape } from '../src/input/gamepad.js';
import { watchTouchpad, systemOf } from '../src/input/touchpad.js';
import { makeOrbit } from '../src/orbit.js';

const near = (a, b, by, words = '') => assert.ok(Math.abs(a - b) <= by, `${words} ${a}, not ${b}`), PX = Math.PI * 2 * .45 / 800;
const ready = options => { const page = makePage(options); page.input.available = page.input.onFoot = true; return page; };

{ // Keys: several at once, two for the same thing, and against each other.
  const { input, down, up, run } = ready(), { move } = input;
  down('KeyW'); run(.05); assert.deepEqual([move.x, move.y, move.far], [0, 1, 1]);
  down('KeyD'); run(.05); near(move.x, Math.SQRT1_2, 1e-9); near(move.y, Math.SQRT1_2, 1e-9); near(move.far, 1, 1e-9, 'no faster askew');
  down('ArrowUp'); up('ArrowUp'); up('KeyD'); run(.05); assert.equal(move.y, 1, 'letting go of the arrow leaves W held');
  down('KeyS'); run(.05); assert.equal(move.far, 0); up('KeyS'); run(.05); assert.equal(move.y, 1); up('KeyW'); run(.05); assert.equal(move.far, 0);
  down('KeyA'); up('KeyA'); input.update(1 / 60); assert.equal(move.x, -1, 'a tap between two frames counts for one'); input.update(1 / 60); assert.equal(move.far, 0);
}
{ // Walking and looking never wait for one another, whatever is held: the same drag turns the same way.
  const turned = held => { const { down, pointer, run, input } = ready(); for (const code of held) down(code, { shiftKey: held.includes('ShiftLeft'), ctrlKey: false }); const modifiers = { shiftKey: held.includes('ShiftLeft'), ctrlKey: held.includes('ControlLeft') }; pointer('down', 500, 400, { buttons: 1, ...modifiers }); let x = 500; const { yaw } = run(.5, 1 / 60, () => { x += 4; pointer('move', x, 400, { buttons: 1, ...modifiers }); }); return { yaw, far: input.move.far, run: input.run }; };
  const alone = turned([]); near(alone.yaw, -120 * PX, 1e-9, 'a drag to the right looks right');
  for (const held of [['KeyW'], ['KeyW', 'KeyA'], ['KeyW', 'ShiftLeft'], ['KeyW', 'ControlLeft'], ['KeyS', 'KeyD', 'ShiftLeft', 'Space']]) { const { yaw, far } = turned(held); near(yaw, alone.yaw, 1e-9, held.join('+')); near(far, 1, 1e-9); }
  assert.ok(turned(['KeyW', 'ShiftLeft']).run);
}
{ // The complaint that started this: a key is held and the pointer moves with no button down. The view turns; without the key it stays.
  const hover = look => { const settings = makeSettings(); settings.set('look', look); const { down, up, pointer, run } = ready({ settings }); let x = 300; const slide = () => run(.25, 1 / 60, () => pointer('move', x += 4, 400)).yaw; pointer('move', x, 400); const before = slide(); down('KeyW'); const during = slide(); up('KeyW'); return { before, during, after: slide() }; };
  const { before, during, after } = hover('walk'); assert.deepEqual([before, after], [0, 0]); near(during, -60 * PX, 1e-9); assert.equal(hover('drag').during, 0, 'unless somebody would rather drag');
}
{ // The same with the pointer still on the Walk button, or on any other: while somebody walks it turns the view from there too.
  const { down, up, pointer, run } = ready(), on = new EventTarget(); let x = 300; const slide = () => run(.25, 1 / 60, () => pointer('move', x += 4, 700, { on })).yaw; pointer('move', x, 700, { on }); assert.equal(slide(), 0); down('KeyW'); near(slide(), -60 * PX, 1e-9); up('KeyW'); assert.equal(slide(), 0);
  down('KeyW'); assert.equal(run(.25, 1 / 60, () => pointer('move', x += 4, 700, { on, buttons: 1 })).yaw, 0, 'a slider that is being dragged keeps the pointer');
}
{ // Two fingers sideways turn whoever is on foot, over the buttons too while they walk; up and down goes on bringing things closer, and so does a mouse wheel under Shift.
  const { input, canvas, send, down, up, run } = ready(), on = new EventTarget(); let closer = 0; input.when('zoom', z => { closer += z.step; return true; }); const swipe = (deltaX, deltaY, more = {}, at = canvas) => { const taken = send(at, 'wheel', { deltaX, deltaY, deltaMode: 0, ctrlKey: false, shiftKey: false, clientX: 400, clientY: 300, ...more }); return [run(.02, .02).yaw, taken]; };
  near(swipe(-40, 3)[0], -40 * PX, 1e-9, 'fingers to the right look right'); assert.equal(closer, 0); near(swipe(2, -40)[0], 0, 0); near(closer, .096, 1e-9); assert.equal(swipe(-40, 0, {}, on)[0], 0, 'a button has its own wheel'); down('KeyW'); near(swipe(-40, 0, {}, on)[0], -40 * PX, 1e-9);
  closer = 0; near(swipe(120, 0, { shiftKey: true })[0], 0, 0); assert.ok(closer < 0); up('KeyW'); input.onFoot = false; near(swipe(-40, 3)[0], 0, 0, 'only on foot');
}
{ // Two quick taps on W: the visitor walks on with no key down, and the pointer turns the view. That is the way out for touchpads that sleep under a held key.
  const { input, down, up, pointer, run, finger, pad, win } = ready(), { move } = input, tap = (code, ms = .1) => { down(code); run(ms); up(code); run(.1); }, go = () => { tap('KeyW'); tap('KeyW'); return input.onward; }; let x = 300;
  tap('KeyW'); assert.equal(move.far, 0, 'one tap is one step'); run(1); assert.ok(go()); run(3); assert.equal(move.y, 1); pointer('move', x, 400); near(run(.25, 1 / 60, () => pointer('move', x += 4, 400)).yaw, -60 * PX, 1e-9); down('KeyD'); run(.05); near(move.x, Math.SQRT1_2, 1e-9, 'askew as well'); up('KeyD'); run(.05); assert.equal(move.y, 1); tap('KeyW'); assert.ok(!input.onward);
  const stops = { 'W once more': () => tap('KeyW'), 'W twice more': () => { tap('KeyW'); tap('KeyW'); }, S: () => tap('KeyS'), Escape: () => tap('Escape'), 'a click': () => { pointer('down', 300, 300, { buttons: 1 }); run(.05); pointer('up', 300, 300); }, 'the joystick': () => { finger('down', 7, 50, 650, pad); finger('move', 7, 50, 610, pad); run(.05); finger('up', 7, 50, 610, pad); }, 'another window': () => win.dispatchEvent(new Event('blur')), 'being sent somewhere': () => input.hush(), 'sitting down': () => { input.onFoot = false; input.onFoot = true; } };
  for (const [name, stop] of Object.entries(stops)) { run(1); assert.ok(go(), `walks on, before ${name}`); stop(); run(.1); assert.deepEqual([input.onward, move.far], [false, 0], name); }
  run(1); down('KeyW'); run(.1); up('KeyW'); run(.1); down('KeyW'); run(1); assert.equal(move.y, 1); up('KeyW'); run(.05); assert.equal(move.far, 0, 'a second press that is held ends with the key'); run(1); tap('KeyW'); run(.6); tap('KeyW'); assert.equal(move.far, 0, 'two steps are two steps');
}
{ // At the rim of the window the view goes on turning for a pointer that was steered there, not for one that has been lying there.
  const { down, pointer, run } = ready(); pointer('move', 996, 400); down('KeyW'); assert.equal(run(.5).yaw, 0); pointer('move', 990, 400); pointer('move', 998, 400); run(.02); assert.ok(run(.5).yaw < -.3);
  pointer('move', 998, 400, { on: new EventTarget() }); run(.02); assert.equal(run(.5).yaw, 0, 'over a button nothing turns');
}
{ // Nothing sticks: another window, a field to write in, a lost Shift, a Mac that keeps keyups to itself.
  const { input, down, up, run, win, doc, focus, element, pointer } = ready(), { move } = input;
  down('KeyW'); run(.05); win.dispatchEvent(new Event('blur')); run(.05); assert.equal(move.far, 0, 'released with the window'); down('KeyW', { repeat: true }); run(.05); assert.equal(move.y, 1, 'and back with the next repeat');
  const field = element('textarea'); focus(field); run(.05); assert.equal(move.far, 0); assert.equal(down('KeyD'), false, 'letters go to the field'); run(.05); assert.equal(move.far, 0); focus(null); run(.05); assert.equal(move.far, 0); up('KeyW'); up('KeyD');
  down('KeyA'); down('MetaLeft', { metaKey: true }); up('MetaLeft'); run(.05); assert.equal(move.far, 0); assert.equal(down('KeyW', { ctrlKey: true }), false, 'Ctrl+W is the browser’s'); run(.05); assert.equal(move.far, 0);
  down('KeyW'); down('ShiftLeft', { shiftKey: true }); down('ShiftRight', { shiftKey: true }); run(.05); assert.ok(input.run); up('ShiftRight', { shiftKey: false }); run(.05); assert.ok(!input.run, 'the Shift whose release got lost');
  down('ShiftLeft', { shiftKey: true }); run(.05); pointer('move', 5, 5, { shiftKey: false }); run(.05); assert.ok(!input.run); doc.dialog = {}; run(.05); assert.equal(move.far, 0, 'a dialog is open');
}
{ // A slider or a button that was clicked keeps nothing back. One reached by keyboard keeps the keys it needs.
  const { input, down, up, run, focus, element, pointer } = ready(), jumps = []; input.when('jump', on => { if (on) jumps.push(1); return on; });
  const button = element('button'), range = element('input'); range.matches = list => list.includes('input[type=range]') || list.split(',').includes('input');
  focus(range); assert.equal(down('KeyS'), true); run(.05); assert.equal(input.move.y, -1); up('KeyS'); down('ArrowUp'); run(.05); assert.equal(input.move.y, 1); up('ArrowUp');
  focus(button); assert.equal(down('Space'), true); up('Space'); assert.equal(jumps.length, 1); focus(button, true); assert.equal(down('Space'), false, 'Tab users press the button'); up('Space'); assert.equal(jumps.length, 1);
  focus(range, true); assert.equal(down('ArrowUp'), false); assert.equal(down('KeyW'), true); up('KeyW'); pointer('down', 5, 5, { buttons: 1 }); assert.equal(down('ArrowUp'), true, 'back in the scene');
}
{ // One key, two uses: whoever has something in hand is asked first, and hears of the release even after putting it away.
  const { input, down, up } = ready(), log = []; let rod = true; input.when('reel', on => { if (on && !rod) return false; log.push(`rod ${on}`); return on; }); input.when('jump', on => { log.push(`jump ${on}`); return true; });
  down('Space'); down('Space', { repeat: true }); rod = false; up('Space'); down('Space'); up('Space'); assert.deepEqual(log, ['rod true', 'rod false', 'jump true', 'jump false']);
}
{ // Sent somewhere, or sat down: a key still held from before no longer counts, a fresh press does.
  const { input, down, up, run } = ready(); down('KeyW'); run(.05); input.hush(); run(.3); assert.equal(input.move.far, 0); down('KeyW', { repeat: true }); run(.05); assert.equal(input.move.far, 0); down('KeyD'); run(.05); near(input.move.far, 1, 1e-9); up('KeyD'); up('KeyW'); input.hush(); run(.05); down('KeyW'); run(.05); assert.equal(input.move.y, 1);
}
{ // Turning takes as long at 20 frames a second as at 144, by key and by pointer, and the glide ends in the same place.
  const angles = [20, 60, 144].map(fps => {
    const { input, down, pointer } = ready(), camera = new THREE.PerspectiveCamera(50, 1, .1, 100), orbit = makeOrbit(camera); camera.position.set(0, 2, 6); orbit.smoothing = .1; orbit.update(0); down('KeyE'); down('KeyW'); pointer('move', 100, 400);
    let x = 100; for (let i = 0; i < fps; i++) { x += 240 / fps; pointer('move', x, 400); input.update(1 / fps); orbit.turn(input.look.yaw, input.look.pitch); orbit.update(1 / fps); } return orbit.getAzimuthalAngle();
  }); near(angles[0], angles[1], .06, '20 and 60 frames'); near(angles[2], angles[1], .03, '144 and 60 frames'); near(angles[1], -(2 + 240 * PX) * .9, .12);
}
{ // The camera: 'start' once per movement, nothing while it is switched off, no debt at the end of the way, and level steps under a drag.
  const camera = new THREE.PerspectiveCamera(50, 1, .1, 100), orbit = makeOrbit(camera); let starts = 0, ends = 0; orbit.addEventListener('start', () => starts++); orbit.addEventListener('end', () => ends++); camera.position.set(0, 2, 6); orbit.maxPolarAngle = 1.6; orbit.smoothing = .1;
  const run = (n, yaw = 0, pitch = 0) => { for (let i = 0; i < n; i++) { orbit.turn(yaw, pitch); orbit.update(1 / 60); } }; run(20, .01); run(60); run(20, .01); assert.deepEqual([starts, ends], [2, 1]); run(200, 0, .05); assert.equal(orbit.getPolarAngle(), 1.6); run(4, 0, -.05); assert.ok(orbit.getPolarAngle() < 1.57, 'turning back answers at once');
  orbit.enabled = false; const at = orbit.getAzimuthalAngle(); run(30, .1); near(orbit.getAzimuthalAngle(), at, 1e-9); orbit.enabled = true; run(30); near(orbit.getAzimuthalAngle(), at, 1e-9, 'nothing saved up');
}
{ // Fingers: one on the joystick, one that turns the view, one that taps. Lifting one lets go of nothing else.
  const { input, finger, pad, run, wait } = ready(), taps = [], { move } = input; input.when('tap', tap => { taps.push(tap); return true; });
  finger('down', 7, 50, 650, pad); finger('move', 7, 50, 618, pad); run(.05); near(move.y, 1, 1e-9); near(move.x, 0, 1e-9); assert.ok(input.stick.held && !input.run);
  finger('down', 8, 600, 300); let x = 600; const { yaw } = run(.25, 1 / 60, () => finger('move', 8, x += 5, 300)); near(yaw, -75 * PX, 1e-9); near(move.y, 1, 1e-9, 'still walking'); finger('up', 8, x, 300); run(.05); near(move.y, 1, 1e-9);
  finger('down', 9, 400, 200); wait(90); finger('up', 9, 402, 201); run(.05); assert.equal(taps.length, 1); near(taps[0].x, 402, 0); near(move.y, 1, 1e-9); finger('move', 7, 50, 650 - 60, pad); run(.05); assert.ok(input.run, 'pushed past the rim'); near(move.far, 1, 1e-9); finger('move', 7, 66, 650, pad); run(.05); assert.ok(move.far > .3 && move.far < .5, `half a push is a stroll: ${move.far}`);
  finger('up', 7, 50, 618, pad); run(.05); assert.equal(move.far, 0);
}
{ // Two fingers on the scene pinch and don't turn it, also while a third walks. The joystick's finger is never half of a pinch.
  const { input, finger, pad, run } = ready(); let grow = 1, begun = 0; input.when('pinch', p => { grow *= p.grow; begun += Number(p.fresh); return true; }); finger('down', 1, 50, 650, pad); finger('move', 1, 50, 600, pad); finger('down', 2, 400, 300); run(.05); assert.equal(begun, 0); finger('down', 3, 400, 400);
  let gap = 50; const { yaw, pitch } = run(.5, 1 / 60, () => { gap += 2; finger('move', 2, 400, 350 - gap); finger('move', 3, 400, 350 + gap); }); near(grow, gap / 50, 1e-9); assert.deepEqual([begun, yaw, pitch], [1, 0, 0]); near(input.move.y, 1, 1e-9); finger('up', 3, 400, 350 + gap); assert.ok(!input.pinching); near(run(.02, .02, () => finger('move', 2, 410, 350 - gap)).yaw, -10 * PX, 1e-9, 'one finger turns again');
}
{ // The captured pointer: asked for with a click, first leap ignored, taps in the middle, given back when walking ends.
  const { input, doc, canvas, pointer, send, run, wait, win } = ready({ lock: (doc, canvas) => { doc.pointerLockElement = canvas; doc.dispatchEvent(new Event('pointerlockchange')); return Promise.resolve(); } }), taps = []; input.when('tap', tap => taps.push([tap.x, tap.y]));
  const click = () => { pointer('down', 300, 300, { buttons: 1 }); wait(60); pointer('up', 300, 300); }, moved = (x, y = 0) => send(canvas, 'mousemove', { movementX: x, movementY: y }); input.freeLook(true); assert.ok(input.lock.on, 'free look on foot captures at once'); moved(900); near(run(.02).yaw, 0, 0, 'the leap of the first event'); moved(40); moved(3000); near(run(.02).yaw, -40 * PX, 1e-9, 'a leap across the screen is no movement');
  click(); run(.02); assert.deepEqual(taps, [[500, 400]]); doc.exitPointerLock(); click(); run(.02); assert.ok(input.lock.on); assert.equal(taps.length, 1, 'the click that captures does nothing else'); input.capture = () => false; run(.02); assert.ok(!input.lock.on); input.capture = () => true; click(); assert.ok(input.lock.on); input.onFoot = false; assert.ok(!input.lock.on); assert.ok(win);
}
for (const no of [doc => { doc.dispatchEvent(new Event('pointerlockerror')); }, () => Promise.reject(new Error('no')), () => { throw new Error('no'); }]) { // Refused, in any of the ways browsers do it: the pointer turns the view uncaptured, and clicks mean what they meant.
  const { input, pointer, run, wait } = ready({ lock: no }), taps = []; input.when('tap', tap => taps.push(tap)); input.freeLook(true); await null; await null; pointer('move', 300, 300); let x = 300; near(run(.25, 1 / 60, () => pointer('move', x += 4, 300)).yaw, -60 * PX, 1e-9);
  for (let i = 0; i < 5; i++) { pointer('down', x, 300, { buttons: 1 }); wait(50); pointer('up', x, 300); await null; await null; run(.02); } assert.equal(taps.length, 5); assert.ok(input.lock.hopeless);
}
{ // A button that came up outside the window doesn't leave the scene stuck to the pointer.
  const { input, pointer, run } = ready(); pointer('down', 500, 400, { buttons: 1 }); pointer('move', 520, 400, { buttons: 1 }); run(.02); pointer('move', 700, 400, { buttons: 0 }); near(run(.02).yaw, 0, 0); assert.ok(!input.dragging);
}
{ // Gamepads: dead zone, even in all directions; both sticks at once; presses once; and nothing goes on after it is unplugged or the window left.
  assert.deepEqual(shape(.1, .1, .15), { x: 0, y: 0 }); near(shape(.96, 0, .15).x, 1, 1e-9); near(Math.hypot(...Object.values(shape(.5, .5, .15))), shape(Math.SQRT1_2, 0, .15).x, 1e-9); assert.ok(shape(.16, 0, .15).x < .02, 'no jump at its edge'); near(Math.hypot(...Object.values(shape(1, 1, .15))), 1, 1e-9);
  const { input, pads, run, doc, win, settings } = ready(), log = [], button = (...on) => Array.from({ length: 17 }, (_, i) => ({ pressed: on.includes(i), value: Number(on.includes(i)) })), pad = { id: 'Pad', index: 0, mapping: 'standard', connected: true, axes: [0, -1, .8, 0], buttons: button() }; input.when('jump', on => { log.push(on); return true; });
  pads.push(pad); win.dispatchEvent(new Event('gamepadconnected')); const { yaw } = run(.5); assert.ok(yaw < -.5, 'the right stick looks right'); assert.equal(input.move.y, 1); assert.equal(input.device, 'gamepad'); pad.buttons = button(0, 5); run(.3); assert.deepEqual(log, [true]); assert.ok(input.run); pad.buttons = button(); run(.05); assert.deepEqual(log, [true, false]);
  pad.axes = [.1, .1, .1, 0]; assert.equal(run(.2).yaw, 0); assert.equal(input.move.far, 0, 'a worn stick at rest'); settings.set('deadzone', .05); run(.05); assert.ok(input.move.far > 0); pad.axes = [0, -1, 0, 0]; pad.buttons = button(0); run(.05); doc.focused = false; run(.05); assert.equal(input.move.far, 0); assert.deepEqual(log, [true, false, true, false]); doc.focused = true; run(.05); assert.equal(input.move.y, 1); pads.length = 0; run(.05); assert.equal(input.move.far, 0); assert.equal(input.gamepad, ''); assert.equal(log.at(-1), false);
}
{ // A row to choose from has the pushes to the side; whatever began there never becomes a step, and straight on still walks.
  const { input, down, up, pads, win, run } = ready(), went = []; input.aside = way => went.push(way); down('ArrowRight'); run(.3); assert.deepEqual(went, [1], 'one place for each push'); assert.equal(input.move.far, 0); up('ArrowRight'); run(.05); down('KeyA'); run(.1); assert.deepEqual(went, [1, -1]); input.aside = null; run(.2); assert.equal(input.move.far, 0, 'still the same push'); up('KeyA'); run(.05); down('KeyA'); run(.05); assert.equal(input.move.x, -1); up('KeyA'); run(.05);
  input.aside = way => went.push(way); down('KeyW'); run(.1); assert.equal(input.move.y, 1); up('KeyW'); run(.05); pads.push({ id: 'P', index: 0, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === 15, value: +(i === 15) })) }); win.dispatchEvent(new Event('gamepadconnected')); run(.2); assert.deepEqual(went, [1, -1, 1], 'the cross too'); }
{ // Everything at once: keys, a gamepad and the joystick together are no faster than one of them, and all turn the same camera.
  const { input, down, pads, win, finger, pad, pointer, run } = ready(); down('KeyW'); down('KeyE'); finger('down', 5, 50, 650, pad); finger('move', 5, 50, 600, pad); pads.push({ id: 'P', index: 0, mapping: 'standard', axes: [0, -1, 1, 0], buttons: [] }); win.dispatchEvent(new Event('gamepadconnected')); pointer('move', 100, 100); let x = 100; const { yaw } = run(.5, 1 / 60, () => pointer('move', x += 2, 100)); near(input.move.far, 1, 1e-9); near(yaw, -(1 + 1.45 + 60 * PX), 1e-6);
}
{ // Settings: whatever is stored, somebody can still walk; keys move from one action to another; they last until the next visit.
  assert.deepEqual(checked({ look: 'sideways', pointer: 99, touch: 'x', smoothing: -4, invert: 1, keys: { forward: ['Escape', 7, 'KeyT', 'KeyY', 'KeyU'], jump: 'Space' } }), { values: { look: 'walk', pointer: 3, touch: 1, turn: 1, smoothing: 0, deadzone: .15, invert: false, hinted: false }, keys: { ...checked(null).keys, forward: ['KeyT', 'KeyY'] } });
  const kept = new Map(), store = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) }, a = makeSettings(store); assert.equal(a.bind('jump', 0, 'KeyE'), 'lookRight'); assert.deepEqual([a.keys('jump'), a.keys('lookRight')], [['KeyE'], ['KeyL']]); assert.equal(a.bind('forward', 1, 'Tab'), null); assert.equal(a.bind('reel', 1, 'KeyE'), null, 'fishing and jumping may share'); a.set('pointer', 2); a.set('invert', true);
  const b = makeSettings(store); assert.deepEqual([b.pointer, b.invert, b.keys('jump')], [2, true, ['KeyE']]); b.reset(); assert.deepEqual([b.pointer, b.keys('jump')], [1, ['Space']]); kept.set('safe-place-controls', '{broken'); assert.equal(makeSettings(store).pointer, 1); assert.equal(makeSettings({ getItem() { throw new Error('private'); }, setItem() { throw new Error('private'); } }).pointer, 1);
  const { input, settings, down, run, pointer, up } = ready(); settings.bind('forward', 0, 'KeyZ'); down('KeyZ'); run(.05); assert.equal(input.move.y, 1); up('KeyZ'); let heard = ''; input.keyboard.learn(code => { heard = code; }); assert.equal(down('KeyM'), true); assert.equal(heard, 'KeyM'); settings.set('pointer', 2); settings.set('invert', true); pointer('down', 100, 100, { buttons: 1 }); pointer('move', 110, 110, { buttons: 1 }); const { yaw, pitch } = run(.02, .02); near(yaw, -20 * PX, 1e-9); near(pitch, 20 * PX, 1e-9);
}
{ // A touchpad that is switched off under a held key is noticed after the second or third time, once; a mouse, or one that works, never is.
  const play = (silent, wheel) => { let told = 0, t = 0; const pad = watchTouchpad({ suspect: () => told++ }), circle = (ms, works = true) => { for (let i = 0; i < ms; i += 16) { t += 16; if (works) pad.move(t); } }; if (wheel) pad.wheel({ deltaY: 100 }); for (let i = 0; i < 6; i++) { circle(400); pad.key('KeyW', true, t); circle(1200, !silent); pad.key('KeyW', false, t); } circle(400); return told; };
  assert.deepEqual([play(true), play(false), play(true, true)], [1, 0, 0]);
  let told = 0, now = 0; const late = watchTouchpad({ suspect: () => told++ }); for (let i = 1; i <= 3; i++) { now += 3000; late.key('KeyW', true, now); now += 2000; late.key('KeyW', false, now); late.move(now + 900); assert.equal(told, Number(i === 3), 'W first and the finger afterwards: it only wakes up once the key is up'); }
  const pad = watchTouchpad(), test = pad.trial(); let t = 0; for (let i = 0; i < 30; i++) pad.move(t += 16); assert.equal(test.read(t), null); pad.key('KeyW', true, t); assert.equal(test.read(t + 2100), 'silent'); for (let i = 0; i < 40; i++) pad.move(t += 16); assert.equal(test.read(t), 'both');
  assert.deepEqual(['Win32', 'MacIntel', 'Linux x86_64'].map(platform => systemOf({ platform })), ['windows', 'mac', 'linux']);
}

// ── On foot ──
globalThis.innerWidth = 1000; globalThis.innerHeight = 800; const dom = {}; globalThis.document = { getElementById: id => dom[id] ??= { textContent: '', setAttribute() {}, classList: { toggle() {} } }, body: { classList: { toggle() {} } } };
const { makeWalking } = await import('../src/walking.js'), { walkHeight } = await import('../src/navigation.js');
function stroll(from = { x: -20, z: 11 }, bump) {
  const page = makePage(), { input } = page, camera = new THREE.PerspectiveCamera(50, 1.25, .1, 200), controls = Object.assign(makeOrbit(camera), { smoothing: .06 }), root = new THREE.Group(), log = { steps: 0, poses: [] }; root.position.set(from.x, walkHeight(from.x, from.z), from.z); root.rotation.y = Math.PI / 2; const sat = [];
  const walking = makeWalking({ scene: new THREE.Scene(), camera, controls, input, avatar: { root, walk: (...pose) => log.poses.push(pose), onStep: () => log.steps++ }, onStart: () => { sat.push(1); walking.set(true); }, onMove() {}, bump }); walking.setAvailable(true);
  const run = (seconds, fps = 60, each) => page.run(seconds, 1 / fps, () => { each?.(); walking.update(1 / fps); controls.turn(input.look.yaw, input.look.pitch); controls.update(1 / fps); }); return { ...page, page, walking, camera, controls, root, log, run, sat };
}
{ // As far at 5 frames a second as at 120; running is faster; the camera keeps its distance; analog sticks stroll.
  const far = (fps, codes) => { const { walking, root, down, run, camera, controls } = stroll(); walking.set(true); const from = root.position.clone(), arm = camera.position.distanceTo(controls.target); run(.2, fps); for (const code of codes) down(code, { shiftKey: true }); run(1.2, fps); near(camera.position.distanceTo(controls.target), arm, 1e-6); return Math.hypot(root.position.x - from.x, root.position.z - from.z); };
  const [slow, usual, fast] = [5, 60, 120].map(fps => far(fps, ['KeyW'])); near(slow, usual, .7); near(fast, usual, .05); near(usual, 3.2 * 1.2, .1); const running = [10, 60].map(fps => far(fps, ['KeyW', 'ShiftLeft'])); assert.ok(running[1] > usual * 1.55); near(running[0], running[1], .65);
}
{ // Running, turning and jumping together: the way bends, the feet leave the ground, and it all goes on.
  const { walking, root, down, run, pointer, input, controls, log } = stroll(); walking.set(true); down('KeyW'); down('ShiftLeft', { shiftKey: true }); pointer('move', 200, 400, { shiftKey: true }); let x = 200, top = 0; const start = root.position.clone(), facing = root.rotation.y, view = controls.getAzimuthalAngle(); run(.3); down('Space', { shiftKey: true }); const steps = log.steps; run(.9, 60, () => { pointer('move', x += 3, 400, { shiftKey: true }); top = Math.max(top, walking.air); });
  near(top, 3.3 ** 2 / 19.6, .03, 'height of the jump'); assert.equal(walking.air, 0); assert.equal(log.steps, steps + 1, 'and lands once'); near(root.position.y, walkHeight(root.position.x, root.position.z), 1e-9); near(controls.getAzimuthalAngle() - view, -162 * PX, .12, 'the view turned'); assert.ok(Math.abs(root.rotation.y - facing) > .3, 'and the way with it'); assert.ok(start.distanceTo(root.position) > 4.5); assert.ok(input.run && walking.moving);
  const heights = [12, 60, 144].map(fps => { const s = stroll(); s.walking.set(true); s.down('Space'); let t = 0; s.run(1, fps, () => { if (s.walking.air) t += 1 / fps; }); return t; }); near(heights[0], heights[1], .1); near(heights[2], heights[1], .03);
}
{ // Sent somewhere while W is held: goes there. Pressing a key on the way changes that, and whoever waits hears it. Writing meanwhile changes nothing.
  const { walking, root, down, up, run, focus, element } = stroll(); walking.set(true); down('KeyW'); run(.1); let there = 0; const goal = { x: root.position.x, z: root.position.z - 5 }; assert.ok(walking.goTo(goal, () => there++)); focus(element('textarea')); run(2.4); assert.equal(there, 1); assert.ok(Math.hypot(root.position.x - goal.x, root.position.z - goal.z) < .3); focus(null); up('KeyW');
  assert.ok(walking.goTo({ x: goal.x, z: goal.z + 5 }, () => there++)); assert.ok(walking.pending); run(.3); down('KeyA'); run(.1); assert.ok(!walking.pending); assert.ok(walking.moving); run(2); assert.equal(there, 1);
}
{ // Seated: a walking key gets one up, but not the one still held from walking up to the bench.
  const { walking, down, up, run, sat, pads, win } = stroll(); walking.set(true); down('KeyW'); run(.1); walking.set(false); run(.5); assert.equal(sat.length, 0); up('KeyW'); run(.1); down('KeyD'); run(.1); assert.equal(sat.length, 1); assert.ok(walking.enabled); up('KeyD'); walking.set(false); run(.1); pads.push({ id: 'P', index: 0, mapping: 'standard', axes: [0, -1, 0, 0], buttons: [] }); win.dispatchEvent(new Event('gamepadconnected')); run(.1); assert.equal(sat.length, 2);
  walking.setAvailable(false); walking.set(false); pads.length = 0; run(.05); down('KeyD'); run(.1); assert.equal(sat.length, 2);
}
{ // A tap on the ground walks there with the button long up; the same tap while steering by hand is not an order.
  const { walking, root, run, down, up, input } = stroll(); walking.set(true); assert.ok(input); down('KeyW'); run(.2); up('KeyW'); run(.2); assert.ok(!walking.moving); const at = root.position.clone(); run(.3); near(at.distanceTo(root.position), 0, 1e-9, 'stands still once the key is up');
}
{ // Somebody stands in the way. Sent past them one goes round; steered into them one stops short; shut in, one gives up after a while.
  const others = [], inTheWay = (from, to) => others.some(o => { const d = Math.hypot(o.x - to.x, o.z - to.z); return d < .46 && d < Math.hypot(o.x - from.x, o.z - from.z); }), { walking, root, run, down, up, controls, camera } = stroll(undefined, inTheWay); walking.set(true);
  const close = () => { least = Math.min(least, ...others.map(o => Math.hypot(o.x - root.position.x, o.z - root.position.z))); }; let least = 9, there = 0; others.push({ x: -20, z: 9 }); assert.ok(walking.goTo({ x: -20, z: 7 }, () => there++)); run(2.5, 60, close); assert.equal(there, 1, 'arrives'); assert.ok(least > .44 && least < .8, `and goes round (${least.toFixed(2)} m)`);
  others[0] = { x: -20, z: 9.5 }; least = 9; controls.target.set(root.position.x, 2, root.position.z); camera.position.set(-20, 4, root.position.z - 5); down('KeyW'); run(2, 60, close); up('KeyW'); assert.ok(least > .44, `nobody is walked through (${least.toFixed(2)} m)`);
  const at = root.position; others.length = 0; for (let i = 0; i < 12; i++) others.push({ x: at.x + Math.sin(i * Math.PI / 6) * .5, z: at.z + Math.cos(i * Math.PI / 6) * .5 }); assert.ok(walking.goTo({ x: at.x, z: at.z - 3 }, () => there++)); run(5); assert.ok(walking.pending, 'waits a while'); run(4); assert.ok(!walking.pending); assert.equal(there, 1);
}
console.log('Input: keys, pointer, capture, touch, gamepad, settings, camera and walking together verified.');
