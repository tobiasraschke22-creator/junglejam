// Mode "Gefangennahme" (m=capture): a downed enemy bot is picked up by the player (use key), carried to the own base
// and counts as one capture point. Player only: bots carry nothing. Kills give no points in this mode (core/match.js).
import * as THREE from 'three';
import { BASES } from '../world/layout.js';
import { codeLabel } from '../input/bindings.js';

export const CAPTURE = { limit: 5, hold: 14, pickup: 2.4, deliverR: 9, carrySpeed: 0.72 };
const _f = new THREE.Vector3();

export function createCapture(ctx, ui, play) {
  const C = { prisoner: null, captures: 0 };
  const m = ctx.match;
  const rev = () => ctx.classes && ctx.classes.revive;
  const useLabel = () => {
    const k = ctx.settings.keys || {};
    return codeLabel(ctx.input.state.realism ? k.use : (k.use2 || k.use) || 'KeyE');
  };

  // Enemy bots stay down long enough to be picked up (the revive system keeps them in `downed`).
  ctx.events.on('kill', ({ victim, weapon }) => {
    const p = ctx.player;
    if (!p || !victim || victim.isPlayer || victim.team === p.team || weapon === 'fall' || weapon === 'collapse') return;
    victim.respawnTimer = Math.max(victim.respawnTimer, CAPTURE.hold);
    const d = rev() && rev().downed.get(victim);
    if (d) d.t = Math.max(d.t, CAPTURE.hold);
  });

  const root = (b) => b.body && b.body.root;
  function place(b, x, y, z, yaw) {
    b.position.set(x, y, z);
    const r = root(b);
    if (r) { r.position.set(x, y, z); r.rotation.y = yaw; }
  }

  C.pickUp = (bot) => {
    if (C.prisoner || !bot || bot.alive) return false;
    const r = rev(); if (r) r.downed.delete(bot);            // enemy medics can no longer revive him
    if (ctx.ai.S.ragdolls) ctx.ai.S.ragdolls.stop(bot);      // freeze the pose: it is carried as it lies
    C.prisoner = bot; ctx.player.carrying = bot;
    ui.toast(`GEFANGENER: ${bot.name.toUpperCase()} – ZUR BASIS BRINGEN`, '#7ee07e');
    play('switch');
    return true;
  };

  C.drop = (why) => {
    const b = C.prisoner, p = ctx.player;
    if (!b) return;
    C.prisoner = null; p.carrying = null;
    const y = ctx.physics.heightAt(b.position.x, b.position.z) + 0.05;
    place(b, b.position.x, y, b.position.z, b.yaw);
    b.respawnTimer = Math.max(1.5, Math.min(b.respawnTimer, 4));
    if (why) ui.toast(why, '#ff6a5a');
  };

  C.deliver = () => {
    const b = C.prisoner, p = ctx.player;
    if (!b) return;
    C.prisoner = null; p.carrying = null;
    b.respawnTimer = 0.2;                                      // he respawns in his own base
    C.captures++;
    m.score[p.team]++;
    ui.toast(`GEFANGENER ABGELIEFERT – ${m.score[p.team]} von ${m.scoreLimit}`, '#7ee07e');
    play('kill');
    if (m.score[p.team] >= m.scoreLimit) m.end();
  };

  C.update = (dt) => {
    const p = ctx.player, st = ctx.input.state;
    if (!p) return;
    if (C.prisoner) {
      const b = C.prisoner;
      if (!p.alive) return C.drop('GEFANGENER VERLOREN');
      if (m.over || b.alive) { C.prisoner = null; p.carrying = null; return; }
      if (p.vehicle) return C.drop('GEFANGENER ABGELEGT');
      b.respawnTimer = Math.max(b.respawnTimer, 2);
      p.flatForward(_f);
      place(b, p.position.x - _f.x * 0.55, p.position.y + 0.7, p.position.z - _f.z * 0.55, p.yaw);
      const base = BASES[p.team], dist = Math.hypot(base.x - p.position.x, base.z - p.position.z);
      if (dist < CAPTURE.deliverR) return C.deliver();
      ui.hint(`Gefangenen zur Basis bringen – noch ${Math.round(dist)} m  ·  ${useLabel()} ablegen`);
      if (st.use && !ctx.vehicles.nearest(p, 3)) { st.use = false; C.drop('GEFANGENER ABGELEGT'); }
      return;
    }
    if (!p.alive || p.vehicle || m.over) return;
    const r = rev();
    if (!r) return;
    let best = null, bd = CAPTURE.pickup;
    for (const [a, d] of r.downed) {
      if (a.alive || a.team === p.team || a.isPlayer || d.t <= 0.5) continue;
      const dist = Math.hypot(d.x - p.position.x, d.z - p.position.z);
      if (dist < bd && Math.abs(d.y - p.position.y) < 2.6) { bd = dist; best = a; }
    }
    if (best) {
      ui.hint(`${useLabel()} – Gefangenen aufnehmen: ${best.name}`);
      if (st.use) { st.use = false; C.pickUp(best); }
    }
  };
  ctx.events.on('spawn', ({ actor }) => { if (actor === ctx.player) C.prisoner = null; });
  return C;
}
