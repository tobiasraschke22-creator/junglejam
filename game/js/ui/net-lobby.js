// Mehrspieler-Menue: Raum erstellen / beitreten, Lobby, Start. Verbindung ueber net/index.js: direkt (Kopieren von Einladung und Antwort)
// oder ueber einen eigenen Server (ui/net-lobby-relay.js, Standard bleibt direkt).
// Spielstart: main.js hat session.onStart gesetzt und haengt danach net/sync an session.room. Einzelspiel bleibt unberuehrt.
import { createRoom, joinRoom } from '../net/index.js';
import { session } from './net-session.js';
import { createLobby, pickStartFields, applyStartFields } from './net-lobby-core.js';
import { readSettings } from '../app/menu.js';
import { isBattleMap } from '../gameplay/battle-rules.js';
import { relayMode, applyMode, createViaServer, joinViaServer, showShare, initRelayUi } from './net-lobby-relay.js';
import { $, showSection, say, nice, copyText, flashButton, renderPlayers, renderInfo, infoFromMenu } from './net-lobby-view.js';

let room = null, lobby = null, invite = null, started = false, joining = null;

const overlay = () => $('net-lobby');
// Großschlacht (Havelheide, 32 bis 80 je Seite) läuft nur im Einzelspiel: Stützpunkte, Fahrzeug-Pool und Jets sind nicht für das Netz geprüft (Bauplan 19 E7)
const bigBattleOnline = () => isBattleMap($('opt-map').value) && $('opt-mode').value === 'frontlinie';
const BB_TEXT = 'Die Großschlacht auf Havelheide gibt es nur im Einzelspiel. Wähle im Hauptmenü eine andere Karte oder einen anderen Modus.';
// Überleben: Wellen und Wiederkommen sind nicht für das Netz gebaut
const survivalOnline = () => $('opt-mode').value === 'survival';
const showOverlay = (on) => overlay().classList.toggle('hidden', !on);

function refresh() {
  if (!lobby) return;
  if (lobby.isHost) lobby.setInfo(infoFromMenu());
  renderPlayers(lobby);
  renderInfo(lobby.info);
  const host = lobby.isHost, others = lobby.players.length - 1;
  const relay = room.kind === 'relay';
  $('nl-host-box').hidden = !host || relay;
  $('nl-relay-box').hidden = !host || !relay;
  $('nl-wait').hidden = host;
  $('nl-startgame').hidden = !host;
  $('nl-hide').hidden = !host;
  const bb = host && bigBattleOnline(), sv = host && survivalOnline();
  $('nl-startgame').disabled = others < 1 || bb || sv;
  $('nl-startgame').textContent = bb ? 'GROSSSCHLACHT NICHT ONLINE' : sv ? 'ÜBERLEBEN NICHT ONLINE' : others < 1 ? 'WARTE AUF MITSPIELER' : 'SPIEL STARTEN';
  $('nl-code').textContent = room.code;
}

function resetAll(msg) {
  try { if (invite) invite.cancel(); } catch (e) { /* schon zu */ }
  if (joining) { try { joining.cancel(); } catch (e) { /* schon zu */ } }
  invite = joining = null;
  if (lobby) lobby.leave(); else if (room) room.close('left');
  lobby = room = null;
  session.open = false; session.room = null; session.role = null;
  $('btn-play').classList.remove('hidden');
  $('btn-mp').textContent = 'MEHRSPIELER';
  showSection('nl-start');
  if (msg) say(msg, 'err');
}

function afterStart() {
  started = true;
  showOverlay(false);
  const r = room;
  r.on('close', () => {
    if (!started || !session.room) return;
    try { document.exitPointerLock && document.exitPointerLock(); } catch (e) { /* egal */ }
    say('', '');
    showSection('nl-lost');
    showOverlay(true);
  });
}

function openLobby(r, role) {
  room = r; session.room = r; session.role = role; session.open = true; started = false;
  lobby = createLobby(r, {
    onChange: refresh,
    onNotice: (t) => say(t),
    onStart: (fields) => {
      session.open = false;
      afterStart();
      session.onStart && session.onStart(applyStartFields(readSettings(), fields));
    },
    onLost: (why) => {
      if (started) return;
      resetAll(role === 'host' ? 'Der Raum wurde geschlossen.' : 'Die Verbindung zum Gastgeber wurde getrennt.');
    },
  });
  $('btn-play').classList.toggle('hidden', role === 'host');
  $('btn-mp').textContent = 'MEHRSPIELER (RAUM OFFEN)';
  showSection('nl-room');
  refresh();
}

