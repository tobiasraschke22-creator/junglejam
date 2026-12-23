// Leistungstest: Auswertung (reine Rechnung, ohne Spiel) und Text zum Teilen. Aufbau der Messung: app/benchmark.js.
const r1 = (v) => Math.round(v * 10) / 10;
export const KEY = 'js-bench';   // localStorage: die letzten 5 Ergebnisse, fuer den Vergleich mit dem vorigen Test

/** frames: [ms je Bild] -> { avg, low, worst, n } (FPS; low = 1 % der langsamsten Bilder, worst = laengstes Bild in ms). */
export function stats(frames) {
  if (!frames.length) return { avg: 0, low: 0, worst: 0, n: 0 };
  const s = [...frames].sort((a, b) => a - b), sum = s.reduce((a, b) => a + b, 0);
  return { avg: 1000 * s.length / sum, low: 1000 / s[Math.min(s.length - 1, Math.floor(s.length * 0.99))], worst: s[s.length - 1], n: s.length };
}

/** Ampel fuer Menschen. */
export function verdict(t) {
  if (t.avg >= 50 && t.low >= 30) return { key: 'gut', text: 'Läuft flüssig' };
  if (t.avg >= 30 && t.low >= 18) return { key: 'mittel', text: 'Spielbar, mit kleinen Rucklern' };
  return { key: 'schlecht', text: 'Ruckelt zu stark' };
}

/** Was bremst? Rechenzeit des Spiels je Bild gegen die ganze Bildzeit. */
export function bottleneck(t, cpu) {
  if (t.avg >= 57) return 'nichts Auffälliges';
  return cpu >= 0.75 * (1000 / t.avg) ? 'Prozessor (Spielberechnung)' : 'Grafik (oder Bildschirm-Takt)';
}

/** segs: [{ name, ms: [], cpu: [], calls, tris, level }], info: { version, gpu, app, screen, cores, quality, sys: { name: ms }, errors, date } */
export function evaluate(segs, info) {
  const total = stats(segs.flatMap((s) => s.ms)), cpuAll = segs.flatMap((s) => s.cpu), mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const cpu = mean(cpuAll);
  return {
    v: info.version, date: info.date, quality: info.quality, avg: r1(total.avg), low: r1(total.low), worst: Math.round(total.worst), slow: segs.flatMap((s) => s.ms).filter((m) => m > 50).length,
    cpu: r1(cpu), frames: total.n, verdict: verdict(total), limit: bottleneck(total, cpu),
    segs: segs.map((s) => { const t = stats(s.ms); return { name: s.name, avg: r1(t.avg), low: r1(t.low), worst: Math.round(t.worst), cpu: r1(mean(s.cpu)), calls: s.calls, tris: Math.round(s.tris / 1000), level: s.level }; }),
    sys: Object.entries(info.sys).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => `${k} ${r1(v)}`).join(', '), info,
  };
}

function lines(e, title) {
  const i = e.info;
  return [
    `JUNGLE STRIKE ${title} · Version ${e.v} · ${e.date}`,
    `Ergebnis: ${e.verdict.text}. Durchschnitt ${e.avg} FPS, 1 % langsamste ${e.low} FPS, längstes Bild ${e.worst} ms, ${e.slow} Bilder über 50 ms`,
    `Bremse: ${e.limit} (Rechenzeit ${e.cpu} ms je Bild: ${e.sys})`,
    `Gerät: ${i.app} · ${i.gpu} · ${i.cores} Kerne · ${i.screen}`,
    `Grafik: ${e.quality}`,
  ];
}
const faults = (e) => (e.info.errors ? `Fehler: ${e.info.errors}` : 'Fehler: keine');

const SYSTEM = { player: 'Spieler', ai: 'Bots', weapons: 'Waffen', destruct: 'Zerstörung', rb: 'Trümmer', vehicles: 'Fahrzeuge', match: 'Spielregeln', world: 'Umgebung', hud: 'Anzeige', render: 'Zeichnen' };
/** Bericht der Aufzeichnung beim Spielen (benchmark-play.js): e.spikes = [{ t, ms, top: [System, ms], x, z, ev }]. */
export function playText(e, p) {
  const L = lines(e, 'Aufzeichnung beim Spielen');
  L.splice(1, 0, `Gespielt: ${p.secs} Sekunden, Karte ${p.map}, Modus ${p.mode}, ${p.bots} Bots`);
  L.push(e.spikes.length ? 'Stärkste Ruckler:' : 'Stärkste Ruckler: keine über 50 ms');
  for (const s of e.spikes) {
    const own = s.top && s.top[1] >= 0.4 * s.ms;      // sonst wartet das Spiel auf Grafikkarte oder System
    L.push(`Sekunde ${Math.floor(s.t)}: ${Math.round(s.ms)} ms · ${own ? `${SYSTEM[s.top[0]] || s.top[0]} ${Math.round(s.top[1])} ms` : 'Grafikkarte oder System'} · Ort ${s.x},${s.z}${s.ev.length ? ' · ' + s.ev.join(', ') : ''}`);
  }
  L.push(...e.segs.map((s) => `${s.name}: ${s.avg} FPS (min ${s.low}) · CPU ${s.cpu} ms · ${s.calls} Aufrufe · ${s.tris}k · Regler ${s.level ?? '-'}`), faults(e));
  return L.join('\n');
}

export function reportText(e, prev) {
  const L = lines(e, 'Leistungstest');
  L.push(...e.segs.map((s, n) => `${n + 1} ${s.name}: ${s.avg} FPS (langsamste ${s.low}, max ${s.worst} ms) CPU ${s.cpu} ms, ${s.calls} Aufrufe, ${s.tris}k Dreiecke, Regler ${s.level ?? '-'}`));
  if (prev) L.push(`Voriger Test (Version ${prev.v}, ${prev.date}, ${prev.quality}): ${prev.avg} FPS, langsamste ${prev.low}`);
  L.push(faults(e));
  return L.join('\n');
}

export function loadHistory() {
  try { const h = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(h) ? h.filter((x) => x && Number.isFinite(x.avg)) : []; } catch { return []; }
}
export function saveResult(e) {
  const h = loadHistory();
  h.push({ v: e.v, date: e.date, quality: e.quality, avg: e.avg, low: e.low, worst: e.worst });
  try { localStorage.setItem(KEY, JSON.stringify(h.slice(-5))); } catch { /* ohne Speicher kein Vergleich */ }
}
