// Post-processing for Hoch and Ultra: MSAA render target -> (Ultra: ambient occlusion) -> bloom -> tone mapping/output with colour grade.
//   Hoch:  2x MSAA, subtle bloom at quarter resolution.
//   Ultra: 4x MSAA, depth texture + AOPass (render/ssao.js, 2 full-screen draws), fuller bloom at half resolution.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { getGrade, patchOutputPass } from './grade.js';
import { AOPass } from './ssao.js';

export function createPostFx(ctx) {
  const { renderer, scene, camera } = ctx;
  const q = ctx.quality, ultra = !!q.ultra && q.ao !== false;
  const size = renderer.getSize(new THREE.Vector2());
  const pr = renderer.getPixelRatio();
  const rt = new THREE.WebGLRenderTarget(size.x * pr, size.y * pr, {
    type: THREE.HalfFloatType,
    samples: q.antialias ? (q.msaa || 2) : 0, // 2x MSAA is plenty with the alpha-to-coverage foliage; Ultra uses 4x
  });
  if (ultra) rt.depthTexture = new THREE.DepthTexture(size.x * pr, size.y * pr, THREE.UnsignedIntType);   // read by the AO pass
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(pr);
  composer.setSize(size.x, size.y);
  const scenePass = new RenderPass(scene, camera);
  // renderer.info is reset by every render() call, so after the post passes it only describes the last full-screen quad
  // (calls 1 / tris 1). Keep the numbers of the scene pass itself for the performance report (ui/perfmon.js, tools).
  const stats = ctx.render.sceneStats = { calls: 0, triangles: 0 };
  const passRender = scenePass.render.bind(scenePass);
  scenePass.render = (...a) => { passRender(...a); const r = renderer.info.render; stats.calls = r.calls; stats.triangles = r.triangles; };
  composer.addPass(scenePass);
  ctx.render.ao = null;
  if (ultra) {
    const ao = new AOPass(camera, new THREE.Vector2(size.x * pr, size.y * pr));
    composer.addPass(ao);
    ctx.render.ao = ao;   // the governor switches it off first (quality.js)
  }
  const bloom = ultra
    ? new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.22, 0.8, 0.88)
    : new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.16, 0.7, 0.92);
  if (!ultra) {
    const bsz = bloom.setSize.bind(bloom); // Hoch: bloom at quarter resolution (UnrealBloomPass already halves its input)
    bloom.setSize = (w, h) => bsz(w / 2, h / 2);
  }
  bloom.setSize(size.x * pr, size.y * pr);
  // same safety net in front of the bloom: one bad pixel would otherwise be smeared over the whole screen by the blur
  const hp = bloom.materialHighPassFilter;
  hp.fragmentShader = hp.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );', 'vec4 texel = texture2D( tDiffuse, vUv );\n\t\t\ttexel.rgb = min( max( texel.rgb, vec3( 0.0 ) ), vec3( 64.0 ) );');
  hp.needsUpdate = true;
  composer.addPass(bloom);
  const out = new OutputPass();
  patchOutputPass(out, ctx.render?.grade || getGrade('jungle', 'day')); // colour grade folded into the existing output pass
  composer.addPass(out);

  // keep in sync with the adaptive resolution (renderer.setPixelRatio is changed at runtime)
  const origRender = composer.render.bind(composer);
  let lastPR = pr;
  composer.render = (dt) => {
    const cur = renderer.getPixelRatio();
    if (cur !== lastPR) { lastPR = cur; composer.setPixelRatio(cur); }
    origRender(dt);
  };
  return composer;
}
