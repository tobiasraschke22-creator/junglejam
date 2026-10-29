// Rigid-body physics (cannon-es) for debris, collapsing structures and ragdolls.
// Placeholder – the destruct helper implements it. Contract:
//   createRigidWorld(ctx) -> { world, update(dt), addBody(body), remove(body), explosion(pos, radius, impulse) }
export function createRigidWorld(ctx) {
  return {
    world: null,
    update(dt) {},
    addBody(body) { return body; },
    remove(body) {},
    explosion(position, radius, impulse) {},
  };
}
