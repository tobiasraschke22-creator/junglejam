// Koralleninsel: der Leuchtturm knickt ein und stürzt um (gleicher Ablauf wie das Silo der Frontlinie Nord, destruct/b-silo.js).
import { objsOfType } from './common.js';
import { createStructureEvent } from './fl-structures.js';

export function create(ctx, H) {
  const ev = createStructureEvent(ctx, H, 'silo');
  if (!ev) return null;
  const stands = () => objsOfType(ctx, 'silo').some((o) => o.parts.some((p) => p.alive && p.kind === 'core'));
  let gone = false;
  return {
    delay: 200, title: 'LEUCHTTURM STÜRZT EIN!',
    start() { if (stands()) ev.start(); else { gone = true; this.title = null; } },      // schon zerschossen: kein zweiter Einsturz
    update: (dt) => gone || ev.update(dt),
  };
}
