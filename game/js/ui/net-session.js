// Gemeinsamer Zustand zwischen Mehrspieler-Menue (ui/net-lobby.js) und Spielstart (main.js).
// Leer = Einzelspiel. Gesetzt = die Spielrunde laeuft mit diesem Raum (main.js haengt dann net/sync/attachSync an).
export const session = {
  room: null,          // Room aus net/index.js (nach "Start" fest)
  role: null,          // 'host' | 'guest' | null
  onStart: null,       // main.js setzt: (settings) => start(settings)
  open: false,         // Raum existiert im Menue (Lobby), Spiel noch nicht gestartet
};
export const inNetGame = () => !!session.room;
