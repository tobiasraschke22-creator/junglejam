// Sabotageziel der Frontlinie (E4). Zahlen: FRONTLINE.sabotage in frontline-rules.js.
// Ein Sprengziel steht an einem gehaltenen Stützpunkt (Verteidiger = Besitzer). Ein Angreifer legt die Ladung
// (Benutzen-Taste halten, armTime), danach läuft der Zünder (fuse). Verteidiger im Radius entschärfen (Benutzen-Taste
// halten, defuseTime); solange jemand entschärft, steht der Zünder still. Sprengung: Granatenschaden (Bauwerke ×2) und
// pointsDetonate für die Angreifer; Entschärfung: pointsDefuse für die Verteidiger. Danach pauseAfter Sekunden Ruhe.
// Spieler (auch Netz-Gäste) müssen die Benutzen-Taste halten; Bots zählen, solange sie im Radius stehen (ai/objective.js schickt sie hin).
import * as THREE from 'three';
import { FRONTLINE } from './frontline-rules.js';
import { GRENADE } from '../config.js';
import { createSabView } from './frontline-sab-view.js';

const R = FRONTLINE.sabotage;
const STRUCT_MUL = 2;                                   // wie die Sprengladung (gameplay/charges.js)
const other = (t) => (t === 'A' ? 'B' : 'A');

