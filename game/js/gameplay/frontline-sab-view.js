// Weltmarkierung des Sprengziels (Frontlinie E4): Koffer mit Anzeige und ein Leuchtstrahl, damit man es von weitem sieht.
// Zustand per set(state, t): 'idle' amber, 'armed' rot blinkend (schneller kurz vor der Sprengung), 'defusing' grün.
import * as THREE from 'three';

const COL = { idle: 0xffb030, armed: 0xff2a1a, defusing: 0x40ff70 };

export function createSabView(scene, x, y, z, terrain, radius) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const caseMat = new THREE.MeshStandardMaterial({ color: 0x3a4034, roughness: 0.6, metalness: 0.35 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.4, 0.55), caseMat);
  body.position.y = 0.2;
  const lampMat = new THREE.MeshBasicMaterial({ color: COL.idle });
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.22), lampMat);
  lamp.position.y = 0.44;
  const beamMat = new THREE.MeshBasicMaterial({ color: COL.idle, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 22, 8, 1, true), beamMat);
  beam.position.y = 11;
  beam.frustumCulled = false;
  g.add(body, lamp, beam);
  // Match the visible boundary to the simulation, including sloping posts.
  const geometry = new THREE.RingGeometry(radius - .32, radius, 96);
  geometry.rotateX(-Math.PI / 2);
  const pts = geometry.attributes.position;
  for (let i=0;i<pts.count;i++) {
    pts.setY(i, terrain.heightAt(x+pts.getX(i),z+pts.getZ(i))-y+.16);
  }
  const boundary = new THREE.MeshBasicMaterial({color: COL.idle, side: THREE.DoubleSide});
  g.add(new THREE.Mesh(geometry,boundary));
  scene.add(g);
  return {
    set(state, t, fuse) {
      const c = COL[state] || COL.idle;
      boundary.color.setHex(c); lampMat.color.setHex(c); beamMat.color.setHex(c);
      const rate = state === 'armed' ? (fuse < 8 ? 14 : 6) : 3;
      const k = 0.5 + 0.5 * Math.sin(t * rate);
      beamMat.opacity = state === 'idle' ? 0.28 : 0.18 + 0.3 * k;
      lampMat.color.multiplyScalar(0.4 + 0.6 * k);
    },
    dispose() {
      scene.remove(g);
      g.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
    },
  };
}
