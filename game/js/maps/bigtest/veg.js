// bigtest vegetation hook: the streamed forest (world/veg-stream.js). world/index.js calls veg.update(dt) every frame.
import { createVegStream } from '../../world/veg-stream.js';
import { FOREST } from './forest.js';

export function buildVegetation(ctx) {
  const stream = createVegStream(ctx, FOREST);
  return { group: stream.group, blobs: [], stats: { trees: 0, palms: 0, banana: 0, fern: 0, bush: 0, tuft: 0, rock: 0, log: 0 }, tris: 0, plants: [], trees: [], palms: [], meshOf: () => null, stream, update: stream.update };
}
