// HUD: scores/timer, health, weapon/ammo, crosshair, death screen. Effects in hud-fx.js, map in minimap.js.
import { TEAMS } from '../config.js';
import { codeLabel } from '../input/bindings.js';
import { createFx } from './hud-fx.js';
import { createMinimap } from './minimap.js';

const HTML = `
<div class="h-vig"></div>
<div class="h-top">
  <div class="sc sc-A"><span class="sc-name"></span><b class="sc-n">0</b><small class="sc-max"></small></div>
  <div class="h-timer">10:00</div>
  <div class="sc sc-B"><b class="sc-n">0</b><small class="sc-max"></small><span class="sc-name"></span></div>
</div>
<div class="h-flags"></div>
<div class="h-cap"><div class="cap-t"></div><div class="cap-bar"><i></i></div></div>
<div class="h-map"></div>
<div class="h-health">
  <div class="hp-num"><b>100</b><small>LEBEN</small></div>
  <div class="hp-bar"><i></i></div>
</div>
<div class="h-weapon">
  <div class="w-name"></div>
  <div class="w-ammo"><b class="a-mag">0</b><span class="a-res">/ 0</span><span class="a-unit"></span></div>
  <div class="w-reload"><i></i><em>NACHLADEN</em></div>
  <div class="w-gren"></div>
</div>
<div class="h-vehicle">
  <div class="v-name">FAHRZEUG</div>
  <div class="v-speed"><b>0</b><small>km/h</small></div>
  <div class="v-bar"><i></i></div>
  <div class="v-bar v-rel"><i></i></div>
  <div class="v-hint"></div>
</div>
<div class="h-usehint"></div>
<div class="h-streak"><i></i><i></i><i></i></div>
<div class="h-toast"></div>
<div class="h-toast2"></div>
<div class="h-incoming">ARTILLERIE! IN DECKUNG!</div>
<div class="h-cross"><i class="c-t"></i><i class="c-b"></i><i class="c-l"></i><i class="c-r"></i><i class="c-d"></i></div>
<div class="h-stam"><i></i></div>
<div class="h-protect">SPAWN-SCHUTZ AKTIV</div>
<div class="h-death">
  <div class="d-title">ELIMINIERT</div>
  <div class="d-by"></div>
  <div class="d-count"></div>
</div>`;

/** Label of the key that enters / leaves vehicles (second use key without Realismus, as before: E). */
function useKeyLabel(ctx) {
  const k = ctx.settings.keys || {};
  return codeLabel(ctx.input?.state.realism ? k.use : (k.use2 || k.use) || 'KeyE');
}

