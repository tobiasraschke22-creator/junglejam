// Tiny event bus shared by all systems.
//
// Event names and payloads used across the game:
//   'spawn'      { actor }
//   'damage'     { target, attacker, amount, headshot, dir, weapon }
//   'kill'       { killer, victim, weapon, headshot }
//   'shot'       { shooter, weapon, origin, dir }          (AI uses it to "hear" shots)
//   'hit'        { shooter, target, headshot, kill }        (shooter hit an actor -> hitmarker)
//   'explosion'  { position, radius, owner }
//   'destroyed'  { object, bounds: {minX,minZ,maxX,maxZ} }
//   'navChanged' { minX, minZ, maxX, maxZ }                 (cover removed -> AI re-plans)
//   'matchStart' {}
//   'matchEnd'   { winner: 'A'|'B'|null, score: {A,B} }
//   'pause' / 'resume'

export class Events {
  constructor() { this.map = new Map(); }

  on(name, fn) {
    if (!this.map.has(name)) this.map.set(name, new Set());
    this.map.get(name).add(fn);
    return () => this.off(name, fn);
  }

  off(name, fn) { this.map.get(name)?.delete(fn); }

  emit(name, payload) {
    const set = this.map.get(name);
    if (!set) return;
    for (const fn of set) {
      try { fn(payload); } catch (e) { console.error(`[events] ${name}`, e); }
    }
  }

  clear() { this.map.clear(); }
}
