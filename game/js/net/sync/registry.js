// Verzeichnis aller Netz-Spieler (netId -> Akteur): der eigene Spieler plus entfernte Avatare. Zeichnet die Avatare.
import { createBotRenderer } from '../../ai/instancing.js';
import { RemoteAvatar } from './avatar.js';

export function createRegistry(ctx) {
  const byId = new Map();
  const avatars = [];
  let renderer = null;

  const ensureRenderer = () => {
    if (renderer) return renderer;
    // gleiche Figur und gleiches Material wie die Bots; eigene Instanz-Meshes nur fuer die Avatare
    const mat = ctx.ai?.S?.botRender?.meshes?.torso?.material;
    const fake = { ctx, bots: avatars, material: mat };
    renderer = createBotRenderer(fake, mat);
    return renderer;
  };

  const api = {
    avatars,
    material: () => ctx.ai?.S?.botRender?.meshes?.torso?.material,
    get(id) { return byId.get(id) || null; },
    idOf(actor) { return actor ? actor.netId || null : null; },
    setLocal(id, player) { player.netId = id; byId.set(id, player); },
    /** Avatar anlegen und in die Partie aufnehmen (Treffer, Teams, Bot-Ziele). */
    addAvatar({ id, name, team }) {
      let a = byId.get(id);
      if (a && a.isRemote) return a;
      ensureRenderer();
      a = new RemoteAvatar(ctx, { netId: id, name, team, material: api.material() });
      byId.set(id, a);
      avatars.push(a);
      ctx.match.add(a);
      return a;
    },
    removeAvatar(id) {
      const a = byId.get(id);
      if (!a || !a.isRemote) return;
      byId.delete(id);
      avatars.splice(avatars.indexOf(a), 1);
      const acts = ctx.match.actors, i = acts.indexOf(a);
      if (i >= 0) { acts.splice(i, 1); ctx.physics.actors = acts; }
      a.dispose();
    },
    update(dt, now) {
      const cam = ctx.camera.position;
      for (let i = 0; i < avatars.length; i++) avatars[i].update(dt, now, cam);
      if (renderer) renderer.update();
    },
    dispose() {
      for (const a of [...avatars]) api.removeAvatar(a.netId);
      if (renderer) { for (const k in renderer.meshes) { const m = renderer.meshes[k]; ctx.scene.remove(m); m.geometry.dispose(); m.dispose?.(); } renderer = null; }
      if (ctx.player && ctx.player.netId) ctx.player.netId = null;
      byId.clear();
    },
  };
  return api;
}