// ---------------------------------------------------------------- Host
async function newInvite() {
  if (!room || room.closed) return;
  try {
    invite = await room.invite();
    $('nl-invite-out').value = invite.text;
    $('nl-answer-in').value = '';
  } catch (e) { say(nice(e), 'err'); }
}

async function createHostRoom() {
  say('');
  if (relayMode()) {
    $('nl-create').disabled = true;
    const r = await createViaServer();
    $('nl-create').disabled = false;
    if (!r) return;
    openLobby(r, 'host');
    showShare(r);
    return;
  }
  try { openLobby(createRoom(), 'host'); } catch (e) { say(nice(e), 'err'); return; }
  await newInvite();
}

async function acceptAnswer() {
  const text = $('nl-answer-in').value.trim();
  if (!invite) return say('Es ist keine Einladung bereit. Bitte kurz warten.', 'err');
  if (!text) return say('Bitte zuerst die Antwort deines Freundes einfügen.', 'err');
  $('nl-accept').disabled = true;
  say('Verbindung wird aufgebaut …', 'ok', true);
  try {
    await invite.accept(text);
    say('Freund verbunden.', 'ok');
    await newInvite();                     // fuer den naechsten Freund
  } catch (e) { say(nice(e), 'err'); }
  $('nl-accept').disabled = false;
}

function startGame() {
  if (!lobby || !lobby.isHost || lobby.players.length < 2) return;
  const settings = readSettings();
  if (isBattleMap(settings.map) && settings.mode === 'frontlinie') return say(BB_TEXT, 'err', true);
  if (settings.mode === 'survival') return say('Überleben gibt es nur im Einzelspiel. Wähle im Hauptmenü einen anderen Modus.', 'err', true);
  lobby.start(pickStartFields(settings));
  session.open = false;
  afterStart();
  if (session.onStart) session.onStart(settings);
}

// ---------------------------------------------------------------- Gast
async function joinWithInvite() {
  const text = $('nl-invite-in').value.trim();
  if (!text) return say('Bitte zuerst die Einladung deines Freundes einfügen.', 'err');
  $('nl-do-join').disabled = true;
  say('');
  try {
    joining = await joinRoom(text);
    $('nl-answer-out').value = joining.answerText;
    $('nl-answer-box').hidden = false;
    copyText(joining.answerText, $('nl-answer-out'));
    say('Antwort ist fertig und kopiert. Schicke sie an deinen Freund.', 'ok');
    const r = await joining.ready;
    joining = null;
    say('');
    openLobby(r, 'guest');
  } catch (e) {
    joining = null;
    $('nl-answer-box').hidden = true;
    say(nice(e), 'err');
  }
  $('nl-do-join').disabled = false;
}

async function joinWithCode() {
  $('nl-do-join-relay').disabled = true;
  const r = await joinViaServer();
  $('nl-do-join-relay').disabled = false;
  if (r) openLobby(r, 'guest');
}

// ---------------------------------------------------------------- Verdrahtung
function init() {
  initRelayUi();
  $('btn-mp').addEventListener('click', () => {
    if (!room) { say(''); showSection('nl-start'); }
    else refresh();
    showOverlay(true);
  });
  $('nl-close0').addEventListener('click', () => showOverlay(false));
  $('nl-hide').addEventListener('click', () => showOverlay(false));
  $('nl-create').addEventListener('click', createHostRoom);
  $('nl-join').addEventListener('click', () => { say(''); applyMode(); showSection('nl-join-s'); });
  $('nl-do-join-relay').addEventListener('click', joinWithCode);
  $('nl-do-join').addEventListener('click', joinWithInvite);
  $('nl-cancel-join').addEventListener('click', () => { if (joining) { try { joining.cancel(); } catch (e) { /* egal */ } joining = null; } $('nl-answer-box').hidden = true; $('nl-do-join').disabled = false; say(''); showSection('nl-start'); });
  $('nl-copy-answer').addEventListener('click', async (e) => flashButton(e.currentTarget, (await copyText($('nl-answer-out').value, $('nl-answer-out'))) ? 'KOPIERT' : 'BITTE MARKIEREN UND KOPIEREN'));
  $('nl-copy-invite').addEventListener('click', async (e) => flashButton(e.currentTarget, (await copyText($('nl-invite-out').value, $('nl-invite-out'))) ? 'KOPIERT' : 'BITTE MARKIEREN UND KOPIEREN'));
  $('nl-accept').addEventListener('click', acceptAnswer);
  $('nl-startgame').addEventListener('click', startGame);
  $('nl-leave').addEventListener('click', () => { resetAll(''); showOverlay(false); });
  $('nl-tomenu').addEventListener('click', () => { const b = $('btn-menu'); if (b) b.click(); else location.reload(); });
}
init();
