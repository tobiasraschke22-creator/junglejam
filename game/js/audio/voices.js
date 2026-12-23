// Voice budget: caps concurrent one-shot sounds per category and in total. When a cap is hit the
// quietest / lowest-priority voice is replaced (a new sound only wins if it is at least as
// important), so far-away gunfire goes first and close explosions / own shots never starve.
// A voice = one play() call = a gain/lowpass/panner chain plus its layer sources.
export const CAPS = { shots: 10, explosions: 5, steps: 5, impacts: 6, voices: 4, misc: 6 };
export const TOTAL_CAP = 26;
const PRI_W = [0.5, 1, 1.5, 3];
const SHOTS = new Set(['rifle', 'sniper', 'pistol', 'smg', 'carbine', 'rpg', 'tank_mg', 'tank_fire', 'whiz', 'empty', 'knife_swoosh', 'knife_hit']);
const BANGS = new Set(['explosion', 'artillery_whistle', 'artillery_boom', 'thunder', 'vehicle_crash', 'water_burst', 'tree_fall']);
const STEPS = new Set(['footstep', 'footstep_water', 'jump', 'land']);
const VOICES = new Set(['hurt', 'death', 'kill', 'hitmarker', 'headshot']);
const catCache = new Map();

export function categoryOf(name) {
  let c = catCache.get(name);
  if (c) return c;
  if (SHOTS.has(name) || name.startsWith('gun_')) c = 'shots';
  else if (BANGS.has(name) || name.startsWith('levo_')) c = 'explosions';
  else if (STEPS.has(name) || name.startsWith('footstep_')) c = 'steps';
  else if (VOICES.has(name)) c = 'voices';
  else if (name.startsWith('impact_') || name.startsWith('debris') || name.endsWith('_hit') || name.endsWith('_break') || name.startsWith('grenade_') || name === 'fire_crackle' || name === 'gas_hiss') c = 'impacts';
  else c = 'misc';
  catCache.set(name, c);
  return c;
}

export class VoiceManager {
  constructor(engine) {
    this.eng = engine;
    this.active = [];        // playing voices
    this.dying = [];         // stolen voices waiting for their fade-out
    this.peak = 0;
    this.dropped = 0;        // new sounds that were not played (cap, rate limit)
    this.stolen = 0;         // running sounds that were cut for a more important one
    this.skipped = 0;        // not played because the context was not running
    this.byCat = {};
    engine.onVoiceEnd = (v) => this.release(v);
  }

  get count() { return this.active.length; }
  get nodes() { return this.active.length + this.dying.length; }

  /** True when the budget is almost used up: callers skip optional detail (hi layers, birds). */
  get busy() { return this.active.length >= TOTAL_CAP * 0.7; }

  /** Ask for a slot. Returns false when the new sound loses against everything that is playing. */
  admit(cat, score, now) {
    this.sweep(now);
    const cap = CAPS[cat] || 6;
    let n = 0;
    for (let i = 0; i < this.active.length; i++) if (this.active[i].cat === cat) n++;
    if (n >= cap && !this._steal(cat, score, now)) return this._drop(cat);
    if (this.active.length >= TOTAL_CAP && !this._steal(null, score, now)) return this._drop(cat);
    return true;
  }

  add(v) {
    this.active.push(v);
    if (this.active.length > this.peak) this.peak = this.active.length;
  }

  _drop(cat) {
    this.dropped++;
    this.byCat[cat] = (this.byCat[cat] || 0) + 1;
    return false;
  }

  // cut the weakest voice (of `cat`, or of all) if it is not more important than the newcomer
  _steal(cat, score, now) {
    let victim = null;
    for (let i = 0; i < this.active.length; i++) {
      const v = this.active[i];
      if (cat && v.cat !== cat) continue;
      if (!victim || v.score < victim.score || (v.score === victim.score && v.end < victim.end)) victim = v;
    }
    if (!victim || victim.score > score) return false;
    this.active.splice(this.active.indexOf(victim), 1);
    this.stolen++;
    try {
      victim.out.gain.cancelScheduledValues(now);
      victim.out.gain.setTargetAtTime(0, now, 0.012);
    } catch (e) { /* ignore */ }
    victim.killAt = now + 0.12;
    this.dying.push(victim);
    return true;
  }

  /** Free voices that outlived their end (missed ended event) and finish fade-outs. */
  sweep(now) {
    for (let i = this.active.length - 1; i >= 0; i--) if (now > this.active[i].end + 0.6) this._kill(this.active[i]);
    for (let i = this.dying.length - 1; i >= 0; i--) if (now > this.dying[i].killAt) this._kill(this.dying[i]);
  }

  _kill(v) {
    for (let i = 0; i < v.layers.length; i++) if (!v.layers[i].done) this.eng.freeLayer(v, v.layers[i], true);
    this.release(v);
  }

  /** Return the output chain of a finished voice to the pool. Idempotent. */
  release(v) {
    if (v.freed) return;
    v.freed = true;
    const pool = this.eng.pool;
    pool.release('p', v.pan);
    pool.release('f', v.lp);
    pool.release('g', v.out);
    let i = this.active.indexOf(v);
    if (i >= 0) this.active.splice(i, 1);
    i = this.dying.indexOf(v);
    if (i >= 0) this.dying.splice(i, 1);
  }
}

export { PRI_W };
