// Roster-Eintrag eines Netz-Spielers (Willkommens- und Beitritts-Nachrichten).
export function rosterEntry(a, nameOverride) {
  return { id: a.netId, team: a.team, name: nameOverride || a.name, alive: !!a.alive, hp: Math.round(a.health), k: a.kills | 0, d: a.deaths | 0 };
}
