// Bauplan 19 E8: KI-Feldherr je Seite. Teilt die Stützpunkte in Sektoren (Kartendaten `post.sector`, sonst drei Streifen quer zur
// Achse Basis A -> Basis B) und verteilt die Befehlsebene (Züge/Trupps, bei weniger als 3 davon einzelne Teams) auf die Sektoren:
// jeder Sektor bekommt mindestens eine Einheit, der Rest nach Bedarf (offene und umkämpfte Punkte ziehen Kräfte an, sichere
// eigene Punkte wenig). Stabil: eine Einheit wechselt nur, wenn ihr Sektor mehr als sein Soll hat. Läuft alle `EVERY` Sekunden.
// Schreibt `unit.sector` (Platz-Objekt aus squad-commander.js) und `unit.mission`; Spielerbefehle bleiben unberührt (gehen vor).
import { BASES } from '../world/layout.js';

const N_SECTORS = 3, EVERY = 12;

/** Stützpunkte in Sektoren gruppieren: [{ id, posts, x, z }]. */
export function buildSectors(posts) {
  let groups;
  if (posts.some((p) => p.sector !== undefined)) {
    const m = new Map();
    for (const p of posts) { const k = p.sector ?? 0; if (!m.has(k)) m.set(k, []); m.get(k).push(p); }
    groups = [...m.keys()].sort().map((k) => m.get(k));
  } else {
    const a = BASES.A, b = BASES.B, dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
    const lat = (p) => ((p.x - a.x) * -dz + (p.z - a.z) * dx) / l;   // Seitenabstand zur Achse
    const sorted = posts.slice().sort((p, q) => lat(p) - lat(q)), n = Math.min(N_SECTORS, sorted.length);
    groups = Array.from({ length: n }, () => []);
    sorted.forEach((p, i) => groups[Math.floor((i * n) / sorted.length)].push(p));
  }
  return groups.map((g, i) => {
    for (const p of g) p.sectorId = i;
    return { id: i, posts: g, x: g.reduce((s, p) => s + p.x, 0) / g.length, z: g.reduce((s, p) => s + p.z, 0) / g.length };
  });
}

/** Bedarf eines Sektors für `team`: offene/umkämpfte Punkte ziehen an, Stil des Feldherrn gewichtet Angriff und Verteidigung. */
function demand(team, sector, style) {
  const enemy = team === 'A' ? 'B' : 'A';
  let d = 0;
  for (const p of sector.posts) {
    const mine = p.owner === team, hot = p.contested || p.count[enemy] > 0;
    d += mine ? (hot ? 1.2 : 0.25) * style.defend : (p.owner ? 1.0 : 1.15) * style.attack;
  }
  return d / Math.sqrt(sector.posts.length) + 0.05;
}

/** Soll je Sektor (ganze Zahlen, Summe n; bei n >= Sektorenzahl mindestens 1 je Sektor). */
function quotas(n, dem) {
  const q = dem.map(() => 0), S = dem.length;
  let left = n;
  if (n >= S) { q.fill(1); left -= S; }
  const tot = dem.reduce((a, b) => a + b, 0) || 1, raw = dem.map((d) => (d / tot) * left);
  raw.forEach((r, i) => { q[i] += Math.floor(r); left -= Math.floor(r); });
  const rest = raw.map((r, i) => [r - Math.floor(r), i]).sort((a, b) => b[0] - a[0]);
  for (let k = 0; left > 0 && k < rest.length * 2; k++, left--) q[rest[k % rest.length][1]]++;
  return q;
}

export function createBattle(fl) {
  let sectors = [], next = { A: 1.5, B: 2 };
  const api = {
    get sectors() { return sectors; },
    init() { sectors = buildSectors(fl.posts); },
    sectorOf(post) { return post && post.sectorId !== undefined ? sectors[post.sectorId] : null; },

    /** Einheiten (Plätze) eines Teams auf die Sektoren verteilen; `style` = Stil des Feldherrn. */
    assign(team, units, style) {
      if (!sectors.length || !units.length) return;
      const q = quotas(units.length, sectors.map((s) => demand(team, s, style)));
      const cnt = sectors.map(() => 0), free = [];
      for (const u of units) {
        if (u.sector >= 0 && u.sector < sectors.length && cnt[u.sector] < q[u.sector]) cnt[u.sector]++;
        else { u.sector = -1; free.push(u); }
      }
      for (const u of free) {
        let best = -1, bd = Infinity;
        for (let i = 0; i < sectors.length; i++) {
          if (cnt[i] >= q[i]) continue;
          const c = u.center(), d = Math.hypot(sectors[i].x - c.x, sectors[i].z - c.z);
          if (d < bd) { bd = d; best = i; }
        }
        if (best < 0) best = 0;
        u.sector = best; cnt[best]++;
      }
    },

    /** Zeitgesteuert aufrufen (match.time); `teams` = { A: { units, style }, B: ... }. */
    update(t, teams) {
      for (const team of ['A', 'B']) {
        if (t < next[team] || !teams[team]) continue;
        next[team] = t + EVERY;
        api.assign(team, teams[team].units, teams[team].style);
      }
    },
  };
  return api;
}
