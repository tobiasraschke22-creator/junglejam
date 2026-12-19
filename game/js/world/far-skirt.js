// Skirts for the 3-km maps (FEATURES.farView): a chunk of m x m vertices gets a lowered twin of every border vertex (index m*m + k, k = ring
// position) and a vertical strip between the border and the twins. Where a fine chunk meets the coarse far mesh (world/far-terrain.js) the two
// edges differ by a few metres; the strip hides the slit so no horizon colour shines through. Ring order: bottom (+x), right (+z), top (-x),
// left (-z) = the winding that faces outward.

/** Source vertex of every skirt twin, in ring order (4 * (m - 1) entries). */
export function skirtRing(m) {
  const r = [];
  for (let i = 0; i < m - 1; i++) r.push(i);                          // bottom edge, j = 0
  for (let j = 0; j < m - 1; j++) r.push(j * m + (m - 1));            // right edge, i = m - 1
  for (let i = m - 1; i > 0; i--) r.push((m - 1) * m + i);            // top edge, j = m - 1
  for (let j = m - 1; j > 0; j--) r.push(j * m);                      // left edge, i = 0
  return r;
}

/** Push the two triangles of the strip between border vertices a -> b (in walking direction) and their twins ta, tb. */
export function pushStrip(out, a, b, ta, tb) { out.push(a, b, tb, a, tb, ta); }

/** indices + the skirt strips of the whole ring (all LOD levels keep the fine border ring, so one skirt fits every level). */
export function withSkirt(m, indices) {
  const ring = skirtRing(m), n = ring.length, out = Array.from(indices), base = m * m;
  for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; pushStrip(out, ring[k], ring[k2], base + k, base + k2); }
  return out;
}
