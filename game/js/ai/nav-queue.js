// Debounced navigation updates: navChanged events (one per destroyed piece, bursts of 10+ per second) are collected
// and merged; the grid is told about them at most twice a second, once per burst. Cells are then rebuilt
// incrementally under a time budget by NavGrid.process (nav-grid.js).
const SETTLE = 0.25, PERIOD = 0.5, JOIN = 4;

export function createNavQueue(S, nav, lowQ) {
  const dirty = [], replanRects = [];
  let firstT = -1, lastT = -1e9, replanSince = 0;

  function merge(list) {
    const out = [];
    for (const r of list) {
      let m = null;
      for (let i = 0; i < out.length; i++) {
        const o = out[i];
        if (r.minX > o.maxX + JOIN || r.maxX < o.minX - JOIN || r.minZ > o.maxZ + JOIN || r.maxZ < o.minZ - JOIN) continue;
        if (!m) { m = o; } else { // r bridges two groups: fold o into m
          m.minX = Math.min(m.minX, o.minX); m.minZ = Math.min(m.minZ, o.minZ); m.maxX = Math.max(m.maxX, o.maxX); m.maxZ = Math.max(m.maxZ, o.maxZ);
          out.splice(i--, 1);
        }
      }
      if (m) { m.minX = Math.min(m.minX, r.minX); m.minZ = Math.min(m.minZ, r.minZ); m.maxX = Math.max(m.maxX, r.maxX); m.maxZ = Math.max(m.maxZ, r.maxZ); }
      else out.push({ minX: r.minX, minZ: r.minZ, maxX: r.maxX, maxZ: r.maxZ });
    }
    return out;
  }

  return {
    get dirtyCount() { return dirty.length; },
    add(r) {
      if (!r) return;
      if (!dirty.length) firstT = S.time;
      dirty.push({ minX: r.minX, minZ: r.minZ, maxX: r.maxX, maxZ: r.maxZ });
    },
    /** Once per frame: hand collected areas to the grid (debounced), rebuild a few cells, re-plan affected paths. */
    flush(bots) {
      if (dirty.length && S.time - firstT >= SETTLE && S.time - lastT >= PERIOD) {
        lastT = S.time;
        for (const r of merge(dirty)) {
          nav.refresh(r.minX, r.minZ, r.maxX, r.maxZ);
          if (!replanRects.length) replanSince = S.time;
          replanRects.push(r);
        }
        dirty.length = 0;
      }
      nav.process(lowQ ? 1.5 : 2.5);
      if (replanRects.length && (nav.pending === 0 || S.time - replanSince > 3)) {
        for (const r of replanRects) for (const b of bots) if (b.alive && b.pathTouches(r)) b.replan = true;
        replanRects.length = 0;
      }
    },
  };
}
