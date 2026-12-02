// Upper-floor fighting posts (Ausbaustufe 8, E5). Bots already walk stairs to every storey (multi-layer nav grid, tower
// graph in nav-tower.js); what was missing is a reason to go up. This module finds spots on upper storeys / roofs /
// tower galleries that look out of a window or over a parapet, and lets bots pick them as goals ('post'). At a post the
// bot holds its view toward the open direction (windows: glass does not block sight, bullets break the pane) and does
// not leave the post to approach an enemy that is not close.
// Scan is amortised over the first seconds (a few nodes per AI step), picking costs one pass over the post list.
import * as THREE from 'three';
import { PLAYER } from '../config.js';
import { TOWER as T } from '../levolution/consts.js';
import { LV } from '../levolution/tower/layout.js';
import { K } from './nav-base.js';

const EYE = PLAYER.height - PLAYER.eyeOffset;
const MIN_UP = 2.8, DIRS = 12, LOOK = 18, MAX_POSTS = 600;
const CELLS_PER_CALL = 500, NODES_PER_CALL = 4;
const MAX_WALK = 60, NEAR_END = 6;                         // distance window for picking
const _a = new THREE.Vector3(), _b = new THREE.Vector3();

export function createPosts(S) {
  const nav = S.nav, ph = S.ctx.physics;
  const list = [], queue = [];
  let cursor = 0, towerDone = false, shuffled = false;

  /** View score of a standing spot: open directions out of 12 (sight lines of 18 m to the ground), best direction as yaw. */
  function view(x, y, z) {
    _a.set(x, y + EYE, z);
    const open = new Array(DIRS).fill(false);
    let n = 0;
    for (let i = 0; i < DIRS; i++) {
      const ang = (i / DIRS) * Math.PI * 2, tx = x + Math.sin(ang) * LOOK, tz = z + Math.cos(ang) * LOOK;
      _b.set(tx, Math.max(ph.heightAt(tx, tz), y - 7) + 1.0, tz);
      if (ph.lineOfSight(_a, _b)) { open[i] = true; n++; }
    }
    if (!n) return null;
    // widest run of open directions (circular) -> its middle is where the bot looks
    let best = 0, bestAt = 0;
    for (let s = 0; s < DIRS; s++) {
      if (!open[s] || open[(s + DIRS - 1) % DIRS] && n < DIRS) continue;
      let len = 0;
      while (len < DIRS && open[(s + len) % DIRS]) len++;
      if (len > best) { best = len; bestAt = s; }
    }
    const mid = ((bestAt + (best - 1) / 2) / DIRS) * Math.PI * 2;
    return { n, yaw: Math.atan2(-Math.sin(mid), -Math.cos(mid)) };           // yaw convention: 0 looks toward -z
  }

  function addPost(x, y, z, node, tower) {
    if (list.length >= MAX_POSTS) return;
    const v = view(x, y, z);
    if (!v) return;
    list.push({ x, y, z, node, tower, yaw: v.yaw, score: v.n, dead: false });
  }

  function addTowerPosts() {
    const tw = nav.tower;
    if (!tw || towerDone) return;
    towerDone = true;
    const lg = tw.nodes;
    for (let i = 1; i < lg.length; i++) {
      const n = lg[i], r = Math.hypot(n.x - T.x, n.z - T.z), g0 = ph.heightAt(T.x, T.z);
      if (Math.abs(r - 2.25) > 0.15) continue;                                    // gallery ring nodes (r 2.25), not stair steps
      const rel = n.y - g0;
      if (Math.abs(rel - LV.l1) > 0.3 && Math.abs(rel - LV.l2) > 0.3) continue;
      if (i % 3) continue;                                                        // every third ring node (~8 posts per floor)
      addPost(n.x, n.y, n.z, i, true);
    }
  }

  /** Is the post still usable (storey not collapsed / tower standing)? */
  function valid(p) {
    if (p.dead) return false;
    if (p.tower) return !!(nav.tower && nav.tower.active);
    const nd = p.node;
    if (!nav.reach[nd] || Math.abs(nav.sh[nd] - p.y) > 0.25 || Math.abs(nav.sx[nd] - p.x) > 0.01) { p.dead = true; return false; }
    return true;
  }

  /** Does the nav grid lead all the way to the post (not a partial path to the nearest node)? One search per chosen post. */
  function reachable(bot, p) {
    const q = nav.findPath(bot.position.x, bot.position.z, bot.position.y, p.x, p.z, p.y);
    return !!q && !q.partial && q.length > 0 && Math.abs(q.h[q.h.length - 1] - p.y) < 1.2;
  }

  const load = (p) => { let n = 0; for (const b of S.bots) if (b.alive && b.post === p && b.goalMode === 'post') n++; return n; };

  const api = {
    list,
    /** Called every AI step: advances the scan a little. */
    update() {
      if (!nav.built) return;
      addTowerPosts();
      const N = nav.n * nav.n;
      for (let k = 0; k < CELLS_PER_CALL && cursor < N; k++, cursor++) {
        const ix = cursor % nav.n, iz = (cursor / nav.n) | 0;
        if ((ix & 1) || (iz & 1) || nav.sn[cursor] < 2) continue;                 // 4 m spacing, only columns with more than the ground
        for (let l = 0; l < nav.sn[cursor]; l++) {
          const nd = cursor * K + l;
          if (nav.sg[nd] || !nav.reach[nd] || nav.sh[nd] - nav.gh[cursor] < MIN_UP) continue;
          queue.push(nd);
        }
      }
      if (cursor < N) return;                                                     // whole grid collected first, then a random order: posts spread over the map
      if (!shuffled) { shuffled = true; for (let i = queue.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; const t = queue[i]; queue[i] = queue[j]; queue[j] = t; } api.candidates = queue.length; }
      for (let k = 0; k < NODES_PER_CALL && queue.length; k++) {
        const nd = queue.pop();
        addPost(nav.sx[nd], nav.sh[nd], nav.sz[nd], nd, false);
      }
    },

    /** Maybe choose a post for this bot (a fraction of goal decisions). Returns the post or null. */
    choose(bot) {
      if (!list.length || bot.role !== 'rifle' || bot.rpgRole) return null;
      const flag = S.objective && bot.objFlag && bot.objRole !== 'roam' ? bot.objFlag : null;
      const p0 = (flag && bot.objRole === 'defend' ? 0.3 : 0.17) * (1.4 - bot.aggr);
      if (Math.random() > p0) return null;
      const px = bot.position.x, pz = bot.position.z;
      let tot = 0, pick = null;
      const ws = api._w || (api._w = []), ps = api._p || (api._p = []);
      ws.length = 0; ps.length = 0;
      for (const p of list) {
        if (p === bot.post || p.dead) continue;
        const d = Math.hypot(p.x - px, p.z - pz);
        if (d > MAX_WALK || d < NEAR_END) continue;
        if (flag && Math.hypot(p.x - flag.x, p.z - flag.z) > 45) continue;       // objective bots keep to their flag
        if (!valid(p) || p.badUntil > S.time) continue;
        const w = (0.5 + Math.min(1.2, p.score / 4)) * Math.exp(-d / 35) / (1 + load(p) * 2.5);
        ws.push(w); ps.push(p); tot += w;
      }
      if (!ps.length) return null;
      let r = Math.random() * tot;
      for (let i = 0; i < ps.length; i++) { r -= ws[i]; if (r <= 0) { pick = ps[i]; break; } }
      pick = pick || ps[ps.length - 1];
      if (!pick.tower && !reachable(bot, pick)) { pick.badUntil = S.time + 90; return null; }   // roof post on another height without a way there (plank bridge gap): skip it
      return pick;
    },

    /** Make the post the bot's goal. The tower graph is not part of the grid: its posts skip the grid snapping. */
    go(bot, p, setGoal) {
      if (p.tower) { bot.gx = p.x; bot.gz = p.z; bot.gy = p.y; bot.goalActive = true; bot.goalMode = 'post'; bot.stuckCount = 0; }
      else setGoal(bot, p.x, p.z, 'post', S, p.y);
      bot.post = p; bot.goalYaw = p.yaw;
    },

    /** Bot got stuck on the way to a post (neighbour roof at another height): mute that post for 2 min so nobody picks it again. */
    giveUp(bot) { if (bot.post) bot.post.badUntil = S.time + 120; bot.post = null; },

    /** Bot stands at its post and the enemy is not on top of it: stay and shoot (no strafing / approaching). */
    holding(bot, e) {
      const p = bot.post;
      if (!p || S.time > bot.postUntil || bot.health < 40) return false;
      if (Math.hypot(p.x - bot.position.x, p.z - bot.position.z) > 2.6 || Math.abs(p.y - bot.position.y) > 1.4) return false;
      if (Math.hypot(e.position.x - bot.position.x, e.position.z - bot.position.z) < 6 && Math.abs(e.position.y - bot.position.y) < 2.5) return false;
      bot.wantSpeed = 0;
      bot.wantCrouch = bot.combatCrouch;
      return true;
    },
  };
  return api;
}
