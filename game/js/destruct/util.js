// Small helpers shared by the prop builders.

/** Lowest / highest terrain height under a yaw-rotated rectangle (centre x,z; half sizes hx,hz). */
export function groundRange(physics, x, z, hx, hz, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  let min = Infinity, max = -Infinity;
  const nx = Math.max(1, Math.ceil(hx / 1.2)), nz = Math.max(1, Math.ceil(hz / 1.2));
  for (let i = -nx; i <= nx; i++) {
    for (let j = -nz; j <= nz; j++) {
      const lx = (i / nx) * hx, lz = (j / nz) * hz;
      const h = physics.heightAt(x + lx * c + lz * s, z - lx * s + lz * c);
      if (h < min) min = h;
      if (h > max) max = h;
    }
  }
  return { min, max };
}

/** Colour multiplier with small brightness / hue jitter. base = [r,g,b] multipliers. */
export function tint(rnd, base = [1, 1, 1], v = 0.14) {
  const k = 1 + (rnd() - 0.5) * 2 * v;
  return { r: base[0] * k * (1 + (rnd() - 0.5) * 0.06), g: base[1] * k, b: base[2] * k * (1 + (rnd() - 0.5) * 0.08) };
}
