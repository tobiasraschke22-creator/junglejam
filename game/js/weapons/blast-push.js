// Explosion pressure: pushes already airborne particles (dust, smoke, leaves) away from the blast centre.
// Works on the flat Float32Arrays of a particle pool (stride 3), one cheap loop over the pool, no allocation.
// life (optional): skip dead entries (life <= 0). Returns the number of particles pushed.
export function blastPush(pos, vel, n, life, cx, cy, cz, radius, power) {
  const reach = radius * 3, r2 = reach * reach;
  let pushed = 0;
  for (let i = 0; i < n; i++) {
    if (life && life[i] <= 0) continue;
    const k = i * 3, dx = pos[k] - cx, dy = pos[k + 1] - cy, dz = pos[k + 2] - cz;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > r2) continue;
    const d = Math.sqrt(d2) || 0.01, f = power * (1 - d / reach) * (1 - d / reach);   // quadratic falloff
    vel[k] += (dx / d) * f; vel[k + 1] += (dy / d) * f * 0.6 + f * 0.25; vel[k + 2] += (dz / d) * f;
    pushed++;
  }
  return pushed;
}
