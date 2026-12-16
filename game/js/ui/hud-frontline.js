// Frontlinie-Anzeige (Modus m=frontlinie): Stützpunkt-Abzeichen mit Besitzer/Fortschritt (grüner Punkt = vorderer Spawn),
// Eroberungsleiste im Radius, die Zählung „STÜTZPUNKTE a : b" und die Sprengziel-Leiste (Legen / Zünder / Entschärfen).
// Die zwei Punktestände + Zeit zeigt der Kopf von hud.js (match.score, scoreLimit).
// Von hud.js nur erzeugt, wenn ctx.match.frontline existiert. E = Element-Cache, text/flag = Schreib-bei-Änderung.
import { TEAMS } from '../config.js';
import { insidePost } from '../gameplay/frontline-capture.js';
import { codeLabel } from '../input/bindings.js';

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

  // Sprengziel-Leiste (Text + Balken), nur sichtbar, solange ein Ziel existiert
  const sab = document.createElement('div');
  sab.className = 'h-sab';
  sab.innerHTML = '<div class="sab-t"></div><div class="sab-bar"><i></i></div>';
  root.appendChild(sab);
  const sabT = sab.querySelector('.sab-t'), sabB = sab.querySelector('.sab-bar i');
  const toast = (msg, col) => {
    E.toast2.textContent = msg; E.toast2.style.color = col;
    E.toast2.classList.remove('go'); void E.toast2.offsetWidth; E.toast2.classList.add('go');
  };
  const mine = (t) => t === ctx.player?.team;
  const ev = ctx.events;
  ev.on('flagCaptured', ({ flag: f, team }) => toast(mine(team) ? `Stützpunkt ${f.id} eingenommen!` : `Stützpunkt ${f.id} verloren!`, TEAMS[team].css));
  ev.on('forwardSpawn', ({ post, team }) => { if (mine(team)) toast(`Vorposten ${post.id} – vorderer Spawn`, '#9be07e'); });
  ev.on('outpostDestroyed', ({ post }) => toast(`Vorposten ${post.id} zerstört`, post.owner && mine(post.owner) ? '#ff6a5a' : '#9be07e'));
  ev.on('sabotageSpawned', ({ post, attacker }) => toast(mine(attacker) ? `Sprengziel bei ${post.id} – Ladung legen!` : `Sprengziel bei ${post.id} – halten!`, '#ffb030'));
  ev.on('sabotageArmed', ({ post, team }) => toast(mine(team) ? `Ladung bei ${post.id} scharf – 30 s halten!` : `Ladung bei ${post.id} – entschärfen!`, '#ff6a5a'));
  ev.on('sabotageDefused', ({ post, team }) => toast(mine(team) ? `Ladung bei ${post.id} entschärft!` : `Ladung bei ${post.id} entschärft`, TEAMS[team].css));
  ev.on('sabotageDetonated', ({ post, team }) => toast(mine(team) ? `Sprengung bei ${post.id} gelungen!` : `Sprengung bei ${post.id}!`, TEAMS[team].css));
  const useKey = () => { if (document.body.classList.contains('touch-ui')) return 'BENUTZEN';  const k = ctx.settings.keys || {}; return codeLabel(ctx.input?.state.realism ? (k.use || 'KeyF') : (k.use2 || k.use) || 'KeyE'); };

  function updateSab(p) {
    const s = fl.sabotage, on = s.active;
    flag(sab, 'on', on);
    if (!on) return;
    const marker = Math.hypot(s.x-s.post.x,s.z-s.post.z)>12 ? 'RELAIS '+s.post.id+' · '+Math.round(Math.hypot(p.position.x-s.x,p.position.z-s.z))+' m' : 'SPRENGZIEL '+s.post.id;
    const att = p.team === s.attacker, close = p.alive && !p.vehicle && Math.abs(p.position.y-s.y)<=2.5 && Math.hypot(p.position.x - s.x, p.position.z - s.z) <= fl.rules.sabotage.radius;
    let t, f, col;
    if (!s.armed) {
      t = att ? `${marker} – LADUNG LEGEN` : `${marker} – VERTEIDIGEN`;
      if (att && close) t += ` · ${useKey()} halten`;
      f = s.plant; col = '#ffb030';
    } else if (s.defusing) {
      t = `ENTSCHÄRFEN ${Math.round(s.defuse * 100)} % · Zünder steht (${Math.ceil(s.fuse)} s)`; f = s.defuse; col = '#40ff70';
    } else {
      t = `LADUNG ${s.post.id}: ${Math.ceil(s.fuse)} s`;
      if (!att && close) t += ` · ${useKey()} halten = entschärfen`;
      f = s.fuse / fl.rules.sabotage.fuse; col = '#ff3b2a';
    }
    text(sabT, t);
    sabB.style.width = (Math.max(0, Math.min(1, f)) * 100).toFixed(0) + '%';
    sabB.style.background = col;
  }

  return {
    update(p) {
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
        flag(el, 'fwd', !!(p.spawnReady && p.owner === ctx.player?.team));
      });
      // Eroberungsleiste des Stützpunkts, in dessen Radius der Spieler steht
      const inPost = p && p.alive ? fl.posts.find((x) => insidePost(x, p)) : null;
      flag(E.cap, 'on', !!inPost);
      if (inPost) {
        const en = p.team === 'A' ? 'B' : 'A';
        let st = 'wird eingenommen';
        if (inPost.contested) st = 'umkämpft';
        else if (inPost.owner === p.team && Math.abs(inPost.progress) >= 0.999) st = 'gehalten';
        else if (inPost.owner === p.team) st = 'wird zurückgeholt';
        text(E.capT, `STÜTZPUNKT ${inPost.id} – ${inPost.name.toUpperCase()} ${st} (${inPost.count[p.team]} : ${inPost.count[en]})`);
        E.capBar.style.width = (Math.abs(inPost.progress) * 100).toFixed(0) + '%';
        E.capBar.style.background = inPost.progress >= 0 ? TEAMS.A.css : TEAMS.B.css;
      }
      if (p) updateSab(p);
      text(cA, String(fl.ownedCount('A')));
      text(cB, String(fl.ownedCount('B')));
    },
  };
}
