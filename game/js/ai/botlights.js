// Dusk/night: one additive glow dot per bot at the gun muzzle (visual only, 1 draw call, no real lights).
import * as THREE from 'three';

export function createBotLights(ctx, bots) {
  const tod = ctx.settings?.timeOfDay;
  if (tod !== 'dusk' && tod !== 'night') return { update() {} };
  const MAX = 64, pos = new Float32Array(MAX * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setDrawRange(0, 0);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 400 } },
    vertexShader: `uniform float uScale; varying float vA; void main(){ vec4 mv = viewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv; float d = max(1.0,-mv.z); vA = clamp(1.6 - d/90.0, 0.0, 1.0); gl_PointSize = clamp(uScale*0.05/d, 2.0, 14.0); }`,
    fragmentShader: `varying float vA; void main(){ float r = length(gl_PointCoord-0.5); float a = smoothstep(0.5,0.0,r)*vA; if(a<0.02) discard; gl_FragColor = vec4(vec3(1.0,0.93,0.75)*1.4, a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false; pts.renderOrder = 8; pts.name = 'botlights';
  ctx.scene.add(pts);
  const v = new THREE.Vector3();
  return {
    update() {
      let n = 0;
      for (let i = 0; i < bots.length && n < MAX; i++) {
        const b = bots[i];
        if (!b.alive || !b.body || !b.body.root.visible) continue;
        b.body.muzzleWorld(v);
        pos[n * 3] = v.x; pos[n * 3 + 1] = v.y; pos[n * 3 + 2] = v.z; n++;
      }
      g.setDrawRange(0, n);
      g.attributes.position.needsUpdate = true;
      mat.uniforms.uScale.value = ctx.renderer.domElement.height;
    },
  };
}
