// bigtest vegetation hook: no plants (the 3 km test map measures navigation and AI; forests stream in Bauplan 19 E4).
import * as THREE from 'three';

export function buildVegetation() {
  const group = new THREE.Group();
  group.name = 'vegetation';
  return { group, blobs: [], stats: { trees: 0, palms: 0, banana: 0, fern: 0, bush: 0, tuft: 0, rock: 0, log: 0 }, tris: 0, plants: [], trees: [], palms: [], meshOf: () => null };
}
