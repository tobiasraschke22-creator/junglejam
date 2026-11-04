// Split a big class over several files: copy the methods of `src` (a class) onto `target.prototype`,
// non-enumerable like normal class methods. Used by core/physics.js and vehicles/jeep.js, tank.js.
export function mixin(target, src) {
  const d = Object.getOwnPropertyDescriptors(src.prototype);
  delete d.constructor;
  Object.defineProperties(target.prototype, d);
}
