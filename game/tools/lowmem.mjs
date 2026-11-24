// Low-memory start: fakes a weak device (navigator.deviceMemory 0.5 GB, 2 cores) and caps the V8 heap, starts from the main
// menu with quality low, clicks SPIELEN and checks that the match starts and runs a few seconds without errors or a crash.
//
// Usage: node game/tools/lowmem.mjs [--heap 384] [--mem 0.5] [--cores 2] [--map jungle|berlin] [--auto] [--seconds 5]
//   --heap  V8 old-space limit in MB (default 384); --auto = quality "auto" instead of "low" (reports what the hardware detection picks)
// Exit code 1 on any failure.
import { cli, openGame } from './lib.mjs';

const { opt, flag } = cli(['auto']);
const mem = parseFloat(opt('mem', '0.5')), cores = parseInt(opt('cores', '2'), 10), heap = opt('heap', '384');
const map = opt('map', 'jungle'), seconds = parseFloat(opt('seconds', '5'));
const q = flag('auto') ? 'auto' : 'low';

const init = `Object.defineProperty(navigator, 'deviceMemory', { get: () => ${mem} });
Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => ${cores} });`;
const g = await openGame({ query: `d=medium&t=3&q=${q}&map=${map}`, menu: true, init, jsFlags: `--max-old-space-size=${heap}` });
const fails = [];
const { page } = g;
try {
  await page.waitForSelector('#btn-play', { state: 'visible', timeout: 30000 });
  const menu = await page.evaluate(() => {
    const vis = (id) => { const e = document.getElementById(id); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.closest('.hidden'); };
    return { menu: vis('menu'), play: vis('btn-play'), mem: navigator.deviceMemory, cores: navigator.hardwareConcurrency };
  });
  if (!menu.menu || !menu.play) fails.push('menu or play button not visible');
  if (menu.mem !== mem) fails.push(`deviceMemory override not applied (${menu.mem})`);
  await page.click('#btn-play');
  if (!(await g.waitStart(120000))) fails.push('match did not start');
  else {
    const t1 = await page.evaluate(() => window.__game.time);
    await page.waitForTimeout(seconds * 1000);
    const s = await page.evaluate(() => {
      const c = window.__game, m = performance.memory;
      return {
        quality: c.quality.key, actors: c.match.actors.length, alive: c.match.actors.filter((a) => a.alive).length, time: +c.time.toFixed(1),
        playerAlive: c.player.alive, calls: (c.render.composer && c.render.sceneStats || c.renderer.info.render).calls, tris: (c.render.composer && c.render.sceneStats || c.renderer.info.render).triangles,
        heapMB: m ? Math.round(m.usedJSHeapSize / 1048576) : null, heapLimitMB: m ? Math.round(m.jsHeapSizeLimit / 1048576) : null,
        menuHidden: document.getElementById('menu').classList.contains('hidden'),
      };
    });
    if (!s.menuHidden) fails.push('menu still visible after start');
    if (!s.playerAlive) fails.push('player not alive');
    if (!(s.time > t1)) fails.push(`game time not advancing (${t1} -> ${s.time})`);
    if (q === 'low' && s.quality !== 'low') fails.push('quality is ' + s.quality);
    g.summary = `mem=${mem}GB cores=${cores} heapCap=${heap}MB(limit seen ${s.heapLimitMB}) map=${map} quality=${s.quality} actors=${s.actors} t=${s.time}s heapUsed=${s.heapMB}MB calls=${s.calls} tris=${s.tris}`;
  }
} catch (e) { fails.push('exception: ' + e.message.split('\n')[0]); }
if (g.crashed) fails.push('page crashed');
for (const e of g.errors) fails.push('console: ' + e.slice(0, 160));
await g.close();
console.log(`LOWMEM ${fails.length ? 'FAIL' : 'OK'} ${g.summary || ''}${fails.length ? '\n  ' + fails.join('\n  ') : ''}`);
process.exit(fails.length ? 1 : 0);
