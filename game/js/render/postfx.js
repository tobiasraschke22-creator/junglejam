// Post-processing for the "high" preset: MSAA render target -> subtle bloom -> tone mapping/output.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export function createPostFx(ctx) {
  const { renderer, scene, camera } = ctx;
  const size = renderer.getSize(new THREE.Vector2());
  const pr = renderer.getPixelRatio();
  const rt = new THREE.WebGLRenderTarget(size.x * pr, size.y * pr, {
    type: THREE.HalfFloatType,
    samples: ctx.quality.antialias ? 4 : 0,
  });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(pr);
  composer.setSize(size.x, size.y);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.16, 0.7, 0.92);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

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
