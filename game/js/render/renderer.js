// Renderer, scene, camera, base lighting. World/atmosphere code (js/world, js/render/*) extends this.
import * as THREE from 'three';

export function createRenderer(container, quality) {
  const renderer = new THREE.WebGLRenderer({ antialias: quality.antialias, powerPreference: 'high-performance', stencil: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.pixelRatio));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = quality.shadows;
  renderer.shadowMap.type = quality.ultra ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;   // Ultra: PCF with a blur radius = soft penumbra at 4096
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9fc4b0);
  scene.fog = new THREE.FogExp2(0x9fbfa8, 0.012);

  const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.05, quality.viewDist);
  camera.rotation.order = 'YXZ';
  scene.add(camera); // so a first-person weapon can be parented to the camera

  // Base lights (world/atmosphere may replace or tune these)
  const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x2f3d1c, 1.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
  sun.position.set(60, 90, 30);
  sun.castShadow = quality.shadows;
  sun.shadow.mapSize.set(quality.shadowMapSize, quality.shadowMapSize);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 260;
  const S = quality.ultra ? quality.shadowHalf : quality.key === 'high' ? 38 : 45; // half-size of the shadow box (m): tighter = sharper + cheaper
  sun.shadow.camera.left = -S; sun.shadow.camera.right = S;
  sun.shadow.camera.top = S; sun.shadow.camera.bottom = -S;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(sun);
  scene.add(sun.target);

  const api = {
    renderer, scene, camera, sun, hemi, shadowHalf: S,
    composer: null,            // optional EffectComposer set by render/postfx.js
    /** Keep the shadow frustum centred on the player. */
    followShadow(pos) {
      const off = api.sunOffset || (api.sunOffset = sun.position.clone().sub(sun.target.position));
      // snap to texel grid to reduce shimmering
      const texel = (S * 2) / quality.shadowMapSize;
      const x = Math.round(pos.x / texel) * texel, z = Math.round(pos.z / texel) * texel;
      sun.target.position.set(x, 0, z);
      sun.position.set(x + off.x, off.y, z + off.z);
    },
    resize() {
      const w = window.innerWidth, h = window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      api.composer?.setSize(w, h);
    },
    render() {
      api.prepareForest?.();
      if (api.composer) api.composer.render();
      else renderer.render(scene, camera);
    },
  };
  window.addEventListener('resize', api.resize);
  return api;
}
