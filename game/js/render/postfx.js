// Post-processing for the "high" preset: MSAA render target -> subtle bloom -> tone mapping/output.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { getGrade, patchOutputPass } from './grade.js';

export function createPostFx(ctx) {
  const { renderer, scene, camera } = ctx;
  const size = renderer.getSize(new THREE.Vector2());
  const pr = renderer.getPixelRatio();
  const rt = new THREE.WebGLRenderTarget(size.x * pr, size.y * pr, {
    type: THREE.HalfFloatType,
    samples: ctx.quality.antialias ? 2 : 0, // 2x MSAA: half the bandwidth of 4x, plenty with the alpha-to-coverage foliage
  });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(pr);
  composer.setSize(size.x, size.y);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.16, 0.7, 0.92);
  const bsz = bloom.setSize.bind(bloom); // bloom at quarter resolution (UnrealBloomPass already halves its input)
  bloom.setSize = (w, h) => bsz(w / 2, h / 2);
  bloom.setSize(size.x * pr, size.y * pr);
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
