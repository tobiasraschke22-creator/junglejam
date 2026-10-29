// Weapon system (placeholder – full version in step 4).
export function createWeapons(ctx) {
  return {
    update(dt) {},
    /** Fire one bullet for any actor. Returns the physics hit or null. */
    fireBullet(shooter, origin, dir, weaponId, muzzle) { return null; },
    throwGrenade(shooter, origin, velocity) {},
    explode(position, radius, damage, owner) {},
    hudInfo() { return { name: '', ammo: 0, reserve: 0, reloading: false, grenades: ctx.player.grenades, scoped: false }; },
  };
}
