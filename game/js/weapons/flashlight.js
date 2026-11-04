// Dusk/night: weapon flashlight (one SpotLight parented to the camera, no shadows). Key L / touch LAMPE toggles.
import * as THREE from 'three';

export function createFlashlight(ctx) {
  const tod = ctx.settings?.timeOfDay;
  if (tod !== 'dusk' && tod !== 'night') return { on: false, update() {}, toggle() {} };
  const night = tod === 'night';
  const light = new THREE.SpotLight(0xfff2d8, 0, 55, 0.42, 0.55, 1.4);
  light.position.set(0.18, -0.12, 0.1);
  light.target.position.set(0.05, -0.05, -6);
  ctx.camera.add(light, light.target);
  const full = night ? 38 : 18;
  const fl = { on: true, toggle() { this.on = !this.on; } };
  let k = 0;
  fl.update = (dt, hidden) => {
    if (ctx.input?.state?.lamp) fl.toggle();
    k += ((fl.on && !hidden ? 1 : 0) - k) * Math.min(1, dt * 14);
    light.intensity = full * k;
  };
  window.addEventListener('keydown', (e) => { if (e.code === 'KeyL' && !e.repeat) { fl.toggle(); } });
  return fl;
}
