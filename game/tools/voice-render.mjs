// Offline render test of the bot call voices (no NaN, peak < 0.9, RMS). Usage:
//   flock /tmp/browser.lock env NODE_PATH=$(npm root -g) node game/tools/voice-render.mjs [--old path-to-old-voice-formant.js]
import { loadChromium, startServer, cli } from './lib.mjs';
const { opt } = cli();
const srv = await startServer();
const browser = await (await loadChromium()).launch();
const page = await browser.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.goto(`http://127.0.0.1:${srv.port}/css/style.css`);
const lines = ['Deckung!', 'Nachladen!', 'Granate!', 'Sanitäter!', 'Feind gesichtet!', 'Flagge eingenommen!', 'Erwischt!', 'Nachschub!', 'Rückzug!', 'Mir nach!', 'Ziel ausgeschaltet!', 'Bin getroffen!', 'Sprengladung gelegt!', 'Ich lade nach!'];
const res = await page.evaluate(async ({ lines, oldMod }) => {
  const out = {};
  const run = async (modPath, pitchList, colors, gain) => {
    const mod = await import(modPath);
    let nan = 0, peak = 0, sq = 0, n = 0;
    for (const text of lines) for (const pitch of pitchList) for (const color of colors) {
      const ac = new OfflineAudioContext(1, 44100 * 3, 44100);
      const nb = ac.createBuffer(1, 44100 * 2, 44100), d = nb.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const g = ac.createGain(); g.gain.value = gain; g.connect(ac.destination);
      const dur = mod.speakFormant({ ac, noise: () => nb }, text, g, pitch, 0.02, color);
      const buf = await ac.startRendering(), data = buf.getChannelData(0);
      let s = 0, c = 0;
      for (let i = 0; i < Math.min(data.length, Math.ceil((dur + 0.05) * 44100)); i++) {
        const v = data[i]; if (!Number.isFinite(v)) nan++; else { peak = Math.max(peak, Math.abs(v)); s += v * v; c++; }
      }
      sq += s; n += c;
    }
    return { nan, peak: +peak.toFixed(3), rms: +Math.sqrt(sq / n).toFixed(4) };
  };
  out.new = await run('/js/audio/voice-formant.js', [90, 130, 200], [0, 1, 2], 1.0);
  if (oldMod) out.old = await run(oldMod, [100, 120, 139], [0], 0.5);
  return out;
}, { lines, oldMod: opt('old') || null });
console.log(JSON.stringify(res), errs.length ? 'ERR ' + errs.join('|') : 'no page errors');
await browser.close(); srv.close();
