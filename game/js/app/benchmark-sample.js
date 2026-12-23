// Messung je Bild, gemeinsam für den automatischen Leistungstest (benchmark.js) und die Aufnahme beim Spielen (benchmark-play.js).
import { VERSION } from '../settings.js';

export const newSeg = (name) => ({ name, ms: [], cpu: [], calls: 0, tris: 0, level: null });

/** add(seg, ms) bucht das zuletzt fertige Bild; Rückgabe = Zeiten je System [ms] oder null. Einmal je Bild nach perfmon.begin(), auch mit seg = null. */
export function createSampler(ctx) {
  const pm = ctx.perfmon, sum = {};
  let seen = pm.frames, n = 0;
  return {
    add(seg, ms) {
      const fresh = pm.prev && pm.frames !== seen;
      seen = pm.frames;
      if (!seg || !ms) return null;
      seg.ms.push(ms);
      if (fresh) {
        let cpu = 0;
        pm.systems.forEach((k, i) => { const v = pm.prev.s[i]; cpu += v; sum[k] = (sum[k] || 0) + v; });
        seg.cpu.push(cpu); n++;
      }
      const r = pm.scene();
      seg.calls = Math.max(seg.calls, r.calls); seg.tris = Math.max(seg.tris, r.triangles); seg.level = ctx.perf?.level ?? null;
      return fresh ? pm.prev.s : null;
    },
    /** Mittlere Zeit je System. */
    sys() { return Object.fromEntries(Object.entries(sum).map(([k, v]) => [k, v / Math.max(1, n)])); },
  };
}

export function device(ctx) {
  let gpu = '?';
  try { const g = ctx.renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); gpu = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)).replace(/^ANGLE \(|\)$/g, '').slice(0, 90); } catch { /* unbekannt */ }
  const q = ctx.quality, d = new Date(), z = (n) => String(n).padStart(2, '0'), c = ctx.renderer.domElement;
  return {
    version: VERSION, date: `${z(d.getDate())}.${z(d.getMonth() + 1)}.${d.getFullYear()} ${z(d.getHours())}:${z(d.getMinutes())}`, gpu,
    app: window.AndroidBridge ? 'Android' : /Electron/.test(navigator.userAgent) ? 'Windows-App' : 'Browser', cores: navigator.hardwareConcurrency,
    screen: `${screen.width}x${screen.height}, gezeichnet ${c.width}x${c.height}`, quality: `${q.auto ? 'Auto, ' : ''}${q.name || q.key}`,
    errors: document.getElementById('error-box')?.textContent.slice(0, 200) || '',
  };
}
