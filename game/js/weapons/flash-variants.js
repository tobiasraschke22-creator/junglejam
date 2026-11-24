// Muzzle-flash star variants (Mittel und höher): different spike counts / lengths and a white-hot core with an orange fringe,
// so no two shots look identical. Procedural canvas textures, built once.
import * as THREE from 'three';

function star(spikes, seed) {
  const S = 128, cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  g.translate(S / 2, S / 2);
  const rad = g.createRadialGradient(0, 0, 0, 0, 0, 62);
  rad.addColorStop(0, 'rgba(255,255,250,1)');
  rad.addColorStop(0.12, 'rgba(255,238,170,0.98)');
  rad.addColorStop(0.35, 'rgba(255,170,70,0.5)');
  rad.addColorStop(0.7, 'rgba(255,110,30,0.14)');
  rad.addColorStop(1, 'rgba(255,90,20,0)');
  g.fillStyle = rad;
  g.fillRect(-S / 2, -S / 2, S, S);
  g.globalCompositeOperation = 'lighter';
  const off = rnd() * 6.28;
  for (let i = 0; i < spikes; i++) {
    g.save();
    g.rotate(off + (i / spikes) * 6.283 + (rnd() - 0.5) * 0.35);
    const len = 30 + rnd() * 32, w = 2.5 + rnd() * 3.5;
    const grd = g.createLinearGradient(0, 0, len, 0);
    grd.addColorStop(0, 'rgba(255,240,190,0.95)');
    grd.addColorStop(0.5, 'rgba(255,170,70,0.5)');
    grd.addColorStop(1, 'rgba(255,100,25,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(0, -w); g.quadraticCurveTo(len * 0.55, -w * 0.4, len, 0); g.quadraticCurveTo(len * 0.55, w * 0.4, 0, w); g.closePath();
    g.fill();
    g.restore();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let cache = null;
/** Three star textures (5 / 8 / 11 spikes). */
export function flashVariants() {
  if (!cache) cache = [star(5, 11), star(8, 23), star(11, 37)];
  return cache;
}
