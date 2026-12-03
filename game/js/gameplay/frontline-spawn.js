// Vorposten + vorderer Spawn der Frontlinie (E3). Je Stützpunkt steht ein zerstörbarer Vorposten (Prop 'outpost',
// destruct/b-outpost.js). Hält ein Team den Stützpunkt forward.minHeld Sekunden voll, wird er sein vorderer Spawn:
// 'share' der Wiederbelebungen landen am Vorposten, der dem Gegner am nächsten liegt (Rest: Basis).
// Fällt der Vorposten aus, entfällt der Spawn dort, bis der Stützpunkt neu erobert wird (dann Spawn um die Fahne).
import { SPAWNS } from '../world/layout.js';
import { FRONTLINE } from './frontline-rules.js';

const F = FRONTLINE.forward;

export function createForward(fl) {
  const ctx = fl.match.ctx, ph = ctx.physics;
  const OFFSET = 7.5;                                    // Vorposten steht so weit von der Fahne weg (im Eroberungsradius)

  // Standort je Stützpunkt: flachster Platz auf 8 Richtungen, nicht im Wasser
  for (const post of fl.posts) {
    let best = null, bs = Infinity;
    if (post.outpost) {                                  // Kartendaten: fester, geprüfter Standort
      const o = post.outpost;
      best = { x: o.x, z: o.z, y: ph.heightAt(o.x, o.z), rot: o.rot || 0 };
    } else for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.4, x = post.x + Math.cos(a) * OFFSET, z = post.z + Math.sin(a) * OFFSET;
      const y = ph.heightAt(x, z);
      const s = (y < -0.6 ? 100 : 0) + Math.abs(y - post.y) + Math.abs(ph.heightAt(x + 1.5, z) - y) + Math.abs(ph.heightAt(x, z + 1.5) - y);
      if (s < bs) { bs = s; best = { x, z, y, rot: a }; }
    }
    post.outpost = { ...best, obj: null, alive: true };
    post.spawnReady = false;
  }

  const centroid = (team) => {
    const l = SPAWNS[team];
    return { x: l.reduce((s, p) => s + p.x, 0) / l.length, z: l.reduce((s, p) => s + p.z, 0) / l.length };
  };
  const byId = (id) => fl.posts.find((p) => p.id === id);

  const FW = {
    /** Props für destruct.build (vor dem Bauen an PROPS anhängen). */
    outpostProps: () => fl.posts.map((p) => ({ type: 'outpost', x: p.outpost.x, z: p.outpost.z, rot: p.outpost.rot, postId: p.id })),
    outpostBuilt(id, obj) { const p = byId(id); if (p) p.outpost.obj = obj; },
    outpostDestroyed(id) {
      const p = byId(id);
      if (!p || !p.outpost.alive) return;
      p.outpost.alive = false; p.outpostDown = true; p.spawnReady = false;
      ctx.events.emit('outpostDestroyed', { post: p });
    },
    /** Besitzerwechsel / neutral: Spawn-Bedingung beginnt neu, ein zerstörter Vorposten gilt als ersetzt (Spawn um die Fahne). */
    onOwnerChange(post) { post.spawnReady = false; post.held = 0; post.outpostDown = false; },
    /** Pro Frame: Stützpunkte, die lange genug voll gehalten wurden, werden vordere Spawns. */
    update() {
      for (const p of fl.posts) {
        if (!p.spawnReady && p.owner && !p.outpostDown && p.held >= F.minHeld) {
          p.spawnReady = true;
          ctx.events.emit('forwardSpawn', { post: p, team: p.owner });
        }
      }
    },
    /** Stützpunkte, an denen das Team gerade wiederbeleben darf, vorderster (nächster zur Gegner-Basis) zuerst. */
    readyPosts(team) {
      const en = centroid(team === 'A' ? 'B' : 'A');
      return fl.posts.filter((p) => p.owner === team && p.spawnReady)
        .sort((a, b) => Math.hypot(a.x - en.x, a.z - en.z) - Math.hypot(b.x - en.x, b.z - en.z));
    },
    /** {x, z} am vordersten eigenen Vorposten (oder null = normaler Basis-Spawn). */
    pickSpawn(team) {
      if (Math.random() > F.share) return null;
      const post = FW.readyPosts(team)[0];
      if (!post) return null;
      const c = post.outpost.alive ? post.outpost : post;
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * Math.PI * 2, r = F.spawnRing[0] + Math.random() * (F.spawnRing[1] - F.spawnRing[0]);
        const x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r, y = ph.heightAt(x, z);
        if (y < -0.8 || ph.overlapSphere(x, y + 0.9, z, 0.7).length) continue;
        if (fl.match.actors.some((o) => o.alive && o.team !== team && Math.hypot(o.position.x - x, o.position.z - z) < F.enemyClearance)) continue;
        return { x, z };
      }
      return null;
    },
  };
  return FW;
}
