// Frontlinie: gemeinsamer Angriff des Bot-Kommandanten. Alle Angriffs-Trupps sammeln sich zuerst an einem Bereitstellungspunkt
// kurz vor dem Ziel-Stuetzpunkt ('stage'), dann greifen sie gleichzeitig an ('go'). Sonst tropfen die Bots einzeln in die Verteidiger
// und die Front bewegt sich nie. Start des Angriffs: 60 % der lebenden Angreifer im Umkreis des Punktes oder Zeitgrenze.
const STAGE_DIST = 42, JOIN_R = 32, SHARE = 0.6;

export function createAssault(fl) {
  const st = { A: null, B: null };            // je Team: { post, phase: 'stage' | 'go', t0, at }

  /** Angriffs-Trupps `squads` (mit Fuehrer) gegen `post`: null = losschlagen, sonst Bereitstellungspunkt { x, z }. */
  function stageFor(team, post, squads) {
    const now = fl.match.time;
    let s = st[team];
    const bots = squads.flatMap((q) => q.members.filter((m) => m.alive && !m.isPlayer));
    if (!bots.length) return null;
    if (!s || s.post !== post) {
      const cx = bots.reduce((a, b) => a + b.position.x, 0) / bots.length, cz = bots.reduce((a, b) => a + b.position.z, 0) / bots.length;
      const dx = cx - post.x, dz = cz - post.z, l = Math.hypot(dx, dz) || 1;
      s = st[team] = { post, phase: l < STAGE_DIST + 15 ? 'go' : 'stage', t0: now, at: { x: post.x + dx / l * STAGE_DIST, z: post.z + dz / l * STAGE_DIST }, far: l };
    }
    if (s.phase === 'stage') {
      const near = bots.filter((b) => Math.hypot(b.position.x - s.at.x, b.position.z - s.at.z) < JOIN_R).length;
      if (near >= bots.length * SHARE || now - s.t0 > Math.min(90, 20 + s.far / 4.5)) s.phase = 'go';
    }
    return s.phase === 'go' ? null : s.at;
  }
  return { stageFor, reset() { st.A = st.B = null; } };
}
