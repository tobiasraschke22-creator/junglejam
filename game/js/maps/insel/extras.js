// Koralleninsel: Lichtkegel des Leuchtturms bei Dämmerung und Nacht (ein Zeichenaufruf). Fällt der Turm, erlischt er.
import * as THREE from 'three';
import { ExtraKit } from '../../world/extras-kit.js';
import { ISLET } from './terrain.js';

const LEN = 95;

export function buildExtras(ctx, mats) {
  const k = new ExtraKit(ctx, mats), tod = ctx.settings?.timeOfDay;
  if (tod !== 'night' && tod !== 'dusk') return k.finish();
  const pos = [], col = [], idx = [];
  for (const [s, up] of [[1, 0], [1, 1], [-1, 0], [-1, 1]]) {                 // zwei Strahlen, jeder aus zwei gekreuzten Flächen
    const v = pos.length / 3, a = up ? [0, 1, 0] : [0, 0, 1];
    for (const [d, w, b] of [[1.5, 0.5, 0], [LEN, 7, 0], [1.5, 0, 1], [LEN, 0, 0], [1.5, -0.5, 0], [LEN, -7, 0]]) { pos.push(s * d, a[1] * w, a[2] * w); col.push(b, b * 0.88, b * 0.62); }
    idx.push(v, v + 1, v + 2, v + 2, v + 1, v + 3, v + 2, v + 3, v + 4, v + 4, v + 3, v + 5);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
  const beam = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: tod === 'night' ? 0.4 : 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  beam.position.set(ISLET.x - 6, k.h(ISLET.x - 6, 0) + 16.6, 0); beam.name = 'leuchtfeuer';
  let tower = null;
  k.add(beam, (dt) => {
    beam.rotation.y += dt * 0.55;
    tower ||= ctx.destruct?._core.objs.find((o) => o.p?.look === 'leuchtturm');
    if (tower && beam.visible) beam.visible = tower.parts.some((p) => p.alive && p.kind === 'core');
  });
  return k.finish();
}
