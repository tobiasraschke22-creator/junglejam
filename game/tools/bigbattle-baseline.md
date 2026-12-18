# Messbasis Großschlacht (Bauplan 19 E1, vor jeder KI-Änderung)
Karte frontline-nord, Frontlinie, Schwer=nein (Mittel), Niedrig, SwiftShader (Zeichenaufrufe/Dreiecke/KI-ms belastbar, FPS nicht). 300 s Simulationszeit, 9000 Ticks à 1/30 s.
Aufruf: `flock /tmp/browser.lock env NODE_PATH=$(npm root -g) node game/tools/bigbattle.mjs --team 80 --seconds 300` (Testschalter `bigtest=1` setzt das Werkzeug selbst).

| Messung | 64 Akteure (t=32) a / b | 160 Akteure (t=80) a / b |
|---|---|---|
| KI ms/Tick Mittel | 1,8 / 2,3 | 6,1 / 6,3 |
| KI ms/Tick p95 | 4,0 / 4,8 | 12,6 / 12,6 |
| KI ms/Tick Spitze | 13,5 / 15,3 | 26,9 / 31,8 |
| Physik (rb) ms/Tick | 0,5 / 0,6 | 0,7 / 0,8 |
| Waffen ms/Tick | 0,2 / 0,2 | 0,2 / 0,2 |
| Fahrzeuge ms/Tick | 0,1 / 0,1 | 0,2 / 0,2 |
| Zeichenaufrufe Mittel/Max | 204/231, 204/243 | 208/245, 207/236 |
| Dreiecke Mittel/Max | 233k/252k, 233k/257k | 283k/657k, 247k/317k |
| Starrkörper (Ende) | 79 / 185 | 202 / 290 |
| JS-Heap (grob, MB) | 257 / 228 | 273 / 257 |
| Abschüsse/min | 34,8 / 29,0 | 74 / 80 |
| Bots gesamt / lebendig (Ende) | 63 / 54, 62 | 159 / 145, 140 |
| längste Standzeit eines lebenden Bots (s) | 50 / 130 | 83 / 113 |
| FPS SwiftShader | 4,3 / 3,6 | 3,1 / 3,0 |
| Konsolenfehler | 0 / 0 | 0 / 0 |

Ziel 19.4: KI Mittel ≤ 5 ms, Spitze ≤ 9 ms bei 160 Bots. Ist: 6,2 / 27–32 ms, also E2 nötig (Mittel ca. 1,2×, Spitze 3×, p95 ca. 1,4× darüber).
Hinweise: Werte schwanken ±10–25 % je Lauf (KI-Mittel bei 160: ±3 %; bei 64 Bots wegen kleiner Zahl ±25 %). Standzeiten > 20 s sind Halten/Nest-Verhalten, keine geprüften Festhänger (Werkzeug unterscheidet nicht). Heap aus `performance.memory` ist grob gerundet. Dreiecke-Spitze 657k im Lauf a stammt aus einer Kamerasicht (Spieler-Spawn) einmalig.

## Ergebnis E2 (KI-Stufen `ai/lod.js` + Raster `ai/spatial.js`)
| Messung | 160, Spieler an der Basis, 600 s | 160, Spieler am mittl. Stützpunkt (`--focus mid`), 300 s, 2 Läufe | dasselbe mit `&ailod=0` (alt), 3 Läufe | 64 (t=32), 300 s |
|---|---|---|---|---|
| KI ms/Tick Mittel | 3,4 | 3,7 / 3,7 | 6,5–7,2 | 1,8 |
| p95 / p99 | 6,1 / 7,6 | 6,4–6,7 / 7,8–8,4 | 12,1–13,9 / 16,1–24,1 | 4,0 / 5,4 |
| Spitze / Ticks > 9 ms | 20,8 / 31 von 18000 | 19–25 / 12–51 von 9000 | 30–42 / 1566–2509 von 9000 | 9,1 / 1 |
| Abschüsse/min gesamt | 82,6 | 69,8 / 72,8 | 59,0–65,4 | 31,4 |
| Abschüsse/min im 120-m-Umkreis des Spielers | 0 (Basis) | 64,0 / 70,8 (Mittel 67,4) | 58,2–64,8 (Mittel 61,7) | – |
| Starrkörper Ende | 64 | – | – | 55 |
| Zeichenaufrufe Mittel/Max, Dreiecke Max | 213/257, 326k | – | – | 204/235, 302k |
| längste Standzeit (s) | 41 (Nest/Halten) | 37–40 | 75–135 | 49 |
| Konsolenfehler | 0 | 0 | 0 | 0 |
Stufen am Ende (nah/Mitte/fern): Basis 8/46/88, Front 32/64/≈50. 64 Akteure: Stufen aus (unverändert).
Spitzen > 9 ms (≈ 0,2–0,6 % der Ticks) sind keine KI-Bündel mehr (Sichtstrahl-Bündel der Wahrnehmung ist gedeckelt): Start-JIT (t < 1 s), über alle Teile verteilte Pausen (GC/JIT, auch 64 Bots ohne Stufen haben 9–15 ms) und die Zielsuche der Fahrzeug-Schützen (`vehicles/bot/gunner-tank.js acquire`, `vehicles/heli/bot-target.js acquire`: Sichtstrahl + Laubprüfung für jeden Gegner in Reichweite, bis ≈ 115 Strahlen = 4–8 ms) – außerhalb E2 (Fahrzeuge), Vorschlag für E11/`vehicles/lod.js`: Obergrenze je Suche oder `S.lod.enemiesNear`.
Verworfen: A*-Budget je Tick 300 statt 1000 Knoten (Wegsuche-Warteschlange länger, Abschüsse an der Front −30 %); Wegsuche bleibt bei 1000 (≈ 0,2–0,3 ms/Tick im Mittel).
