// Headless smoke test: serves game/, opens it in Chromium, collects console errors,
// measures frames, optionally runs a script in the page, saves a screenshot.
//
// Usage: node game/tools/smoke.mjs [--seconds 6] [--query "d=hard&t=5"]
//                                  [--shot out.png] [--eval "js expression run after start"]
//                                  [--menu]   (do not autostart, screenshot the menu; --eval runs in the menu)
//                                  [--size 640x360]  (browser window; default 1280x720; small windows make SwiftShader render Hoch/Ultra at all)
//                                  [--canvas out.png]  (draws one frame and saves the WebGL canvas only, no HUD; works when --shot times out on very slow software GL)
//                                  [--errlog file.log]  (append one line per console error: time in s, map, mode, text, place; default off)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = await import('playwright')); }

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : def; };
const flag = (name) => args.includes('--' + name);

const seconds = parseFloat(opt('seconds', '6'));
const shot = opt('shot', null);
const evalExpr = opt('eval', null);
const menu = flag('menu');
const query = opt('query', 'd=medium&t=5&q=low');
const errlog = opt('errlog', null);
const canvasShot = opt('canvas', null);
const [vw, vh] = String(opt('size', '1280x720')).split('x').map((n) => parseInt(n, 10) || 0);
const errLines = [];   // error collector (only written with --errlog)
const t0 = Date.now();
const noteError = (text, where) => {
  if (!errlog) return;
  const q = new URLSearchParams(query);
  const flat = String(text).split('\n')[0].slice(0, 300);
  errLines.push(`t=${((Date.now() - t0) / 1000).toFixed(1)}s map=${q.get('map') || 'jungle'} mode=${q.get('m') || 'tdm'} q=${q.get('q') || 'low'} | ${flat} | ${where || '?'}`);
};

const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let f = path.join(root, u === '/' ? 'index.html' : u);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const context = await browser.newContext({ viewport: { width: vw || 1280, height: vh || 720 } });
const page = await context.newPage();
const errors = [];
const fail = (text) => { errors.push(text); noteError(text, 'smoke'); };   // timeouts / eval errors
const logs = [];
page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); const l = m.location(); noteError(m.text(), l && l.url ? `${l.url.split('/').slice(-2).join('/')}:${l.lineNumber}` : null); } else if (m.type() === 'warning' || m.type() === 'log') logs.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => { errors.push('PAGEERROR ' + e.message + '\n' + (e.stack || '')); const at = String(e.stack || '').split('\n').find((l) => /\.js:\d+/.test(l)); noteError('PAGEERROR ' + e.message, at ? at.trim().replace(/^at /, '').split('/').slice(-2).join('/') : null); });
page.on('requestfailed', (r) => { errors.push('REQUESTFAILED ' + r.url()); noteError('REQUESTFAILED', r.url().split('/').slice(-2).join('/')); });

const url = `http://127.0.0.1:${port}/index.html?test=1&${query}${menu ? '' : '&autostart=1'}`;
await page.goto(url);
let result = {};
if (!menu) {
  await page.waitForFunction(() => window.__game && window.__game.match && window.__game.hud, null, { timeout: 60000 }).catch(() => fail('TIMEOUT waiting for game start'));
  await page.evaluate(() => {
    window.__frames = 0;
    const f = () => { window.__frames++; requestAnimationFrame(f); };
    requestAnimationFrame(f);
  });
  if (evalExpr) {
    try { result.eval = await page.evaluate(evalExpr); } catch (e) { fail('EVAL ' + e.message); }
  }
  await page.waitForTimeout(seconds * 1000);
  result.fps = await page.evaluate((s) => (window.__frames / s).toFixed(1), seconds);
  result.state = await page.evaluate(async () => {
    const g = window.__game; if (!g) return null;
    return {
      scenario: [(await import('./js/maps/active.js')).MAP_VARIANT, g.match.mode, g.settings.quality].join('/'),
      score: g.match.score, timeLeft: Math.round(g.match.timeLeft), actors: g.match.actors.length,
      alive: g.match.actors.filter((a) => a.alive).length,
      player: { pos: g.player.position.toArray().map((v) => +v.toFixed(2)), health: g.player.health, alive: g.player.alive },
      drawCalls: (g.render.composer && g.render.sceneStats || g.renderer.info.render).calls, triangles: (g.render.composer && g.render.sceneStats || g.renderer.info.render).triangles,
    };
  });
} else {
  await page.waitForTimeout(1500);
  if (evalExpr) { // menu mode: the expression may click through the menu / options screen; it may return a promise
    try { result.eval = await page.evaluate(evalExpr); await page.waitForTimeout(400); } catch (e) { fail('EVAL ' + e.message); }
  }
}
if (errlog && errLines.length) { fs.mkdirSync(path.dirname(path.resolve(errlog)), { recursive: true }); fs.appendFileSync(errlog, errLines.join('\n') + '\n'); }
if (canvasShot && !menu) {
  const b64 = await page.evaluate(() => { const g = window.__game; g.render.render(); return g.renderer.domElement.toDataURL('image/png').split(',')[1]; }).catch((e) => { fail('CANVAS ' + e.message); return null; });
  if (b64) { fs.mkdirSync(path.dirname(path.resolve(canvasShot)), { recursive: true }); fs.writeFileSync(canvasShot, Buffer.from(b64, 'base64')); }
}
if (shot) await page.screenshot({ path: shot, timeout: 120000 });
console.log(JSON.stringify({ url, ...result, errors, logs: logs.slice(0, 15) }, null, 2));
await browser.close();
server.close();
process.exit(errors.length ? 1 : 0);