export function createSabotage(fl) {
  const ctx = fl.match.ctx, ph = ctx.physics, ev = ctx.events;
  const play = (n, pos) => ctx.audio?.play?.(n, pos);
  let view = null, beep = 0, clock = 0, lastPost = null;
  const S = {
    wait: R.startDelay, active: false, armed: false, post: null, x: 0, y: 0, z: 0,
    attacker: null, defender: null, plant: 0, fuse: 0, defuse: 0, defusing: false, planting: false, planter: null,
    near: { att: 0, def: 0 },           // Zahl der Angreifer / Verteidiger im Radius (für HUD)
  };

  function near(a) {
    return a.alive && !a.vehicle && Math.hypot(a.position.x - S.x, a.position.z - S.z) <= R.radius && Math.abs(a.position.y - S.y) <= 2.5;
  }
  /** Spieler müssen die Benutzen-Taste halten, Bots zählen allein durchs Dastehen. */
  const acting = (a) => (a === ctx.player ? !!ctx.input?.state.useHeld : a.netUse ?? true);   // netUse: Taste eines Netz-Gastes (net/sync/frontline-orders.js)

  /** Ziel waehlen, das die Angreifer erreichen koennen: kleinster mittlerer Abstand der 8 naechsten Angreifer, Verteidiger in 40 m kosten Meter. */
  const berlin = ctx.settings.map==='berlin';
  function attackers(post) {
    return fl.match.actors.filter(a => a.alive && !a.vehicle && a.team===other(post.owner))
      .map(a=>({dx:a.position.x-post.x,dz:a.position.z-post.z}))
      .map(v=>({...v,d:Math.hypot(v.dx,v.dz)})).sort((a,b)=>a.d-b.d);
  }
  function pickPost(posts) {
    let best = null, bs = Infinity;
    for (const p of posts) {
      const atk = other(p.owner), ds = [];
      let defN = 0;
      for (const a of fl.match.actors) {
        if (!a.alive || a.vehicle) continue;
        const d = Math.hypot(a.position.x - p.x, a.position.z - p.z);
        if (a.team === atk) ds.push(d); else if (d < 40) defN++;
      }
      ds.sort((x, y) => x - y);
      const top = ds.slice(0, 8);
      const nearest = top[0] ?? 999;
      const sc = nearest * 3 + (top.length ? top.reduce((s, v) => s + v, 0) / top.length : 999) + defN * 3 + Math.random() * 15 + (p === lastPost ? 80 : 0);   // zuletzt verwaistes Ziel nicht gleich wieder
      if (sc < bs) { bs = sc; best = p; }
    }
    return best;
  }

  function create() {
    const posts = fl.posts.filter((p) => p.owner);
    if (!posts.length) return false;
    const post = pickPost(posts);
    const nav = ctx.ai?.S?.nav;
    const node = {};
    // Nord's three flags span 430 m. Link each to a separate road station.
    // Use the contested edge of the Berlin square, then fall back to the flag.
    const approach = berlin && attackers(post)[0];
    const scale = approach ? Math.min(1, 8 / Math.max(.1,approach.d)) : 0;
    const road = approach ? [post.x+scale*approach.dx,post.z+scale*approach.dz] : ctx.settings.map==='gebirge' ? ({
      A: [-54,-64], E: [54,64], C: post.owner==='B'?[-44,-40]:[44,40]
    })[post.id] : ctx.settings.map==='frontline-nord' && ({
      A: [-110,15], C: [110,-15], B: post.owner==='B'?[-72,0]:[72,0]
    })[post.id];
    let spot = null;
    for (let i = 0; i < 32 && !spot; i++) {
      const origin = road && i<24 ? road : [post.x,post.z];
      const a = i * 2.399963, r = Math.min(10, i * R.siteRing / 10);
      const x = origin[0] + Math.cos(a) * r, z = origin[1] + Math.sin(a) * r, y = ph.heightAt(x, z);
      if (berlin && Math.hypot(x-post.x,z-post.z)>9) continue;
      if (y <= -0.8 || ph.overlapSphere(x, y + 0.5, z, 0.6).length) continue;
      if (nav?.built && (!nav.isSafeAt(x, z) || !nav.nearestFree(x, z, node, 2, y, true)
          || Math.hypot(node.x - x, node.z - z) > Math.min(3,R.radius))) continue;
      spot = { x, y, z };
    }
    if (!spot) { lastPost = post; return false; }
    S.age = 0;
    Object.assign(S, { active: true, armed: false, post, plant: 0, fuse: 0, defuse: 0, defusing: false, planting: false, planter: null, ...spot });
    S.defender = post.owner; S.attacker = other(post.owner);
    view = createSabView(ctx.scene, S.x, S.y, S.z, ph, R.radius);
    ev.emit('sabotageSpawned', { post, attacker: S.attacker });
    return true;
  }

  function finish(kind) {
    view?.dispose(); view = null;
    S.active = false; S.armed = false; S.wait = R.pauseAfter;
    S.plant = 0; S.defuse = 0; S.defusing = false; S.planting = false;
    ev.emit(kind, { post: S.post, team: kind === 'sabotageDetonated' ? S.attacker : S.defender });
  }

  function detonate() {
    const pos = { x: S.x, y: S.y + 0.25, z: S.z };
    const planter = S.planter?.team === S.attacker ? S.planter : fl.match.actors.find((a) => a.team === S.attacker && a.alive) || null;
    fl.match.score[S.attacker] += R.pointsDetonate;
    finish('sabotageDetonated');
    ctx.weapons.explode(new THREE.Vector3(pos.x, pos.y, pos.z), GRENADE.radius, GRENADE.damage, planter, { structure: GRENADE.structureDamage * STRUCT_MUL });
  }

  S.update = (dt) => {
    clock += dt;
    if (fl.match.over || ctx.settings.mode === 'sandbox') return;
    if (!S.active) {
      S.wait -= dt;
      if (S.wait <= 0 && !create()) S.wait = 2;          // noch kein Stützpunkt im Besitz: später erneut versuchen
      return;
    }
    if (!S.armed) {                                      // Besitzer gewechselt: Rollen neu; neutral = Ziel entfällt
      const o = S.post.owner;
      if (!o && S.plant <= 0) { view?.dispose(); view = null; S.active = false; S.wait = 5; return; }
      if (o && o !== S.defender) { S.defender = o; S.attacker = other(o); S.plant = 0; }
    }
    let att = 0, def = 0, lead = null, defActing = false, minAtk = Infinity;
    for (const a of fl.match.actors) {
      if (a.alive && !a.vehicle && a.team === S.attacker) minAtk = Math.min(minAtk, Math.hypot(a.position.x - S.x, a.position.z - S.z));
      if (!near(a)) continue;
      if (a.team === S.attacker) { att++; if (acting(a)) { lead = a; } }
      else { def++; if (acting(a)) defActing = true; }
    }
    S.near.att = att; S.near.def = def;
    // The city blocks are much closer than the mountain bases. Reassign
    // idle sites sooner, without interrupting an approach or planting.
    if (berlin && !S.armed && !lead && S.plant<=0 && S.age>22 && minAtk>18 &&
        fl.posts.some(p=>p!==S.post && p.owner && attackers(p)[0]?.d<16)) {
      lastPost=S.post; view?.dispose(); view=null; S.active=false; S.wait=.25; return;
    }
    // Prefer a newly contested post to a distant, idle objective. Never move an ongoing interaction.
    if (!S.armed && !lead && S.plant <= 0 && S.age > 20 && minAtk > 42 &&
        fl.posts.some(p => p !== S.post && p.owner && fl.match.actors.some(a =>
          a.alive && !a.vehicle && a.team !== p.owner && Math.hypot(a.position.x-p.x,a.position.z-p.z)<18))) {
      lastPost = S.post; view?.dispose(); view = null; S.active = false; S.wait = .25; return;
    }
    // Ziel unerreichbar (zu weit weg oder kein Angreifer kommt durch): neues Ziel an anderer Stelle, das Angreifer erreichen koennen
    if (!S.armed && !lead && S.plant <= 0 && ((S.age += dt) > (berlin ? 65 : R.relocateAfter) || (S.age > R.farAfter && minAtk > R.farDist))) {
      lastPost = S.post; view?.dispose(); view = null; S.active = false; S.wait = 2; return;
    }
    if (!S.armed) {
      S.planting = !!lead;
      if (lead) { S.planter = lead; S.plant = Math.min(1, S.plant + dt / R.armTime); }
      else S.plant = Math.max(0, S.plant - dt / R.armTime * 0.5);
      if (S.plant >= 1) {
        S.armed = true; S.fuse = R.fuse; S.defuse = 0; S.planting = false; beep = 0;
        play('charge_plant', S); ev.emit('sabotageArmed', { post: S.post, team: S.attacker });
      }
    } else {
      S.defusing = defActing;
      if (defActing) S.defuse = Math.min(1, S.defuse + dt / R.defuseTime);
      else S.defuse = Math.max(0, S.defuse - dt / R.defuseTime * 0.5);
      if (!(defActing && R.pauseWhileDefusing)) S.fuse -= dt;
      beep -= dt;
      if (beep <= 0) { beep = Math.max(0.15, S.fuse * 0.05); play('charge_beep', S); }
      if (S.defuse >= 1) { fl.match.score[S.defender] += R.pointsDefuse; finish('sabotageDefused'); return; }
      if (S.fuse <= 0) { detonate(); return; }
    }
    view?.set(S.armed ? (S.defusing ? 'defusing' : 'armed') : 'idle', clock, S.fuse);
  };

  /** Ziel für einen Objective-Bot am Stützpunkt f: Angreifer zum Legen, Verteidiger zum Entschärfen (sonst null). */
  S.botGoal = (bot, f) => {
    if (!S.active || f !== S.post) return null;
    const go = (bot.team === S.attacker && !S.armed) || (bot.team === S.defender && S.armed);
    return go ? { x: S.x + (Math.random() - 0.5) * 1.6, z: S.z + (Math.random() - 0.5) * 1.6, y: S.y } : null;
  };

  S.dispose = () => { view?.dispose(); view = null; };
  ev.on('matchEnd', S.dispose);
  return S;
}
