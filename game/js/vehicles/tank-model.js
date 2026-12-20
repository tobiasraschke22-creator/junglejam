// Procedural main battle tank. Hull-local frame: -Z forward, origin = hull centre (see tank.js).
// Parts: hull (glacis, skirts, engine deck), running gear (tank-tracks.js), turret yawing about the ring,
// gun group pitching about the trunnion (barrel slides back on recoil), coax MG, commander hatch, team markings.
import * as THREE from 'three';
import { ModelBuilder, SOFT } from '../weapons/modelkit.js';
import { materials } from './jeep-model.js';
import { weatherPaint } from './paint.js';
import { TRACK, buildTrack, trackMaterials, addTrackPlate } from './tank-tracks.js';

export const TURRET_PIVOT = new THREE.Vector3(0, 0.55, 0.35);   // hull-local
export const GUN_PIVOT = new THREE.Vector3(0, 0.34, -1.55);      // turret-local
export const BARREL_LEN = 4.3;

let armor = null;
function armorMats(M, quality) {
  if (armor) return armor;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#56633a'; g.fillRect(0, 0, 128, 128);
  const blot = ['#3f4a2b', '#6e6a48', '#2f3a24', '#5f6f3c'];
  for (let i = 0; i < 38; i++) {
    g.fillStyle = blot[i % blot.length]; g.beginPath();
    g.ellipse(Math.random() * 128, Math.random() * 128, 6 + Math.random() * 16, 4 + Math.random() * 10, Math.random() * 3, 0, 7); g.fill();
  }
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`; g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(0.45, 0.45);
  armor = {
    camo: M.paint.clone(),
    plate: M.paint.clone(),
  };
  armor.camo.map = t; armor.camo.bumpMap = null; armor.camo.color.set(0xffffff); armor.camo.roughness = 0.75; armor.camo.metalness = 0.25;
  armor.plate.color.set(0x3f4a2e);
  if (quality !== 'low') { weatherPaint(armor.camo); weatherPaint(armor.plate); }   // clone() drops the shader patch of M.paint
  return armor;
}

export function buildTank(env, team, quality) {
  const M = materials(env, quality), A = armorMats(M, quality);
  const low = quality === 'low';
  const ts = M.team[team];
  const root = new THREE.Group();

  // ---------------------------------------------------------------- hull
  const hull = new THREE.Group();
  const hb = new ModelBuilder(low ? {} : SOFT);
  hb.profile(A.camo, [[-3.55, -0.5], [-3.55, -0.05], [-2.55, 0.5], [-0.9, 0.56], [2.5, 0.56], [3.4, 0.42], [3.45, -0.5]], 2.3, 0.05);
  hb.rbox(A.plate, 2.5, 0.5, 0.2, 0.05, 0, -0.18, -3.5, 0.5, 0, 0);                      // nose armour lip
  for (const s of [-1, 1]) {
    hb.rbox(A.camo, 0.92, 0.08, 6.9, 0.03, s * 1.54, 0.32, 0.05);                      // fenders over the tracks
    hb.rbox(A.camo, 0.07, 0.34, 5.6, 0.02, s * 1.98, 0.14, 0.2);                        // side skirts
    hb.rbox(M.dark, 0.5, 0.2, 0.22, 0.04, s * 0.86, 0.12, 3.5);                         // exhaust shrouds
    hb.cylY(M.dark, 0.1, 0.1, 0.35, s * 0.86, 0.3, 3.5, 8);
    hb.rbox(A.plate, 0.12, 0.22, 0.4, 0.03, s * 1.35, 0.4, -3.1);                        // fender flaps
    hb.rbox(M.dark, 0.34, 0.06, 0.12, 0.02, s * 0.68, 0.3, -3.36);                       // headlight guards
    hb.sphere(M.lamp, 0.06, s * 0.68, 0.32, -3.4, 1, 1, 0.7, 8);
  }
  hb.rbox(A.plate, 2.1, 0.12, 2.2, 0.04, 0, 0.62, 2.3);                                   // engine deck grille block
  for (let i = 0; i < 6; i++) hb.rbox(M.dark, 1.9, 0.02, 0.07, 0.01, 0, 0.7, 1.5 + i * 0.3);
  hb.rbox(A.plate, 0.5, 0.2, 0.4, 0.04, -0.55, 0.62, -1.6);                               // driver hatch
  hb.cylZ(M.dark, 0.03, 0.03, 1.3, 1.1, 0.72, 2.9, 6);                                    // spare tow cable roll
  hb.cylX(M.dark, 0.15, 0.7, 1.0, 0.63, 3.0, 8);
  // team markings: hull front stripe + side panels
  hb.rbox(ts, 1.5, 0.02, 0.22, 0.005, 0, 0.5, -2.2, 0.0, 0, 0);
  for (const s of [-1, 1]) hb.rbox(ts, 0.02, 0.18, 1.5, 0.005, s * 2.03, 0.14, -0.4);
  for (const s of [-1, 1]) addTrackPlate(hb, M, s);                                       // belt inner plates ride in the hull's dark mesh
  hb.build(hull);
  hull.children.forEach((m) => { m.frustumCulled = true; });
  root.add(hull);

  // ---------------------------------------------------------------- running gear
  const tm = trackMaterials(M, env);
  const tracks = [-1, 1].map((s, i) => {
    const t = buildTrack(M, tm[i], s, low);
    t.group.position.set(s * TRACK.x, 0, 0);
    root.add(t.group);
    return t;
  });

  // ---------------------------------------------------------------- turret
  const turret = new THREE.Group();
  turret.position.copy(TURRET_PIVOT);
  const tb = new ModelBuilder(low ? {} : SOFT);
  tb.profile(A.camo, [[-1.55, 0.02], [-1.75, 0.34], [-1.3, 0.78], [0.55, 0.86], [1.35, 0.74], [1.85, 0.4], [1.75, 0.02]], 2.1, 0.06);
  tb.rbox(A.camo, 1.5, 0.5, 0.9, 0.08, 0, 0.44, 1.95);                                       // bustle / ammo stowage
  tb.rbox(A.plate, 1.1, 0.5, 0.22, 0.05, 0, 0.36, -1.72);                                    // gun mantlet
  for (const s of [-1, 1]) {
    tb.rbox(A.plate, 0.1, 0.34, 0.9, 0.03, s * 1.08, 0.46, -0.1);                           // side stowage boxes
    for (let k = 0; k < 4; k++) tb.cylZ(M.dark, 0.06, 0.06, 0.2, s * 1.0, 0.6, -0.9 + k * 0.28, 6, 0, 0, 0);   // smoke dischargers
    tb.rbox(ts, 0.02, 0.2, 1.1, 0.005, s * 1.07, 0.55, 0.6);                                // team side panel
  }
  tb.rbox(ts, 0.9, 0.012, 0.7, 0.004, 0, 0.87, 0.9);                                         // roof recognition panel
  // commander cupola + sight + MG mount
  tb.cylY(A.plate, 0.34, 0.38, 0.2, 0.55, 0.9, 0.55, 12);
  tb.rbox(M.dark, 0.2, 0.14, 0.3, 0.03, -0.55, 0.9, -0.3);                                   // gunner sight
  tb.cylZ(M.dark, 0.025, 0.025, 0.8, 0.35, 1.12, 0.35, 6);                                   // commander MG
  tb.rbox(M.dark, 0.1, 0.12, 0.2, 0.02, 0.35, 1.08, 0.7);
  tb.cylY(M.dark, 0.012, 0.012, 1.7, -0.85, 1.65, 1.6, 4);                                   // whip antenna
  if (!low) {
    for (let i = 0; i < 6; i++) tb.rbox(M.dark, 0.25, 0.14, 0.05, 0.015, -0.9 + i * 0.35, 0.58, 2.45);   // stowage rack bars
    tb.rbox(M.canvas, 1.3, 0.2, 0.5, 0.06, 0, 0.78, 2.1);                                    // tarp roll
  }
  tb.build(turret);
  turret.children.forEach((m) => { m.frustumCulled = true; });

  // hatch lid (swings open when occupied) + commander
  const hatch = new THREE.Group();
  hatch.position.set(0.55, 1.0, 0.85);
  const hlb = new ModelBuilder();
  hlb.cylY(A.plate, 0.3, 0.3, 0.06, 0, 0, -0.3, 12);
  hlb.build(hatch);
  turret.add(hatch);
  const driver = new THREE.Group();
  const db = new ModelBuilder();
  db.rbox(M.canvas, 0.4, 0.45, 0.26, 0.07, 0, 0.0, 0);
  db.sphere(M.skin, 0.1, 0, 0.36, 0, 1, 1.1, 1, 10);
  db.sphere(ts, 0.125, 0, 0.4, 0, 1, 0.75, 1.05, 10);
  db.build(driver);
  driver.position.set(0.55, 0.95, 0.55);
  driver.visible = false;
  turret.add(driver);

  // ---------------------------------------------------------------- gun
  const gun = new THREE.Group();
  gun.position.copy(GUN_PIVOT);
  const barrel = new THREE.Group();            // slides on recoil
  const gb = new ModelBuilder();
  gb.cylZ(M.dark, 0.1, 0.12, BARREL_LEN, 0, 0, -BARREL_LEN / 2 - 0.15, 14);
  gb.cylZ(M.dark, 0.17, 0.17, 0.55, 0, 0, -2.4, 12);                                         // fume extractor
  gb.cylZ(M.dark, 0.16, 0.16, 0.38, 0, 0, -BARREL_LEN - 0.0, 10);                            // muzzle brake
  gb.rbox(M.dark, 0.46, 0.14, 0.34, 0.03, 0, 0, -BARREL_LEN - 0.0);
  gb.cylZ(M.dark, 0.15, 0.2, 0.5, 0, 0, 0.0, 12);                                            // breech housing at the mantlet
  gb.build(barrel);
  gun.add(barrel);
  const cb = new ModelBuilder();                                                              // coax MG beside the barrel
  cb.rbox(M.dark, 0.16, 0.16, 0.3, 0.03, 0.42, -0.02, -0.12);
  cb.cylZ(M.dark, 0.025, 0.03, 0.8, 0.42, -0.02, -0.6, 8);
  cb.build(gun);
  gun.children.forEach((m) => { m.frustumCulled = true; });
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, -BARREL_LEN - 0.3); barrel.add(muzzle);
  const mg = new THREE.Object3D(); mg.position.set(0.42, -0.02, -1.05); gun.add(mg);
  turret.add(gun);
  root.add(turret);

  root.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) o.frustumCulled = true; });   // barrel / hatch / driver parts cull on their own too
  if (!low) hull.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }), turret.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  return { root, hull, turret, gun, barrel, muzzle, mg, hatch, driver, tracks, materials: M, team: ts, armor: A };
}
