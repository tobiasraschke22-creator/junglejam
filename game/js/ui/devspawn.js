// Entwickler-Spawnmenü (Konsole): Waffen, Fahrzeuge, Hubschrauber. Nur Aussehen + Spawn-Haken, keine Spiellogik.
//   createDevSpawn(ctx, say) -> { el, toggle(), show(), hide(), visible, guard() }
// Waffe: kommt in den aktuellen Slot (Loadout-Array wird an Ort geändert, bis zum nächsten Neustart) mit voller Munition,
// Stufen-/Klassen-/Modus-Sperren zählen hier nicht. Fahrzeuge: ca. 8 m vor dem Spieler auf freiem Boden.
import { WEAPONS, MAP } from '../config.js';

const TABS = [['weapons', 'Waffen'], ['vehicles', 'Fahrzeuge'], ['heli', 'Hubschrauber']];
const VEHICLES = [['jeep', 'Jeep', 'Schnell, 2 Sitze'], ['tank', 'Panzer', 'Kanone + MG']];
const FOOT = [[-1.6, -3], [1.6, -3], [-1.6, 3], [1.6, 3], [0, 0]];
const ANGLES = [0];
for (let i = 1; i <= 9; i++) ANGLES.push(i * 0.35, -i * 0.35);   // ahead first, then fanning out to the sides and behind
const isRb = (c) => c.data && (c.data.vehicle || c.data.rbBody);

export function createDevSpawn(ctx, say) {
  const el = document.createElement('div');
  el.id = 'devspawn';
  el.className = 'hidden';
  el.innerHTML = '<div class="ds-tabs"></div><div class="ds-body"></div>';
  document.body.appendChild(el);
  const tabsEl = el.querySelector('.ds-tabs'), body = el.querySelector('.ds-body');
  let tab = 'weapons';

  /** Host only in a network game; guests get a message. */
  function guard() {
    const n = ctx.net;
    if (n && n.active && n.role !== 'host') { say('Nur der Host kann spawnen.', 'err'); return false; }
    return true;
  }
  const playerOk = () => {
    const pl = ctx.player;
    if (!pl || !pl.alive) { say('Du lebst gerade nicht.', 'err'); return null; }
    if (pl.vehicle) { say('Steig zuerst aus dem Fahrzeug aus.', 'err'); return null; }
    return pl;
  };

  function giveWeapon(id) {
    const W = ctx.weapons, pl = playerOk();
    if (!W || !pl || !guard() || !WEAPONS[id] || !W.ammo[id]) return;
    const lo = W.loadout, cur = lo.indexOf(W.debug.st.id);
    if (!lo.includes(id)) lo[cur >= 0 ? cur : 0] = id;
    const a = W.ammo[id];
    a.mag = W.attach.stats(id).mag; a.reserve = WEAPONS[id].reserve;
    W.debug.st.reloading = false;
    W.debug.setWeapon(id);
    say(WEAPONS[id].name + ' in der Hand, Munition voll.', 'ok');
  }

  /** Free ground ~8 m ahead (then further / to the sides): flat, dry, nothing tall in the footprint. */
  function findSpot(pl, minD) {
    const P = ctx.physics;
    for (const d of [8, 10, 12, 15, 19, 24, 30, 38, 46]) {
      for (const ang of ANGLES) {
        const yw = pl.yaw + ang, dd = Math.max(d, minD);
        const x = pl.position.x - Math.sin(yw) * dd, z = pl.position.z - Math.cos(yw) * dd;
        if (ctx.vehicles.list.some((v) => !v.dead && Math.hypot(v.body.position.x - x, v.body.position.z - z) < 8)) continue;   // not on top of another vehicle
        const gy = P.heightAt(x, z);
        if (gy < MAP.waterLevel + 0.3) continue;
        const c = Math.cos(yw), s = Math.sin(yw);
        let mn = 1e9, mx = -1e9;
        for (const [dx, dz] of FOOT) {
          const h = P.heightAt(x + dx * c + dz * s, z - dx * s + dz * c);
          if (h < mn) mn = h; if (h > mx) mx = h;
        }
        if (mx - mn > 0.8) continue;
        const cs = P.query(x - 2.6, z - 4.2, x + 2.6, z + 4.2, []);
        if (cs.some((q) => q.active && !isRb(q) && P.bounds(q).maxY > gy + 0.4)) continue;
        return { x, z, yaw: yw };
      }
    }
    return null;
  }

  function spawnVehicle(kind) {
    const V = ctx.vehicles, pl = playerOk();
    if (!V || !pl || !guard()) return;
    const sp = findSpot(pl, kind === 'heli' ? 12 : 0);
    if (!sp) { say('Kein freier Platz vor dir. Geh an eine offenere Stelle.', 'err'); return; }
    const v = kind === 'heli' ? V.spawnHeli(pl.team, sp.x, sp.z, sp.yaw) : V.spawnGround(kind, pl.team, sp.x, sp.z, sp.yaw);
    if (!v) { say('Kein freier Platz für den Hubschrauber (Rotor).', 'err'); return; }
    const nm = kind === 'heli' ? 'Hubschrauber' : kind === 'tank' ? 'Panzer' : 'Jeep';
    say(nm + ' steht bereit.', 'ok');
    if (ctx.net && ctx.net.active) say('Fahrzeuge sehen nur du.', 'warn');
  }

  function btn(label, sub, fn) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ds-item';
    b.innerHTML = '<b></b><i></i>';
    b.firstChild.textContent = label; b.lastChild.textContent = sub || '';
    b.addEventListener('click', fn);
    return b;
  }
  function render() {
    for (const b of tabsEl.children) b.classList.toggle('on', b.dataset.tab === tab);
    body.textContent = '';
    if (tab === 'weapons') {
      for (const id of Object.keys(WEAPONS)) {
        const w = WEAPONS[id];
        if (w.vehicleOnly || !ctx.weapons.ammo[id]) continue;
        body.appendChild(btn(w.name || id, id, () => giveWeapon(id)));
      }
    } else if (tab === 'vehicles') {
      for (const [k, n, sub] of VEHICLES) body.appendChild(btn(n, sub, () => spawnVehicle(k)));
    } else {
      body.appendChild(btn('Kampfhelikopter', 'Pilot + Türschütze', () => spawnVehicle('heli')));
    }
  }
  for (const [k, n] of TABS) {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.tab = k; b.textContent = n;
    b.addEventListener('click', () => { tab = k; render(); });
    tabsEl.appendChild(b);
  }

  return {
    el,
    get visible() { return !el.classList.contains('hidden'); },
    show() { render(); el.classList.remove('hidden'); },
    hide() { el.classList.add('hidden'); },
    toggle() { if (this.visible) this.hide(); else this.show(); },
    guard,
  };
}
