// Levolution "Staudamm" (map gebirge, FEATURES.dam): a concrete dam across the valley with a damage pool (like the
// Fernsehturm). It breaks once per round: when the pool is used up (tank shells, rockets, artillery ...) or by itself
// after cfg.breakAfter seconds of match time. Then the valley floods (flood.js) and nobody drowns (rescue.js).
//   ctx.levolution = { trigger(), damage(n), update(dt), hp, phase: 'intact'|'breaking'|'flooding'|'done', flood, L }
// Files: config (all numbers) | destruct/b-dam.js (blocks) | break (the fall) | flood + flood-mesh | rescue | sound.
import * as THREE from 'three';
import { damConfig } from './config.js';
import { createLevoFx } from '../fx.js';
import { registerDamSounds } from './sound.js';
import { createFlood } from './flood.js';
import { createRescue } from './rescue.js';
import { breakDam } from './break.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createDam(ctx) {
  const cfg = damConfig(), S = ctx.destruct?._core, dam = S?.dam;
  if (!cfg || !dam) { console.error('[dam] no dam was built (FEATURES.dam / destruct)'); return null; }
  registerDamSounds();
  const fx = createLevoFx(ctx, { title: 'STAUDAMM' });
  const L = { ctx, cfg, S, dam, fx, hp: cfg.hp, phase: 'intact', attacker: null, t: 0, hitX: 0, hitW: 0, pending: 0, breach: null, shadeAt: 1 };
  L.flood = createFlood(ctx, cfg);
  L.rescue = createRescue(ctx, L.flood);
  const o = dam.obj, H = dam.topY - dam.baseY, _v = new THREE.Vector3();
  const mid = o.toWorld(0, H, 0);
  let warned = false, trickle = 0;

  /** Blocks get darker with damage (instance colour). */
  function shade(f) {
    const k = 1 - 0.38 * (1 - f);
    for (const col of dam.cols) for (const p of col.parts) if (p.alive) S.pools[p.poolName].setColor(p.idx, p.tint, k);
  }

  L.hurt = (amount, point, attacker, localX) => {
    if (L.phase !== 'intact' || !(amount > 0)) return;
    L.hp = Math.max(0, L.hp - amount);
    if (attacker) L.attacker = attacker;
    const lx = localX ?? (point ? o.toLocal(point, _v).x : 0);
    L.hitW += amount; L.hitX += (lx - L.hitX) * amount / L.hitW;       // breach opens where the dam was hit
    const f = L.hp / cfg.hp;
    fx.health(f);
    if (f < L.shadeAt - 0.08) { L.shadeAt = f; shade(f); }
    if (point && amount > 30) fx.cloud(point.x, point.y, point.z, 3, { speed: 2, up: 1, size0: 1, size1: 4, life: 3, alpha: 0.3 });
    if (f <= 0.5 && !L.groan50) { L.groan50 = true; fx.sound('levo_groan', mid, 0.5); fx.shake(0.5, 1.4, mid, 300); }
    if (f <= 0.2 && !L.groan20) { L.groan20 = true; fx.sound('levo_groan', mid, 0.8); fx.shake(0.8, 1.8, mid, 300); }
    if (L.hp <= 0) trigger({ at: lx });
  };
  dam.hit = (amount, point, attacker) => L.hurt(amount * cfg.bulletK, point, attacker);

  ctx.events.on('explosion', (e) => {
    if (L.phase !== 'intact' || !(e.structure > 0) || !e.position) return;
    const q = o.toLocal(e.position, _v);
    const cx = clamp(q.x, -cfg.len / 2, cfg.len / 2), cy = clamp(q.y, 0, H), cz = clamp(q.z, -cfg.crest / 2, cfg.base - cfg.crest / 2);
    const d = Math.hypot(q.x - cx, q.y - cy, q.z - cz);
    if (d >= e.radius) return;
    L.hurt(e.structure * (1 - d / e.radius) * (cfg.weaponK[e.weapon] ?? 1), e.position, e.owner, q.x);
  });

  function trigger(opts = {}) {
    if (L.phase !== 'intact') return false;
    L.phase = 'breaking'; L.hp = 0;
    if (opts.attacker) L.attacker = opts.attacker;
    breakDam(L, opts);
    L.flood.start();
    ctx.events.emit('levolution', { type: 'dam', phase: 'break' });
    return true;
  }

  return {
    L, trigger, cfg,
    damage(n, point) { L.hurt(n, point || null, null); },
    get hp() { return L.hp; },
    get flood() { return L.flood; },
    get phase() { return L.phase === 'flooding' && L.flood.done ? 'done' : L.phase; },
    update(dt) {
      fx.update(dt);
      L.flood.update(dt);
      L.rescue.update(dt);
      if (L.phase !== 'intact') return;
      if (ctx.settings?.mode !== 'sandbox' && !ctx.match.over) {
        L.t += dt;
        if (!warned && L.t >= cfg.breakAfter - cfg.warnBefore) {
          warned = true;
          fx.sound('levo_groan', mid, 0.9); fx.shake(0.7, 2, mid, 300);
          fx.cloud(mid.x, mid.y - 2, mid.z, 20, { speed: 4, up: 2, size0: 2, size1: 8, life: 6, alpha: 0.3, spread: cfg.len * 0.6 });
        }
        if (L.t >= cfg.breakAfter) { trigger({ timer: true }); return; }
      }
      if (L.hp < cfg.hp * 0.35 && (trickle -= dt) <= 0) {
        trickle = 1.2;
        fx.cloud(mid.x + (Math.random() - 0.5) * cfg.len * 0.7, mid.y - 2 - Math.random() * 8, mid.z, 1, { speed: 1, up: 0.2, size0: 1, size1: 4, life: 4, alpha: 0.22, rise: -0.2 });
      }
    },
  };
}
