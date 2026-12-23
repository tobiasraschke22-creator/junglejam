// Combat effects: impact puffs per material, bullet holes, tracers, muzzle flashes (bots),
// explosion visuals and the shared flash light. Everything is pooled.
import * as THREE from 'three';
import { Particles, lin, F_GROUND, F_FLUTTER, F_WIND } from './particles.js';
import { FX } from '../render/fxuniforms.js';   // wind only (visual-only file, like the particle shaders)
import { createDecals, createTracers, createWorldFlashes, createRings } from './decals.js';
import { createRich, impactKey } from './effects-rich.js';

const C = {
  dust: lin(0xa39274), dustDark: lin(0x6e5d44), dirt: lin(0x4a3a28), sand: lin(0xc2ae82),
  stoneDust: lin(0x8c8a84), wood: lin(0xc79b5c), woodDark: lin(0x7a5532), blood: lin(0x7d0b0b), mist: lin(0xa02020),
  leaf: lin(0x4f8a2e), leaf2: lin(0x7aa33c), smokeDark: lin(0x1c1b1a), smokeLight: lin(0x5a5853), smokeBase: lin(0x2b2926),
  sparkA: lin(0xfff2b0), sparkB: lin(0xff7a1a), fireA: lin(0xffc878), fireB: lin(0xc2400a), water: lin(0xdbeaf0),
};

const r = (a, b) => a + Math.random() * (b - a);

