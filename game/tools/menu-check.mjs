// Menu and key check: opens the main menu and the options screen (all tabs) at 1280x720 and verifies
//   - every visible button has visible text (not empty, font size > 0, colour not transparent)
//   - every key binding row (Steuerung tab) shows a key name (not empty, not the "unbound" dash)
//   - no visible element lies outside the viewport (content inside a scrolling container may extend beyond it:
//     then the container itself must be inside the viewport)
//   - options open from the menu button and close again with "Zurück" and with Esc
//
// Usage: node game/tools/menu-check.mjs [--w 1280] [--h 720] [--shot folder]
// Exit code 1 on any finding.
import fs from 'node:fs';
import path from 'node:path';
import { cli, openGame } from './lib.mjs';

const { opt } = cli();
const W = parseInt(opt('w', '1280'), 10), H = parseInt(opt('h', '720'), 10);
const shotDir = opt('shot', null);

/** Runs in the page: checks everything visible inside the overlay `rootId`. */
function inspect(rootId, W, H) {
  const root = document.getElementById(rootId);
  const res = { buttons: 0, keyRows: 0, bad: [] };
  const name = (e) => (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).join('.') : '') || e.tagName.toLowerCase();
  const label = (e) => `${e.tagName.toLowerCase()}${name(e)}`;
  const shown = (e) => {
    for (let n = e; n && n !== document.body; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return false;
    }
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const scroller = (e) => {
    for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (/(auto|scroll)/.test(cs.overflowY + cs.overflowX) && (n.scrollHeight > n.clientHeight + 1 || n.scrollWidth > n.clientWidth + 1)) return n;
    }
    return null;
  };
  const inView = (r) => r.left >= -1 && r.top >= -1 && r.right <= W + 1 && r.bottom <= H + 1;
  for (const e of root.querySelectorAll('*')) {
    if (e.tagName === 'CANVAS' || e.tagName === 'OPTION' || !shown(e)) continue;
    const r = e.getBoundingClientRect();
    if (!inView(r)) {
      const sc = scroller(e);
      if (!sc) res.bad.push(`outside viewport: ${label(e)} [${Math.round(r.left)},${Math.round(r.top)} - ${Math.round(r.right)},${Math.round(r.bottom)}]`);
      else if (!inView(sc.getBoundingClientRect())) res.bad.push(`scroll container outside viewport: ${label(sc)}`);
    }
    if (e.tagName === 'BUTTON') {
      res.buttons++;
      const cs = getComputedStyle(e), txt = e.textContent.trim();
      const alpha = (/rgba\([^)]*,\s*([\d.]+)\)/.exec(cs.color) || [0, 1])[1];
      if (!txt) res.bad.push(`button without text: ${label(e)}`);
      else if (parseFloat(cs.fontSize) < 6 || parseFloat(alpha) === 0) res.bad.push(`button text invisible (size ${cs.fontSize}, colour ${cs.color}): ${label(e)} "${txt}"`);
      if (e.classList.contains('keybtn')) {
        res.keyRows++;
        const row = e.closest('.key-row'), lbl = row && row.querySelector('.kl');
        if (txt === '—' || e.classList.contains('unset')) res.bad.push(`key row without key: "${lbl ? lbl.textContent.trim() : e.dataset.action}"`);
        if (!lbl || !lbl.textContent.trim()) res.bad.push(`key row without action name: ${e.dataset.action}`);
      }
    }
  }
  return res;
}

const g = await openGame({ query: 'd=medium&t=3&q=low', menu: true, viewport: { width: W, height: H } });
const { page } = g;
const fails = [], notes = [];
const run = async (where, rootId) => {
  const r = await page.evaluate(`(${inspect.toString()})('${rootId}', ${W}, ${H})`);
  notes.push(`${where}: ${r.buttons} buttons${r.keyRows ? `, ${r.keyRows} key rows` : ''}`);
  for (const b of r.bad) fails.push(`${where}: ${b}`);
  if (shotDir) { fs.mkdirSync(shotDir, { recursive: true }); await page.screenshot({ path: path.join(shotDir, `menu-check-${where.replace(/\W+/g, '-')}.png`) }); }
};
const hiddenOpts = () => page.evaluate(() => document.getElementById('options').classList.contains('hidden'));
try {
  await page.waitForSelector('#btn-play', { state: 'visible', timeout: 30000 });
  await page.waitForTimeout(800);
  await run('main menu', 'menu');
  await page.click('#btn-options');
  await page.waitForSelector('#options:not(.hidden)', { timeout: 5000 });
  for (const tab of ['gfx', 'keys', 'game']) {
    await page.click(`#opt-tabs button[data-tab="${tab}"]`);
    await page.waitForTimeout(200);
    await run(`options/${tab}`, 'options');
  }
  await page.click('#opt-back');
  if (!(await hiddenOpts())) fails.push('options did not close with "Zurück"');
  await page.click('#btn-options');
  await page.keyboard.press('Escape');
  if (!(await hiddenOpts())) fails.push('options did not close with Esc');
  await run('main menu again', 'menu');
} catch (e) { fails.push('exception: ' + e.message.split('\n')[0]); }
for (const e of g.errors) fails.push('console: ' + e.slice(0, 160));
await g.close();
console.log(`MENU-CHECK ${fails.length ? 'FAIL ' + fails.length : 'OK'} @${W}x${H} | ${notes.join(' | ')}${fails.length ? '\n  ' + fails.slice(0, 25).join('\n  ') : ''}`);
process.exit(fails.length ? 1 : 0);
