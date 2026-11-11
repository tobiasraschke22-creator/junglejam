// Frontlinie E5: Unterstützung des Kommandanten, alle `supportInterval` s (180) eine je Team:
// artillery = Artilleriemarkierung (Serie von Einschlägen, wie die vorhandene Artillerie), smoke = Rauchwolke
// (nimmt Bots die Sicht, `smokeBlocks`), supply = Versorgungsabwurf am Fallschirm (Munition + Granaten, einmal je Akteur).
// Aufruf: `support.call(team, kind, {x,y,z}, caller)` -> true/false. Zahlen: frontline-rules.js (command.support).
import * as THREE from 'three';
import { FRONTLINE } from './frontline-rules.js';
import { GRENADE, WEAPONS } from '../config.js';
import { refillPlayer } from './supply.js';

const COLOR = { artillery: 0xff2a1a, smoke: 0xf2f2f2, supply: 0x4fd36a };
const UP = new THREE.Vector3(0, 1, 0);
const _p = new THREE.Vector3();
export const SUPPORT_LABEL = { artillery: 'ARTILLERIE', smoke: 'RAUCH', supply: 'VERSORGUNG' };

function ring(color, r) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r - 0.4, r, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false }));
  m.renderOrder = 20; m.frustumCulled = false;
  return m;
}

function crateModel() {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 0.8), new THREE.MeshLambertMaterial({ color: 0x6d7a4e }));
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.1, 0.84), new THREE.MeshLambertMaterial({ color: 0xd9d4b8 }));
  lid.position.y = 0.4;
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xe8e4d0, side: THREE.DoubleSide }));
  canopy.position.y = 4.2; canopy.name = 'canopy';
  g.add(box, lid, canopy);
  return g;
}

