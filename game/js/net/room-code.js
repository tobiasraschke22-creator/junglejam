// Raum-Code und Verbindungs-Text ("Signal") fuer die Serverlose Verbindung.
// Raum-Code: 5 Zeichen ohne verwechselbare Buchstaben (kein 0/O, 1/I/L), z. B. "K7QMX".
// Signal-Text: "JS1.<O|A>.<CODE>.<Z|R>.<Daten>.<Pruefsumme>"
//   O = Einladung des Hosts (Offer), A = Antwort des Gasts (Answer)
//   Z = Daten mit deflate-raw gepackt, R = ungepackt (Browser ohne CompressionStream)
//   Daten = Base64URL, Pruefsumme = 4 Zeichen (faengt Kopierfehler ab)

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LEN = 5;
const PREFIX = 'JS1';

function randomInts(n) {
  const a = new Uint32Array(n);
  if (globalThis.crypto && crypto.getRandomValues) crypto.getRandomValues(a);
  else for (let i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 4294967296);
  return a;
}

export function makeRoomCode(len = CODE_LEN) {
  let s = '';
  for (const v of randomInts(len)) s += ALPHABET[v % ALPHABET.length];
  return s;
}

/** Eingabe tolerant: gross, ohne Leerzeichen/Bindestriche. Gibt '' zurueck, wenn der Code nicht gueltig ist. */
export function normalizeCode(text) {
  const s = String(text || '').toUpperCase().replace(/[\s-]/g, '');
  return s.length === CODE_LEN && [...s].every((c) => ALPHABET.includes(c)) ? s : '';
}

function toB64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64Url(s) {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out;
}

async function pipe(bytes, stream) {
  const w = stream.writable.getWriter();
  w.write(bytes).catch(() => {});
  w.close().catch(() => {});
  return new Uint8Array(await new Response(stream.readable).arrayBuffer());
}

const canZip = () => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';

/** FNV-1a ueber den Text, 4 Zeichen aus dem Code-Alphabet. */
export function checksum(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  let s = '';
  for (let i = 0; i < 4; i++) { s += ALPHABET[h % ALPHABET.length]; h = Math.floor(h / ALPHABET.length); }
  return s;
}

/** Beschreibung {type, sdp} -> kopierbarer Text. */
export async function packSignal(kind, code, desc) {
  if (kind !== 'O' && kind !== 'A') throw new Error('Signal-Art ungueltig');
  const raw = new TextEncoder().encode(JSON.stringify({ t: desc.type, s: desc.sdp }));
  const zip = canZip();
  const data = toB64Url(zip ? await pipe(raw, new CompressionStream('deflate-raw')) : raw);
  const head = [PREFIX, kind, code, zip ? 'Z' : 'R', data].join('.');
  return head + '.' + checksum(head);
}

/** Text -> { kind, code, desc }. Wirft verstaendliche Fehler (Text fuer den Spieler in .message). */
export async function unpackSignal(text) {
  const m = String(text || '').replace(/\s+/g, '').match(/JS1\.[OA]\.[A-Z0-9]+\.[ZR]\.[A-Za-z0-9_-]+\.[A-Z0-9]{4}/);
  if (!m) throw new Error('Das ist kein gueltiger Verbindungs-Text.');
  const parts = m[0].split('.');
  const sum = parts.pop();
  if (checksum(parts.join('.')) !== sum) throw new Error('Der Text ist beim Kopieren beschaedigt worden.');
  const [, kind, code, mode, data] = parts;
  if (!normalizeCode(code)) throw new Error('Raum-Code im Text ist ungueltig.');
  try {
    let bytes = fromB64Url(data);
    if (mode === 'Z') {
      if (!canZip()) throw new Error('Dieser Browser kann den Text nicht entpacken.');
      bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
    }
    const o = JSON.parse(new TextDecoder().decode(bytes));
    if (!o || typeof o.s !== 'string' || (o.t !== 'offer' && o.t !== 'answer')) throw new Error('bad');
    return { kind, code, desc: { type: o.t, sdp: o.s } };
  } catch (e) {
    throw new Error(e.message === 'bad' ? 'Verbindungs-Text unlesbar.' : e.message);
  }
}
