// Mehrspieler-Menue: DOM-Hilfen (Bereiche zeigen, Spielerliste, Kopieren, deutsche Fehlertexte). Keine Spiel-Logik.
import { TEAM_NAMES } from './net-lobby-core.js';

export const $ = (id) => document.getElementById(id);
const SECTIONS = ['nl-start', 'nl-join-s', 'nl-room', 'nl-lost'];

export function showSection(id) { for (const s of SECTIONS) $(s).hidden = s !== id; }

let msgTimer = 0;
/** Meldung oben im Fenster (kind: 'err' | 'ok' | ''), verschwindet nach ein paar Sekunden. */
export function say(text, kind = '', sticky = false) {
  const el = $('nl-msg');
  clearTimeout(msgTimer);
  el.textContent = text || '';
  el.className = 'nl-msg ' + kind;
  el.hidden = !text;
  if (text && !sticky) msgTimer = setTimeout(() => { el.hidden = true; }, 7000);
}

const FIXES = [['gueltig', 'gültig'], ['Pruefsumme', 'Prüfsumme'], ['beschaedigt', 'beschädigt'], ['gehoert', 'gehört'], ['Verbindungs-Text unlesbar', 'Der Text ist unlesbar'],
  ['geschlossen', 'geschlossen'], ['ungueltig', 'ungültig'], ['koennen', 'können'], ['fuer', 'für'], ['zurueck', 'zurück']];
/** Fehlertexte der Netz-Schicht in schoenes Deutsch (Umlaute). */
export function nice(err) {
  let t = String((err && err.message) || err || 'Unbekannter Fehler');
  for (const [a, b] of FIXES) t = t.split(a).join(b);
  return t;
}

export async function copyText(text, ta) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* Rueckfall unten */ }
  try { ta.focus(); ta.select(); return document.execCommand('copy'); } catch (e) { return false; }
}

export function flashButton(btn, text, ms = 1600) {
  const old = btn.dataset.label || (btn.dataset.label = btn.textContent);
  btn.textContent = text;
  setTimeout(() => { btn.textContent = old; }, ms);
}

export function renderPlayers(lobby) {
  const ul = $('nl-players');
  ul.replaceChildren();
  for (const p of lobby.players) {
    const li = document.createElement('li');
    const dot = document.createElement('i'); dot.className = 'nl-dot ' + p.team;
    const name = document.createElement('span'); name.className = 'nl-name';
    name.textContent = p.name + (p.id === 'host' ? ' (Gastgeber)' : '') + (p.you ? ' – du' : '');
    const team = document.createElement('em'); team.textContent = TEAM_NAMES[p.team];
    li.append(dot, name, team);
    ul.append(li);
  }
}

export function renderInfo(info) {
  const el = $('nl-info');
  el.replaceChildren();
  if (!info) { el.textContent = 'Warte auf die Einstellungen des Gastgebers …'; return; }
  for (const [k, v] of [['Modus', info.mode], ['Karte', info.map], ['Teamgröße', info.size], ['Schwierigkeit', info.diff]]) {
    const row = document.createElement('div');
    const a = document.createElement('span'); a.textContent = k;
    const b = document.createElement('b'); b.textContent = v;
    row.append(a, b); el.append(row);
  }
}

/** Menue-Werte (die versteckten Auswahllisten) als lesbare Texte. */
export function infoFromMenu() {
  const t = (id) => { const s = $(id); return s && s.selectedOptions[0] ? s.selectedOptions[0].textContent.trim() : '?'; };
  return { mode: t('opt-mode'), map: t('opt-map'), size: t('opt-teamsize'), diff: t('opt-difficulty') };
}
