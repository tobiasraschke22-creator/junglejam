// Gadget `flash` (Blendknall, assault): thrown, bang after `fuse` s; enemies within `radius` (line of sight) are stunned for `stun` s.
// Bots stop thinking while stunned (ai/bot.js), the player gets a white screen and moves slowly (player.js gadgetSpeedMul).
import * as THREE from 'three';
import { registerUse } from './registry.js';
import { launch, addSystem, stun, play, toast } from './fx-common.js';

const _a = new THREE.Vector3(), _c = new THREE.Vector3(), _f = new THREE.Vector3();
let overlay = null, total = 1;

function ensureOverlay() {
  if (overlay) return overlay;
  overlay = document.createElement('div');
  overlay.id = 'gadget-flash';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:40;pointer-events:none;background:#fff;opacity:0;';
  document.body.appendChild(overlay);
  return overlay;
}

function bang(ctx, def, p) {
  const fx = ctx.weapons && ctx.weapons.fx, ph = ctx.physics;
  _a.set(p.pos.x, p.pos.y + 0.3, p.pos.z);
  if (fx) { fx.worldFlash(_a, 7); fx.muzzleLight(_a); }
  play('explosion', _a, { volume: 0.55 });
  let hit = 0;
  for (const e of ctx.match.actors) {
    if (!e.alive || e.team === p.team) continue;
    _c.set(e.position.x, e.position.y + e.height * 0.7, e.position.z);
    const d = _c.distanceTo(_a);
    if (d > def.radius) continue;
    if (def.needsLineOfSight && d > 0.8 && !ph.lineOfSight(_a, _c)) continue;
    let sec = def.stun * (1 - 0.4 * d / def.radius);
    if (e.isPlayer) {                                           // looking away halves the effect
      ctx.camera.getWorldDirection(_f);
      if (_f.dot(_c.copy(_a).sub(ctx.camera.position).normalize()) < 0) sec *= 0.45;
      ensureOverlay(); total = sec; overlay.style.opacity = '1';
    } else { e.target = null; e.wantFire = false; }
    stun(ctx, e, sec);
    hit++;
  }
  if (p.owner && p.owner.isPlayer) toast(hit ? `${hit} GEGNER BETÄUBT` : 'BLENDKNALL: KEIN TREFFER');
}

registerUse('flash', (ctx, actor, def) => {
  launch(ctx, actor, def.throwSpeed, { color: 0xf1e7a8, fuse: def.fuse, onFuse: (p) => bang(ctx, def, p) });
  return true;
});

addSystem({
  update(ctx) {
    const pl = ctx.player;
    if (!overlay || !pl) return;
    const left = (pl.stunUntil || 0) - ctx.time;
    overlay.style.opacity = left > 0 ? String(Math.min(1, left / Math.max(0.5, total) * 1.4)) : '0';
  },
  clear() { if (overlay) overlay.style.opacity = '0'; },
});
