// Airfield helpers shared by every map with runways (Bauplan 19 E9; Havelheide E5/E10 use the same data format).
// A field = { team, id, x, z, yaw, len, width, height? }: (x, z) = runway centre, yaw = take-off heading (game convention: forward is
// (-sin yaw, -cos yaw)), len/width in metres. `height` (flat level) is filled in by the map's terrain module.
// Local frame: a = metres along the take-off direction from the centre, b = metres to the right of it.

/** Position of (x, z) in the runway frame. */
export function afLocal(F, x, z, out = {}) {
  const dx = x - F.x, dz = z - F.z, s = Math.sin(F.yaw), c = Math.cos(F.yaw);
  out.a = -(dx * s + dz * c);
  out.b = dx * c - dz * s;
  return out;
}

/** World position of the local point (a, b). */
export function afWorld(F, a, b, out = {}) {
  const s = Math.sin(F.yaw), c = Math.cos(F.yaw);
  out.x = F.x - a * s + b * c;
  out.z = F.z - a * c - b * s;
  return out;
}

const _l = { a: 0, b: 0 };

/** Is (x, z) on the paved strip (plus `margin` metres around it)? */
export function onRunway(F, x, z, margin = 0) {
  afLocal(F, x, z, _l);
  return Math.abs(_l.a) <= F.len / 2 + margin && Math.abs(_l.b) <= F.width / 2 + margin;
}

/** Runway of `fields` that (x, z) belongs to (or null). */
export function runwayAt(fields, x, z, margin = 0) {
  for (const F of fields) if (onRunway(F, x, z, margin)) return F;
  return null;
}

/** Mean terrain height under the strip: `ground(x, z)` is the terrain WITHOUT the airfield. */
export function flatLevel(F, ground) {
  let sum = 0, n = 0;
  const p = {};
  for (let a = -F.len / 2; a <= F.len / 2; a += 12) for (let b = -F.width / 2; b <= F.width / 2; b += 8) {
    afWorld(F, a, b, p); sum += ground(p.x, p.z); n++;
  }
  return sum / n;
}

const sstep = (e0, e1, v) => { const t = Math.min(1, Math.max(0, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

/** Terrain height h at (x, z) with the airfields levelled: flat core (strip + 3 m), smooth embankment over `ramp` metres. */
export function levelAirfields(h, x, z, fields, ramp = 34) {
  for (const F of fields) {
    if (F.height == null) continue;
    afLocal(F, x, z, _l);
    const da = Math.max(0, Math.abs(_l.a) - F.len / 2 - 3), db = Math.max(0, Math.abs(_l.b) - F.width / 2 - 3);
    const d = Math.hypot(da, db);
    if (d >= ramp) continue;
    h += (F.height - h) * (1 - sstep(0, ramp, d));
  }
  return h;
}

/** True where plants must not grow (strip, shoulders and a safety margin). */
export function airfieldNoVeg(fields, x, z) {
  return !!runwayAt(fields, x, z, 9);
}
