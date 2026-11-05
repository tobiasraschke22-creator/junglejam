// Kill streak rewards without dying: 3 kills = full ammo, 5 kills = one extra grenade. Counter resets when the player dies.
export const STREAK = { ammoAt: 3, grenadeAt: 5, maxGrenades: 9 };

export function createStreak(ctx, ui, play) {
  const S = { count: 0, best: 0 };
  const pl = () => ctx.player;

  ctx.events.on('kill', ({ killer, victim }) => {
    const p = pl();
    if (!p) return;
    if (victim === p) { S.count = 0; return; }
    if (killer !== p || !victim || victim.team === p.team) return;
    S.count++;
    S.best = Math.max(S.best, S.count);
    if (S.count === STREAK.ammoAt) {
      ctx.weapons.refillAmmo();
      ui.toast(`${S.count}ER-SERIE: MUNITION AUFGEFÜLLT`, '#7ee07e');
      play('reload');
    } else if (S.count === STREAK.grenadeAt) {
      p.grenades = Math.min(STREAK.maxGrenades, p.grenades + 1);
      ui.toast(`${S.count}ER-SERIE: EXTRA-GRANATE`, '#ff9d2e');
      play('switch');
    }
  });
  ctx.events.on('spawn', ({ actor }) => { if (actor === pl()) S.count = 0; });
  return S;
}
