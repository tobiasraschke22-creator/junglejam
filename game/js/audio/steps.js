// Schritte je nach Untergrund: Erde, Stein, Holz, Metall, Wasser. Ein kurzer Strahl nach unten je hörbarem Schritt.
import * as THREE from 'three';
import { materialOf } from '../weapons/ballistics.js';
import { MAP_VARIANT } from '../maps/active.js';

const DOWN = new THREE.Vector3(0, -1, 0), _o = new THREE.Vector3(), OPTS = { terrain: false, actors: false };
const KIND = { stone: 'footstep_stone', concrete: 'footstep_stone', brick: 'footstep_stone', wood: 'footstep_wood', bamboo: 'footstep_wood', metal: 'footstep_metal' };

export function stepSound(ctx, actor, water) {
  if (water) return 'footstep_water';
  const p = actor.position;
  if (!actor.isPlayer && ctx.camera.position.distanceToSquared(p) > 900) return 'footstep';     // zu weit weg, um es zu hören
  const h = ctx.physics.raycast(_o.set(p.x, p.y + 0.3, p.z), DOWN, 0.6, OPTS);
  if (h) return KIND[materialOf(h.collider)] || 'footstep';
  return /^(berlin|urban)/.test(MAP_VARIANT) ? 'footstep_stone' : 'footstep';
}
