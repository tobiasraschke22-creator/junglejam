// Start menu: segmented buttons synced to the (hidden) selects that main.js reads, plus jungle backdrop.
import { FRONTLINE_MAPS, FRONTLINE_DEFAULT_MAP, FRONTLINE_ONLY } from '../maps/frontline-maps.js';
import { BATTLE, isBattleMap, battleSize } from '../gameplay/battle-rules.js';
function syncSeg(seg) {
  const sel = document.getElementById(seg.dataset.for);
  if (!sel) return;
  for (const b of seg.children) b.classList.toggle('on', b.dataset.v === sel.value);
}

// Frontlinie: 8 bis 32 pro Team (Knöpfe data-cls="fl"), Großschlacht-Karte (Havelheide): 32/48/64/80 (data-cls="bb" + "fl" 32),
// alle anderen Modi: 3 / 5 / 8 (data-cls="std")
function syncTeamSizes(modeChanged) {
  const mode = document.getElementById('opt-mode'), size = document.getElementById('opt-teamsize');
  if (!mode || !size) return;
  const fl = mode.value === 'frontlinie', n = parseInt(size.value, 10);
  const map = document.getElementById('opt-map'), battle = fl && !!map && isBattleMap(map.value), cap = (fl && map && FRONTLINE_MAPS[map.value] || {}).maxTeam || 32;   // Berlin: höchstens 16
  if (battle) size.value = String(battleSize(n));                    // Großschlacht: nächste gültige Stufe (16 -> 32, 50 -> 48)
  else if (fl && !(n >= 8 && n <= 32)) size.value = '16';           // Standard der Frontlinie
  else if (fl && n > cap) size.value = String(cap);                  // kleinere Karte: größte erlaubte Stufe
  else if (!fl && n > 8) size.value = '5';                           // zurück zum normalen Standard
  const seg = document.querySelector('.seg[data-for="opt-teamsize"]');
  for (const b of seg.children) {
    const v = parseInt(b.dataset.v, 10), cls = b.dataset.cls;
    b.hidden = battle ? !BATTLE.steps.includes(v) : cls === 'bb' || (cls === 'fl' && (!fl || v > cap)) || (cls === 'std' && fl);
  }
  syncSeg(seg);
}

// Kartenliste: Frontlinie zeigt nur die Karten aus maps/frontline-maps.js (Nord, Gebirge, Berlin), alle anderen Modi alle außer frontline-nord
const FL_MAP = FRONTLINE_DEFAULT_MAP;
let lastMap = 'jungle';   // zuletzt gewählte normale Karte (für den Rückweg aus Frontlinie)
function syncMaps() {
  const mode = document.getElementById('opt-mode'), map = document.getElementById('opt-map');
  if (!mode || !map) return;
  const fl = mode.value === 'frontlinie';
  if (!FRONTLINE_ONLY.includes(map.value)) lastMap = map.value;
  if (fl) { if (!FRONTLINE_MAPS[map.value]) map.value = FRONTLINE_MAPS[lastMap] ? lastMap : FL_MAP; }
  else if (FRONTLINE_ONLY.includes(map.value)) map.value = lastMap;
  for (const o of map.options) o.hidden = o.disabled = fl ? !FRONTLINE_MAPS[o.value] : FRONTLINE_ONLY.includes(o.value);
  syncTeamSizes();
}

function paintBackdrop(cv) {
  const w = cv.width = Math.ceil(window.innerWidth / 2), h = cv.height = Math.ceil(window.innerHeight / 2);
  const g = cv.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#07130c'); sky.addColorStop(0.55, '#16301b'); sky.addColorStop(0.8, '#4a5a2a'); sky.addColorStop(1, '#8a7a3a');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  const sun = g.createRadialGradient(w * 0.72, h * 0.62, 0, w * 0.72, h * 0.62, h * 0.7);
  sun.addColorStop(0, 'rgba(255,190,90,0.55)'); sun.addColorStop(1, 'rgba(255,190,90,0)');
  g.fillStyle = sun; g.fillRect(0, 0, w, h);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const layers = [['#2b4a25', 0.62, 0.10], ['#1b3a1f', 0.72, 0.14], ['#0f2615', 0.84, 0.2], ['#07160c', 0.95, 0.26]];
  for (const [col, base, amp] of layers) {
    g.fillStyle = col; g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= w; x += 4) g.lineTo(x, h * base - Math.sin(x * 0.02 + base * 9) * h * amp * 0.4 - Math.sin(x * 0.07 + base) * h * amp * 0.15 - rnd() * h * 0.015);
    g.lineTo(w, h); g.fill();
    // palms
    for (let i = 0; i < w / 60; i++) {
      const x = rnd() * w, y = h * base - h * amp * 0.3, s = h * (0.08 + rnd() * 0.1);
      g.strokeStyle = col; g.lineWidth = Math.max(1, s * 0.05);
      g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + s * 0.2, y + s, x, y); g.stroke();
      for (let k = 0; k < 7; k++) {
        const a = -Math.PI * (k / 6);
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * s * 0.6, y + Math.sin(a) * s * 0.5 - s * 0.1, x + Math.cos(a) * s, y + Math.sin(a) * s * 0.4 + s * 0.35); g.stroke();
      }
    }
  }
}

function init() {
  const segs = [...document.querySelectorAll('.seg')];
  for (const seg of segs) {
    const sel = document.getElementById(seg.dataset.for);
    seg.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      sel.value = b.dataset.v;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      syncSeg(seg);
      if (sel.id === 'opt-mode') syncTeamSizes();
    });
    syncSeg(seg);
  }
  syncTeamSizes();
  const modeSel = document.getElementById('opt-mode');
  if (modeSel) modeSel.addEventListener('change', () => syncMaps());
  const mapSel = document.getElementById('opt-map');
  if (mapSel) mapSel.addEventListener('change', () => { if (!FRONTLINE_ONLY.includes(mapSel.value)) lastMap = mapSel.value; syncTeamSizes(); });
  syncMaps();
  const cv = document.getElementById('menu-bg');
  if (cv) { paintBackdrop(cv); let t; window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => paintBackdrop(cv), 150); }); }
}
init();
