// Match-start warm-up: compile every material program and upload every texture once, and run the first-use paths of the
// effect pools (explosion, smoke, fire, dust, impact decals) far below the map, so the first explosion / first shot of a
// kind does not stall for 30-70 ms (shader compile + first buffer upload). Called once from main.js while loading.
import * as THREE from 'three';

const TEX_KEYS = ['map', 'alphaMap', 'emissiveMap', 'roughnessMap', 'metalnessMap', 'normalMap', 'bumpMap', 'aoMap'];
const IMPACTS = ['dirt', 'sand', 'wood', 'stone', 'metal', 'flesh', 'leaf', 'water'];

function textures(material, out) {
  for (const k of TEX_KEYS) if (material[k]?.isTexture) out.add(material[k]);
  if (material.uniforms) for (const k in material.uniforms) { const v = material.uniforms[k]?.value; if (v?.isTexture) out.add(v); }
}

/** Compile all programs the scene can ever use (also those of hidden / empty objects) for the right render target. */
export function compileAll(ctx) {
  const { renderer, scene, camera } = ctx;
  const prev = renderer.getRenderTarget();
  try {
    // with post-processing the scene is drawn into the composer buffer: same colour space / tone-mapping variant
    renderer.setRenderTarget(ctx.render.composer?.readBuffer ?? null);
    renderer.compile(scene, camera);
  } finally { renderer.setRenderTarget(prev); }
  const tex = new Set();
  scene.traverse((o) => {
    if (!o.material) return;
    if (Array.isArray(o.material)) o.material.forEach((m) => textures(m, tex)); else textures(o.material, tex);
  });
  for (const t of tex) renderer.initTexture(t);
}

/** Run the first-use effect paths once, below the ground (never visible; pooled particles expire on their own). */
export function warmEffects(ctx) {
  const fx = ctx.weapons?.fx;
  if (!fx) return;
  const P = new THREE.Vector3(0, -400, 0), N = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3(1, 0, 0);
  fx.explosion(P, 1.5, false);
  fx.explosion(P, 1.5, true);
  for (const m of IMPACTS) fx.impact(m, P, N);
  fx.smoke(P); fx.flame(P); fx.dust(P, 1, 1); fx.puff(P, D);
  fx.tracer(P, P.clone().add(D), 200, 0.02);
  fx.worldFlash(P, 1);
}

export function warmUp(ctx) {
  const t0 = performance.now();
  try { compileAll(ctx); } catch (e) { console.warn('[warmup] compile', e); }
  try { warmEffects(ctx); } catch (e) { console.warn('[warmup] effects', e); }
  if (new URLSearchParams(location.search).has('test')) console.log(`[warmup] ${Math.round(performance.now() - t0)} ms`);
}
