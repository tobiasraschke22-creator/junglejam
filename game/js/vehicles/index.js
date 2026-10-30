// Drivable vehicles (placeholder – built by a helper). Contract:
//   createVehicles(ctx) -> { list, update(dt), nearest(actor, maxDist), hudInfo() }
// While the player drives, ctx.player.vehicle is set; player.update() then returns early and this
// module moves the player with the vehicle and sets the camera.
export function createVehicles(ctx) {
  return {
    list: [],
    update(dt) {},
    nearest(actor, maxDist) { return null; },
    hudInfo() { return null; },
  };
}
