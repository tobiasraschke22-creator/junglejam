// Full-screen sniper scope overlay (own DOM element, pointer-events none).
const CSS = `
#scope{position:fixed;inset:0;z-index:8;pointer-events:none;opacity:0;display:none;
  --r:calc(min(50vw,50vh)*0.94);
  background:radial-gradient(circle at 50% 50%,rgba(0,0,0,0) 0,rgba(0,0,0,0) calc(var(--r)*0.8),rgba(0,0,0,0.35) calc(var(--r)*0.93),rgba(0,0,0,0.96) calc(var(--r)*0.985),#000 calc(var(--r)*1.0));}
#scope .ln{position:absolute;left:50%;top:50%;background:#050505;}
#scope .h{width:calc(var(--r)*1.96);height:1.5px;transform:translate(-50%,-50%);
  -webkit-mask-image:linear-gradient(90deg,#000 0,#000 47%,transparent 47.2%,transparent 52.8%,#000 53%,#000 100%);mask-image:linear-gradient(90deg,#000 0,#000 47%,transparent 47.2%,transparent 52.8%,#000 53%,#000 100%);}
#scope .v{height:calc(var(--r)*1.96);width:1.5px;transform:translate(-50%,-50%);
  -webkit-mask-image:linear-gradient(180deg,#000 0,#000 47%,transparent 47.2%,transparent 52.8%,#000 53%,#000 100%);mask-image:linear-gradient(180deg,#000 0,#000 47%,transparent 47.2%,transparent 52.8%,#000 53%,#000 100%);}
#scope .ob{width:calc(var(--r)*1.96);height:7px;transform:translate(-50%,-50%);
  -webkit-mask-image:linear-gradient(90deg,#000 0,#000 30%,transparent 30.2%,transparent 69.8%,#000 70%,#000 100%);mask-image:linear-gradient(90deg,#000 0,#000 30%,transparent 30.2%,transparent 69.8%,#000 70%,#000 100%);
  background:linear-gradient(180deg,transparent 40%,#050505 40%,#050505 60%,transparent 60%);}
#scope .dot{position:absolute;left:50%;top:50%;width:3px;height:3px;margin:-1.5px 0 0 -1.5px;border-radius:50%;background:rgba(255,40,30,0.9);box-shadow:0 0 4px rgba(255,40,30,0.8);}
#scope .tick{position:absolute;left:50%;top:50%;width:2px;height:6px;background:#050505;}
`;

export function createScope() {
  let el = null;
  try {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    el = document.createElement('div');
    el.id = 'scope';
    el.innerHTML = '<div class="ln h"></div><div class="ln v"></div><div class="ln ob"></div><div class="dot"></div>';
    // mil-dot ticks along the vertical and horizontal line
    for (let i = 1; i <= 4; i++) {
      for (const s of [-1, 1]) {
        const a = document.createElement('div');
        a.className = 'tick';
        a.style.transform = `translate(-1px, calc(${s * i} * min(5vw,5vh) - 3px))`;
        a.style.width = '10px'; a.style.height = '2px'; a.style.marginLeft = '-5px';
        const b = document.createElement('div');
        b.className = 'tick';
        b.style.transform = `translate(calc(${s * i} * min(5vw,5vh) - 1px), -5px)`;
        b.style.width = '2px'; b.style.height = '10px';
        el.append(a, b);
      }
    }
    document.body.appendChild(el);
  } catch (e) { el = null; }
  let shown = false;
  return {
    /** amount 0..1 */
    set(amount) {
      if (!el) return;
      if (amount <= 0.001) {
        if (shown) { el.style.display = 'none'; el.style.opacity = '0'; shown = false; }
        return;
      }
      if (!shown) { el.style.display = 'block'; shown = true; }
      el.style.opacity = String(Math.min(1, amount));
    },
  };
}
