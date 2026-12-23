// Offenes Meer (Kartenhaken FEATURES.sea = { deep, shallow, shore(x, z) }): eine grobe Wasserfläche bis zum Horizont, ein Zeichenaufruf.
// Die Wassertiefe steckt in einer Textur (world/water.js, SEA): so bleibt der Uferschaum fein, obwohl das Gitter grob ist.
import * as THREE from 'three';
import { MAP } from '../config.js';

const CELL = 12, FAR = 700;

/** Quadrate, die ganz an Land liegen, fallen weg; rundherum vier große Flächen bis FAR. */
export function seaGeometry(ctx, half) {
  const pos = [], idx = [], y = MAP.waterLevel;
  const quad = (x0, z0, x1, z1) => { const v = pos.length / 3; pos.push(x0, y, z0, x1, y, z0, x0, y, z1, x1, y, z1); idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); };
  const wet = (x0, z0) => { for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) if (ctx.physics.heightAt(x0 + i * CELL / 6, z0 + j * CELL / 6) < y + 0.05) return true; return false; };
  for (let z = -half; z < half; z += CELL) for (let x = -half; x < half; x += CELL) if (wet(x, z)) quad(x, z, x + CELL, z + CELL);
  quad(-FAR, -FAR, FAR, -half); quad(-FAR, half, FAR, FAR); quad(-FAR, -half, -half, half); quad(half, -half, FAR, half);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('aDepth', new THREE.BufferAttribute(new Float32Array(pos.length / 3), 1));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  return geo;
}

/** Gemalte Tiefe je Meter: am Ufer die echte, draußen wird das Wasser dunkler, obwohl das begehbare Riff flach bleibt. */
export function seaDepthMap(ctx, sea) {
  const n = 512, half = MAP.size / 2, data = new Uint16Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + 0.5) / n * MAP.size - half, z = (j + 0.5) / n * MAP.size - half, d = MAP.waterLevel - ctx.physics.heightAt(x, z), out = Math.max(0, -sea.shore(x, z) - 22);
    data[j * n + i] = THREE.DataUtils.toHalfFloat(d > 1.2 ? d + Math.min(3, out * 0.05) * Math.min(1, (d - 1.2) * 8) : d);
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RedFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