export function createSupport(fl) {
  const ctx = fl.match.ctx, R = FRONTLINE.command, S = R.support;
  const nextAt = { A: R.supportInterval, B: R.supportInterval };
  const active = [];
  const play = (name, pos) => { if (ctx.audio) ctx.audio.play(name, pos); };

  const api = {
    active,
    /** Seconds until this team may call again (0 = ready). */
    left(team) { return Math.max(0, nextAt[team] - fl.match.time); },
    ready(team) { return api.left(team) <= 0; },
    kinds: R.supports,

    call(team, kind, pos, caller) {
      if (!R.supports.includes(kind) || !api.ready(team) || fl.match.over) return false;
      nextAt[team] = fl.match.time + R.supportInterval;
      const e = { kind, team, caller, x: pos.x, y: ctx.physics.heightAt(pos.x, pos.z), z: pos.z, age: 0, phase: 'wait', shells: [], mark: ring(COLOR[kind], kind === 'artillery' ? S.radius : kind === 'smoke' ? S.smokeRadius : S.supplyRadius), used: new Set(), tick: 0 };
      e.mark.position.set(e.x, e.y + 0.25, e.z);
      ctx.scene.add(e.mark);
      active.push(e);
      if (kind === 'artillery') {
        ctx.events.emit('artilleryIncoming', { team, position: new THREE.Vector3(e.x, e.y, e.z), radius: S.radius + 2 });
        play('artillery_whistle', _p.set(e.x, e.y, e.z));
        for (let i = 0; i < R.artilleryShots; i++) {
          const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * S.radius;
          e.shells.push({ land: S.delay + i * 0.7 + Math.random() * 0.3, x: e.x + Math.cos(a) * r, z: e.z + Math.sin(a) * r, done: false });
        }
      }
      ctx.events.emit('frontlineSupport', { team, kind, x: e.x, z: e.z });
      return true;
    },

    /** True if a smoke cloud of any team lies on the line a-b (vision blocker for bots). */
    smokeBlocks(a, b) {
      for (const e of active) {
        if (e.kind !== 'smoke' || e.phase !== 'run') continue;
        const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z, l2 = abx * abx + aby * aby + abz * abz || 1;
        const t = Math.max(0, Math.min(1, ((e.x - a.x) * abx + (e.y + 2 - a.y) * aby + (e.z - a.z) * abz) / l2));
        const dx = a.x + abx * t - e.x, dy = a.y + aby * t - e.y - 2, dz = a.z + abz * t - e.z;
        if (dx * dx + dy * dy * 0.5 + dz * dz < S.smokeRadius * S.smokeRadius) return true;
      }
      return false;
    },

    update(dt) {
      for (let i = active.length - 1; i >= 0; i--) {
        const e = active[i];
        e.age += dt;
        if (e.mark.visible) e.mark.material.opacity = 0.45 + 0.4 * Math.sin(e.age * 8);
        if (e.kind === 'artillery') updateArtillery(e);
        else if (e.kind === 'smoke') updateSmoke(e, dt);
        else updateSupply(e, dt);
        if (e.phase === 'done') { ctx.scene.remove(e.mark); e.mark.geometry.dispose(); e.mark.material.dispose(); if (e.model) ctx.scene.remove(e.model); active.splice(i, 1); }
      }
    },
  };

  function updateArtillery(e) {
    let open = 0;
    for (const sh of e.shells) {
      if (sh.done) continue;
      if (e.age >= sh.land) {
        sh.done = true;
        const y = ctx.physics.heightAt(sh.x, sh.z);
        ctx.weapons.explode(_p.set(sh.x, y + 0.3, sh.z), 7, 170, e.caller, { structure: 800, crater: 0.9, impulse: 120, lift: 1.6, shake: 1.4, weapon: 'artillery' });
        play('artillery_boom', _p);
      } else open++;
    }
    e.phase = open ? 'run' : 'done';
  }

  function updateSmoke(e, dt) {
    if (e.age < S.delay) return;
    if (e.phase === 'wait') { e.phase = 'run'; e.mark.visible = false; play('gas_hiss', _p.set(e.x, e.y, e.z)); }
    if (e.age > S.delay + R.smokeSeconds) { e.phase = 'done'; return; }
    e.tick -= dt;
    if (e.tick > 0) return;
    e.tick = ctx.quality && ctx.quality.key === 'low' ? 0.14 : 0.07;
    const fx = ctx.weapons.fx;
    for (let k = 0; k < 2; k++) {
      const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * S.smokeRadius * 0.7;
      fx.puff(_p.set(e.x + Math.cos(a) * r, e.y + 0.4 + Math.random() * 2.5, e.z + Math.sin(a) * r), UP, 2, 5.5);
    }
  }

  function updateSupply(e, dt) {
    if (e.age < S.delay) return;
    if (e.phase === 'wait') {
      e.phase = 'fall'; e.model = crateModel(); e.h = 60;
      e.model.position.set(e.x, e.y + e.h, e.z); ctx.scene.add(e.model);
    }
    if (e.phase === 'fall') {
      e.h = Math.max(0, e.h - 14 * dt);
      e.model.position.y = e.y + e.h + 0.35;
      if (e.h <= 0) { e.phase = 'run'; e.landed = e.age; e.model.remove(e.model.getObjectByName('canopy')); play('land', _p.set(e.x, e.y, e.z)); }
      return;
    }
    if (e.age - e.landed > S.supplyLife) { e.phase = 'done'; return; }
    e.tick -= dt;
    if (e.tick > 0) return;
    e.tick = 0.5;
    for (const a of fl.match.actors) {
      if (!a.alive || a.team !== e.team || e.used.has(a.id) || Math.hypot(a.position.x - e.x, a.position.z - e.z) > S.supplyRadius) continue;
      e.used.add(a.id);
      if (a.isPlayer) { if (refillPlayer(ctx, ctx.gameplay && ctx.gameplay.charges) && ctx.gameplay) ctx.gameplay.ui.toast('VERSORGUNG AUFGENOMMEN', '#6fe08a'); }
      else if (a.mags) { for (const id of Object.keys(a.mags)) a.mags[id] = WEAPONS[id].mag; if (a.grenades < GRENADE.count) a.grenades = GRENADE.count; }
    }
  }
  return api;
}
