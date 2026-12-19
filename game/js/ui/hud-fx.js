// HUD effects driven by game events: hitmarker, damage direction, damage flash, kill feed, kill messages.
import { typeLabel } from '../ai/personality.js';
const FEED_LIFE = 5000;
const DMG_LIFE = 2.2;

const WEAPON_TAG = { rifle: 'STG', sniper: 'SSG', pistol: 'PIS', smg: 'MP', carbine: 'KAR', mine: 'MINE', heal: 'HEILUNG', grenade: 'GRANATE', knife: 'MESSER', rpg: 'RAKETE', fire: 'FEUER', debris: 'TRÜMMER', vehicle: 'ÜBERFAHREN', tank: 'PANZER', tank_mg: 'PANZER-MG', heli: 'HELIKOPTER', heli_cannon: 'HELI-KANONE', heli_mg: 'TÜR-MG', artillery: 'ARTILLERIE' };
const HEAD_ICON = '<svg viewBox="0 0 16 16" class="hs-ico"><circle cx="8" cy="8" r="5.5"/><path d="M8 0v4M8 12v4M0 8h4M12 8h4"/></svg>';

// Restarting a CSS animation needs a reflow between removing and re-adding the class. Doing that inside every event handler
// forced a full layout per hit / damage / kill (bursts: several per frame); now the classes are removed at once and
// re-added after ONE reflow per frame (flushRestarts, called from update).
const pending = new Map();
function restart(el, cls) {
  el.classList.remove(cls);
  pending.set(el, cls);
}
function flushRestarts() {
  if (!pending.size) return;
  void document.body.offsetWidth;
  for (const [el, cls] of pending) el.classList.add(cls);
  pending.clear();
}

function span(cls, text) {
  const s = document.createElement('span');
  s.className = cls;
  s.textContent = text;
  return s;
}

