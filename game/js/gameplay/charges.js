// Explosive charges: the player sticks a charge on a wall, the floor or a vehicle (T). 4 s countdown with beeps,
// then an explosion like a grenade (stronger against structures). Bots do not place charges.
import * as THREE from 'three';
import { GRENADE } from '../config.js';
import { codeLabel } from '../input/bindings.js';

export const CHARGE = { time: 4, stock: 2, maxActive: 3, reach: 4, structureMul: 2 };
const GEO = new THREE.BoxGeometry(0.3, 0.2, 0.12);
const ZERO = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _n = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();

export function createCharges(ctx, ui, play) {
  const list = [];
  const C = { list, stock: CHARGE.stock, max: CHARGE.stock };

  ctx.events.on('spawn', ({ actor }) => { if (actor === ctx.player) C.stock = C.max; });

  function remove(c) {
    ctx.scene.remove(c.mesh);
    c.mesh.material.dispose();
    list.splice(list.indexOf(c), 1);
  }

  /** Place a charge where the player looks. Returns the charge or null (nothing in reach, no stock). */
  C.place = () => {
    const p = ctx.player;
    if (!p || !p.alive || p.vehicle || ctx.match.over) return null;
    if (C.stock <= 0) { ui.toast('KEINE SPRENGLADUNG MEHR', '#ff6a5a'); return null; }
    if (list.length >= CHARGE.maxActive) { ui.toast('ZU VIELE LADUNGEN AKTIV', '#ff6a5a'); return null; }
    const cam = ctx.camera;
    cam.getWorldDirection(_d);
    _o.copy(cam.position);
    const h = ctx.physics.raycast(_o, _d, CHARGE.reach, { actors: false });
    if (!h) { ui.toast('ZU WEIT WEG – NÄHER AN WAND ODER FAHRZEUG', '#cccccc'); return null; }
    const veh = h.collider && h.collider.data && h.collider.data.vehicle && h.collider.data.vehicle.body ? h.collider.data.vehicle : null;
    _n.copy(h.normal).normalize();
    const pos = h.point.clone().addScaledVector(_n, 0.06);
    const mat = new THREE.MeshStandardMaterial({ color: 0x3b4030, roughness: 0.7, metalness: 0.2, emissive: 0xff2200, emissiveIntensity: 0 });
    const mesh = new THREE.Mesh(GEO, mat);
    mesh.position.copy(pos);
    _m.lookAt(_n, ZERO, UP);                                      // +z of the box = surface normal
    mesh.quaternion.setFromRotationMatrix(_m);
    ctx.scene.add(mesh);
    const c = { mesh, t: CHARGE.time, beep: 0, pos, veh, owner: p };
    if (veh) {                                                    // ride along with the vehicle (body-local offset)
      const b = veh.body, bq = _q.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w).invert();
      c.local = pos.clone().sub(new THREE.Vector3(b.position.x, b.position.y, b.position.z)).applyQuaternion(bq);
      c.localQ = bq.clone().multiply(mesh.quaternion);
    }
    list.push(c);
    C.stock--;
    play('charge_plant', pos);
    ui.toast(`SPRENGLADUNG GESETZT – ${CHARGE.time} s`, '#ff9d2e');
    return c;
  };

  function detonate(c) {
    ctx.weapons.explode(c.pos.clone(), GRENADE.radius, GRENADE.damage, c.owner, { structure: GRENADE.structureDamage * CHARGE.structureMul });
    remove(c);
  }

  /** Per frame. */
  C.update = (dt) => {
    const st = ctx.input.state;
    if (st.charge) C.place();
    for (let i = list.length - 1; i >= 0; i--) {
      const c = list[i];
      if (ctx.match.over) { remove(c); continue; }
      if (c.veh) {
        const b = c.veh.body, q = _q.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
        c.pos.copy(c.local).applyQuaternion(q).add(_o.set(b.position.x, b.position.y, b.position.z));
        c.mesh.position.copy(c.pos);
        c.mesh.quaternion.copy(q).multiply(c.localQ);
      }
      c.t -= dt;
      c.beep -= dt;
      if (c.beep <= 0) {                                          // beeps get faster toward zero
        c.beep = Math.max(0.12, c.t * 0.22);
        play('charge_beep', c.pos);
        c.mesh.material.emissiveIntensity = 3;
        c.flash = 0.07;
      }
      if (c.flash > 0) { c.flash -= dt; if (c.flash <= 0) c.mesh.material.emissiveIntensity = 0; }
      if (c.t <= 0) detonate(c);
    }
    const p = ctx.player;
    ui.chipPart('charge', p && p.alive && !ctx.match.over ? `LADUNG ×${C.stock} [${codeLabel((ctx.settings.keys || {}).charge || 'KeyT')}]` : '');
  };
  return C;
}
