// Lobby-Logik fuer den Mehrspieler-Raum (ohne DOM): Spielerliste, Teams, Einstellungen des Hosts, Start-Nachricht.
// Laeuft ueber den Raum (net/transport.js). Nachrichten haben das Praefix 'lb.', die Spiel-Synchronisation 's.' (net/sync).
export const LB = { hello: 'lb.hello', state: 'lb.state', start: 'lb.start' };
export const isLobbyMsg = (m) => !!m && typeof m === 'object' && typeof m.t === 'string' && m.t.startsWith('lb.');
export const TEAM_NAMES = { A: 'Jaguare (blau)', B: 'Kobras (rot)' };
export const START_FIELDS = ['difficulty', 'teamSize', 'mode', 'map', 'realism', 'weather', 'timeOfDay'];

/** Teams wie net/sync/host.js teamForNew (Host = A, danach der kleinere Haufen, bei Gleichstand B). */
export function assignTeams(guestIds) {
  const n = { A: 1, B: 0 }, out = { host: 'A' };
  for (const id of guestIds) { const t = n.B <= n.A ? 'B' : 'A'; n[t]++; out[id] = t; }
  return out;
}

/** Bots, die der Host je Team einsetzt, damit jedes Team teamSize gross ist (Menschen zaehlen mit, Host = Team A). */
export function botFill(teamSize, guestIds) {
  const n = { A: 0, B: 0 }, t = assignTeams(guestIds);
  for (const id in t) n[t[id]]++;
  return { A: Math.max(0, teamSize - n.A), B: Math.max(0, teamSize - n.B) };
}

export function pickStartFields(settings) {
  const f = {};
  for (const k of START_FIELDS) f[k] = settings[k] === undefined ? null : settings[k];
  return f;
}

/** Host-Einstellungen auf die eigenen Menue-Werte legen (nur bekannte Felder). */
export function applyStartFields(own, f) {
  const s = { ...own };
  for (const k of START_FIELDS) if (f && f[k] !== null && f[k] !== undefined) s[k] = f[k];
  if (!f || f.weather === null || f.weather === undefined) s.weather = undefined;
  return s;
}

/**
 * createLobby(room, cb): cb = { onChange(), onStart(fields), onNotice(text), onLost(why) }
 * Rueckgabe: { isHost, you, players:[{id,name,team,you}], info, setInfo(info), start(fields), leave() }
 */
export function createLobby(room, cb) {
  const isHost = room.role === 'host';
  const L = { isHost, you: isHost ? 'host' : null, players: [], info: null, started: false, left: false };

  const build = () => {
    const ids = [...room.peers.keys()];
    const teams = assignTeams(ids);
    L.players = [{ id: 'host', name: 'Host', team: 'A' }, ...ids.map((id, i) => ({ id, name: 'Gast ' + (i + 1), team: teams[id] }))];
    for (const p of L.players) p.you = p.id === L.you;
  };
  const push = (only) => {
    if (!isHost) return;
    for (const id of room.peers.keys()) {
      if (only && id !== only) continue;
      const rows = L.players.map((p) => ({ id: p.id, name: p.name, team: p.team }));
      room.send(id, { t: LB.state, you: id, players: rows, info: L.info }, { reliable: true });
    }
  };

  const onMessage = (m, peerId) => {
    if (!isLobbyMsg(m) || L.left) return;
    if (isHost && m.t === LB.hello) { build(); push(peerId); cb.onChange(); }
    else if (!isHost && m.t === LB.state && Array.isArray(m.players)) {
      L.you = String(m.you || '');
      L.players = m.players.map((p) => ({ id: String(p.id), name: String(p.name || '?'), team: p.team === 'B' ? 'B' : 'A', you: String(p.id) === L.you }));
      L.info = m.info && typeof m.info === 'object' ? m.info : null;
      cb.onChange();
    } else if (!isHost && m.t === LB.start && !L.started) { L.started = true; cb.onStart(m.s || {}); }
  };
  const onPeer = () => { build(); push(); cb.onChange(); };
  const onLeave = (id) => {
    if (L.started) return;
    const who = (L.players.find((p) => p.id === id) || {}).name || 'Ein Mitspieler';
    build(); push(); cb.onChange();
    cb.onNotice(who + ' hat den Raum verlassen.');
  };
  const onClose = (why) => { if (!L.left) cb.onLost(why); };

  room.on('message', onMessage);
  if (isHost) { room.on('peer', onPeer); room.on('peerleave', onLeave); }
  room.on('close', onClose);
  build();

  L.setInfo = (info) => { L.info = info; push(); };
  L.start = (fields) => { L.started = true; room.broadcast({ t: LB.start, s: fields }, { reliable: true }); };
  L.leave = () => {
    L.left = true;
    room.off('message', onMessage); room.off('peer', onPeer); room.off('peerleave', onLeave); room.off('close', onClose);
    room.close('left');
  };
  if (!isHost) room.send('host', { t: LB.hello }, { reliable: true });
  return L;
}