export function createFx(ctx, root) {
  const el = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); root.appendChild(d.firstChild); return root.lastChild; };
  const flash = el('<div class="h-flash"></div>');
  const ring = el('<div class="h-dmgring"></div>');
  const hit = el('<div class="h-hit"><i></i><i></i><i></i><i></i></div>');
  const confirm = el('<div class="h-confirm" aria-hidden="true"></div>');
  let chain=0, remaining=0, priority=0;
  const feed = el('<div class="h-feed"></div>');
  const msg = el('<div class="h-msg"><div class="m-pts"></div><div class="m-txt"></div><div class="m-hs"></div></div>');
  const [mPts, mTxt, mHs] = msg.children;
  const maxFeed = ctx.settings.realism === 'tactical' ? 2 : 5;
  const me = () => ctx.player;

  // ---- damage direction indicators
  const inds = []; // { el, actor, x, z, t }

  function addIndicator(attacker, dir) {
    const p = me();
    let x, z;
    if (attacker && attacker !== p && attacker.position) { x = attacker.position.x; z = attacker.position.z; }
    else if (dir) { x = p.position.x - dir.x * 10; z = p.position.z - dir.z * 10; attacker = null; }
    else return;
    let ind = inds.find((i) => attacker ? i.actor === attacker : !i.actor);
    if (!ind) {
      const e = document.createElement('div');
      e.className = 'dmg-ind';
      e.innerHTML = '<i></i>';
      ring.appendChild(e);
      ind = { el: e, actor: attacker, x, z, t: 0 };
      inds.push(ind);
    }
    ind.x = x; ind.z = z; ind.t = DMG_LIFE;
  }

  function updateIndicators(dt) {
    const p = me();
    for (let i = inds.length - 1; i >= 0; i--) {
      const d = inds[i];
      d.t -= dt;
      if (d.t <= 0) { d.el.remove(); inds.splice(i, 1); continue; }
      if (d.actor && d.actor.position) { d.x = d.actor.position.x; d.z = d.actor.position.z; }
      const dx = d.x - p.position.x, dz = d.z - p.position.z;
      const fwd = dx * -Math.sin(p.yaw) + dz * -Math.cos(p.yaw);
      const rgt = dx * Math.cos(p.yaw) + dz * -Math.sin(p.yaw);
      const ang = Math.atan2(rgt, fwd) * 180 / Math.PI;
      d.el.style.transform = `rotate(${ang.toFixed(1)}deg)`;
      d.el.style.opacity = Math.min(1, d.t / 0.8).toFixed(2);
    }
  }

  // ---- kill feed
  function addFeed(k) {
    const p = me();
    const row = document.createElement('div');
    row.className = 'feed-row' + (k.killer === p ? ' mine' : k.victim === p ? ' died' : '');
    const suicide = k.killer === k.victim;
    if (!suicide) { row.appendChild(span('fn t' + k.killer.team, k.killer.name)); if (typeLabel(k.killer)) row.appendChild(span('ptype', typeLabel(k.killer))); }
    const w = k.weapon ? (WEAPON_TAG[k.weapon] || (/gren|expl/i.test(k.weapon) ? 'GRANATE' : String(k.weapon).slice(0, 4).toUpperCase())) : '✕';
    const tag = span('ftag', suicide ? (k.weapon === 'collapse' ? 'EINSTURZ' : 'SELBST') : w);
    row.appendChild(tag);
    if (k.headshot) { const h = document.createElement('span'); h.className = 'fhs'; h.innerHTML = HEAD_ICON; row.appendChild(h); }
    row.appendChild(span('fn t' + k.victim.team, k.victim.name));
    if (typeLabel(k.victim)) row.appendChild(span('ptype', typeLabel(k.victim)));   // Bauplan 19 E8: Persönlichkeit hinter dem Namen
    feed.prepend(row);
    while (feed.children.length > maxFeed) feed.lastChild.remove();
    setTimeout(() => row.classList.add('fade'), FEED_LIFE);
    setTimeout(() => row.remove(), FEED_LIFE + 500);
  }

  const offs = [
    ctx.events.on('hit', (e) => {
      if (e.shooter !== me() || ctx.settings.realism === 'tactical') return;
      const rank=e.kill ? 3 : e.headshot ? 2 : 1;
      chain=remaining>0 ? Math.min(99,chain+1) : 1;
      remaining=0.46;
      if (rank<priority) {
        confirm.textContent=confirm.textContent.split(' ×')[0]+' ×'+chain;
        restart(confirm,'show');
        return;
      }
      hit.style.scale=String(1+.12*(rank-1)+.035*Math.min(4,chain-1));
      priority=rank;
      const label=e.kill?'ABSCHLUSS':e.headshot?'KOPFTREFFER':'TREFFER';
      confirm.textContent=label+(chain>1?' ×'+chain:'');
      confirm.dataset.rank=String(rank);
      restart(confirm,'show');
      hit.classList.toggle('head', !!e.headshot);
      hit.classList.toggle('kill', !!e.kill);
      restart(hit, 'go');
    }),
    ctx.events.on('damage', (e) => {
      if (e.target !== me()) return;
      restart(flash, 'go');
      addIndicator(e.attacker, e.dir);
    }),
    ctx.events.on('kill', (k) => {
      addFeed(k);
      if (k.killer === me() && k.victim !== me()) {
        mPts.textContent = '+100';
        mTxt.textContent = 'ABSCHUSS: ' + k.victim.name;
        mHs.textContent = k.headshot ? 'KOPFSCHUSS!' : '';
        restart(msg, 'go');
      }
    }),
    ctx.events.on('spawn', (e) => {
      if (e.actor === me()) { remaining=chain=priority=0; pending.delete(confirm); pending.delete(hit); confirm.classList.remove("show"); hit.classList.remove("go"); for (const d of inds) d.el.remove(); inds.length = 0; }
    }),
  ];

  return {
    update(dt) { remaining=Math.max(0,remaining-dt); if(remaining===0)priority=0; updateIndicators(dt); flushRestarts(); },
    dispose() { offs.forEach((o) => o()); },
  };
}
