// Base class for every combatant (player and bots).
import * as THREE from 'three';
import { PLAYER, GRENADE } from '../config.js';
import { actorHeadCenter } from './physics.js';

let nextId = 1;

export class Actor {
  constructor({ name, team, isPlayer = false }) {
    this.id = nextId++;
    this.name = name;
    this.team = team;               // 'A' | 'B'
    this.isPlayer = isPlayer;
    this.position = new THREE.Vector3();   // feet
    this.velocity = new THREE.Vector3();
    this.yaw = 0;                   // 0 looks toward -z
    this.pitch = 0;                 // + looks up
    this.radius = PLAYER.radius;
    this.height = PLAYER.height;    // current (changes when crouching)
    this.crouching = false;
    this.onGround = false;
    this.inWater = false;
    this.health = PLAYER.maxHealth;
    this.maxHealth = PLAYER.maxHealth;
    this.alive = false;
    this.kills = 0;
    this.deaths = 0;
    this.respawnTimer = 0;
    this.protectTimer = 0;
    this.lastDamageTime = -99;
    this.lastAttacker = null;
    this.grenades = GRENADE.count;
    this.weapon = null;             // weapon id currently held, e.g. 'rifle' (set by weapons system)
    this.leanOffset = { x: 0, z: 0 };   // realism: sideways head offset while leaning (metres)
    this.mesh = null;               // THREE.Object3D for bots (null for the player)
  }

  eyePosition(out = new THREE.Vector3()) {
    return out.set(this.position.x + this.leanOffset.x, this.position.y + this.height - PLAYER.eyeOffset, this.position.z + this.leanOffset.z);
  }

  /** Liegt (nur aus der Höhe abgeleitet: gilt so auch für Mitspieler im Netz). */
  get lying() { return this.height < 0.85; }

  headCenter(out = new THREE.Vector3()) { return actorHeadCenter(this, out); }

  /** Look direction including pitch. */
  forward(out = new THREE.Vector3()) {
    const cp = Math.cos(this.pitch);
    return out.set(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp);
  }

  /** Horizontal forward / right unit vectors. */
  flatForward(out = new THREE.Vector3()) { return out.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); }
  flatRight(out = new THREE.Vector3()) { return out.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); }

  /** Called by match on (re)spawn. Subclasses extend. */
  spawn(x, y, z, yaw) {
    this.position.set(x, y, z);
    this.velocity.set(0, 0, 0);
    this.yaw = yaw;
    this.pitch = 0;
    this.health = this.maxHealth;
    this.alive = true;
    this.crouching = false;
    this.height = PLAYER.height;
    this.grenades = GRENADE.count;
    this.lastAttacker = null;
    this.leanOffset.x = 0; this.leanOffset.z = 0;
  }

  /** Called by match when health reaches 0. Subclasses extend (ragdoll, camera...). */
  die() { this.alive = false; }
}
