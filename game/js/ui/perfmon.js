// Always-on FPS-drop tracker. Per-system timings of every frame go into a ring buffer;
// frames that spike (>50 ms or >2.2x rolling median) are recorded with context.
// ctx.perfmon.report() returns a plain-text report; UI wiring lives at the bottom.
import { describeQuality } from '../render/autoquality.js';
const SYS = ['player', 'ai', 'weapons', 'destruct', 'rb', 'vehicles', 'match', 'world', 'hud', 'render'];
const N = 120, MAX_SPIKES = 30, EVENTS = ['explosion', 'destroyed', 'terrainChanged', 'navChanged', 'kill', 'artilleryIncoming', 'treeFelled'];
const f1 = (v) => (Math.round(v * 10) / 10);

export function createPerfmon(ctx) {
  const ring = Array.from({ length: N }, () => ({ ms: 0, s: new Float32Array(SYS.length) }));
  let head = 0, count = 0, cur = ring[0], last = 0, mark = 0, idx = 0, warm = 0, med = 16, sinceMed = 0;
  const spikes = [], evLog = [], notes = new Map();
  let sumMs = 0, frames = 0, maxMs = 0, matchT = 0;
  const culprit = new Float64Array(SYS.length);
  const hist = []; // 1 s fps average
  const sorted = new Float32Array(N);
  let hintT = 0, hintN = 0, hintDone = !(ctx.quality?.ultra && !ctx.quality.auto);   // Ultra picked by hand only (never when Auto chose it)

  /** One-off, quiet note when a manually chosen Ultra runs below 30 FPS over 10 s. Changes no setting. */
  function ultraHint() {
    const el = document.createElement('div');
    el.textContent = 'Ultra ist für diese Grafikkarte zu schwer – Hoch oder Auto empfohlen';
    Object.assign(el.style, { position: 'fixed', left: '50%', top: '9%', transform: 'translateX(-50%)', maxWidth: '86vw', textAlign: 'center', zIndex: '30',
      padding: '7px 14px', font: '600 13px/1.3 system-ui, sans-serif', letterSpacing: '0.5px', color: '#e8e2d0', background: 'rgba(14,18,14,0.78)',
      border: '1px solid rgba(255,200,120,0.45)', borderRadius: '6px', pointerEvents: 'none', opacity: '0', transition: 'opacity 0.6s' });
    document.body.appendChild(el);
    requestAnimationFrame(() => { el.style.opacity = '1'; });
    setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 800); }, 9000);
  }

  for (const name of EVENTS) ctx.events.on(name, (p) => {
    evLog.push({ t: matchT, name, x: p?.position ? Math.round(p.position.x) + ',' + Math.round(p.position.z) : '' });
    if (evLog.length > 10) evLog.shift();
  });
  ctx.events.on('resume', () => { last = 0; });

  function audioLine() {
    try {
      const a = ctx.audio && ctx.audio.stats && ctx.audio.stats();
      return a ? `Ton: ${a.peak} Stimmen, ${a.dropped} verworfen (jetzt ${a.active}/${a.cap}, ersetzt ${a.stolen}, stumm ${a.skipped}, Kontext ${a.state}, Knoten wiederverwendet ${a.reused}/${a.reused + a.made})` : 'Ton: - Stimmen, - verworfen';
    } catch (e) { return 'Ton: ? Stimmen, ? verworfen'; }
  }
  function fps1s() {
    let t = 0, n = 0;
    for (let i = 0; i < count && t < 1000; i++) { t += ring[(head - 1 - i + N * 2) % N].ms; n++; }
    return t ? Math.round(n * 1000 / t) : 0;
  }
  function addSpike(prev) {
    const r = ctx.render?.composer && ctx.render.sceneStats ? ctx.render.sceneStats : ctx.renderer.info.render;   // with post-fx: the scene pass, not the last quad
    const sys = (e) => SYS.map((k, i) => k + ' ' + f1(e.s[i])).join(' ');
    const a = ring[(head - 2 + N) % N], b = ring[(head - 3 + N) % N];
    const sp = {
      t: matchT, ms: prev.ms, fps: fps1s(), sys: sys(prev), p1: sys(a), p2: sys(b),
      calls: r.calls, tris: r.triangles, bodies: ctx.rb?.world?.bodies?.length ?? -1,
      bots: ctx.ai?.bots?.filter((x) => x.alive).length ?? -1,
      q: ctx.quality?.name || ctx.quality?.key, lvl: ctx.perf?.level, pr: f1(ctx.renderer.getPixelRatio()),
      ev: evLog.map((e) => `${f1(e.t)}s ${e.name}${e.x ? '@' + e.x : ''}`).join('; '),
    };
    let top = 0;
    for (let i = 1; i < SYS.length; i++) if (prev.s[i] > prev.s[top]) top = i;
    sp.top = SYS[top]; culprit[top]++;
    spikes.push(sp);
    if (spikes.length > MAX_SPIKES) { // keep the worst
      let w = 0;
      for (let i = 1; i < spikes.length; i++) if (spikes[i].ms < spikes[w].ms) w = i;
      spikes.splice(w, 1);
    }
  }

  const api = {
    spikes, show: false,
    prev: null, frames: 0, systems: SYS,   // last finished frame { ms, s[] per system } for the performance test
    scene: () => (ctx.render?.composer && ctx.render.sceneStats ? ctx.render.sceneStats : ctx.renderer.info.render),
    /** Count a self-repair / anomaly (e.g. 'Panzer befreit') for the report; `what` = reason. */
    note(name, what) {
      const n = notes.get(name) || { n: 0, t: 0, what: '' };
      n.n++; n.t = matchT; n.what = what || '';
      notes.set(name, n);
      evLog.push({ t: matchT, name: name + (what ? ' ' + what : ''), x: '' });
      if (evLog.length > 10) evLog.shift();
    },
    // call at the very start of tick(); finalises the previous frame
    begin(dt) {
      const now = performance.now();
      if (!ctx.paused) matchT += dt;
      if (last && !ctx.paused && now - last < 1000) {
        const ms = now - last;
        const prev = cur; prev.ms = ms;
        api.prev = prev; api.frames++;
        head = (head + 1) % N; if (count < N) count++;
        cur = ring[head];
        sumMs += ms; frames++; if (ms > maxMs) maxMs = ms;
        warm += ms;
        if (!hintDone && warm > 3000 && (hintT += ms, ++hintN) && hintT >= 10000) { hintDone = true; if (hintN * 1000 / hintT < 30) ultraHint(); }
        if (++sinceMed >= 10 && count >= 20) {
          sinceMed = 0;
          for (let i = 0; i < count; i++) sorted[i] = ring[i].ms;
          med = sorted.subarray(0, count).sort()[count >> 1];
        }
        if (warm > 5000 && (ms > 50 || ms > 2.2 * med)) addSpike(prev);
        if (api.show) api.updateFps();
      } else if (ctx.paused) last = 0;
      last = now; mark = now; idx = 0; cur.s.fill(0);
      cur.ms = 0;
    },
    // call after each system; stores ms since previous mark
    repeatStep() { idx = 0; },
    t() { const n = performance.now(); cur.s[idx++] += n - mark; mark = n; },
    report() {
      const avg = frames ? 1000 * frames / sumMs : 0;
      const L = [];
      L.push('JUNGLE STRIKE Leistungsbericht');
      L.push(`UA: ${navigator.userAgent}`);
      let gl = '?';
      try {
        const g = ctx.renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info');
        if (e) gl = g.getParameter(e.UNMASKED_RENDERER_WEBGL);
      } catch (e) { /* ignore */ }
      L.push(`Screen ${screen.width}x${screen.height} DPR ${window.devicePixelRatio} Kerne ${navigator.hardwareConcurrency} GPU ${gl}`);
      L.push(`Qualitaet ${ctx.quality?.name || ctx.quality?.key} Regler-Stufe ${ctx.perf?.level} (0 = nichts gesenkt) Pixelratio ${f1(ctx.renderer.getPixelRatio())} Modus ${ctx.settings?.mode}`);
      describeQuality(ctx).forEach((l) => L.push(l));
      L.push(audioLine());
      let topI = 0; for (let i = 1; i < SYS.length; i++) if (culprit[i] > culprit[topI]) topI = i;
      L.push(`Spielzeit ${Math.round(matchT)}s | FPS avg ${f1(avg)} min ${maxMs ? f1(1000 / maxMs) : 0} | Spikes ${spikes.length} | Haupt-Verursacher ${culprit[topI] ? SYS[topI] : '-'}`);
      for (const [k, v] of notes) L.push(`${k}: ${v.n}x (zuletzt ${f1(v.t)}s, ${v.what})`);
      const worst = [...spikes].sort((a, b) => b.ms - a.ms);
      worst.slice(0, 10).forEach((s, i) => {
        L.push(`#${i + 1} t=${f1(s.t)}s ${f1(s.ms)}ms fps${s.fps} top=${s.top} calls ${s.calls} tris ${s.tris} bodies ${s.bodies} bots ${s.bots} q=${s.q}/L${s.lvl} pr${s.pr}`);
        L.push(`   jetzt: ${s.sys}`);
        L.push(`   -1: ${s.p1}`);
        L.push(`   -2: ${s.p2}`);
        L.push(`   Events: ${s.ev || '-'}`);
      });
      return L.join('\n');
    },
  };

  // ---- UI: report panel (opened from the pause menu) + optional FPS counter (F3)
  const $ = (id) => document.getElementById(id);
  const fpsEl = $('fps-counter');
  api.updateFps = () => { if (fpsEl && !(count % 15)) fpsEl.textContent = fps1s() + ' FPS'; };
  api.toggleFps = () => {
    api.show = !api.show;
    if (fpsEl) fpsEl.classList.toggle('hidden', !api.show);
  };
  window.addEventListener('keydown', (e) => { if (e.code === 'F3') { e.preventDefault(); api.toggleFps(); } });
  const panel = $('perf-panel'), text = $('perf-text');
  $('btn-perf')?.addEventListener('click', () => { text.value = api.report(); panel.classList.remove('hidden'); });
  $('btn-perf-close')?.addEventListener('click', () => panel.classList.add('hidden'));
  $('btn-perf-fps')?.addEventListener('click', () => api.toggleFps());
  $('btn-perf-copy')?.addEventListener('click', () => {
    text.value = api.report();
    const fallback = () => { text.focus(); text.select(); try { document.execCommand('copy'); } catch (e) { /* user copies manually */ } };
    try { navigator.clipboard.writeText(text.value).catch(fallback); } catch (e) { fallback(); }
  });
  return api;
}
