// Supply crates: one per base, placed at match start. A teammate (the player) refills from the crate of his own team
// with the use key: 3 uses per crate. Bots do not use them. Also home of the shared refill (crate + charges).
import * as THREE from 'three';
import { GRENADE, MAP } from '../config.js';
import { BASES, SPAWNS, FLAGS, MAP_VARIANT } from '../world/layout.js';
import { codeLabel } from '../input/bindings.js';

// Large maps get an extra crate at every flag / strongpoint (usable by both teams).
const FLAG_MAPS = new Set(['gebirge', 'insel', 'frontline-nord', 'berlin']);
export const CRATE = { uses: 3, reach: 2.8, hx: 0.55, hy: 0.3, hz: 0.32 };
const _hits = [];

/** Fill ammo, grenades (class value) and charges of the player. Returns true if anything was missing. */
export function refillPlayer(ctx, charges) {
  const p = ctx.player;
  let changed = ctx.weapons.refillAmmo();
  const def = ctx.classes && ctx.classes.defs[p.classId];
  const gr = def ? def.grenades : GRENADE.count;
  if (p.grenades < gr) { p.grenades = gr; changed = true; }
  if (charges && charges.stock < charges.max) { charges.stock = charges.max; changed = true; }
  return changed;
}

function crateTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#7d8460'; g.fillRect(0, 0, 128, 64);
  g.strokeStyle = '#4c5238'; g.lineWidth = 4; g.strokeRect(2, 2, 124, 60);
  g.fillStyle = '#e8e4d0'; g.font = 'bold 15px sans-serif'; g.textAlign = 'center'; g.fillText('MUNITION', 64, 28);
  g.fillRect(54, 36, 20, 6); g.fillRect(61, 31, 6, 16);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Free spot near the team base: flat, dry, no collider in the way. */
function findSpot(ctx, team, at) {
  const ph = ctx.physics, b = at || BASES[team], list = at ? [] : (SPAWNS[team] || []);
  const cands = [];
  for (const sp of list) for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; cands.push([sp.x + Math.cos(a) * 3.2, sp.z + Math.sin(a) * 3.2]); }
  for (let r = 4; r <= 14; r += 2) for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; cands.push([b.x + Math.cos(a) * r, b.z + Math.sin(a) * r]); }
  cands.sort((p, q) => Math.hypot(p[0] - b.x - 6, p[1] - b.z) - Math.hypot(q[0] - b.x - 6, q[1] - b.z));
  for (const [x, z] of cands) {
    const y = ph.heightAt(x, z);
    if (y < MAP.waterLevel + 0.4 || ph.normalAt(x, z).y < 0.93) continue;
    if (ph.overlapSphere(x, y + 0.6, z, 1.5, _hits).length) continue;
    if (list.some((sp) => Math.hypot(sp.x - x, sp.z - z) < 1.6)) continue;
    return { x, z, y };
  }
  return { x: b.x + 6, z: b.z, y: ph.heightAt(b.x + 6, b.z) };
}

export function createSupply(ctx, ui, play, charges) {
  const crates = [];
  const tints = { A: new THREE.Color(0.72, 0.86, 1.0), B: new THREE.Color(1.0, 0.76, 0.7), empty: new THREE.Color(0.32, 0.32, 0.32) };
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(CRATE.hx * 2, CRATE.hy * 2, CRATE.hz * 2),
    new THREE.MeshStandardMaterial({ map: crateTexture(), roughness: 0.85, metalness: 0.05 }), 12);
  mesh.frustumCulled = false;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  const sites = ['A', 'B'].map((t) => ({ team: t, at: null }));
  if (FLAG_MAPS.has(MAP_VARIANT)) for (const f of FLAGS || []) sites.push({ team: 'any', at: f });
  mesh.count = sites.length;
  for (const site of sites) {
    const team = site.team, s = findSpot(ctx, team, site.at), i = crates.length, yaw = team === 'A' ? 0.4 : team === 'B' ? -0.4 : 1.1;
    const c = { team, x: s.x, y: s.y, z: s.z, uses: CRATE.uses, i };
    m4.compose(new THREE.Vector3(s.x, s.y + CRATE.hy, s.z), q.setFromEuler(e.set(0, yaw, 0)), one);
    mesh.setMatrixAt(i, m4);
    mesh.setColorAt(i, tints[team] || tints.A.clone().lerp(tints.B, 0.5));
    c.collider = ctx.physics.addBox(s.x, s.y + CRATE.hy, s.z, CRATE.hx, CRATE.hy, CRATE.hz, yaw, { static: true, material: 'wood', crate: true });
    const b = ctx.physics.bounds(c.collider);
    crates.push(c);
    ctx.events.emit('navChanged', { minX: b.minX, minZ: b.minZ, maxX: b.maxX, maxZ: b.maxZ });
  }
  mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
  ctx.scene.add(mesh);

  const useLabel = () => {
    const k = ctx.settings.keys || {};
    return codeLabel(ctx.input.state.realism ? k.use : (k.use2 || k.use) || 'KeyE');
  };
  const near = (p) => crates.find((c) => (c.team === p.team || c.team === 'any') && Math.hypot(c.x - p.position.x, c.z - p.position.z) < CRATE.reach && Math.abs(c.y - p.position.y) < 2.5) || null;

  /** Use the crate: refill, one use less. Returns 'ok' | 'full' | 'empty' | null (no crate near). */
  function use(p) {
    const c = near(p);
    if (!c) return null;
    if (c.uses <= 0) return 'empty';
    if (!refillPlayer(ctx, charges)) return 'full';
    c.uses--;
    if (c.uses <= 0) { mesh.setColorAt(c.i, tints.empty); mesh.instanceColor.needsUpdate = true; }
    play('crate_open', { x: c.x, y: c.y, z: c.z });
    return 'ok';
  }

  /** Alle Kisten wieder voll (Überleben: nach jeder Welle). */
  function restock() {
    for (const c of crates) { c.uses = CRATE.uses; mesh.setColorAt(c.i, tints[c.team] || tints.A.clone().lerp(tints.B, 0.5)); }
    mesh.instanceColor.needsUpdate = true;
  }

  return {
    crates, near, use, restock,
    /** Per frame: hint line + the use key. */
    update(p) {
      const c = p.alive && !p.vehicle && !ctx.match.over ? near(p) : null;
      ui.hint(c ? (c.uses > 0 ? `${useLabel()} – Munition auffüllen (${c.uses} von ${CRATE.uses})` : 'Munitionskiste leer') : '');
      if (!c || !ctx.input.state.use) return;
      const r = use(p);
      if (r === 'ok') { ui.toast('MUNITION AUFGEFÜLLT', '#7ee07e'); ctx.input.state.use = false; }
      else if (r === 'full') { ui.toast('MUNITION BEREITS VOLL', '#cccccc'); ctx.input.state.use = false; }
      else if (r === 'empty') ui.toast('KISTE LEER', '#ff6a5a');
    },
  };
}
