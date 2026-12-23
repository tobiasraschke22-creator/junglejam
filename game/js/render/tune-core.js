// Einmessen, Rechenteil (rein, ohne Spiel): aus den gemessenen Kosten je Grafik-Bauteil wird für ein Ziel (FPS) die beste Einstellung gewählt.
// Messung: app/tune-run.js. Anwendung: render/quality.js (Einstellung 'tuned').
//   tune = { v, date, gpu, tiers: { low|medium|high: { mp, cpu, sub, full, perMP, shadows, post, grass, view } } }   Zeiten in ms je Bild
//   cpu = Spielberechnung, sub = Zeichenbefehle (Prozessor), full = fertiges Bild mit allem bei mp Megapixeln, übrige = was das Bauteil davon kostet (view: je 10 % Sichtweite)
export const TUNE_VERSION = 1;
export const PROFILES = {
  fps: { name: 'Bildrate', target: 60, regulate: { benchFps: 48, downFps: 46, softFps: 54, upFps: 58, upDip: 55 } },
  balanced: { name: 'Ausgewogen', target: 45, regulate: { benchFps: 37, downFps: 35, softFps: 41, upFps: 54, upDip: 48 } },
  gfx: { name: 'Grafik', target: 30, regulate: { benchFps: 26, downFps: 25, softFps: 28, upFps: 42, upDip: 36 } },
};
export const TIERS = ['low', 'medium', 'high'];
export const RATIOS = Array.from({ length: 11 }, (_, i) => Math.round(100 - i * 5) / 100);   // Auflösung 100 % bis 50 % in 5er-Schritten
const GRASS = [1, 0.8, 0.6, 0.4, 0.2, 0], VIEWS = [1, 0.9, 0.8];
const LOOK = { low: 0, medium: 26, high: 40 }, NUM = ['mp', 'cpu', 'sub', 'full', 'perMP', 'shadows', 'post', 'grass', 'view'];

/** Gespeichertes prüfen; kaputt, alt oder leer = null (dann gilt Auto). */
export function validTune(t) {
  if (!t || typeof t !== 'object' || t.v !== TUNE_VERSION || !t.tiers || typeof t.tiers !== 'object') return null;
  const ok = TIERS.filter((k) => t.tiers[k] && NUM.every((n) => Number.isFinite(t.tiers[k][n]) && t.tiers[k][n] >= 0) && t.tiers[k].mp > 0);
  return ok.length ? { ...t, tiers: Object.fromEntries(ok.map((k) => [k, t.tiers[k]])) } : null;
}

/** Erwartete Zeit bis zum fertigen Bild [ms] für eine Einstellung bei mp Megapixeln. */
export function frameCost(m, c, mp) {
  let ms = m.full + m.perMP * (mp - m.mp);
  if (!c.shadows) ms -= m.shadows;
  if (!c.post) ms -= m.post * mp / m.mp;
  ms -= m.grass * (1 - c.grass) + m.view * (1 - c.view) * 10;
  return Math.max(m.sub, ms, 0.5);
}

/** Beste Einstellung für `target` FPS. fullMP(tier) = Megapixel bei 100 % Auflösung. reserve = Anteil der Bildzeit, der verplant werden darf. */
export function solve(tune, target, fullMP, reserve = 0.85) {
  const tiers = TIERS.filter((k) => tune.tiers[k]), goal = 1000 / target * reserve;
  const cpuOf = (m) => m.cpu + m.sub, cpuMin = Math.min(...tiers.map((k) => cpuOf(tune.tiers[k])));
  // Bremst der Prozessor, hilft weniger Grafik nicht: dann darf die Grafikkarte so lange brauchen wie er.
  const gpuGoal = Math.max(goal, cpuMin), cpuGoal = Math.max(goal, cpuMin * 1.15);
  let best = null;
  for (const tier of tiers) {
    const m = tune.tiers[tier], full = fullMP(tier);
    for (const shadows of tier === 'low' ? [false] : [true, false]) for (const post of tier === 'low' ? [false] : [true, false])
      for (const grass of tier === 'low' ? [0] : GRASS) for (const view of VIEWS) for (const res of RATIOS) {
        const c = { tier, shadows, post, grass, view, res }, gpu = frameCost(m, c, full * res * res);
        const over = Math.max(0, gpu - gpuGoal) + Math.max(0, cpuOf(m) - cpuGoal);
        const look = LOOK[tier] + (shadows ? 15 : 0) + (post ? 5 : 0) + 9 * grass + 40 * (view - 0.8) + 48 * (1 - ((1 - res) * 2) ** 1.5);
        const score = over > 0 ? -over * 1000 : look;
        if (!best || score > best.score) best = { ...c, score, fits: over === 0, fps: Math.min(60, Math.round(1000 * reserve / Math.max(gpu, cpuOf(m)))) };
      }
  }
  return best;
}

export function describe(c) {
  const parts = [`Details ${{ low: 'niedrig', medium: 'mittel', high: 'hoch' }[c.tier]}`, `Auflösung ${Math.round(c.res * 100)} %`, `Schatten ${c.shadows ? 'an' : 'aus'}`];
  if (c.tier !== 'low') parts.push(`Gras ${Math.round(c.grass * 100)} %`, `Effekte ${c.post ? 'an' : 'aus'}`);
  parts.push(`Sichtweite ${Math.round(c.view * 100)} %`);
  return parts.join(' · ');
}
