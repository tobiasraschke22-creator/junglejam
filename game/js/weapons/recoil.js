// Rückstoß der eigenen Waffe: erster Schuss kräftiger, Dauerfeuer steigt langsamer und wandert je Waffe in einem festen,
// erlernbaren Muster zur Seite. Dazu ein kurzer Ruck im Bild (Neigung, Sichtfeld). Bots nutzen das nicht.
const RESET = 0.28;                       // Pause ohne Schuss, nach der das Muster von vorn beginnt
const SIDE = 0.275;                       // größter Seitenruck je Schuss (Anteil am Rückstoß der Waffe)

const seedOf = (id) => { let h = 7; for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 997; return h; };

/** Teil k = 0..1 des Seitenmusters der Waffe beim n-ten Schuss, -1..1 (die ersten drei Schüsse gehen fast gerade hoch). */
export function sideAt(id, n) {
  const s = seedOf(id), dir = s % 2 ? 1 : -1;
  return dir * Math.min(1, n / 5) * Math.sin(n * (0.34 + (s % 5) * 0.03) + (s % 3) * 0.2);
}

export function createRecoil() {
  let n = 0, roll = 0, rollV = 0, fov = 0;
  return {
    get count() { return n; },
    /** Ein Schuss: { up, side } im Bogenmaß. */
    shot(id, w, sinceShot, aimEase) {
      n = sinceShot > RESET ? 0 : n + 1;
      const auto = w.auto && !w.burst;
      const up = w.recoil * (auto ? (n === 0 ? 1.2 : Math.max(0.72, 1 - n * 0.035)) : 1) * (0.84 + Math.random() * 0.18);
      const side = w.recoil * SIDE * (sideAt(id, n) * 1.5 + (Math.random() * 2 - 1) * 0.35);
      const k = Math.min(0.09, w.recoil);
      rollV += (Math.random() < 0.5 ? -1 : 1) * k * 26 * (1 - 0.5 * aimEase);
      fov = Math.min(2.2, fov + k * 50 * (1 - 0.6 * aimEase));
      return { up, side };
    },
    /** Je Bild: Neigung (Bogenmaß) und Sichtfeld-Zuschlag (Grad); `calm` = Option „Ruhigere Egoansicht“. */
    step(dt, calm) {
      const h = Math.min(dt, 0.05);
      rollV += (-roll * 260 - rollV * 22) * h; roll += rollV * h;
      fov *= Math.exp(-dt * 16);
      if (fov < 0.02) fov = 0;
      const m = calm ? 0.25 : 1;
      return { roll: roll * m, fov: fov * m };
    },
    reset() { n = 0; roll = rollV = fov = 0; },
  };
}
