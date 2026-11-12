// Entfernter Mitspieler: ein Akteur (damit Treffer, Teams und Bots ihn kennen) mit Bot-Koerper, aber ohne KI.
// Die Pose kommt aus dem Netz (PoseBuffer). Gezeichnet ueber einen eigenen Instanz-Renderer (ai/instancing.js), nicht ueber ai.bots.
import { Actor } from '../../core/actor.js';
import { TEAMS } from '../../config.js';
import { BotBody } from '../../ai/body.js';
import { PoseBuffer } from './interp.js';

const _s = {};

export class RemoteAvatar extends Actor {
  constructor(ctx, { netId, name, team, material }) {
    super({ name, team, isPlayer: false });
    this.ctx = ctx;
    this.netId = netId;
    this.isRemote = true;
    this.body = new BotBody(team, material, name, TEAMS[team].css);
    this.mesh = this.body.root;
    if (this.body.tag) ctx.scene.add(this.body.tag);
    this.mesh.visible = false;
    this.buf = new PoseBuffer();
    this.spawnMs = -1e9;          // Zeitpunkt des letzten Respawns (performance.now)
    this.lastPose = null;         // zuletzt empfangene Rohpose (Host verteilt sie weiter); bei Tod/Respawn null
    this.wantAlive = false;       // Host sagt "lebt", aber es gibt noch keine Pose
    this.sprinting = false; this.aimRaised = 0.3; this.reloadFrac = 0;
    this.rpgT = 0; this.reviveT = 0; this.hasLook = false; this.lookX = 0; this.lookZ = 0;
    this.weapon = 'rifle';
    this.alive = false;
  }

  /** Pose empfangen (nur lebende Spieler senden sinnvolle Posen). */
  pushPose(now, pose) {
    this.buf.push(now, pose);
    if (this.wantAlive && !this.alive) this.revealAt(pose);
  }

  revealAt(pose) {
    this.wantAlive = false;
    this.alive = true;
    this.position.set(pose.x, pose.y, pose.z);
    this.mesh.visible = true;
  }

  spawn(x, y, z, yaw) {
    super.spawn(x, y, z, yaw);
    this.wantAlive = false;
    this.lastPose = null;
    this.spawnMs = performance.now();
    this.buf.clear();
    this.body.reset();
    this.mesh.visible = true;
    this.body.setWeapon(this.weapon);
  }

  die(info) {
    super.die(info);
    this.lastPose = null;
    const d = info && info.dir;
    this.body.die(d ? d.x : 0, d ? d.z : 0, this.yaw);
    this.velocity.set(0, 0, 0);
  }

  /** Pro Bild: Pose abspielen und den Koerper animieren. */
  update(dt, now, camPos) {
    if (this.alive && this.buf.ready) {
      const s = this.buf.sample(now, _s);
      this.position.set(s.x, s.y, s.z);
      this.yaw = s.yaw; this.pitch = s.pitch;
      this.velocity.set(s.vx, s.vy, s.vz);
      this.height = s.h;
      this.crouching = s.crouch;
      this.sprinting = s.sprint;
      this.onGround = s.ground;
      this.aimRaised = s.aim ? 1 : 0.3;
      this.reloadFrac = s.reload ? 0.5 : 0;
      if (s.weapon !== this.weapon) { this.weapon = s.weapon; this.body.setWeapon(s.weapon); }
    }
    if (this.mesh.visible || this.alive) this.body.update(dt, this, camPos);
  }

  dispose() {
    this.alive = false;
    this.mesh.visible = false;
    if (this.body.tag) { this.ctx.scene.remove(this.body.tag); this.body.tag.material?.map?.dispose?.(); this.body.tag.material?.dispose?.(); }
  }
}

