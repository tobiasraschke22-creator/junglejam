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
