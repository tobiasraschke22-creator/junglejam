// Bot calls: spoken short German lines (voice.js) plus a kill-feed style text line for team mates (with squelch click).
// Friendly bots (radio, up to 110 m) and enemy bots (heard in the open, up to ~55 m) call with cool-downs
// (one call every 4-10 s per side, per-kind pause, chance). Triggers: events (grenadeThrown, kill, flagCaptured, damage)
// and read-only polling of bot state (reload, new target, low health).
import { createVoice } from './voice.js';
import { LINES } from './voice-lines.js';
import { voiceEnabled } from './levels.js';

const MAX_FRIEND = 110, MAX_ENEMY = 55;
const gapRand = () => 4 + Math.random() * 6;

export function createRadio(e, ctx) {
  const ac = e.ac, voice = createVoice(e, ctx);
  const lastKind = { f: {}, e: {} };
  const next = { f: 0, e: 0 };          // clock time when the side may call again
  let poll = 0, clock = 0;
  const prev = new WeakMap();           // bot -> { reload, target, low }
  const stats = { calls: 0, friend: 0, enemy: 0 };
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:12px;top:56px;display:flex;flex-direction:column;gap:3px;z-index:6;pointer-events:none';
  document.body.appendChild(box);

  function click() {
    const t = ac.currentTime + 0.01, s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 1800;
    s.buffer = e.noise('w'); g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    s.connect(f); f.connect(g); g.connect(e.sfx); s.start(t, Math.random() * 2, 0.06);
  }

  function show(name, text, team) {
    const row = document.createElement('div');
    row.className = 'feed-row';
    row.style.cssText = 'transition:opacity .5s';
    const n = document.createElement('span'); n.className = 'fn t' + team; n.textContent = name;
    const m = document.createElement('span'); m.textContent = text;
    row.append(n, m);
    box.prepend(row);
    while (box.children.length > 2) box.lastChild.remove();
    setTimeout(() => { row.style.opacity = '0'; }, 2600);
    setTimeout(() => row.remove(), 3200);
  }

  const dist = (a) => Math.hypot(a.position.x - ctx.player.position.x, a.position.z - ctx.player.position.z);
  const ready = (a) => a && !a.isPlayer && a.alive && ctx.player && ctx.match && !ctx.match.over;

  function say(kind, bot) {
    const L = LINES[kind];
    if (!L || !ready(bot) || ac.state !== 'running' || !voiceEnabled()) return;
    const friend = bot.team === ctx.player.team, side = friend ? 'f' : 'e';
    if (dist(bot) > (friend ? MAX_FRIEND : MAX_ENEMY)) return;
    if (clock < next[side] || clock - (lastKind[side][kind] ?? -99) < L.gap || Math.random() > L.p) return;
    if (!voice.speak(L.text, bot, friend)) return;
    next[side] = clock + gapRand(); lastKind[side][kind] = clock;
    stats.calls++; stats[friend ? 'friend' : 'enemy']++;
    if (friend) { click(); show(bot.name || 'Funk', L.text, bot.team); }
  }

  const ev = ctx.events;
  ev.on('grenadeThrown', ({ shooter }) => { if (ready(shooter)) say('grenade', shooter); });
  ev.on('kill', ({ killer, victim }) => { if (killer && killer !== victim && ready(killer)) say('kill', killer); });
  ev.on('flagCaptured', ({ flag, team }) => {
    if (!ctx.match || !flag || flag.x === undefined) return;
    let best = null, bd = 40;
    for (const a of ctx.match.actors) {
      if (a.isPlayer || !a.alive || a.team !== team) continue;
      const d = Math.hypot(a.position.x - flag.x, a.position.z - flag.z);
      if (d < bd) { bd = d; best = a; }
    }
    if (best) say('flag', best);
  });
  ev.on('damage', ({ target, amount }) => { if (amount > 0 && ready(target) && target.health < target.maxHealth * 0.8) say('cover', target); });

  return {
    stats,
    update(dt) {
      clock += dt;
      poll -= dt;
      if (poll > 0 || !ctx.match || !ctx.player || ctx.match.over) return;
      poll = 0.25;
      for (const a of ctx.match.actors) {
        if (a.isPlayer || !a.alive || a.reloadT === undefined) continue;
        const p = prev.get(a) || { reload: 0, target: null, low: 0 };
        const low = a.health < a.maxHealth * 0.4 ? 1 : 0;
        if (a.reloadT > 0 && !p.reload) say('reload', a);
        if (a.target && a.target.alive && !p.target) say('spotted', a);
        if (low && !p.low && a.team === ctx.player.team) say('medic', a);
        p.reload = a.reloadT > 0 ? 1 : 0; p.target = a.target && a.target.alive ? a.target : null; p.low = low;
        prev.set(a, p);
      }
    },
    dispose() { box.remove(); voice.dispose(); },
  };
}
