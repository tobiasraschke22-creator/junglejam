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

/**
 * Draw EVERYTHING once (loading screen still covers the canvas). renderer.compile only submits the shader links; the driver
 * finishes them (and creates the pipeline / uploads buffers) at the FIRST DRAW, so every hidden / empty / off-screen object
 * (dust sprites, rain, light cones, flags, bots, vehicles, tower parts, particle pools ...) used to stall 30-90 ms the first time
 * it was seen. Visibility, culling and empty instance counts are lifted for this one frame and restored afterwards.
 */
export function drawAll(ctx) {
  const undo = [];
  ctx.scene.traverse((o) => {
    if (o.isLight || o === ctx.scene) return;
    if (!o.visible) { o.visible = true; undo.push(() => { o.visible = false; }); }
    if (o.frustumCulled) { o.frustumCulled = false; undo.push(() => { o.frustumCulled = true; }); }
    if (o.isInstancedMesh && o.count === 0) { o.count = 1; undo.push(() => { o.count = 0; }); }
  });
  ctx.renderer.shadowMap.needsUpdate = true;     // shadows update on request only (quality.js): include the depth-material programs
  try { ctx.render.render(); } finally { for (const u of undo) u(); }
}

export function warmUp(ctx) {
  const t0 = performance.now();
  try { ctx.world?.cones?.prime?.(); } catch (e) { console.warn('[warmup] cones', e); }
  try { compileAll(ctx); } catch (e) { console.warn('[warmup] compile', e); }
  try { warmEffects(ctx); } catch (e) { console.warn('[warmup] effects', e); }
  try { drawAll(ctx); } catch (e) { console.warn('[warmup] draw', e); }
  if (new URLSearchParams(location.search).has('test')) console.log(`[warmup] ${Math.round(performance.now() - t0)} ms`);
}
