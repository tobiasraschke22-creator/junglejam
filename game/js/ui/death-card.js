// Todesbild: wer, womit, wie weit, wie viel Leben der Gegner noch hat. Während der Todeskamera (gameplay/killcam.js) zusätzlich eine Marke an deiner Stelle.
import * as THREE from 'three';
import { TEAMS, WEAPONS } from '../config.js';

const NAMES = { grenade: 'Granate', knife: 'Messer', mine: 'Mine', fire: 'Feuer', debris: 'Trümmer', collapse: 'Einsturz', fall: 'Sturz', vehicle: 'Überfahren', tank: 'Panzerkanone', tank_mg: 'Panzer-MG',
  heli: 'Hubschrauber', heli_cannon: 'Bordkanone', heli_mg: 'Tür-MG', jet: 'Kampfjet', artillery: 'Artillerie', mortar: 'Mörser', turret: 'Wachturm', tripwire: 'Stolperdraht', demopack: 'Sprengpaket', explosion: 'Explosion' };
const _v = new THREE.Vector3();

export function createDeathCard(ctx, box) {
  const q = (s) => box.querySelector(s), by = q('.d-by'), how = q('.d-how'), count = q('.d-count'), mark = q('.d-mark');
  const last = new Map();
  const text = (e, t) => { if (last.get(e) !== t) { last.set(e, t); e.textContent = t; } };
  let shown = false, who = null;

  return function update(p, over) {
    const dead = !p.alive && !over;
    if (dead !== shown) { shown = dead; box.classList.toggle('on', dead); if (!dead) { who = null; last.delete(by); } }
    if (!dead) return;
    const cam = ctx.gameplay?.killcam, i = cam?.info, killer = i ? i.killer : p.lastAttacker && p.lastAttacker !== p ? p.lastAttacker : null;
    if (killer !== who || !last.has(by)) {
      who = killer; last.set(by, '');
      by.textContent = killer ? 'von ' : 'Unfall';
      if (killer) { const b = document.createElement('b'); b.textContent = killer.name; b.style.color = TEAMS[killer.team]?.css || '#fff'; by.appendChild(b); }
    }
    const parts = [];
    if (i) {
      parts.push(NAMES[i.weapon] || WEAPONS[i.weapon]?.name || 'Treffer', `${Math.max(1, Math.round(i.dist))} m`);
      if (i.headshot) parts.push('Kopftreffer');
      parts.push(killer.alive ? `hat noch ${Math.ceil(killer.health)} Leben` : 'inzwischen gefallen');
      if (i.given > 0) parts.push(`dein Schaden ${i.given}`);
    }
    text(how, parts.join(' · '));
    text(count, ctx.match.survival ? 'Zurück mit der nächsten Welle' : 'Neuer Einsatz in ' + Math.max(1, Math.ceil(p.respawnTimer)) + (cam?.active ? ' · Feuern überspringt' : ''));
    box.classList.toggle('cam', !!cam?.active);
    const m = cam?.mark(_v), on = !!m && m.z < 1 && Math.abs(m.x) < 1 && Math.abs(m.y) < 1;
    mark.style.display = on ? 'block' : 'none';
    if (on) mark.style.transform = `translate(${((m.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - m.y) / 2 * innerHeight).toFixed(1)}px)`;
  };
}
