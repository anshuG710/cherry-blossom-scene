import * as THREE from 'three';

const $ = id => document.getElementById(id), clamp = THREE.MathUtils.clamp;
const hourNow = day => day < .33 ? 'golden' : day < .57 ? 'noon' : day < .77 ? 'sunset' : day < .9 ? 'dusk' : 'night';

/** The dock (hours, weather, finer controls), nature volume, and photo mode. */
export function makeControls({ hours: clock, seasons, settings, weather, camera, controls, canvas, post, ambience, mobile, walking, snapshot, full }) {
  const dock = document.querySelector('.dock'), dayInput = $('day'), touch = matchMedia('(pointer: coarse)').matches;
  const glyph = (button, name) => button.querySelector('use').setAttribute('href', `#i-${name}`);

  // ── Finer controls ──
  function collapse(shut) { dock.classList.toggle('collapsed', shut); $('collapse').setAttribute('aria-expanded', String(!shut)); $('collapse').setAttribute('aria-label', shut ? 'Show fine controls' : 'Hide fine controls'); if (!shut) closePicks(); }
  $('collapse').addEventListener('click', () => collapse(!dock.classList.contains('collapsed')));
  const picks = [...document.querySelectorAll('.pick')];
  function closePicks(except) { for (const pick of picks) if (pick !== except) { pick.classList.remove('open'); pick.querySelector('.pick-open').setAttribute('aria-expanded', 'false'); } }
  for (const pick of picks) pick.querySelector('.pick-open').addEventListener('click', event => { closePicks(pick); collapse(true); event.currentTarget.setAttribute('aria-expanded', String(pick.classList.toggle('open'))); });
  canvas.addEventListener('pointerdown', () => closePicks()); $('walk-open').addEventListener('click', () => closePicks());

  // ── Hours: the sun travels to the hour you choose instead of jumping there ──
  const hours = [...document.querySelectorAll('[data-day]')]; 
  const show = () => { const now = hourNow(settings.day); for (const button of hours) { const on = hourNow(+button.dataset.day) === now && !clock.state.flowing; button.setAttribute('aria-pressed', String(on)); } glyph(document.querySelector('#pick-hour .pick-open'), now); };
  // The village lives through the time in between: doors open, lamps come on, people walk home.
  for (const button of hours) button.addEventListener('click', () => { closePicks(); clock.travel(+button.dataset.day); show(); });
  const flow = document.querySelector('[data-flow]'); flow?.addEventListener('click', () => { closePicks(); clock.flow(); show(); }); clock.onChange(() => { flow?.setAttribute('aria-pressed', String(clock.state.flowing && !clock.state.travelling)); show(); }); flow?.setAttribute('aria-pressed', String(clock.state.flowing)); setInterval(() => { if (clock.state.flowing) show(); }, 1500);
  dayInput.addEventListener('input', show); show();

  // ── Season: the whole valley goes there, and keeps its hour ──
  const times = [...document.querySelectorAll('[data-season]')], showSeason = (now = seasons.chosen) => { for (const button of times) button.setAttribute('aria-pressed', String(button.dataset.season === now)); glyph(document.querySelector('#pick-season .pick-open'), now); };
  for (const button of times) button.addEventListener('click', async () => { closePicks(); showSeason(button.dataset.season); const failed = !await seasons.choose(button.dataset.season) && !seasons.busy; showSeason(); if (failed) $('activity-status').textContent = 'That season could not be fetched. Please try again.'; });
  setInterval(() => { if (!seasons.busy) showSeason(); }, 1500);

  // ── Weather ──
  const skies = [...document.querySelectorAll('[data-weather]')];
  for (const button of skies) button.addEventListener('click', () => { weather.name = button.dataset.weather; for (const other of skies) other.setAttribute('aria-pressed', String(other === button)); glyph(document.querySelector('#pick-weather .pick-open'), weather.name); closePicks(); });

  // ── Nature sounds ──
  const sliders = [...document.querySelectorAll('.nature-volume')];
  ambience.onChange(() => { const level = ambience.on ? ambience.volume : 0; for (const slider of sliders) { slider.value = level; slider.style.setProperty('--value', `${level * 100}%`); } $('nature-value').value = level ? `${Math.round(level * 100)}%` : 'Off'; const button = $('nature-toggle'); button.setAttribute('aria-pressed', String(ambience.on && ambience.volume > 0)); button.title = ambience.on ? 'Nature sounds are on' : 'Nature sounds are off'; });
  for (const slider of sliders) slider.addEventListener('input', () => { const level = +slider.value; if (level > 0) ambience.volume = level; else ambience.on = false; });
  $('nature-toggle').addEventListener('click', () => { ambience.on = !(ambience.on && ambience.volume > 0); });

  // ── Photo mode ──
  let photo = null, busy = false, print = null, hintTimer = 0, printTimer = 0, press = null;
  const lens = { zoom: 0, blur: 0, focus: 20, aim: 20 }, wide = 74, tele = 13, fill = input => input.style.setProperty('--value', `${(input.value - input.min) / (input.max - input.min) * 100}%`);
  function hint(text, seconds = 4) { $('photo-hint').textContent = text; $('photo-hint').hidden = !text; clearTimeout(hintTimer); if (text) hintTimer = setTimeout(() => { $('photo-hint').hidden = true; }, seconds * 1000); }
  function openPhoto() {
    if (photo) return; collapse(true); closePicks();
    photo = { fov: camera.fov, pan: controls.enablePan, blur: post.settings.blur };
    document.body.classList.add('photo'); document.body.classList.toggle('no-focus', !full()); $('photo-bar').hidden = false;
    lens.zoom = $('photo-zoom').value = Math.log(wide / camera.fov) / Math.log(wide / tele); lens.blur = $('photo-blur').value = 0; fill($('photo-zoom')); fill($('photo-blur'));
    if (!walking.enabled) controls.enablePan = true;
    lens.focus = lens.aim = camera.position.distanceTo(controls.target); hint(full() ? 'Frame your view. Tap the scene to choose what is sharp.' : 'Frame your view, then press the shutter.');
  }
  function closePhoto() {
    if (!photo) return; document.body.classList.remove('photo'); $('photo-bar').hidden = true; $('photo-thirds').hidden = true; $('photo-grid').setAttribute('aria-pressed', 'false'); hint('');
    camera.fov = photo.fov; camera.updateProjectionMatrix(); controls.enablePan = photo.pan; post.settings.blur = photo.blur; photo = null; $('photo-open').focus({ preventScroll: true });
  }
  async function shoot() {
    if (busy || !photo) return; busy = true; $('photo-shutter').disabled = true;
    try {
      const blob = await snapshot(), name = `safe-place-${hourNow(settings.day)}-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`; if (!blob) throw new Error('empty photo');
      $('photo-flash').classList.remove('seen'); void $('photo-flash').offsetWidth; $('photo-flash').classList.add('seen');
      if (print) URL.revokeObjectURL(print); print = URL.createObjectURL(blob);
      const card = $('photo-print'), link = card.querySelector('a'), file = new File([blob], name, { type: 'image/png' }), share = touch && navigator.canShare?.({ files: [file] });
      card.querySelector('img').src = print; link.href = print; link.download = name; link.textContent = share ? 'Share' : 'Save again'; card.querySelector('span').textContent = share ? 'Photo taken' : 'Saved to your downloads';
      link.onclick = share ? event => { event.preventDefault(); navigator.share({ files: [file] }).catch(() => {}); } : null;
      card.hidden = true; void card.offsetWidth; card.hidden = false; clearTimeout(printTimer); printTimer = setTimeout(() => { card.hidden = true; }, share ? 14000 : 8000);
      if (!share) { const save = document.createElement('a'); save.href = print; save.download = name; save.click(); }
    } catch (error) { console.error(error); hint('That photo did not work. Please try again.'); }
    busy = false; $('photo-shutter').disabled = false;
  }
  $('photo-open').addEventListener('click', openPhoto); $('photo-close').addEventListener('click', closePhoto); $('photo-shutter').addEventListener('click', shoot);
  $('photo-grid').addEventListener('click', event => { const on = $('photo-thirds').hidden; $('photo-thirds').hidden = !on; event.currentTarget.setAttribute('aria-pressed', String(on)); });
  for (const name of ['zoom', 'blur']) $(`photo-${name}`).addEventListener('input', event => { lens[name] = +event.target.value; fill(event.target); if (name === 'blur' && lens.blur && !lens.told) { lens.told = true; hint('Tap the scene to choose what is sharp.', 3); } });
  canvas.addEventListener('pointerdown', event => { press = photo ? { x: event.clientX, y: event.clientY } : null; });
  canvas.addEventListener('pointerup', event => {
    if (!photo || !press || !full() || Math.hypot(event.clientX - press.x, event.clientY - press.y) > 6) return;
    const distance = post.distanceAt(event.clientX / innerWidth, 1 - event.clientY / innerHeight); if (!distance) return; lens.aim = distance;
    if (!lens.blur) { lens.blur = $('photo-blur').value = .38; fill($('photo-blur')); }
    const mark = $('photo-focus'); mark.style.left = `${event.clientX}px`; mark.style.top = `${event.clientY}px`; mark.classList.remove('seen'); void mark.offsetWidth; mark.classList.add('seen');
  });
  window.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || document.activeElement?.matches('input:not([type=range]),textarea,select') || document.querySelector('dialog[open]')) return;
    if (event.key === 'Escape') { if (photo) closePhoto(); else { closePicks(); collapse(true); } } else if (event.key === 'p' || event.key === 'P') photo ? closePhoto() : openPhoto();
  });

  return {
    get photo() { return !!photo; }, collapse, closePhoto, openPhoto,
    update(dt) {
      if (!photo) return;
      const fov = wide * (tele / wide) ** lens.zoom, k = 1 - Math.exp(-dt * 9); if (Math.abs(camera.fov - fov) > .01) { camera.fov += (fov - camera.fov) * k; camera.updateProjectionMatrix(); }
      lens.focus = Math.exp(THREE.MathUtils.lerp(Math.log(lens.focus), Math.log(lens.aim), k)); post.settings.focus = lens.focus; post.settings.blur = full() ? lens.blur ** 1.4 * 1.6 * Math.min(2.2, 48 / camera.fov) : 0;
    },
  };
}
