// RTS-Draufsicht: in einen eigenen Bot springen. Der Spieler übernimmt Körper (Ort, Blick), Leben und Waffe mit Magazin des Bots;
// der Bot übernimmt dafür den bisherigen Körper des Spielers (Ort, Leben) und läuft dort mit KI weiter. Ist der Spieler gefallen,
// kehrt er stattdessen im Körper des Bots zurück ins Spiel und der Bot kehrt an der Basis wieder. Die Zahl der Akteure bleibt gleich.
import * as THREE from 'three';
import { PLAYER, WEAPONS } from '../../config.js';

const _old = new THREE.Vector3();

/** Bot nach dem Platztausch neu planen lassen (Wege, Ziele, Gefecht, Befehle verwerfen). */
function resetBot(S, bot) {
  bot.velocity.set(0, 0, 0);
  bot.path = null; bot.pathReq = null; bot.hasGoal = false; bot.goalActive = false; bot.pathFail = false; bot.needPlan = true;
  bot.target = null; bot.huntUntil = 0; bot.holdT = 0.4; bot.alertT = -99; bot.cs = 0; bot.retreatUntil = 0; bot.stuckT = 0; bot.stuckCount = 0;
  bot.rtsOrder = null; bot.orderDone = null; bot.post = null; bot.wantFire = false; bot.reloadT = 0; bot.burstLeft = 0; bot.throwT = -1;
  bot.height = PLAYER.height; bot.crouching = false; bot.protectTimer = 1.5;
}

export function createTakeover(ctx) {
  const pl = () => ctx.player;
  const S = () => ctx.ai.S;

  const api = {
    /** null = möglich, sonst der Grund (deutsch). */
    why(bot) {
      const p = pl();
      if (!p || !bot) return 'KEIN BOT GEWÄHLT';
      if (ctx.match.over || (ctx.net && ctx.net.active)) return 'JETZT NICHT MÖGLICH';
      if (!bot.alive || bot.team !== p.team) return 'BOT NICHT VERFÜGBAR';
      if (bot.vehicle) return 'BOT SITZT IM FAHRZEUG';
      if (p.vehicle && p.alive) return 'ERST AUS DEM FAHRZEUG STEIGEN';
      return null;
    },
    /** Sprung in den Bot. Gibt true zurück, wenn der Spieler jetzt im Körper des Bots steht. */
    run(bot) {
      if (api.why(bot)) return false;
      const p = pl(), alive = p.alive, bp = bot.position;
      const hp = Math.max(1, bot.health), yaw = bot.yaw, weapon = bot.weapon, mag = bot.mags ? bot.mags[weapon] : 0;
      const x = bp.x, y = bp.y, z = bp.z;
      if (alive) {                                   // Bot übernimmt den alten Körper des Spielers
        _old.copy(p.position);
        bot.position.copy(_old); bot.yaw = p.yaw; bot.pitch = 0; bot.health = Math.max(1, Math.min(bot.maxHealth, p.health));
        resetBot(S(), bot);
        bot.body.root.position.copy(bot.position);
        p.chute?.close();
      } else {                                       // gefallen: Bot kehrt an der Basis wieder, der Spieler kommt zurück
        ctx.match.respawn(bot);
        p.respawnTimer = 0;
        p.spawn(x, y, z, yaw);
        ctx.events.emit('spawn', { actor: p });
      }
      p.position.set(x, y, z); p.velocity.set(0, 0, 0); p.yaw = yaw; p.pitch = 0;
      p.health = hp; p.alive = true; p.crouching = false; p.proneOn = false; p.height = PLAYER.height; p.onGround = true;
      p.leanOffset.x = 0; p.leanOffset.z = 0; p.lean = 0; p.leanRoll = 0; p.protectTimer = Math.max(p.protectTimer || 0, 1.5);
      const W = ctx.weapons;                         // Waffe + Magazin des Bots (nur wenn die Ego-Ansicht das Modell kennt)
      if (W && W.debug && WEAPONS[weapon] && W.debug.vm.models[weapon]) {
        W.debug.setWeapon(weapon);
        if (W.ammo[weapon]) W.ammo[weapon].mag = Math.max(0, mag | 0);
      }
      ctx.events.emit('rtsTakeover', { player: p, bot });
      return true;
    },
  };
  return api;
}
