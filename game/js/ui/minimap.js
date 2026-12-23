// Minimap: rotating circular view (player arrow always points up), drawn at ~15 fps.
import { TEAMS, MAP } from '../config.js';
import { BASES, TEMPLE, WEST_RUINS, RIVER, riverX, LANES, FEATURES, MAP_HEIGHT } from '../world/layout.js';

const PX_PER_M = 2;           // resolution of the pre-rendered map
const VIEW_RADIUS_M = 95;     // metres from centre to the rim
const INTERVAL = 1 / 15;
const SEEN_FOR = 2;           // seconds an enemy stays visible after firing

function renderStatic() {
  const half = MAP.size / 2;
  const size = MAP.size * PX_PER_M;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const X = (x) => (x + half) * PX_PER_M;
  const Z = (z) => (z + half) * PX_PER_M;

  g.fillStyle = '#1d3a22';
  g.fillRect(0, 0, size, size);
  // playable border
  g.strokeStyle = 'rgba(255,255,255,0.18)';
  g.lineWidth = 2;
  const b = MAP.border * PX_PER_M;
  g.strokeRect(b, b, size - 2 * b, size - 2 * b);

  // Inselkarte: Meer, flaches Wasser und Strand nach der Geländehöhe statt eines Flusses
  if (FEATURES.sea) for (let z = -half; z < half; z += 2) for (let x = -half; x < half; x += 2) {
    const h = MAP_HEIGHT(x + 1, z + 1) - MAP.waterLevel;
    if (h > 2) continue;
    g.fillStyle = h > 0 ? '#c9b27a' : h > -0.9 ? '#4fb3b0' : '#2a7096';
    g.fillRect(X(x), Z(z), 2 * PX_PER_M, 2 * PX_PER_M);
  }

  // river
  g.strokeStyle = '#3b7fb0';
  g.lineWidth = RIVER.halfWidth * 2 * PX_PER_M;
  g.lineJoin = 'round';
  g.beginPath();
  for (let z = -half; z <= half; z += 4) {
    const x = riverX(z);
    if (z === -half) g.moveTo(X(x), Z(z)); else g.lineTo(X(x), Z(z));
  }
  if (!FEATURES.sea) g.stroke();

  // lanes
  g.strokeStyle = 'rgba(214,190,130,0.45)';
  g.lineWidth = 3 * PX_PER_M;
  g.lineCap = 'round';
  for (const lane of Object.values(LANES)) {
    g.beginPath();
    lane.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))));
    g.stroke();
  }

  // temple + ruins
  const disc = (o, fill, stroke) => {
    g.beginPath();
    g.arc(X(o.x), Z(o.z), o.radius * PX_PER_M, 0, Math.PI * 2);
    g.fillStyle = fill; g.fill();
    g.strokeStyle = stroke; g.lineWidth = 2; g.stroke();
  };
  disc(TEMPLE, 'rgba(150,150,135,0.85)', '#c9c9b4');
  disc(WEST_RUINS, 'rgba(130,130,115,0.8)', '#b4b4a0');
  // bases
  for (const k of ['A', 'B']) {
    const col = TEAMS[k].css;
    disc(BASES[k], col + '59', col);
  }
  return c;
}

