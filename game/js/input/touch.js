// Touch controls: floating move stick (left), look drag (right / on the fire button), action buttons.
// Writes into the shared input state (see state.js). Styles: css/touch.css.

const LOOK_BASE = 0.005;     // radians per px at sensitivity 1
const STICK_ZONE = 0.4;      // left 40 % of the screen spawns the stick
const DEAD = 0.12;
const SPRINT_ON = 1.3;       // x radius
const SPRINT_OFF = 1.0;

const ICONS = {
  fire: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/></svg>',
  aim: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="1.5" class="f"/><path d="M12 1v5M12 18v5M1 12h5M18 12h5"/></svg>',
  jump: '<svg viewBox="0 0 24 24"><path d="M5 15l7-7 7 7M5 21l7-7 7 7"/></svg>',
  crouch: '<svg viewBox="0 0 24 24"><path d="M5 9l7 7 7-7M5 3l7 7 7-7"/></svg>',
  reload: '<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 3v5h-5"/></svg>',
  weapon: '<svg viewBox="0 0 24 24"><path d="M3 9h13l3-3M21 15H8l-3 3"/><path d="M16 4l3 2-3 3M8 13l-3 2 3 3"/></svg>',
  grenade: '<svg viewBox="0 0 24 24"><circle cx="12" cy="14" r="7"/><path d="M10 7V4h4v3M14 4l4-1"/></svg>',
  use: '<svg viewBox="0 0 24 24"><path d="M3 15l2-6h14l2 6M3 15v4h18v-4M3 15h18"/><circle cx="7.5" cy="19" r="1.6" class="f"/><circle cx="16.5" cy="19" r="1.6" class="f"/></svg>',
  ability: '<svg viewBox="0 0 24 24"><path d="M12 3v18M3 12h18"/><circle cx="12" cy="12" r="8"/></svg>',
  lamp: '<svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>',
  special: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4"/></svg>',
  leanL: '<svg viewBox="0 0 24 24"><path d="M15 5l-8 7 8 7" class="b"/></svg>',
  leanR: '<svg viewBox="0 0 24 24"><path d="M9 5l8 7-8 7" class="b"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14" class="b"/></svg>',
};

// id, label, css class (position/size live in touch.css)
const BUTTONS = [
  ['fire', 'FEUER', 'b-fire'],
  ['fire2', '', 'b-fire2'],
  ['mg', 'MG', 'b-mg'],
  ['aim', 'ZIELEN', 'b-aim'],
  ['jump', 'SPRUNG', 'b-jump'],
  ['crouch', 'DUCKEN', 'b-crouch'],
  ['reload', 'LADEN', 'b-reload'],
  ['weapon', 'WAFFE', 'b-weapon'],
  ['grenade', 'GRANATE', 'b-grenade'],
  ['use', 'EINSTEIGEN', 'b-use hidden'],
  ['special', 'ARTILLERIE', 'b-special hidden'],
  ['ability', 'FÄHIGKEIT', 'b-ability hidden'],
  ['leanL', '', 'b-leanl hidden'],
  ['leanR', '', 'b-leanr hidden'],
  ['lamp', 'LAMPE', 'b-lamp hidden'],
  ['pause', '', 'b-pause'],
];

