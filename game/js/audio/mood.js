// Music moods per map (root frequency, scale in semitones, tempo, brightness). Matched by map id prefix.
const MOODS = [
  ['jungle-caves', { root: 65.4, scale: [0, 1, 5, 7, 8], bpm: 48, bright: 380, wave: 'sine' }],
  ['berlin', { root: 110, scale: [0, 3, 5, 7, 10], bpm: 78, bright: 900, wave: 'triangle' }],
  ['urban', { root: 73.4, scale: [0, 1, 4, 5, 7, 8, 10], bpm: 72, bright: 760, wave: 'triangle' }],
  ['gebirge', { root: 82.4, scale: [0, 2, 4, 7, 9], bpm: 58, bright: 1100, wave: 'sine' }],
  ['frontline', { root: 98, scale: [0, 2, 3, 5, 7, 9, 10], bpm: 84, bright: 820, wave: 'triangle' }],
  ['insel', { root: 98, scale: [0, 2, 4, 7, 9], bpm: 66, bright: 1300, wave: 'triangle' }],
  ['uebung', { root: 87.3, scale: [0, 3, 5, 6, 7, 10], bpm: 80, bright: 800, wave: 'triangle' }],
  ['quick', { root: 87.3, scale: [0, 3, 5, 6, 7, 10], bpm: 92, bright: 900, wave: 'triangle' }],
];
const DEFAULT = { root: 73.4, scale: [0, 3, 5, 7, 10], bpm: 66, bright: 620, wave: 'sine' };

export function moodFor(variant) {
  const id = String(variant || '');
  for (const [prefix, m] of MOODS) if (id.startsWith(prefix)) return m;
  return DEFAULT;
}

/** Combat intensity 0..1: rises on nearby fights, falls back within ~20 s of quiet. */
export function createIntensity(ctx) {
  const S = { value: 0, over: false, started: false };
  const near = (pos, r) => {
    const p = ctx.player;
    return !!(p && pos && Math.hypot(pos.x - p.position.x, pos.z - p.position.z) < r);
  };
  const add = (v) => { S.value = Math.min(1, S.value + v); };
  const ev = ctx.events;
  ev.on('matchStart', () => { S.started = true; S.over = false; });
  ev.on('matchEnd', () => { S.over = true; });
  ev.on('shot', ({ shooter, origin }) => { if (shooter && shooter.isPlayer) add(0.05); else if (near(origin, 70)) add(0.025); });
  ev.on('damage', ({ target, amount }) => { if (target && target.isPlayer && amount > 0) add(0.14); });
  ev.on('explosion', ({ position }) => { if (near(position, 60)) add(0.12); });
  ev.on('kill', ({ killer, victim }) => { if ((killer && killer.isPlayer) || (victim && victim.isPlayer)) add(0.12); });
  S.update = (dt) => { S.value = S.over ? S.value * Math.max(0, 1 - dt * 0.6) : Math.max(0, S.value - dt * 0.05); };
  return S;
}