export function createMinimap(ctx, root) {
  const canvas = document.createElement('canvas');
  canvas.className = 'minimap';
  root.appendChild(canvas);
  const g = canvas.getContext('2d');
  const staticMap = renderStatic();
  let acc = INTERVAL, size = 0, sizeAge = 99;

  /** clientWidth forces a synchronous layout of everything the HUD wrote this frame: re-measure about once a second, not at 15 Hz. */
  function resize() {
    if (size && ++sizeAge < 15) return;
    sizeAge = 0;
    const css = canvas.clientWidth || 120;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    size = Math.round(css * dpr);
    if (canvas.width !== size) { canvas.width = canvas.height = size; }
  }

  function enemyVisible(p, e, fx, fz, cosHalf) {
    const dx = e.position.x - p.position.x, dz = e.position.z - p.position.z;
    const d = Math.hypot(dx, dz);
    if (d > 120) return false;
    if (e.lastFiredAt !== undefined && ctx.time - e.lastFiredAt < SEEN_FOR) return true;
    if (d < 2) return true;
    if ((dx * fx + dz * fz) / d < cosHalf) return false;
    try { return ctx.physics.lineOfSight(p.eyePosition(), e.headCenter()); } catch (err) { return false; }
  }

  function draw() {
    resize();
    const p = ctx.player;
    if (!p || !size) return;
    const half = MAP.size / 2;
    const sc = (size / 2) / VIEW_RADIUS_M;      // canvas px per metre
    g.clearRect(0, 0, size, size);
    g.save();
    g.beginPath();
    g.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = '#10200f';
    g.fillRect(0, 0, size, size);

    g.translate(size / 2, size / 2);
    g.rotate(p.yaw);
    g.translate(-p.position.x * sc, -p.position.z * sc);
    g.imageSmoothingEnabled = true;
    g.drawImage(staticMap, -half * sc, -half * sc, MAP.size * sc, MAP.size * sc);

    const cam = ctx.camera;
    const vf = (cam.fov || 75) * Math.PI / 180;
    const halfH = Math.atan(Math.tan(vf / 2) * (cam.aspect || 1.7)) + 0.1;
    const cosHalf = Math.cos(Math.min(halfH, 2.6));
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    const rr = Math.max(2.4, size * 0.026) / sc;

    const cq = ctx.match.conquest || ctx.match.frontline;
    if (cq) {
      for (const f of cq.flags) {
        const col = f.owner ? TEAMS[f.owner].css : '#9aa39a';
        const R = Math.max(5, size * 0.055) / sc;
        g.save();
        g.translate(f.x, f.z);
        g.rotate(-p.yaw);
        g.beginPath();
        g.moveTo(0, -R); g.lineTo(R, 0); g.lineTo(0, R); g.lineTo(-R, 0); g.closePath();
        g.fillStyle = col; g.fill();
        g.lineWidth = (f.contested ? 2.4 : 1.4) / sc; g.strokeStyle = f.contested ? '#fff' : 'rgba(0,0,0,0.8)'; g.stroke();
        g.fillStyle = '#000';
        g.font = `bold ${R * 1.15}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(f.id, 0, R * 0.05);
        g.restore();
      }
      const sab = ctx.match.frontline?.sabotage;                 // Frontlinie: Sprengziel (amber = frei, rot = scharf)
      if (sab?.active) {
        const R = Math.max(3.5, size * 0.035) / sc;
        g.fillStyle = sab.armed ? '#ff3b2a' : '#ffb030'; g.strokeStyle = '#000'; g.lineWidth = 1.4 / sc;
        g.fillRect(sab.x - R, sab.z - R, R * 2, R * 2); g.strokeRect(sab.x - R, sab.z - R, R * 2, R * 2);
      }
    }

    if (!p.vehicle) for (const v of ctx.vehicles?.list || []) {   // freie eigene Boote am Ufer: kleiner Rumpf in Teamfarbe
      if (!v.isBoat || v.team !== p.team || v.dead || v.driver) continue;
      const R = Math.max(4, size * 0.04) / sc;
      g.save(); g.translate(v.pos.x, v.pos.z); g.rotate(-v.yaw);
      g.beginPath(); g.moveTo(0, -R * 1.4); g.lineTo(R * 0.6, -R * 0.4); g.lineTo(R * 0.6, R); g.lineTo(-R * 0.6, R); g.lineTo(-R * 0.6, -R * 0.4); g.closePath();
      g.fillStyle = TEAMS[p.team].css; g.strokeStyle = '#fff'; g.lineWidth = 1.2 / sc; g.fill(); g.stroke();
      g.restore();
    }

    for (const a of ctx.match.actors) {
      if (a === p || !a.alive) continue;
      const mine = a.team === p.team;
      if (!mine && !ctx.match.survival?.reveal && (ctx.settings.realism === 'tactical' || !enemyVisible(p, a, fx, fz, cosHalf))) continue;
      g.fillStyle = TEAMS[a.team].css;
      g.strokeStyle = 'rgba(0,0,0,0.7)';
      g.lineWidth = 1 / sc;
      g.beginPath();
      g.arc(a.position.x, a.position.z, rr, 0, Math.PI * 2);
      g.fill(); g.stroke();
    }
    if (ctx.classes) ctx.classes.drawMinimap(g, p, sc, rr);      // spotted enemies, downed team mates
    g.restore();

    // rim
    g.strokeStyle = 'rgba(255,255,255,0.5)';
    g.lineWidth = Math.max(2, size * 0.015);
    g.beginPath();
    g.arc(size / 2, size / 2, size / 2 - g.lineWidth / 2, 0, Math.PI * 2);
    g.stroke();

    // player arrow
    if (p.alive) {
      const a = size * 0.06;
      g.save();
      g.translate(size / 2, size / 2);
      g.fillStyle = '#fff';
      g.strokeStyle = '#000';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(0, -a * 1.3); g.lineTo(a * 0.9, a); g.lineTo(0, a * 0.45); g.lineTo(-a * 0.9, a); g.closePath();
      g.fill(); g.stroke();
      g.restore();
    }
  }

  return {
    update(dt) {
      acc += dt;
      if (acc < INTERVAL) return;
      acc = 0;
      draw();
    },
  };
}