export function createEffects(ctx) {
  const scene = ctx.scene;
  const low = ctx.quality.key === 'low';
  const normal = new Particles(scene, low ? 420 : 760, false, !low);
  const add = new Particles(scene, low ? 220 : 380, true, !low);
  const decals = createDecals(scene, low ? 56 : 110, ctx.settings?.timeOfDay);
  const tracers = createTracers(scene, low ? 24 : 44);
  const flashes = createWorldFlashes(scene, 10, !low);
  const rings = createRings(scene, 4);
  const heightAt = (x, z) => ctx.physics.heightAt(x, z);
  const WF = low ? 0 : F_WIND, LF = low ? 1 : 1.3;   // medium / high: smoke drifts with the wind, lingers 30 % longer and dissolves
  const rich = low ? null : createRich(normal, add, WF, LF);   // layered explosion + extra impact debris (effects-rich.js)

  // one shared light (adding/removing lights would recompile every material)
  const light = new THREE.PointLight(0xffa860, 0, 30, 2);
  scene.add(light);
  let lightI = 0, lightDecay = 20;

  const _v = new THREE.Vector3();
  const _t = new THREE.Vector3();
  const _l = new THREE.Vector3();

  function glow(pos, intensity, decay, color, dist) {
    if (intensity < lightI * 0.9) return;
    light.position.copy(pos);
    light.color.setHex(color);
    light.distance = dist;
    lightI = intensity;
    lightDecay = decay;
    light.intensity = intensity;
  }

  /** Random unit-ish direction around n with spread. */
  function cone(n, spread, out) {
    out.set(n.x + r(-spread, spread), n.y + r(-spread, spread), n.z + r(-spread, spread));
    return out.normalize();
  }

  function dustPuff(p, n, count, size, col, speed = 1.2, life = 0.7) {
    for (let i = 0; i < count; i++) {
      cone(n, 0.7, _v);
      normal.emit(p.x, p.y, p.z, _v.x * speed, _v.y * speed + 0.4, _v.z * speed, life * r(0.7, 1.2), size * 0.5, size * r(1.2, 1.8), col, col, 0.45, -0.1, 2.5);
    }
  }

  function chunks(p, n, count, col, speed, size, life = 0.9) {
    for (let i = 0; i < count; i++) {
      cone(n, 0.8, _v);
      const s = speed * r(0.5, 1.2);
      normal.emit(p.x, p.y, p.z, _v.x * s, _v.y * s + 1, _v.z * s, life * r(0.6, 1.2), size, size, col, col, 1, 14, 0.1, F_GROUND);
    }
  }

  function sparks(p, n, count, speed) {
    for (let i = 0; i < count; i++) {
      cone(n, 0.9, _v);
      const s = speed * r(0.4, 1.2);
      add.emit(p.x, p.y, p.z, _v.x * s, _v.y * s, _v.z * s, r(0.15, 0.4), 0.05, 0.025, C.sparkA, C.sparkB, 1, 12, 0.5);
    }
  }

  const IMPACT = {
    dirt(p, n) { dustPuff(p, n, 2, 0.45, C.dust, 1.4); chunks(p, n, 4, C.dirt, 3.5, 0.07); },
    sand(p, n) { dustPuff(p, n, 3, 0.4, C.sand, 1.5); chunks(p, n, 3, C.sand, 3, 0.05); },
    wood(p, n) {
      for (let i = 0; i < 5; i++) {
        cone(n, 0.8, _v);
        const s = r(2, 6);
        normal.emit(p.x, p.y, p.z, _v.x * s, _v.y * s + 1, _v.z * s, r(0.4, 0.8), 0.06, 0.05, Math.random() < 0.5 ? C.wood : C.woodDark, C.woodDark, 1, 12, 0.3);
      }
      dustPuff(p, n, 1, 0.3, C.dust, 1);
    },
    stone(p, n) { sparks(p, n, 4, 5); dustPuff(p, n, 2, 0.45, C.stoneDust, 1.2); chunks(p, n, 2, C.stoneDust, 3, 0.05, 0.6); },
    metal(p, n) { sparks(p, n, 9, 7); add.emit(p.x, p.y, p.z, 0, 0, 0, 0.07, 0.35, 0.5, C.sparkA, C.sparkB, 0.9, 0, 0); },
    flesh(p, n) {
      for (let i = 0; i < 6; i++) {
        cone(n, 0.7, _v);
        const s = r(1.5, 4.5);
        normal.emit(p.x, p.y, p.z, _v.x * s, _v.y * s + 0.5, _v.z * s, r(0.4, 0.8), 0.07, 0.1, C.blood, C.blood, 1, 12, 0.5, F_GROUND);
      }
      normal.emit(p.x, p.y, p.z, n.x * 0.5, n.y * 0.5 + 0.3, n.z * 0.5, 0.5, 0.2, 0.55, C.mist, C.blood, 0.5, 0, 3);
    },
    leaf(p, n) {
      for (let i = 0; i < 6; i++) {
        cone(n, 1, _v);
        const s = r(1, 3);
        normal.emit(p.x, p.y, p.z, _v.x * s, _v.y * s + 0.8, _v.z * s, r(0.8, 1.6), 0.09, 0.08, Math.random() < 0.5 ? C.leaf : C.leaf2, C.leaf, 1, 2.5, 1.5, F_FLUTTER);
      }
    },
    water(p, n) {
      for (let i = 0; i < 5; i++) {
        cone(n, 0.5, _v);
        const s = r(1.5, 4);
        normal.emit(p.x, p.y, p.z, _v.x * s, Math.abs(_v.y) * s + 1, _v.z * s, r(0.4, 0.8), 0.12, 0.2, C.water, C.water, 0.6, 12, 0.5);
      }
    },
  };
  IMPACT.glass = (p, n) => { sparks(p, n, 6, 5); dustPuff(p, n, 1, 0.25, C.mist, 1); };   // window pane shot out (Ausbaustufe 7 E5)
  IMPACT.grass = IMPACT.leaf;
  IMPACT.mud = IMPACT.dirt;
  IMPACT.rock = IMPACT.stone;
  IMPACT.bamboo = IMPACT.wood;
  IMPACT.sandbag = IMPACT.sand;

  return {
    heightAt,
    impact(material, point, nrm, size = 0.085, hole = true) {
      const key = rich ? impactKey(material) : material;
      const fn = IMPACT[key] || IMPACT.dirt;
      fn(point, nrm);
      if (rich) rich.impact(IMPACT[key] ? key : 'dirt', point, nrm);
      if (hole && material !== 'flesh' && material !== 'water' && material !== 'leaf') decals.add(point, nrm, material, size);
    },
    /** Smoke + flame behind a rocket travelling from a to b (call once per step). */
    rocketTrail(a, b) {
      const n = Math.max(1, Math.ceil(a.distanceTo(b) / 0.7));
      for (let i = 0; i < n; i++) {
        const t = (i + Math.random()) / n;
        const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, z = a.z + (b.z - a.z) * t;
        normal.emit(x, y, z, r(-0.3, 0.3), r(0.1, 0.5), r(-0.3, 0.3), r(1.6, 2.6), 0.3, r(1.3, 1.9), C.smokeLight, C.dust, 0.45, -0.05, 0.6);
        add.emit(x, y, z, 0, 0, 0, 0.12, 0.45, 0.12, C.fireA, C.fireB, 0.9, 0, 0);
      }
    },
    /** Wheel dust kicked up by a vehicle (velocity in m/s). */
    dust(p, vx, vz, size = 0.5) {
      normal.emit(p.x, p.y + 0.1, p.z, vx * 0.2 + r(-0.6, 0.6), r(0.4, 1.4), vz * 0.2 + r(-0.6, 0.6), r(0.7, 1.3), size * 0.5, size * r(1.8, 3), C.dust, C.dustDark, 0.32, -0.05, 1.6);
    },
    /** Dark smoke column puff (burning vehicles). */
    smoke(p, size = 1, up = 3) {
      normal.emit(p.x + r(-0.2, 0.2), p.y, p.z + r(-0.2, 0.2), r(-0.4, 0.4), up * r(0.7, 1.2), r(-0.4, 0.4), r(1.8, 3) * LF, size * 0.5, size * r(2.4, 3.6), C.smokeDark, C.smokeLight, 0.7, -0.15, 0.7, WF);
    },
    /** Flame lick (additive). */
    flame(p, size = 0.8) {
      add.emit(p.x + r(-0.25, 0.25), p.y, p.z + r(-0.25, 0.25), r(-0.3, 0.3), r(1.2, 2.8), r(-0.3, 0.3), r(0.3, 0.6), size * 0.8, size * 0.2, C.fireA, C.fireB, 0.9, -1, 1.5);
    },
    /** Backblast puff behind the launcher / muzzle smoke. */
    puff(p, dir, count = 6, size = 0.6) {
      for (let i = 0; i < count; i++) {
        normal.emit(p.x, p.y, p.z, dir.x * r(2, 6) + r(-1, 1), dir.y * r(2, 6) + r(-0.5, 0.8), dir.z * r(2, 6) + r(-1, 1), r(0.8, 1.6), size * 0.5, size * r(1.6, 2.6), C.dust, C.stoneDust, 0.4, -0.05, 2.2);
      }
    },
    tracer(from, to, speed, width) { tracers.add(from, to, speed, width); },
    worldFlash(pos, size) { flashes.add(pos, size); },
    /** Brief light for muzzle flashes. */
    muzzleLight(pos) { glow(pos, 14, 90, 0xffa860, 18); },

    explosion(pos, radius, water) {
      const k = Math.max(0.5, radius / 7.5);
      const g = heightAt(pos.x, pos.z);
      normal.blast(pos.x, pos.y, pos.z, radius, 7 * k);       // pressure wave moves the dust / smoke already in the air
      glow(_t.set(pos.x, pos.y + 1.2, pos.z), 110 * k, 3.4, 0xffb070, 24 * k);
      rings.add(_t.set(pos.x, Math.max(g, pos.y - 0.3) + 0.12, pos.z), radius);
      if (water) {
        for (let i = 0; i < 26; i++) {
          const a = Math.random() * 6.28, s = r(1, 5) * k;
          normal.emit(pos.x, pos.y, pos.z, Math.cos(a) * s, r(6, 13) * k, Math.sin(a) * s, r(0.8, 1.5), 0.3 * k, 0.9 * k, C.water, C.water, 0.7, 14, 0.4);
        }
        return;
      }
      // fireball
      for (let i = 0; i < 13; i++) {
        const a = Math.random() * 6.28, up = r(0.1, 1), s = r(1.5, 6) * k;
        add.emit(pos.x, pos.y + 0.5, pos.z, Math.cos(a) * s * (1 - up * 0.5), up * s * 1.4, Math.sin(a) * s * (1 - up * 0.5),
          r(0.35, 0.8), 2.4 * k, 4.6 * k, C.fireA, C.fireB, 0.95, -0.5, 3);
      }
      for (let i = 0; i < 3; i++) add.emit(pos.x, pos.y + 0.6, pos.z, r(-0.5, 0.5), r(0.5, 1.5), r(-0.5, 0.5), 0.3, 3.5 * k, 7 * k, C.fireA, C.fireB, 1, 0, 2);
      // smoke: dark billowing column (rises and spreads), plus a low dark cloud at the base
      for (let i = rich ? 7 : 0; i < 20; i++) {
        const a = Math.random() * 6.28, s = r(0.3, 2.8) * k;
        normal.emit(pos.x, pos.y + 0.8, pos.z, Math.cos(a) * s, r(1.8, 6.5) * k, Math.sin(a) * s, r(3.2, 5.4) * LF,
          1.8 * k, r(5.5, 9) * k, C.smokeDark, C.smokeLight, 0.85, -0.3, 0.85, WF);
      }
      for (let i = 0; i < 8; i++) {
        const a = Math.random() * 6.28, s = r(0.5, 2.2) * k;
        normal.emit(pos.x, g + 0.5, pos.z, Math.cos(a) * s, r(0.3, 1.2), Math.sin(a) * s, r(3.5, 5) * LF,
          2.2 * k, r(4, 6.5) * k, C.smokeBase, C.smokeLight, 0.75, -0.08, 1.2, WF);
      }
      // dust ring along the ground
      for (let i = rich ? 7 : 0; i < 14; i++) {
        const a = (i / 14) * 6.28 + Math.random() * 0.3, s = r(5, 10) * k;
        normal.emit(pos.x, g + 0.4, pos.z, Math.cos(a) * s, r(0.3, 1), Math.sin(a) * s, r(0.9, 1.5), 1.4 * k, 3.6 * k, C.dust, C.dustDark, 0.5, 0, 2.2);
      }
      if (rich) rich.explosion(pos, k, g);
      // dirt chunks + sparks
      for (let i = 0; i < 16; i++) {
        const a = Math.random() * 6.28, s = r(2, 8) * k;
        normal.emit(pos.x, pos.y + 0.3, pos.z, Math.cos(a) * s, r(5, 13) * k, Math.sin(a) * s, r(1.1, 2.2), 0.2, 0.2, C.dirt, C.dirt, 1, 16, 0.1, F_GROUND);
      }
      for (let i = 0; i < 20; i++) {
        const a = Math.random() * 6.28, s = r(4, 14) * k;
        add.emit(pos.x, pos.y + 0.4, pos.z, Math.cos(a) * s, r(3, 11) * k, Math.sin(a) * s, r(0.4, 0.9), 0.07, 0.03, C.sparkA, C.sparkB, 1, 14, 0.6);
      }
    },

    update(dt) {
      if (!low) {
        const sun = ctx.render.sun;
        _l.copy(sun.position).sub(sun.target.position).normalize().transformDirection(ctx.camera.matrixWorldInverse);
        const k = Math.min(1, sun.intensity / 2.5) * 0.5;
        normal.setLight(_l.x, -_l.y, k); add.setLight(0, 0, 0);
      }
      if (!low) normal.setWind(FX.wind.x, FX.wind.y, ctx.camera);
      normal.update(dt, ctx.camera, ctx.renderer, scene, heightAt);
      add.update(dt, ctx.camera, ctx.renderer, scene, heightAt);
      decals.update(dt);
      tracers.update(dt);
      flashes.update(dt);
      rings.update(dt);
      if (lightI > 0.01) {
        lightI *= Math.exp(-lightDecay * dt);
        if (lightI < 0.3) lightI = 0;
        light.intensity = lightI;
      }
    },
  };
}