export function attachTouch(state, root, getSensitivity, ctx) {
  root.innerHTML = '';
  const el = {};
  const mk = (cls, parent = root) => {
    const d = document.createElement('div');
    d.className = cls;
    parent.appendChild(d);
    return d;
  };

  const hint = mk('t-hint');
  const base = mk('t-base hidden');
  const knob = mk('t-knob', base);
  const sprintTag = mk('t-sprint', base);
  sprintTag.textContent = 'SPRINT';

  for (const [id, label, cls] of BUTTONS) {
    const b = mk(`t-btn ${cls}`);
    b.dataset.btn = id;
    if (id === 'jump') b.dataset.label = 'SPRUNG';
    const icon = ICONS[id === 'fire2' ? 'fire' : id === 'mg' ? 'aim' : id];
    b.innerHTML = icon + (label ? `<span>${label}</span>` : '');
    el[id] = b;
  }

  { const tod = ctx?.settings?.timeOfDay; if (tod === 'dusk' || tod === 'night') el.lamp.classList.remove('hidden'); }
  if (ctx?.settings?.realism === 'tactical') { el.leanL.classList.remove('hidden'); el.leanR.classList.remove('hidden'); }

  const pointers = new Map(); // pointerId -> { kind, ... }
  const scale = () => parseFloat(getComputedStyle(root).getPropertyValue('--s')) || 1;

  const lookFactor = () => {
    let f = 1;
    if (state.aim) f = 0.6;
    try { if (ctx.weapons?.hudInfo?.().scoped) f = 0.35; } catch (e) { /* weapons not ready */ }
    return f;
  };

  function pressed(id, on) { el[id].classList.toggle('down', on); }
  function toggled(id, on) { el[id].classList.toggle('on', on); }

  function setFire() {
    let held = false;
    for (const p of pointers.values()) if (p.kind === 'btn' && (p.id === 'fire' || p.id === 'fire2')) held = true;
    state.fire = held;
  }

  function resetStick() {
    base.classList.add('hidden');
    base.classList.remove('sprint');
    state.moveX = 0; state.moveY = 0; state.sprint = false;
  }

  function onButtonDown(id, p) {
    p.id = id;
    pressed(id, true);
    switch (id) {
      case 'fire': case 'fire2': setFire(); break;
      case 'aim': state.aim = !state.aim; toggled('aim', state.aim); break;
      case 'mg': state.aim = true; break;
      case 'crouch': state.crouch = !state.crouch; toggled('crouch', state.crouch); break;
      case 'jump': state.jump = true; break;
      case 'reload': state.reload = true; break;
      case 'weapon': state.nextWeapon = true; break;
      case 'grenade': state.grenade = true; break;
      case 'use': state.use = true; state.useHeld = true; break;
      case 'ability': state.ability = true; break;
      case 'lamp': state.lamp = true; break;
      case 'special': state.special = true; break;
      case 'pause': state.pause = true; break;
      case 'leanL': state.lean = -1; break;
      case 'leanR': state.lean = 1; break;
    }
    if (navigator.vibrate && id !== 'pause') { try { navigator.vibrate(8); } catch (e) { /* ignore */ } }
  }

  function onDown(e) {
    e.preventDefault();
    if (pointers.has(e.pointerId)) return;
    try { root.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    const btn = e.target.closest?.('[data-btn]');
    const p = { x: e.clientX, y: e.clientY };
    if (btn) {
      p.kind = 'btn';
      pointers.set(e.pointerId, p);
      onButtonDown(btn.dataset.btn, p);
      return;
    }
    const hasStick = [...pointers.values()].some((q) => q.kind === 'stick');
    if (e.clientX < window.innerWidth * STICK_ZONE && !hasStick) {
      const s = scale();
      p.kind = 'stick';
      p.ox = e.clientX; p.oy = e.clientY; p.r = 56 * s;
      base.style.left = p.ox + 'px';
      base.style.top = p.oy + 'px';
      base.classList.remove('hidden');
      knob.style.transform = 'translate(-50%,-50%)';
      pointers.set(e.pointerId, p);
    } else if (e.clientX >= window.innerWidth * STICK_ZONE) {
      p.kind = 'look';
      pointers.set(e.pointerId, p);
    }
  }

  function applyLook(p, e) {
    let dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    const lim = 140; // ignore teleport-like jumps
    dx = Math.max(-lim, Math.min(lim, dx));
    dy = Math.max(-lim, Math.min(lim, dy));
    const k = LOOK_BASE * getSensitivity() * lookFactor();
    state.lookX += dx * k;
    state.lookY -= dy * k;
  }

  function onMove(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    e.preventDefault();
    if (p.kind === 'look' || (p.kind === 'btn' && p.id === 'fire')) {
      applyLook(p, e);
    } else if (p.kind === 'stick') {
      const dx = e.clientX - p.ox, dy = e.clientY - p.oy;
      const dist = Math.hypot(dx, dy);
      const c = Math.min(dist, p.r);
      const nx = dist > 0 ? dx / dist : 0, ny = dist > 0 ? dy / dist : 0;
      knob.style.transform = `translate(calc(-50% + ${nx * c}px), calc(-50% + ${ny * c}px))`;
      let mag = Math.min(1, dist / p.r);
      mag = mag < DEAD ? 0 : (mag - DEAD) / (1 - DEAD);
      state.moveX = nx * mag;
      state.moveY = -ny * mag;
      const sprinting = state.sprint ? dist > p.r * SPRINT_OFF : dist > p.r * SPRINT_ON;
      state.sprint = sprinting && state.moveY > 0.3;
      base.classList.toggle('sprint', state.sprint);
    }
  }

  function onUp(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    pointers.delete(e.pointerId);
    try { root.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    if (p.kind === 'btn') {
      pressed(p.id, false);
      if (p.id === 'use') state.useHeld = false;
      if (p.id === 'leanL' || p.id === 'leanR') state.lean = 0;
      if (p.id === 'fire' || p.id === 'fire2') setFire();
      if (p.id === 'mg') state.aim = false;
    } else if (p.kind === 'stick') {
      resetStick();
    }
  }

  root.addEventListener('pointerdown', onDown);
  root.addEventListener('pointermove', onMove);
  root.addEventListener('pointerup', onUp);
  root.addEventListener('pointercancel', onUp);
  root.addEventListener('lostpointercapture', onUp);
  for (const t of ['touchstart', 'touchmove', 'contextmenu', 'gesturestart']) {
    root.addEventListener(t, (e) => e.preventDefault(), { passive: false });
  }

  function releaseAll() {
    for (const id of pointers.keys()) { try { root.releasePointerCapture(id); } catch (err) { /* ignore */ } }
    pointers.clear();
    resetStick();
    state.fire = false; state.aim = false; state.crouch = false; state.useHeld = false; state.lean = 0;
    for (const b of Object.values(el)) b.classList.remove('down', 'on');
  }

  // contextual vehicle button + driving layout (polled ~5x/s)
  const useLabel = el.use.querySelector('span');
  const jumpLabel = el.jump.querySelector('span');
  let driving = false, nearV = false, poll = 0;
  function pollVehicle() {
    const pl = ctx.player;
    if (!pl) return;
    let sp = null;
    try { sp = ctx.weapons?.special?.() || null; } catch (e) { sp = null; }
    const spShow = !!(sp && (sp.ready || sp.aiming)) && !pl.vehicle;
    const spAim = !!(sp && sp.aiming);
    if (spShow !== el.special.__s || spAim !== el.special.__a) {
      el.special.__s = spShow; el.special.__a = spAim;
      el.special.classList.toggle('hidden', !spShow);
      el.special.classList.toggle('aim', spAim);
      el.special.querySelector('span').textContent = spAim ? 'BESTÄTIGEN' : 'ARTILLERIE';
    }
    // class ability button (js/classes) + contextual use label (revive / repair)
    let ab = null, uc = null;
    try { ab = ctx.classes?.abilityInfo?.() || null; uc = ctx.classes?.useContext?.() || null; } catch (e) { ab = null; uc = null; }
    const abShow = !!(ab && ab.show) && !pl.vehicle;
    const abKey = abShow ? ab.label + (ab.ready ? '+' : '-') : '';
    if (abKey !== el.ability.__k) {
      el.ability.__k = abKey;
      el.ability.classList.toggle('hidden', !abShow);
      el.ability.classList.toggle('cool', abShow && !ab.ready);
      if (abShow) el.ability.querySelector('span').textContent = ab.label;
    }
    const d = !!pl.vehicle;
    let near = false;
    if (!d) { try { near = !!ctx.vehicles?.nearest?.(pl, 3); } catch (e) { near = false; } }
    near = near || !!uc;
    const ulabel = d ? 'AUSSTEIGEN' : uc ? uc.label : 'EINSTEIGEN';
    if (useLabel.textContent !== ulabel) useLabel.textContent = ulabel;
    if (d !== driving) {
      driving = d;
      root.classList.toggle('driving', d);
      root.classList.toggle('tank', d && !!pl.vehicle.isTank);
      jumpLabel.textContent = d ? 'BREMSE' : 'SPRUNG';
      if (d) { state.fire = false; state.aim = false; state.crouch = false; toggled('aim', false); toggled('crouch', false); }
    }
    if (near !== nearV || d !== el.use.__d) {
      nearV = near; el.use.__d = d;
      el.use.classList.toggle('hidden', !(near || d));
    }
  }

  // a fresh life starts standing and un-zoomed
  ctx.events?.on('spawn', ({ actor }) => {
    if (actor?.isPlayer) { state.aim = false; state.crouch = false; toggled('aim', false); toggled('crouch', false); }
  });

  return {
    setVisible(v) {
      root.classList.toggle('hidden', !v);
      clearInterval(poll);
      if (v) poll = setInterval(pollVehicle, 200);
      if (!v) releaseAll();
    },
  };
}
