// Nightly test run: smoke.mjs for every map x mode x quality, one after another (no parallel runs: FPS would be skewed).
// Collects errors, FPS (min / per scenario) and draw calls and writes ONE summary into the given folder.
//
// Usage: node game/tools/nightly.mjs <folder> [--seconds 5] [--quick] [--filter text] [--q low,medium,high] [--timeout 240]
//   --quick   quality low only (all compatible scenarios)
//   --filter  only scenarios whose name contains the text, e.g. "berlin/conquest"
// Files in <folder>: nightly-summary.txt, nightly-summary.json, nightly-errors.log (error collector of smoke.mjs, only if errors happened).
// Prints only the summary. Exit code 1 when any scenario had errors.
import { FRONTLINE_MAPS, FRONTLINE_ONLY } from '../js/maps/frontline-maps.js';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { cli, TOOLS_DIR } from './lib.mjs';

const { opt, flag, pos } = cli(['quick', 'list']);
const dir = pos[0];
if (!dir) { console.error('usage: node nightly.mjs <folder> [--seconds 5] [--quick] [--filter text] [--q low,medium,high]'); process.exit(2); }
fs.mkdirSync(dir, { recursive: true });
const seconds = opt('seconds', '5');
const timeoutMs = parseFloat(opt('timeout', '240')) * 1000;
const filter = opt('filter', '');
const qualities = flag('quick') ? ['low'] : opt('q', 'low,medium,high,ultra').split(',');
const errLog = path.join(dir, 'nightly-errors.log');
fs.rmSync(errLog, { force: true });

const scenarios = [];
const html = fs.readFileSync(path.join(TOOLS_DIR, '../index.html'), 'utf8');
const select = html.split('id="opt-map"')[1]?.split('</select>')[0] || '';
const maps = [...select.matchAll(/<option\s+value="([^"]+)"/g)].map(m => m[1]);
if (!maps.length || Object.keys(FRONTLINE_MAPS).some(id => id !== 'bigtest' && !maps.includes(id))) throw Error('Invalid map menu');
for (const map of maps) for (const mode of ['tdm', 'conquest', 'capture', 'sandbox', 'frontlinie']) for (const q of qualities) {
  if (mode === 'frontlinie' ? !FRONTLINE_MAPS[map] : FRONTLINE_ONLY.includes(map)) continue;
  const name = `${map}/${mode}/${q}`;
  if (filter && !name.includes(filter)) continue;
  scenarios.push({ name, query: `d=medium&t=5&q=${q}&map=${map}&m=${mode}` });
}

if (!scenarios.length) throw Error('No matching scenarios: ' + filter);
if (flag('list')) { console.log(scenarios.map(s => s.name).join('\n')); process.exit(0); }
const rows = [];
const started = Date.now();
for (const sc of scenarios) {
  const t = Date.now();
  const r = spawnSync(process.execPath, [path.join(TOOLS_DIR, 'smoke.mjs'), '--seconds', seconds, '--query', sc.query, '--errlog', errLog],
    { encoding: 'utf8', timeout: timeoutMs, maxBuffer: 32 * 1024 * 1024, env: process.env });
  const row = { name: sc.name, wall: Math.round((Date.now() - t) / 1000), errors: 0, fps: null, drawCalls: null, triangles: null, note: '' };
  let j = null;
  try { j = JSON.parse(r.stdout.slice(r.stdout.indexOf('{'))); } catch { /* crash / timeout */ }
  if (!j) {
    row.errors = 1;
    row.note = r.error ? `no result (${r.error.code || r.error.message})` : `no result (exit ${r.status}) ${String(r.stderr).split('\n').filter(Boolean).slice(-1)[0] || ''}`.trim();
  } else {
    row.errors = j.errors.length;
    if (r.status !== 0 || !j.state || j.state.scenario !== sc.name || !(Number(j.fps) > 0)) {
      row.errors ||= 1;
      row.note = 'Unexpected run: ' + (j.state?.scenario ?? 'missing state') + ', FPS ' + j.fps + ', exit ' + r.status;
    }
    row.fps = parseFloat(j.fps);
    row.drawCalls = j.state && j.state.drawCalls;
    row.triangles = j.state && j.state.triangles;
    if (j.errors.length) row.note = String(j.errors[0]).split('\n')[0].slice(0, 120);
  }
  rows.push(row);
}

const ok = rows.filter((r) => r.fps !== null);
const minFps = ok.reduce((m, r) => (m === null || r.fps < m.fps ? r : m), null);
const maxDc = ok.reduce((m, r) => (m === null || (r.drawCalls || 0) > (m.drawCalls || 0) ? r : m), null);
const failed = rows.filter((r) => r.errors > 0);
const L = [];
L.push(`NIGHTLY ${new Date().toISOString()}  scenarios ${rows.length}  seconds/scenario ${seconds}  total ${Math.round((Date.now() - started) / 1000)}s`);
L.push(`RESULT ${failed.length ? 'FAIL' : 'OK'}  errors ${rows.reduce((a, r) => a + r.errors, 0)} in ${failed.length} scenario(s)  | FPS min ${minFps ? `${minFps.fps} (${minFps.name})` : 'n/a'}  | draw calls max ${maxDc ? `${maxDc.drawCalls} (${maxDc.name})` : 'n/a'}`);
L.push('(FPS is SwiftShader software rendering: only compare runs with each other, not with a real GPU)');
const pad = (s, n) => String(s).padEnd(n);
for (const r of rows) L.push(`${r.errors ? 'FAIL' : 'ok  '} ${pad(r.name, 22)} fps ${pad(r.fps ?? '-', 6)} calls ${pad(r.drawCalls ?? '-', 5)} tris ${pad(r.triangles ?? '-', 8)} err ${r.errors} ${r.note}`);
if (fs.existsSync(errLog)) L.push(`error log: ${errLog}`);
const text = L.join('\n');
fs.writeFileSync(path.join(dir, 'nightly-summary.txt'), text + '\n');
fs.writeFileSync(path.join(dir, 'nightly-summary.json'), JSON.stringify({ when: new Date().toISOString(), seconds, rows, minFps, maxDc }, null, 2));
console.log(text);
process.exit(failed.length ? 1 : 0);
