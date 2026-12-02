// Tiny event bus shared by all systems, with a small ring-buffer log of every emit.
//
// All events (payloads as emitted by the systems; see game/ARCHITECTURE.md):
//   'spawn'      { actor }
//   'damage'     { target, attacker, amount, headshot, dir, weapon }
//   'kill'       { killer, victim, weapon, headshot }
//   'shot'       { shooter, weapon, origin, dir }          (AI uses it to "hear" shots)
//   'hit'        { shooter, target, headshot, kill }        (shooter hit an actor -> hitmarker)
//   'explosion'  { position, radius, owner }
//   'destroyed'  { object, bounds: {minX,minZ,maxX,maxZ} }
//   'navChanged' { minX, minZ, maxX, maxZ }                 (cover removed -> AI re-plans)
//   'terrainChanged' { ... }                                (crater / flood -> mesh + nav update)
//   'matchStart' {}
//   'matchEnd'   { winner: 'A'|'B'|null, score: {A,B} }
//   'pause' / 'resume'
//   'flagCaptured' { flag, team } / 'flagNeutral' { flag, lostBy }
//   'grenadeThrown' { shooter, origin }                      (audio/radio.js bot call "Granate!")
//   'artilleryIncoming', 'footstep', 'revive', 'treeFelled', 'levolution'
//   'vehicleEnter', 'vehicleExit', 'vehicleCrash', 'weaponFired'
//   'partDestroyed' { obj, attacker }                       (a part the PLAYER broke; career/world-watch.js counts buildings / cars)
// Log: events.log() -> [{ t, name, info }] (oldest first, last LOG_SIZE entries).

const LOG_SIZE = 200;

function briefInfo(payload) {
  if (payload == null) return '';
  if (typeof payload !== 'object') return String(payload).slice(0, 40);
  const parts = [];
  for (const k of Object.keys(payload)) {
    const v = payload[k];
    if (v == null) continue;
    if (typeof v === 'number') parts.push(`${k}=${Math.round(v * 100) / 100}`);
    else if (typeof v === 'string' || typeof v === 'boolean') parts.push(`${k}=${v}`);
    else if (v.name || v.id || v.team) parts.push(`${k}=${v.name || v.id || v.team}`);
    if (parts.length >= 4) break;
  }
  return parts.join(' ').slice(0, 80);
}

export class Events {
  constructor() {
    this.map = new Map();
    this._log = new Array(LOG_SIZE);
    this._logN = 0;
  }

  /** Recorded events, oldest first: [{ t (ms since page start), name, info }]. */
  log() {
    const n = Math.min(this._logN, LOG_SIZE);
    const out = [];
    for (let i = this._logN - n; i < this._logN; i++) out.push(this._log[i % LOG_SIZE]);
    return out;
  }

  on(name, fn) {
    if (!this.map.has(name)) this.map.set(name, new Set());
    this.map.get(name).add(fn);
    return () => this.off(name, fn);
  }

  off(name, fn) { this.map.get(name)?.delete(fn); }

  emit(name, payload) {
    try {
      this._log[this._logN++ % LOG_SIZE] = { t: Math.round(performance.now()), name, info: briefInfo(payload) };
    } catch (e) { /* logging must never break the bus */ }
    const set = this.map.get(name);
    if (!set) return;
    for (const fn of set) {
      try { fn(payload); } catch (e) { console.error(`[events] ${name}`, e); }
    }
  }

  clear() { this.map.clear(); }
}
