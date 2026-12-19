// Spoken bot calls. Formant syllables (voice-formant.js) are spatial: panned from the bot's direction, quieter and duller with
// distance, band-limited "radio" sound for team mates. The Web Speech API (German voice, if the system has one) is used only
// for own team calls: speechSynthesis plays outside WebAudio (no pan, no filter), but `volume` follows the sliders and the
// distance. In Electron it works offline only with a system voice (otherwise voices list is empty = formant fallback only).
import { speakFormant } from './voice-formant.js';
import { pitchOf, colorOf } from './voice-lines.js';
import { levels, voiceEnabled } from './levels.js';
import { voiceMod } from './voice-styles.js';

export function createVoice(e, ctx) {
  const ac = e.ac;
  const synth = typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined' ? speechSynthesis : null;
  let deVoice = null;
  const pickVoice = () => {
    try { deVoice = (synth.getVoices() || []).find((v) => /^de/i.test(v.lang)) || null; } catch (err) { deVoice = null; }
  };
  if (synth) { pickVoice(); try { synth.addEventListener('voiceschanged', pickVoice); } catch (err) { /* ignore */ } }
  const radioBand = ac.createBiquadFilter();
  radioBand.type = 'bandpass'; radioBand.frequency.value = 1700; radioBand.Q.value = 0.9;
  const radioOut = ac.createGain(); radioOut.gain.value = 1.3;
  radioBand.connect(radioOut); radioOut.connect(e.sfx);
  const stats = { formant: 0, speech: 0 };

  function geometry(pos) {
    const cam = ctx.camera;
    if (!pos || !cam) return { dist: 0, pan: 0 };
    const dx = pos.x - cam.position.x, dz = pos.z - cam.position.z;
    const hl = Math.hypot(dx, dz), yaw = cam.rotation.y;
    const pan = hl > 0.001 ? ((dx * Math.cos(yaw) + dz * -Math.sin(yaw)) / hl) * Math.min(1, hl / 3) * 0.9 : 0;
    return { dist: Math.hypot(hl, pos.y - cam.position.y), pan };
  }

  /** Speak `text` for a bot. radio = team mate over radio. Returns false when inaudible or switched off. */
  function speak(text, bot, radio) {
    if (!voiceEnabled() || ac.state !== 'running') return false;
    const { dist, pan } = geometry(bot.position), vm = voiceMod(bot);   // Persönlichkeit: Tempo/Tonlage (voice-styles.js)
    const atten = radio ? 1 / (1 + dist / 60) : 1 / (1 + Math.max(0, dist - 4) / 9);
    if (atten < 0.12) return false;
    if (radio && synth && deVoice && levels.master * levels.sfx > 0.02) {     // own team: real speech (not spatial)
      try {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = deVoice.lang; u.voice = deVoice; u.rate = 1.15 * vm.rate; u.pitch = 0.8 + (pitchOf(bot.name) - 100) / 80 + vm.pitch;
        u.volume = Math.min(1, levels.master * levels.sfx * 0.7 * Math.max(0.35, atten * 1.5));
        if (synth.speaking) synth.cancel();
        synth.speak(u); stats.speech++;
        return true;
      } catch (err) { /* fall back to formant */ }
    }
    stats.formant++;
    const g = ac.createGain(); g.gain.value = Math.min(1, 1.0 * atten);
    let tail = g;
    if (!radio && dist > 12) {
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.max(900, 6000 / (1 + dist / 12));
      tail.connect(lp); tail = lp;
    }
    if (Math.abs(pan) > 0.02 && ac.createStereoPanner) {
      const pn = ac.createStereoPanner(); pn.pan.value = pan; tail.connect(pn); tail = pn;
    }
    tail.connect(radio ? radioBand : e.sfx);
    const dur = speakFormant(e, text, g, pitchOf(bot.name) * vm.f0 * (0.97 + Math.random() * 0.06), ac.currentTime + 0.05, colorOf(bot.name));
    setTimeout(() => { try { g.disconnect(); } catch (err) { /* ignore */ } }, (dur + 0.5) * 1000);
    return true;
  }

  return { speak, stats, dispose() { try { if (synth) synth.cancel(); } catch (err) { /* ignore */ } radioBand.disconnect(); radioOut.disconnect(); } };
}
