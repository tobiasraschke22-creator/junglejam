// Koralleninsel: der Leuchtturm knickt ein und stürzt um (gleicher Ablauf wie das Silo der Frontlinie Nord, destruct/b-silo.js).
import { createStructureEvent } from './fl-structures.js';

export function create(ctx, H) {
  const ev = createStructureEvent(ctx, H, 'silo');
  return ev && { delay: 200, title: 'LEUCHTTURM STÜRZT EIN!', start: () => ev.start(), update: (dt) => ev.update(dt) };
}
