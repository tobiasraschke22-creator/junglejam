// Frontlinie-Anzeige (Modus m=frontlinie): Stützpunkt-Abzeichen mit Besitzer/Fortschritt und die Zählung
// „STÜTZPUNKTE a : b". Die zwei Punktestände + Zeit zeigt der Kopf von hud.js (match.score, scoreLimit).
// Von hud.js nur erzeugt, wenn ctx.match.frontline existiert. E = Element-Cache, text/flag = Schreib-bei-Änderung.
import { TEAMS } from '../config.js';

export function createFrontlineHud(ctx, root, E, text, flag) {
  const fl = ctx.match.frontline;
  const els = [];
  root.classList.add('frontline');
  for (const p of fl.posts) {
    const d = document.createElement('div');
    d.className = 'fb';
    d.innerHTML = `<div class="fb-ring"><div class="fb-core">${p.id}</div></div>`;
    E.flags.appendChild(d);
    els.push(d);
  }
  // Zählzeile unter dem Kopf: „STÜTZPUNKTE 1 : 2" in Teamfarben
  const row = document.createElement('div');
  row.className = 'h-fcount';
  row.innerHTML = `<small>STÜTZPUNKTE</small> <b class="fc-A"></b> : <b class="fc-B"></b>`;
  row.querySelector('.fc-A').style.color = TEAMS.A.css;
  row.querySelector('.fc-B').style.color = TEAMS.B.css;
  root.appendChild(row);
  const cA = row.querySelector('.fc-A'), cB = row.querySelector('.fc-B');

  return {
    update() {
      fl.posts.forEach((p, i) => {
        const el = els[i], ring = el.firstChild;
        const col = p.owner ? TEAMS[p.owner].css : '#8a948a';
        const pc = p.progress > 0 ? TEAMS.A.css : p.progress < 0 ? TEAMS.B.css : 'transparent';
        const key = col + pc + Math.round(Math.abs(p.progress) * 100);
        if (el.__k !== key) {
          el.__k = key;
          el.style.setProperty('--fc', col);
          ring.style.background = `conic-gradient(${pc} ${Math.abs(p.progress) * 360}deg, rgba(255,255,255,0.18) 0)`;
        }
        flag(el, 'contested', !!p.contested);
      });
      text(cA, String(fl.ownedCount('A')));
      text(cB, String(fl.ownedCount('B')));
    },
  };
}
