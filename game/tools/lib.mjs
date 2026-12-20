// Shared helpers for the quality tools (sweep, lowmem, berlin-stuck, menu-check, nightly).
// Static server for game/, headless Chromium (SwiftShader), error collection, tiny CLI helpers.
// smoke.mjs stays standalone on purpose (it is the reference scenario runner).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
export const GAME_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const TOOLS_DIR = path.dirname(fileURLToPath(import.meta.url));

export async function loadChromium() {
  try { return require('playwright').chromium; } catch { return (await import('playwright')).chromium; }
}

/** Tiny CLI parser: --name value, --flag (names listed in `flags` take no value), everything else is positional. */
export function cli(flags = [], argv = process.argv.slice(2)) {
  const o = {}, pos = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { pos.push(a); continue; }
    const k = a.slice(2);
    if (flags.includes(k)) o[k] = true; else o[k] = argv[++i];
  }
  return { opt: (k, d) => (o[k] !== undefined ? o[k] : d), flag: (k) => !!o[k], pos };
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };

export async function startServer(root = GAME_ROOT) {
  const server = http.createServer((req, res) => {
    const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const f = path.join(root, u === '/' ? 'index.html' : u);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { port: server.address().port, close: () => server.close() };
}

/**
 * Open the game in headless Chromium.
 *  query     URL query (default quality low); test=1 is always added
 *  menu      true = stay in the main menu (no autostart)
 *  init      script (string or function) run before any page script (e.g. fake navigator values)
 *  jsFlags   extra V8 flags, e.g. '--max-old-space-size=384'
 *  chromeArgs extra Chromium switches, e.g. ['--enable-precise-memory-info']
 *  viewport  { width, height }
 * Returns { page, errors, logs, crashed, url, waitStart(), close() }.
 */
export async function openGame({ query = 'd=medium&t=5&q=low', menu = false, init = null, jsFlags = '', chromeArgs = [], viewport = { width: 1280, height: 720 } } = {}) {
  const chromium = await loadChromium();
  const srv = await startServer();
  const args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
  if (jsFlags) args.push('--js-flags=' + jsFlags);
  args.push(...chromeArgs);
  const browser = await chromium.launch({ args });
  const context = await browser.newContext({ viewport });
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  const g = { page, context, browser, errors: [], logs: [], crashed: false, t0: Date.now() };
  const stamp = () => ((Date.now() - g.t0) / 1000).toFixed(1);
  page.on('console', (m) => {
    if (m.type() === 'error') g.errors.push(`[${stamp()}s] ${m.text()}`);
    else if (m.type() === 'warning' || m.type() === 'log') g.logs.push(m.text());
  });
  page.on('pageerror', (e) => g.errors.push(`[${stamp()}s] PAGEERROR ${e.message}`));
  page.on('requestfailed', (r) => g.errors.push(`[${stamp()}s] REQUESTFAILED ${r.url()}`));
  page.on('crash', () => { g.crashed = true; g.errors.push(`[${stamp()}s] PAGE CRASHED`); });
  g.url = `http://127.0.0.1:${srv.port}/index.html?test=1&${query}${menu ? '' : '&autostart=1'}`;
  g.waitStart = (timeout = 90000) => page.waitForFunction(() => window.__game && window.__game.match && window.__game.hud, null, { timeout })
    .then(() => true, () => { g.errors.push('TIMEOUT waiting for game start'); return false; });
  g.close = async () => { await browser.close().catch(() => {}); srv.close(); };
  await page.goto(g.url);
  return g;
}

/** Write a line (or lines) to a log file, creating the folder when needed. */
export function appendLog(file, text) {
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  fs.appendFileSync(file, text.endsWith('\n') ? text : text + '\n');
}
