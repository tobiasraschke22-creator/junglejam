// Fixed map order, independent of graphics quality, day and random decoration.
export function buildPanels(S) {
  const {ctx} = S;
  const panels = (ctx.wallPanels || []).map(p => {
    const obj = S.obj('masonry', p, p.y);
    const parts = [];
    const rows = 6, cols = 4;
    for (let i=0; i<rows; i++) for (let j=0; j<cols; j++) {
      const h = p.h / rows, w = p.w / cols;
      parts.push(S.part(obj, {
        pool:'stone', mat:'stone', at:[0,(i+.5)*h,(j-(cols-1)/2)*w],
        size:[p.d,h,w], hp:210, frag:(i+j)%2, fragSize:[.14,.18,.26],
        tint:{r:1.13,g:.77+.035*((i+j)%3),b:.6}
      }));
    }
    const cell = S.cell(obj, parts, {handler:{
      damage(amount, point, dir, attacker) {
        if (ctx.net?.role === 'guest' || cell.dead || !(amount > 0)) return;
        const hp = Math.max(0, parts[0].hp - amount);
        for (const part of parts) {
          part.hp = hp;
          if (hp) S.shade(part);
          else S.destroyPart(part, {dir, attacker, power:4});
        }
        if (!hp) ctx.events.emit('wallBreached', {});
      }
    }});
    if(p.building){
      cell.data.structure=p.building;
      p.building.panels.push(cell);
    }
    return cell;
  });
  return {
    snapshot: () => panels.length ? panels.flatMap((c,i) => c.dead ? [i] : []) : undefined,
    apply(ids) {
      if (!Array.isArray(ids)) return;
      for (const id of ids) {
        const c = Number.isInteger(id) && panels[id];
        if (c && !c.dead) for (const part of c.parts) S.destroyPart(part, {power:4});
      }
    }
  };
}
