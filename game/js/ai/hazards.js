// Explosive hazards: shooting explosive barrels next to enemies, keeping away from barrels / live grenades.
import * as THREE from 'three';
import { GRENADE } from '../config.js';
import { setWant, lookAtPoint, SPRINT } from './move.js';
import { burningJeep } from './vehicles.js';

const GREN_G = 15;
const BLAST = 6;
const _from = new THREE.Vector3(), _to = new THREE.Vector3();

export function createHazards(S) {
  const ctx = S.ctx;
  const barrels = [];          // colliders of explosive barrels
  const threats = [];          // live grenades: {x, z, t (explodes at), team}
  let lastGren = new Map();

  function collect() {
    barrels.length = 0;
    for (const c of ctx.physics.colliders) {
      const o = c.data && c.data.obj;
      if (c.active && o && o.type === 'barrel') barrels.push(c);
    }
  }

  function landing(pos, vel, out) {
    // ballistic flight to the ground (bounces ignored)
    let x = pos.x, y = pos.y, z = pos.z, vx = vel.x, vy = vel.y, vz = vel.z;
    for (let i = 0; i < 60; i++) {
      vy -= GREN_G * 0.05; x += vx * 0.05; y += vy * 0.05; z += vz * 0.05;
      if (y <= ctx.physics.heightAt(x, z)) break;
    }
    out.x = x; out.z = z;
    return out;
  }

  // bot grenades: wrap throwGrenade (the player's own throws are detected through his grenade counter)
  const w = ctx.weapons;
  if (w && w.throwGrenade && !w._aiWrapped) {
    const orig = w.throwGrenade.bind(w);
    w.throwGrenade = (shooter, origin, velocity) => {
      const p = landing(origin, velocity, { x: 0, z: 0 });
      threats.push({ x: p.x, z: p.z, t: S.time + GRENADE.fuse + 0.4, team: shooter ? shooter.team : null, owner: shooter });
      return orig(shooter, origin, velocity);
    };
    w._aiWrapped = true;
  }
  ctx.events.on('explosion', (e) => {
    if (!e || !e.position) return;
    for (let i = threats.length - 1; i >= 0; i--) if (Math.hypot(threats[i].x - e.position.x, threats[i].z - e.position.z) < 6) threats.splice(i, 1);
  });

  const api = {
    barrels, threats,
    init() { collect(); },

    /** per frame: detect player grenade throws */
    update() {
      const pl = ctx.player;
      if (pl && pl.alive) {
        const prev = lastGren.get(pl.id);
        if (prev !== undefined && pl.grenades < prev) {
          const f = pl.flatForward(_to);
          threats.push({ x: pl.position.x + f.x * 15, z: pl.position.z + f.z * 15, t: S.time + GRENADE.fuse + 0.4, team: pl.team, owner: pl });
        }
        lastGren.set(pl.id, pl.grenades);
      }
      for (let i = threats.length - 1; i >= 0; i--) if (S.time > threats[i].t) threats.splice(i, 1);
    },

    /** Position to run away from (live enemy grenade close by), or null. */
    threatFor(bot) {
      const bj = burningJeep(S, bot);
      if (bj) return bj;                                              // a burning jeep is a bomb
      for (const t of threats) {
        if (t.team === bot.team) continue;
        const d = Math.hypot(t.x - bot.position.x, t.z - bot.position.z);
        if (d < 9.5) return t;
      }
      return null;
    },

    flee(bot, t) {
      const dx = bot.position.x - t.x, dz = bot.position.z - t.z, d = Math.hypot(dx, dz) || 1;
      setWant(bot, dx / d, dz / d, SPRINT);
      bot.aimRaised = 0.4;
    },

    /** Nearest live barrel within r of the bot (for keeping away). */
    barrelNear(bot, r) {
      const bj = burningJeep(S, bot, r + 3);
      if (bj) return { cx: bj.x, cz: bj.z };
      let best = null, bd = r;
      for (const c of barrels) {
        if (!c.active) continue;
        const d = Math.hypot(c.cx - bot.position.x, c.cz - bot.position.z);
        if (d < bd) { bd = d; best = c; }
      }
      return best;
    },

    /** Look for a barrel with enemies next to it that this bot can see (throttled by the caller). */
    pickBarrel(bot) {
      const D = bot.diff;
      const skill = D.accuracy > 0.75 ? 0.9 : D.accuracy > 0.55 ? 0.6 : D.accuracy > 0.4 ? 0.3 : 0;
      if (skill === 0 || Math.random() > skill) return null;
      const enemies = S.enemiesOf(bot);
      bot.eyePosition(_from);
      let best = null, bestN = 0;
      for (const c of barrels) {
        if (!c.active) continue;
        const dB = Math.hypot(c.cx - bot.position.x, c.cz - bot.position.z);
        if (dB < BLAST + 3.5 || dB > Math.min(D.viewDist, 70)) continue;
        let n = 0;
        for (const e of enemies) if (e.alive && Math.hypot(e.position.x - c.cx, e.position.z - c.cz) < 5) n++;
        if (!n || n < bestN) continue;
        let friends = 0;
        for (const f of S.bots) if (f !== bot && f.alive && f.team === bot.team && Math.hypot(f.position.x - c.cx, f.position.z - c.cz) < BLAST + 1) friends++;
        if (friends) continue;
        _to.set(c.cx, c.y1 !== undefined ? c.y1 - 0.4 : ctx.physics.heightAt(c.cx, c.cz) + 0.5, c.cz);
        if (!ctx.physics.lineOfSight(_from, _to, (o) => o !== c)) continue;
        best = c; bestN = n;
      }
      return best;
    },

    /** Aim at and shoot the chosen barrel. Returns true while it holds the bot's attention. */
    barrelStep(bot, dt) {
      const c = bot.barrelC;
      if (!c) return false;
      if (!c.active || S.time > bot.barrelUntil) { bot.barrelC = null; return false; }
      const y = (c.y1 !== undefined ? c.y1 : 1) - 0.4;
      lookAtPoint(bot, c.cx, y, c.cz);
      bot.aimRaised = 1;
      bot.wantSpeed = 0;
      if (bot.canFire() && bot.turnErr < 0.03 && S.time >= bot.fireAfter) {
        bot.fire(Math.min(bot.sigma || 0.02, 0.025));
        bot.fireAfter = S.time + 0.12;
      }
      return true;
    },
  };
  return api;
}
