// Bühne für Leistungstest (benchmark.js) und Einmessen (tune-run.js): feste Kamerafahrt, gleiche Truppen vor der Kamera, Anzeige oben, Eingaben gesperrt.
import { simulate } from './test-hooks.js';

const CROWD = 48;

/** Keine Taste erreicht das Spiel (Gadget-Wahl würde speichern, Karte und Draufsicht verfälschen die Messung). Esc = abbrechen, in der Pause normal.
 *  Schon beim Laden der Seite anmelden: vor allen Tasten-Lauschern des Spiels, auch denen mit capture (ui/rts). live() = laufende Messung oder null. */
export function guardKeys(live, abort) {
  window.addEventListener('keydown', (e) => {
    const l = live();
    if (!l || l.done || l.paused || /^F\d/.test(e.code)) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (e.code === 'Escape') abort();
  }, true);
}

/** where() = { p: Stelle, t: Sekunden an dieser Stelle }. */
export function createStage(ctx, where, abort) {
  const pl = ctx.player;
  const bar = document.createElement('div');
  bar.id = 'bench-bar';
  bar.innerHTML = '<span></span><button type="button">ABBRECHEN</button>';
  const shield = document.createElement('div');   // fängt Klicks und Berührungen ab, solange die Messung läuft
  shield.id = 'bench-shield';
  document.body.append(shield, bar);
  const say = (s) => { bar.firstChild.textContent = s; };
  bar.lastChild.onclick = () => abort();

  // Der Spieler wird zur Kamera: unverwundbar, ohne Eingaben, auf der festen Fahrt.
  pl.protectTimer = 1e9;
  pl.update = (dt) => {
    const { p, t } = where(), fwd = p.go * t, yaw = p.yaw + 0.35 * Math.sin(t * 0.55);
    const x = p.x - Math.sin(p.yaw) * fwd, z = p.z - Math.cos(p.yaw) * fwd, g = ctx.physics.heightAt(x, z);
    pl.protectTimer = 1e9; pl.velocity.set(0, 0, 0); pl.yaw = yaw; pl.pitch = p.pitch;
    pl.position.set(x, g + p.up - 1.7, z);
    ctx.camera.position.set(x, g + p.up, z);
    ctx.camera.rotation.set(p.pitch, yaw, 0, 'YXZ');
    ctx.camera.updateMatrixWorld(true);
  };

  /** Gleiche Szene bei jedem Test: 24 Soldaten je Seite vor der Kamera, eigene nah, Gegner dahinter. */
  function crowd(p) {
    const size = { A: 0, B: 0 };
    for (const b of ctx.ai.bots) {
      if (!b.alive || b.vehicle || size[b.team] >= CROWD / 2) continue;
      const k = size[b.team]++;
      for (let tr = 0; tr < 6; tr++) {
        const a = p.yaw + ((((k + tr * 7) * 0.618034) % 1) - 0.5) * 2, d = (b.team === pl.team ? 14 : 85) + (((k + tr * 5) * 0.41) % 1) * (b.team === pl.team ? 50 : 80);
        const x = p.x - Math.sin(a) * d, z = p.z - Math.cos(a) * d, y = ctx.physics.heightAt(x, z);
        if (y < 0.3 && tr < 5) continue;   // nicht ins Wasser
        b.position.set(x, y + 0.05, z); b.velocity.set(0, 0, 0); b.path = null; b.protectTimer = 1;
        break;
      }
    }
  }

  /** Vor dem Start: 20 s Zeitraffer, damit Fahrzeuge und Truppen unterwegs sind. */
  async function prepare(title, seconds = 20) {
    const limit = performance.now() + 25000;
    for (let s = 0; s < seconds && performance.now() < limit; s += 0.5) {
      say(`${title} · Schlacht wird vorbereitet … ${Math.round(s / seconds * 100)} %`);
      await new Promise((r) => setTimeout(r, 0));
      simulate(ctx, 0.5);
    }
  }

  return { say, shield, crowd, prepare, remove() { bar.remove(); shield.remove(); } };
}
