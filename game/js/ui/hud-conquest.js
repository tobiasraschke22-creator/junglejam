// Conquest HUD part (flag badges, capture bar, ticket warning). Created by hud.js only when ctx.match.conquest exists.
// E = hud element cache, text / flag = the write-on-change helpers of hud.js.
import { TEAMS } from '../config.js';

export function createConquestHud(ctx, root, E, text, flag) {
  const cq = ctx.match.conquest;
  const flagEls = [];
  let ticketWarned = false;
  root.classList.add('conquest');
  root.querySelectorAll('.sc-max').forEach((n) => { n.textContent = 'Tickets'; });
  for (const f of cq.flags) {
    const d = document.createElement('div');
    d.className = 'fb';
    d.innerHTML = `<div class="fb-ring"><div class="fb-core">${f.id}</div></div>`;
    E.flags.appendChild(d);
    flagEls.push(d);
  }
  const toast2 = (msg, col) => {
    E.toast2.textContent = msg; E.toast2.style.color = col;
    E.toast2.classList.remove('go'); void E.toast2.offsetWidth; E.toast2.classList.add('go');
  };
  ctx.events.on('flagCaptured', ({ flag: fl, team }) => {
    const mine = team === ctx.player?.team;
    toast2(mine ? `Flagge ${fl.id} eingenommen!` : `Flagge ${fl.id} verloren!`, TEAMS[team].css);
  });

  return {
    update(p) {
      cq.flags.forEach((f, i) => {
        const el = flagEls[i], ring = el.firstChild;
        const col = f.owner ? TEAMS[f.owner].css : '#8a948a';
        const pc = f.progress > 0 ? TEAMS.A.css : f.progress < 0 ? TEAMS.B.css : 'transparent';
        const key = col + pc + Math.round(Math.abs(f.progress) * 100);
        if (el.__k !== key) {
          el.__k = key;
          el.style.setProperty('--fc', col);
          ring.style.background = `conic-gradient(${pc} ${Math.abs(f.progress) * 360}deg, rgba(255,255,255,0.18) 0)`;
        }
        flag(el, 'contested', !!f.contested);
      });
      const mine = cq.tickets[p.team];
      flag(p.team === 'A' ? E.nA : E.nB, 'warn', mine < 30);
      if (mine < 30 && !ticketWarned) { ticketWarned = true; toast2(`Nur noch ${Math.ceil(mine)} Tickets!`, '#ff6a5a'); }
      const f = p.alive ? cq.flags.find((x) => cq.inside(x, p)) : null;
      flag(E.cap, 'on', !!f);
      if (f) {
        const sign = p.team === 'A' ? 1 : -1, me = f.progress * sign;
        const en = p.team === 'A' ? 'B' : 'A';
        let st = 'wird eingenommen';
        if (f.contested) st = 'umkämpft';
        else if (f.owner === p.team && me >= 0.999) st = 'verteidigt';
        else if (f.owner === p.team) st = 'wird gehalten';
        text(E.capT, `FLAGGE ${f.id} – ${f.name.toUpperCase()} ${st} (${f.count[p.team]} : ${f.count[en]})`);
        E.capBar.style.width = (Math.abs(f.progress) * 100).toFixed(0) + '%';
        E.capBar.style.background = f.progress >= 0 ? TEAMS.A.css : TEAMS.B.css;
      }
    },
  };
}
