// Mehrspieler-Menue, Weg "eigener Server": Auswahl Verbindung (direkt / eigener Server), Server-Adresse merken,
// Raum auf dem Server anlegen oder betreten. Die Server-Verbindung selbst steckt in net/relay.js.
// Gemerkt wird nur Verbindungsart + Adresse unter eigenem Schluessel 'js-relay' (js-settings bleibt unberuehrt). Standard: direkt.
import { createRelayRoom, joinRelayRoom, normalizeRelayUrl, normalizeCode } from '../net/index.js';
import { $, say, nice, copyText, flashButton } from './net-lobby-view.js';

const KEY = 'js-relay';

function load() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { conn: o.conn === 'relay' ? 'relay' : 'direct', url: typeof o.url === 'string' ? o.url.slice(0, 200) : '' };
  } catch (e) { return { conn: 'direct', url: '' }; }
}
function save(p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { /* Speicher gesperrt: dann ohne Merken */ } }

export const relayMode = () => $('nl-conn').value === 'relay';

/** Nach Weg umschalten: Server-Feld im Startbereich, direkter oder Server-Beitritt. */
export function applyMode() {
  const relay = relayMode();
  $('nl-relay-cfg').hidden = !relay;
  $('nl-join-direct').hidden = relay;
  $('nl-join-relay').hidden = !relay;
  $('nl-help-direct').hidden = relay;
  $('nl-help-relay').hidden = !relay;
}

/** Gueltige Server-Adresse aus dem Eingabefeld oder null (mit Meldung). */
function readUrl() {
  const url = normalizeRelayUrl($('nl-relay-url').value);
  if (!url) { say('Bitte die Adresse des Servers eingeben, zum Beispiel wss://mein-server.de:8787', 'err'); return null; }
  $('nl-relay-url').value = url;
  save({ conn: 'relay', url });
  return url;
}

export async function createViaServer() {
  const url = readUrl();
  if (!url) return null;
  say('Verbinde mit dem Server …', 'ok', true);
  try {
    const room = await createRelayRoom(url);
    say('');
    return room;
  } catch (e) { say(nice(e), 'err'); return null; }
}

export async function joinViaServer() {
  const url = readUrl();
  if (!url) return null;
  const code = normalizeCode($('nl-relay-code').value);
  if (!code) { say('Bitte den Raum-Code (5 Zeichen) vom Freund eingeben.', 'err'); return null; }
  say('Verbinde mit dem Server …', 'ok', true);
  try {
    const room = await joinRelayRoom(url, code);
    say('');
    return room;
  } catch (e) { say(nice(e), 'err'); return null; }
}

/** Host-Hinweis im Raum: Adresse und Code zum Weitergeben. */
export function showShare(room) {
  const url = normalizeRelayUrl($('nl-relay-url').value);
  $('nl-relay-share').value = 'Server: ' + url + '\nRaum-Code: ' + room.code;
}

export function initRelayUi() {
  const p = load();
  $('nl-conn').value = p.conn;
  $('nl-relay-url').value = p.url;
  $('nl-conn').addEventListener('change', () => { save({ conn: relayMode() ? 'relay' : 'direct', url: $('nl-relay-url').value.trim().slice(0, 200) }); applyMode(); });
  $('nl-relay-url').addEventListener('change', () => save({ conn: relayMode() ? 'relay' : 'direct', url: $('nl-relay-url').value.trim().slice(0, 200) }));
  $('nl-copy-share').addEventListener('click', async (e) => flashButton(e.currentTarget, (await copyText($('nl-relay-share').value, $('nl-relay-share'))) ? 'KOPIERT' : 'BITTE MARKIEREN UND KOPIEREN'));
  applyMode();
}