export function createHUD(ctx) {
  const useKey = () => useKeyLabel(ctx);
  const root = document.getElementById('hud');
  root.innerHTML = HTML;
  const q = (s) => root.querySelector(s);
  const E = {
    vig: q('.h-vig'), timer: q('.h-timer'),
    nameA: q('.sc-A .sc-name'), nameB: q('.sc-B .sc-name'),
    nA: q('.sc-A .sc-n'), nB: q('.sc-B .sc-n'),
    hpNum: q('.hp-num b'), hpBar: q('.hp-bar i'), health: q('.h-health'),
    wName: q('.w-name'), aMag: q('.a-mag'), aRes: q('.a-res'), ammo: q('.w-ammo'),
    reload: q('.w-reload'), rBar: q('.w-reload i'), gren: q('.w-gren'),
    cross: q('.h-cross'), stam: q('.h-stam'), stamI: q('.h-stam i'), protect: q('.h-protect'),
    unit: q('.a-unit'), weapon: q('.h-weapon'), veh: q('.h-vehicle'), vName: q('.v-name'), vSpeed: q('.v-speed b'), vBar: q('.v-bar i'), vRelBar: q('.v-rel'), vRel: q('.v-rel i'), vHint: q('.v-hint'), useHint: q('.h-usehint'), streak: q('.h-streak'), toast: q('.h-toast'), incoming: q('.h-incoming'), flags: q('.h-flags'), cap: q('.h-cap'), capT: q('.cap-t'), capBar: q('.cap-bar i'), toast2: q('.h-toast2'),
    death: q('.h-death'), dBy: q('.d-by'), dCount: q('.d-count'),
  };
  root.querySelectorAll('.sc-max').forEach((n) => { n.textContent = Number.isFinite(ctx.match.scoreLimit) ? '/ ' + ctx.match.scoreLimit : ''; });
  E.nameA.textContent = TEAMS.A.name.toUpperCase();
  E.nameB.textContent = TEAMS.B.name.toUpperCase();
  q('.sc-A').style.setProperty('--tc', TEAMS.A.css);
  q('.sc-B').style.setProperty('--tc', TEAMS.B.css);
  q('.sc-' + (ctx.player?.team || 'A')).classList.add('mine');

  // ---- conquest (flags + tickets); inactive when ctx.match.conquest is missing
  const cq = ctx.match.conquest || null;
  const flagEls = [];
  let ticketWarned = false;
  if (cq) {
    root.classList.add('conquest');
    root.querySelectorAll('.sc-max').forEach((n) => { n.textContent = 'Tickets'; });
    for (const f of cq.flags) {
      const d = document.createElement('div');
      d.className = 'fb';
      d.innerHTML = `<div class="fb-ring"><div class="fb-core">${f.id}</div></div>`;
      E.flags.appendChild(d);
      flagEls.push(d);
    }
    const toast2 = (msg, col) => {
      E.toast2.textContent = msg; E.toast2.style.color = col;
      E.toast2.classList.remove('go'); void E.toast2.offsetWidth; E.toast2.classList.add('go');
    };
    ctx.events.on('flagCaptured', ({ flag, team }) => {
      const mine = team === ctx.player?.team;
      toast2(mine ? `Flagge ${flag.id} eingenommen!` : `Flagge ${flag.id} verloren!`, TEAMS[team].css);
    });
    E.toast2.__fn = toast2;
  }

  const fx = createFx(ctx, root);
  const map = createMinimap(ctx, q('.h-map'));

  // write only on change (cheap DOM)
  const cache = new Map();
  const text = (el, v) => { if (cache.get(el) !== v) { cache.set(el, v); el.textContent = v; } };
  const flag = (el, cls, on) => { const f = el.__f || (el.__f = {}); if (f[cls] !== on) { f[cls] = on; el.classList.toggle(cls, on); } };

  let gap = 8, wasReady = false, incT = 0;
  ctx.events.on('artilleryIncoming', (e) => {
    const p = ctx.player;
    if (!p || !p.alive || !e?.position || e.team === p.team) return;
    if (Math.hypot(e.position.x - p.position.x, e.position.z - p.position.z) <= 40) incT = 5;
  });
  const pips = [...E.streak.children];

  function pxPerRad() {
    const fov = (ctx.camera.fov || 75) * Math.PI / 180;
    return window.innerHeight / (2 * Math.tan(fov / 2));
  }

  function updateConquest(p) {
    cq.flags.forEach((f, i) => {
      const el = flagEls[i], ring = el.firstChild;
      const col = f.owner ? TEAMS[f.owner].css : '#8a948a';
      const pc = f.progress > 0 ? TEAMS.A.css : f.progress < 0 ? TEAMS.B.css : 'transparent';
      const key = col + pc + Math.round(Math.abs(f.progress) * 100);
      if (el.__k !== key) {
        el.__k = key;
        el.style.setProperty('--fc', col);
        ring.style.background = `conic-gradient(${pc} ${Math.abs(f.progress) * 360}deg, rgba(255,255,255,0.18) 0)`;
      }
      flag(el, 'contested', !!f.contested);
    });
    const mine = cq.tickets[p.team];
    flag(p.team === 'A' ? E.nA : E.nB, 'warn', mine < 30);
    if (mine < 30 && !ticketWarned) { ticketWarned = true; E.toast2.__fn?.(`Nur noch ${Math.ceil(mine)} Tickets!`, '#ff6a5a'); }
    const f = p.alive ? cq.flags.find((x) => cq.inside(x, p)) : null;
    flag(E.cap, 'on', !!f);
    if (f) {
      const sign = p.team === 'A' ? 1 : -1, me = f.progress * sign;
      const en = p.team === 'A' ? 'B' : 'A';
      let st = 'wird eingenommen';
      if (f.contested) st = 'umkämpft';
      else if (f.owner === p.team && me >= 0.999) st = 'verteidigt';
      else if (f.owner === p.team) st = 'wird gehalten';
      text(E.capT, `FLAGGE ${f.id} – ${f.name.toUpperCase()} ${st} (${f.count[p.team]} : ${f.count[en]})`);
      E.capBar.style.width = (Math.abs(f.progress) * 100).toFixed(0) + '%';
      E.capBar.style.background = f.progress >= 0 ? TEAMS.A.css : TEAMS.B.css;
    }
  }

  function update(dt) {
    const p = ctx.player, m = ctx.match;
    if (!p) return;

    // scores (or conquest tickets) + timer
    text(E.nA, String(cq ? Math.ceil(cq.tickets.A) : m.score.A));
    text(E.nB, String(cq ? Math.ceil(cq.tickets.B) : m.score.B));
    if (cq) updateConquest(p);
    const t = Math.max(0, Math.ceil(m.timeLeft));
    text(E.timer, Number.isFinite(t) ? String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0') : '∞');
    flag(E.timer, 'warn', t <= 30);

    // health
    const hp = Math.max(0, Math.ceil(p.health));
    text(E.hpNum, String(hp));
    const frac = Math.max(0, Math.min(1, p.health / (p.maxHealth || 100)));
    E.hpBar.style.width = (frac * 100).toFixed(0) + '%';
    flag(E.health, 'low', hp < 30 && p.alive);
    flag(E.health, 'mid', hp >= 30 && hp < 60);
    flag(E.vig, 'on', hp < 30 && p.alive);

    // weapon
    let info = {};
    try { info = ctx.weapons?.hudInfo?.() || {}; } catch (e) { info = {}; }
    text(E.wName, (info.name || '').toUpperCase());
    text(E.aMag, String(info.ammo ?? 0));
    text(E.aRes, '/ ' + (info.reserve === Infinity ? '∞' : (info.reserve ?? 0)));
    text(E.unit, info.weaponId === 'rpg' ? 'RAKETEN' : '');
    flag(E.ammo, 'low', info.mag > 0 && (info.ammo ?? 1) <= Math.ceil(info.mag * 0.25));
    flag(E.reload, 'on', !!info.reloading);
    if (info.reloading) E.rBar.style.width = (Math.max(0, Math.min(1, info.reloadProgress || 0)) * 100).toFixed(0) + '%';
    const gr = info.grenades ?? p.grenades ?? 0;
    text(E.gren, '●'.repeat(Math.max(0, Math.min(6, gr))) + (gr ? '' : '–') + '  GRANATEN');

    // artillery streak / ready toast / incoming warning
    let sp = null;
    try { sp = ctx.weapons?.special?.() || null; } catch (e) { sp = null; }
    flag(E.streak, 'on', !!sp);
    if (sp) {
      const lit = sp.ready ? 3 : Math.floor(Math.max(0, Math.min(1, sp.progress || 0)) * 3 + 1e-6);
      pips.forEach((n, i) => flag(n, 'lit', i < lit));
      flag(E.streak, 'ready', !!sp.ready);
      if (sp.ready && !wasReady) {
        text(E.toast, 'ARTILLERIE BEREIT – Taste ' + codeLabel(ctx.settings.keys?.special || 'KeyB'));
        E.toast.classList.remove('go'); void E.toast.offsetWidth; E.toast.classList.add('go');
      }
      wasReady = !!sp.ready;
    }
    incT = Math.max(0, incT - dt);
    flag(E.incoming, 'on', incT > 0 && p.alive);

    // vehicle panel / enter hint
    const driving = !!p.vehicle;
    flag(E.veh, 'on', driving);
    flag(E.weapon, 'off', driving);
    let vehCross = false;
    if (driving) {
      let vi = {};
      try { vi = ctx.vehicles?.hudInfo?.() || {}; } catch (e) { vi = {}; }
      text(E.vName, String(vi.name || 'Fahrzeug').toUpperCase());
      text(E.vSpeed, String(Math.round(Math.abs(vi.speed || 0))));
      E.vBar.style.width = (Math.max(0, Math.min(1, (vi.hp ?? 0) / (vi.maxHp || 1))) * 100).toFixed(0) + '%';
      flag(E.vBar, 'low', (vi.hp ?? 1) / (vi.maxHp || 1) < 0.3);
      const hasRel = vi.reload != null;
      flag(E.vRelBar, 'on', hasRel);
      if (hasRel) { E.vRel.style.width = (Math.max(0, Math.min(1, vi.reload)) * 100).toFixed(0) + '%'; flag(E.vRel, 'rdy', vi.reload >= 1); }
      vehCross = !!vi.crosshair;
      const uk = useKey();
      text(E.vHint, hasRel ? `${uk} – Aussteigen · ${codeLabel(ctx.settings.keys?.fire || 'Mouse0')} Kanone · ${codeLabel(ctx.settings.keys?.aim || 'Mouse2')} MG` : `${uk} – Aussteigen`);
    }
    let near = false;
    if (!driving && p.alive) { try { near = !!ctx.vehicles?.nearest?.(p, 3); } catch (e) { near = false; } }
    text(E.useHint, near ? `${useKey()} – Einsteigen` : '');
    flag(E.useHint, 'on', near);

    // crosshair
    const scoped = !!info.scoped;
    const real = ctx.settings.realism === 'tactical';
    flag(E.cross, 'real', real);
    flag(E.cross, 'off', scoped || !p.alive || (driving && !vehCross) || (real && !info.aiming));
    flag(E.stam, 'on', real && p.alive && !driving && (p.stamina < 0.995 || p.staminaLock));
    if (real) { E.stamI.style.width = (p.stamina * 100).toFixed(0) + '%'; flag(E.stam, 'lock', p.staminaLock); }
    if (!scoped) {
      const target = Math.max(5, Math.min(90, (info.spread || 0.01) * pxPerRad() * 1.0 + 4));
      gap += (target - gap) * Math.min(1, dt * 18);
      E.cross.style.setProperty('--g', gap.toFixed(1) + 'px');
    }

    // death screen / spawn protection
    const dead = !p.alive && !m.over;
    flag(E.death, 'on', dead);
    if (dead) {
      const by = p.lastAttacker;
      if (by && by !== p) {
        if (cache.get(E.dBy) !== by.name + by.team) {
          cache.set(E.dBy, by.name + by.team);
          E.dBy.textContent = 'von ';
          const b = document.createElement('b');
          b.textContent = by.name;
          b.style.color = TEAMS[by.team]?.css || '#fff';
          E.dBy.appendChild(b);
        }
      } else text(E.dBy, 'Unfall');
      text(E.dCount, 'Neuer Einsatz in ' + Math.max(1, Math.ceil(p.respawnTimer)));
    }
    flag(E.protect, 'on', p.alive && p.protectTimer > 0 && !m.over);

    fx.update(dt);
    map.update(dt);
  }

  return {
    show() { root.classList.remove('hidden'); },
    hide() { root.classList.add('hidden'); },
    update,
  };
}
