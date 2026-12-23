// Höhepunkte: schreibt die letzten Sekunden laufend mit (Kamera, Kämpfer, Fahrzeuge, Schüsse) und hebt die besten eigenen Momente auf.
// Abspielen nach der Runde: app/replay.js. Ring aus festen Feldern, kein neuer Speicher je Bild.
import { WEAPONS } from '../config.js';

export const RATE = 30, SECONDS = 8, KEEP = 3, CAM = 16, ACT = 7, VEH = 7;
export const GUNS = Object.keys(WEAPONS);
const CHAIN = 4.5, BEFORE = 2.6, AFTER = 1.5, FRAMES = RATE * SECONDS;
const MULTI = ['', '', 'DOPPEL-ABSCHUSS', 'DREIFACH-ABSCHUSS', 'VIERFACH-ABSCHUSS'];

export function createHighlights(ctx) {
  const H = { clips: [], off: !!ctx.settings.bench };
  let actors = null, vehicles = null, size = 0, ring = null, head = 0, count = 0, acc = 0, time = 0, chain = null;
  let log = [];
  const me = (a) => a && a === ctx.player;

  function setup() {
    actors = ctx.match.actors.filter((a) => !a.isPlayer && a.body); vehicles = ctx.vehicles?.list || [];
    H.actors = actors; H.vehSlots = vehicles.length + 8;                       // Platz für nachkommende Fahrzeuge
    size = 1 + CAM + actors.length * ACT + H.vehSlots * VEH;
    ring = new Float32Array(FRAMES * size); H.size = size;
  }
  /** Fester Platz je Fahrzeug, damit ein Wiederkehrer nicht mit dem alten verwechselt wird. */
  const slots = [];
  function slotOf(v) {
    let i = slots.findIndex((s) => s.v === v);
    if (i < 0) { i = slots.findIndex((s) => time - s.t > SECONDS + 1); if (i < 0) i = slots.length; if (i >= H.vehSlots) return -1; slots[i] = { v, t: time }; }   // frei erst, wenn das alte Fahrzeug aus dem Ring verschwunden ist
    slots[i].t = time;
    return i;
  }

  function write() {
    const o = head * size, r = ring, c = ctx.camera, st = ctx.weapons.debug.st, p = ctx.player;
    r[o] = time;
    let k = o + 1;
    r[k++] = c.position.x; r[k++] = c.position.y; r[k++] = c.position.z; r[k++] = c.quaternion.x; r[k++] = c.quaternion.y; r[k++] = c.quaternion.z; r[k++] = c.quaternion.w; r[k++] = c.fov;
    r[k++] = st.aimT || 0; r[k++] = GUNS.indexOf(st.id); r[k++] = st.reloading ? Math.min(1, st.rt / st.rdur) : -1; r[k++] = ctx.weapons.debug.vm.hidden ? 1 : 0;
    r[k++] = p.bobTime || 0; r[k++] = p.bobAmount || 0; r[k++] = st.sprintT || 0; r[k++] = st.lower || 0;
    for (const a of actors) {
      r[k++] = a.position.x; r[k++] = a.position.y; r[k++] = a.position.z; r[k++] = a.yaw; r[k++] = a.pitch; r[k++] = a.height;
      r[k++] = (a.alive ? 1 : 0) + (a.onGround ? 2 : 0) + (a.aimRaised > 0.6 ? 4 : 0) + (a.sprinting ? 8 : 0) + (a.vehicle ? 16 : 0) + 32 * Math.max(0, GUNS.indexOf(a.weapon));
    }
    r.fill(NaN, k, o + size);
    for (const v of ctx.vehicles?.list || []) {
      const i = v.model?.root ? slotOf(v) : -1;
      if (i < 0) continue;
      const b = v.model.root, q = k + i * VEH;
      r[q] = b.position.x; r[q + 1] = b.position.y; r[q + 2] = b.position.z; r[q + 3] = b.quaternion.x; r[q + 4] = b.quaternion.y; r[q + 5] = b.quaternion.z; r[q + 6] = b.quaternion.w;
    }
    head = (head + 1) % FRAMES; if (count < FRAMES) count++;
  }

  const note = (e) => { e.t = time; log.push(e); if (log.length > 900) log = log.filter((x) => time - x.t < SECONDS + 1); };
  const near = (p) => p && Math.hypot(p.x - ctx.camera.position.x, p.z - ctx.camera.position.z) < 140;
  const live = () => ring && !H.off && !ctx.match.over;
  ctx.events.on('shot', (e) => { if (live() && e.shooter && e.origin && near(e.origin)) note({ k: 'shot', i: me(e.shooter) ? -1 : actors.indexOf(e.shooter), w: e.weapon, o: e.origin.clone(), d: e.dir.clone() }); });
  ctx.events.on('explosion', (e) => { if (live() && near(e.position)) note({ k: 'boom', p: e.position.clone(), r: e.radius }); });
  ctx.events.on('kill', ({ killer, victim, weapon, headshot }) => {
    if (!live() || victim.isPlayer) return;
    const from = killer && killer !== victim ? killer.position : null, dist = from ? from.distanceTo(victim.position) : 0;
    note({ k: 'kill', i: actors.indexOf(victim), w: weapon, hs: headshot, d: from ? victim.position.clone().sub(from).normalize() : null });
    if (!me(killer) || victim.team === killer.team || ctx.rts?.active) return;
    if (!chain || time - chain.last > CHAIN) { if (chain) finish(); chain = { first: time, kills: [] }; }
    chain.last = time; chain.kills.push({ dist, hs: headshot, w: weapon });
  });

  function label(kills) {
    const n = kills.length, far = Math.max(...kills.map((k) => k.dist)), hs = kills.filter((k) => k.hs).length;
    if (n > 1) return (MULTI[n] || `${n} ABSCHÜSSE IN FOLGE`) + (hs === n ? ' · NUR KOPFTREFFER' : '');
    if (kills[0].hs) return `KOPFTREFFER AUS ${Math.round(far)} m`;
    return far > 40 ? `TREFFER AUS ${Math.round(far)} m` : 'ABSCHUSS';
  }
  /** Kette fertig: bewerten und, wenn gut genug, aus dem Ring herausschreiben. */
  function finish() {
    const c = chain; chain = null;
    const score = c.kills.reduce((s, k) => s + 1 + (k.hs ? 0.6 : 0) + Math.min(1.5, k.dist / 60), 0) * (1 + 0.5 * (c.kills.length - 1));
    if (H.clips.length >= KEEP && score <= H.clips[KEEP - 1].score) return;
    const from = Math.max(c.first - BEFORE, time - SECONDS + 0.2), start = (head - count + FRAMES) % FRAMES;
    let n0 = 0; while (n0 < count && ring[((start + n0) % FRAMES) * size] < from) n0++;
    const n = count - n0;
    if (n < RATE) return;
    const old = H.clips.length >= KEEP ? H.clips.pop().data : null, data = old && old.length >= n * size ? old : new Float32Array(FRAMES * size);
    for (let i = 0; i < n; i++) { const o = ((start + n0 + i) % FRAMES) * size; data.set(ring.subarray(o, o + size), i * size); }
    H.clips.push({ score, label: label(c.kills), data, n, t0: data[0], t1: data[(n - 1) * size], last: c.last, log: log.filter((e) => e.t >= data[0]), slots: slots.map((s) => s.v) });
    H.clips.sort((a, b) => b.score - a.score);
  }
  ctx.events.on('matchEnd', () => { if (chain && ring) { write(); finish(); } });

  H.update = (dt) => {
    if (H.off) return;
    if (!ring) setup();
    time += dt; acc += dt;
    if (acc >= 1 / RATE) { acc = Math.min(acc - 1 / RATE, 1 / RATE); write(); }
    if (chain && time - chain.last > AFTER) finish();
  };
  return H;
}
