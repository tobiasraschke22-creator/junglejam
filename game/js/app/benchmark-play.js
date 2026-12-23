// Aufnahme beim Spielen (Pausemenü, "1 MINUTE AUFZEICHNEN"): misst 60 Sekunden echtes Spiel auf der laufenden Karte und zeigt danach einen Bericht.
// Ändert nichts am Spiel und speichert nichts. main.js: ctx.playRec = createPlayRecorder(ctx, { pause, resume }); ctx.playRec.frame() einmal je Bild nach perfmon.begin().
import { TEST, params } from '../settings.js';
import { evaluate, playText } from './benchmark-report.js';
import { showResult } from './benchmark-view.js';
import { createSampler, device, newSeg } from './benchmark-sample.js';

const LENGTH = (TEST && +params.get('recsec')) || 60, PARTS = 6, LEAD = 3, MIN = 5;   // Sekunden; ?test&recsec=12 für game/tools/record-test.mjs
const SPIKE = 50, KEEP = 5;                                                          // Ruckler ab 50 ms, die 5 längsten kommen in den Bericht
const EVENTS = { explosion: 'Explosion', destroyed: 'Einsturz', treeFelled: 'Baum gefällt', artilleryIncoming: 'Artillerie', navChanged: 'Bot-Wege neu' };
const IDLE = '1 MINUTE AUFZEICHNEN', BUSY = 'AUFZEICHNUNG ABBRECHEN';

export function createPlayRecorder(ctx, { pause, resume }) {
  const btn = document.getElementById('btn-record');
  let run = null;

  function start() {
    const bar = document.createElement('div');
    bar.id = 'rec-bar';
    document.body.append(bar);
    run = { bar, t: -LEAD, last: 0, segs: [], spikes: [], recent: [], shown: '', sampler: createSampler(ctx) };
    for (let i = 0; i < PARTS; i++) run.segs.push(newSeg(`${Math.round(i * LENGTH / PARTS)}–${Math.round((i + 1) * LENGTH / PARTS)} s`));
    btn.textContent = BUSY;
    resume();
  }
  function stop() {
    run?.bar.remove();
    run = null;
    btn.textContent = IDLE;
  }

  function finish(over) {
    const r = run, secs = Math.min(LENGTH, r.t);
    stop();
    if (secs < MIN) return;
    const e = evaluate(r.segs.filter((s) => s.ms.length), { ...device(ctx), sys: r.sampler.sys() });
    e.spikes = r.spikes.sort((a, b) => b.ms - a.ms).slice(0, KEEP);
    const text = playText(e, { secs: Math.round(secs), map: ctx.settings.map, mode: ctx.settings.mode, bots: ctx.ai.bots.length });
    api.result = e;
    if (!over) pause();
    const again = () => { close(); start(); };
    const close = showResult(e, text, { title: 'Aufzeichnung', buttons: over ? [['SCHLIESSEN', () => close()]]
      : [['WEITERSPIELEN', () => { close(); resume(); }], ['NOCHMAL AUFZEICHNEN', again]] });
  }

  for (const k in EVENTS) ctx.events.on(k, () => {
    if (!run) return;
    run.recent.push([performance.now(), EVENTS[k]]);
    if (run.recent.length > 12) run.recent.shift();
  });
  ctx.events.on('matchEnd', () => { if (run) finish(true); });      // Runde vorbei: mit dem auswerten, was da ist
  if (btn) { btn.textContent = IDLE; btn.onclick = () => { if (run) stop(); else start(); }; }

  const api = {
    result: null,
    get running() { return !!run; },
    frame() {
      const r = run;
      if (!r) return;
      if (ctx.paused) { r.last = 0; r.sampler.add(null, 0); return; }   // Pause, Karte: Uhr steht
      const now = performance.now(), ms = r.last ? now - r.last : 0;
      r.last = now;
      const seg = r.t >= 0 && r.t < LENGTH ? r.segs[Math.floor(r.t / LENGTH * PARTS)] : null, sys = r.sampler.add(seg, ms);
      if (seg && ms > SPIKE) {
        const top = sys ? ctx.perfmon.systems.map((k, i) => [k, sys[i]]).sort((a, b) => b[1] - a[1])[0] : null, p = ctx.player.position;
        r.spikes.push({ t: r.t, ms, top, x: Math.round(p.x), z: Math.round(p.z), ev: [...new Set(r.recent.filter((e) => now - e[0] < ms + 400).map((e) => e[1]))] });
      }
      r.t += ms / 1000;
      if (r.t >= LENGTH) return finish(false);
      const label = r.t < 0 ? `AUFZEICHNUNG STARTET IN ${Math.ceil(-r.t)}` : `● AUFZEICHNUNG · NOCH ${Math.ceil(LENGTH - r.t)} S`;
      if (label !== r.shown) r.bar.textContent = r.shown = label;
    },
  };
  return api;
}
