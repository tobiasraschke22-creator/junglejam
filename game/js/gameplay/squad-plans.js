// Bauplan 19 E8: Befehlswahl der KI-Kommandanten nach Führungsstil. Jede Funktion bekommt den Entscheidungs-Kontext `c`
// (squad-commander.js) und liefert je Truppe/Feuerteam in `c.squads` eine Vorgabe { kind: 'attack'|'cover', target, post, time? }.
// Keine Seiteneffekte außer dem Phasenzustand `c.plat` (Vorbereiten/Zuschlagen) und `c.smoke(pt)` (Rauch, wenn bereit).
import { BASES } from '../world/layout.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const atk = (post, extra) => ({ kind: 'attack', target: { x: post.x, z: post.z }, post, ...extra });
const cov = (pt, post = null, extra) => ({ kind: 'cover', target: { x: pt.x, z: pt.z }, post, ...extra });
const hotness = (p, enemy) => (p.contested || p.count[enemy] > 0 ? 1 : 0);

/** Zu erobernder Punkt: erst im eigenen Sektor, sonst der nächste offene; Neutrale und schon angefangene zuerst. */
export function pickTarget(c) {
  const pool = c.open.length ? c.open : c.allOpen;
  let best = null, bs = Infinity;
  for (const p of pool) {
    const sc = dist(p, c.center) - (p.owner ? 0 : 40) - (p.count[c.team] > 0 ? 20 : 0);
    if (sc < bs) { bs = sc; best = p; }
  }
  return best;
}

/** Eigene Punkte im Sektor (sonst alle eigenen), umkämpfte zuerst, dann nahe. */
function holdList(c) {
  const pool = c.own.length ? c.own : c.allOwn;
  return pool.slice().sort((a, b) => (hotness(b, c.enemy) - hotness(a, c.enemy)) || (dist(a, c.center) - dist(b, c.center)));
}

/** Punkt `d` Meter vor `post` auf der Seite der eigenen Basis (Bereitstellung). */
export function stagePoint(post, team, d = 38) {
  const b = BASES[team], dx = b.x - post.x, dz = b.z - post.z, l = Math.hypot(dx, dz) || 1;
  return { x: post.x + (dx / l) * d, z: post.z + (dz / l) * d };
}

/** Flankenpunkt seitlich neben `post` (Seite nach Platznummer). */
function flankPoint(post, c) {
  const s = stagePoint(post, c.team, 14), dx = s.x - post.x, dz = s.z - post.z, l = Math.hypot(dx, dz) || 1, side = c.plat.index % 2 ? 1 : -1;
  return { x: post.x + (dx / l) * 14 + (-dz / l) * 38 * side, z: post.z + (dz / l) * 14 + (dx / l) * 38 * side };
}

/** Zwei Phasen (0 = vorbereiten, 1 = zuschlagen): wechselt nach Ablauf oder wenn das Ziel gefallen ist. Liefert das Ziel. */
function phases(c, prep, strike) {
  const p = c.plat;
  const done = p.cycle === 1 && (!p.target || p.target.owner === c.team);
  if (p.target === undefined || c.now >= p.cycleEnd || done) {
    p.cycle = p.cycle === 0 && p.target && p.target.owner !== c.team ? 1 : 0;
    p.target = p.cycle === 0 ? pickTarget(c) : p.target;
    p.cycleEnd = c.now + (p.cycle === 0 ? prep : strike);
    p.fresh = true;
  }
  return p.target;
}

const PLANS = {
  /** Sturm: alle Kräfte auf einen Punkt; ausgeblutete Trupps sammeln sich am nächsten eigenen Punkt. */
  storm(c) {
    const t = pickTarget(c);
    if (!t) return PLANS.hold(c);
    return c.squads.map((s) => (s.strength < c.style.weak ? cov(c.fallbackFor(s)) : atk(t)));
  },
  /** Methodisch: erst bereitstellen (Feuerschutz am eigenen Punkt, Rest an der Bereitstellung), dann gemeinsamer Angriff mit Rauch. */
  method(c) {
    const t = phases(c, 14, 32);
    if (!t) return PLANS.hold(c);
    const base = holdList(c)[0] || stagePoint(t, c.team, 30), strike = c.plat.cycle === 1;
    if (strike && c.plat.fresh) c.smoke(t, 0.35);
    return c.squads.map((s, i) => (i === 0 && c.squads.length > 1 ? cov(base, c.own[0] || null) : strike ? atk(t) : cov(stagePoint(t, c.team), null, { time: 16 })));
  },
  /** Hartnäckig: eigene Punkte halten (umkämpfte zuerst), nur bei ruhiger Lage ein Gegenstoß in der Nähe. */
  hold(c) {
    const list = holdList(c);
    if (!list.length) {
      const t = pickTarget(c);
      return t ? c.squads.map((s, i) => (i === c.squads.length - 1 && c.squads.length > 1 ? cov(c.fallbackFor(s)) : atk(t))) : c.squads.map(() => null);
    }
    return c.squads.map((s, i) => {
      const p = list[i % list.length], t = i === c.squads.length - 1 && c.squads.length > 2 && !hotness(p, c.enemy) && Math.random() < 0.35 ? pickTarget(c) : null;
      return t && dist(t, p) < 170 ? atk(t) : cov(p, p);
    });
  },
  /** Listig: ein Trupp bindet frontal (Feuerschutz), die anderen umgehen den Punkt über die Flanke, dann gemeinsamer Zugriff. */
  cunning(c) {
    const t = phases(c, 22, 26);
    if (!t) return PLANS.hold(c);
    const strike = c.plat.cycle === 1;
    if (strike && c.plat.fresh) c.smoke(t, 0.3);
    return c.squads.map((s, i) => (strike ? atk(t) : i === 0 && c.squads.length > 1 ? cov(stagePoint(t, c.team, 42), null, { time: 22 }) : { ...atk(t), target: flankPoint(t, c), post: null, time: 22 }));
  },
};

/** Vorgaben für alle Trupps des Platzes nach seinem Stil (Länge = c.squads.length; null = nichts ändern). */
export const planFor = (c) => (PLANS[c.style.key] || PLANS.storm)(c);
