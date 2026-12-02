// Bot radio calls: short synthesized signal tones plus a kill-feed style text line. Only friendly bots of the player's team
// speak, rarely (global pause, per-line pause, chance). Triggers: events (grenadeThrown) and read-only polling of bot state.
const LINES = {
  reload: { text: 'Nachladen!', gap: 22, p: 0.3, notes: [[900, 700, 0.07], [0, 0, 0.05], [900, 700, 0.07]] },
  grenade: { text: 'Granate!', gap: 14, p: 0.6, notes: [[1500, 1500, 0.05], [0, 0, 0.04], [1500, 1500, 0.05], [0, 0, 0.04], [1800, 1800, 0.07]] },
  spotted: { text: 'Feind gesichtet!', gap: 25, p: 0.35, notes: [[700, 1300, 0.12], [0, 0, 0.05], [1300, 1300, 0.08]] },
};
const GLOBAL_GAP = 7, MAX_DIST = 110;

export function createRadio(e, ctx) {
  const ac = e.ac;
  const lastLine = {};
  let lastAny = -99, poll = 0, clock = 0;
  const prev = new WeakMap();           // bot -> { reload, target }
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:12px;top:56px;display:flex;flex-direction:column;gap:3px;z-index:6;pointer-events:none';
  document.body.appendChild(box);
  const bandpass = ac.createBiquadFilter();
  bandpass.type = 'bandpass'; bandpass.frequency.value = 1500; bandpass.Q.value = 0.7;
  const out = ac.createGain(); out.gain.value = 0.22;
  bandpass.connect(out); out.connect(e.sfx);

  function signal(notes) {
    let t = ac.currentTime + 0.02;
    const s = ac.createBufferSource(), g = ac.createGain();       // squelch click
    s.buffer = e.noise('w'); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    s.connect(g); g.connect(bandpass); s.start(t, Math.random() * 2, 0.06);
    t += 0.07;
    for (const [f0, f1, d] of notes) {
      if (f0 > 0) {
        const o = ac.createOscillator(), og = ac.createGain();
        o.type = 'square'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f1, t + d);
        og.gain.setValueAtTime(0.18, t); og.gain.linearRampToValueAtTime(0, t + d);
        o.connect(og); og.connect(bandpass); o.start(t); o.stop(t + d + 0.01);
      }
      t += d;
    }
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

  function say(kind, bot) {
    const L = LINES[kind];
    if (!L || ac.state !== 'running' || ctx.match.over) return;
    if (clock - lastAny < GLOBAL_GAP || clock - (lastLine[kind] ?? -99) < L.gap || Math.random() > L.p) return;
    lastAny = lastLine[kind] = clock;
    signal(L.notes);
    show(bot.name || 'Funk', L.text, bot.team);
  }

  const friendly = (a) => a && !a.isPlayer && a.alive && ctx.player && a.team === ctx.player.team
    && Math.hypot(a.position.x - ctx.player.position.x, a.position.z - ctx.player.position.z) < MAX_DIST;

  ctx.events.on('grenadeThrown', ({ shooter }) => { if (friendly(shooter)) say('grenade', shooter); });

  return {
    update(dt) {
      clock += dt;
      poll -= dt;
      if (poll > 0 || !ctx.match || !ctx.player || ctx.match.over) return;
      poll = 0.25;
      for (const a of ctx.match.actors) {
        if (a.isPlayer || a.team !== ctx.player.team || !a.alive || a.reloadT === undefined) continue;
        const p = prev.get(a) || { reload: 0, target: null };
        if (friendly(a)) {
          if (a.reloadT > 0 && !p.reload) say('reload', a);
          if (a.target && a.target.alive && !p.target) say('spotted', a);
        }
        p.reload = a.reloadT > 0 ? 1 : 0; p.target = a.target && a.target.alive ? a.target : null;
        prev.set(a, p);
      }
    },
    dispose() { box.remove(); },
  };
}
