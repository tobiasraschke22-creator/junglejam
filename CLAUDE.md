# Jungle Strike

Egoshooter gegen Bots mit viel Zerstörung, vor allem für den Auftraggeber selbst. Läuft auf **Windows-PC** (schwache Grafikkarte MX150) und **Android-Tablet** (Galaxy Tab S7+, Tastatur/Maus und Touch). Keine Handyversion.

**Vor der Arbeit auf den Zweig `codex/junglejam-stability` wechseln.** `main` ist ein alter Spielstand (1.0.18).

## Mit dem Auftraggeber
- Schreibt nur vom Smartphone, kann nicht programmieren. Antworten auf Deutsch, 1 bis 3 einfache Sätze. Kein Code, keine Pfade, keine Befehle, keine Fehlermeldungen.
- Technik selbst entscheiden. Nur fragen, wenn das Ziel unklar ist: höchstens 3 kurze Fragen mit Auswahl A/B/C, dann auf die Antwort warten. Klare Aufträge sofort ausführen.
- Ehrlich melden: was fertig ist, was nicht geprüft werden konnte, was schiefging. Tippfehler aus dem Zusammenhang verstehen.
- Neue Version = immer alle drei Links (Windows Setup, Windows Portable, Android).
- „Erstelle nur einen Bauplan für …“: Plan nach `docs/bauplan.md`, nicht bauen. „Führe den Bauplan aus“: abarbeiten, danach ins Archiv. „Sicherheits-Stand speichern“: Commit, Push und eine Zeile unten. „Mach das Letzte rückgängig“: letzte Änderung zurücknehmen.

## Feste Regeln
- Eine Änderung nach der anderen, jede testen. Was funktioniert, bleibt, wie es ist.
- **Spielstände (`localStorage`, vor allem `js-settings`) gehen nie verloren.** Neue Felder bekommen Standardwerte, nichts umbenennen.
- `main` nur nach ausdrücklicher Freigabe ändern.
- Der Android-Schlüssel bleibt derselbe (sonst ist eine Neuinstallation nötig und der Spielstand weg). Schlüssel und Passwörter nie zeigen. Sicherung: Ordner `sicherung/android-schluessel` im privaten Repository `nfe-scan`.
- Reines HTML, CSS und JavaScript, alles im Code erzeugt, keine fremden Dateien. Neue Dateien höchstens 250 Zeilen, toten Code entfernen.
- Jede Karte ist zerstörbar: Gebäude, Bäume, Deckung, danach stimmen auch Bot-Wege und Sicht. Keine weiteren Explosivfässer.
- Zeichenlast darf nicht steigen, „Niedrig“ bleibt billig. Grenzwerte: `game/ARCHITECTURE.md`, „Leistungsgrenzen“.
- Größere Änderungen vor der Meldung einmal unabhängig gegenprüfen lassen (Prüfer ändert nichts). Scheitert ein Weg zweimal: zurücknehmen und einen einfacheren nehmen.

## Wo was steht
- `game/` Spiel, `desktop/` Windows, `android/` Android. Aufbau und Schnittstellen: `game/ARCHITECTURE.md` (Überschriften suchen, nicht ganz lesen). Änderungen je Version: `CHANGELOG.md`.
- `docs/archiv/` alte Pläne und Rollen, nur zum Nachschlagen. Die Datei `yml` stammt aus einem alten Projekt und bleibt liegen.

## Testen
`export NODE_PATH=$(npm root -g)`, dann aus dem Hauptverzeichnis:
- Schnelltest: `node game/tools/smoke.mjs --seconds 15 --query "map=berlin&m=tdm&q=low"` (muss 0 Fehler melden; `havelheide` und `frontline-nord` nur mit `m=frontlinie`).
- Menü: `game/tools/menu-check.mjs`. Leistungstest: `bench-test.mjs`, Aufzeichnung beim Spielen: `record-test.mjs`, Grafik einmessen: `tune-test.mjs --part calc|run|use`, Todeskamera: `killcam-test.mjs`, Fotomodus: `photo-test.mjs`. Kommandoansicht: `rts-test.mjs` (allein laufen lassen). Großschlacht: `bigbattle.mjs`. Weitere in `game/tools/`, Aufruf steht jeweils oben in der Datei.
- Höchstens 3 Browser gleichzeitig. Hier gibt es keine Grafikkarte: Zeichenaufrufe und Dreiecke zählen, Bildraten nicht. Echte Werte liefert nur der Leistungstest im Hauptmenü auf den Geräten.

## Neue Version
1. Nummer erhöhen in `desktop/package.json`, `game/js/settings.js` und `game/index.html`, Eintrag in `CHANGELOG.md`.
2. Commit, Push, dann `desktop.yml` und `android.yml` starten (`gh api -X POST repos/tobiasraschke22-creator/junglejam/actions/workflows/<datei>/dispatches -f ref=codex/junglejam-stability`). Zwischenstände mit `[skip ci]`.
3. Warten, bis alles grün ist, dann die Dateien in den Releases `desktop-latest` und `android-latest` prüfen und die Links schicken.

Jede Version bleibt zusätzlich in eigenen Releases liegen (`windows-<nummer>`, `android-<nummer>`, ältere als `preview-…`); diese nie löschen. Zurück zu einer alten Version: deren Links schicken.

## Stand
Version 1.17.0 (2026-12-23): Übungsgelände, Überlebensmodus, Höhepunkte nach der Runde; davor Bots arbeiten zusammen, Zerstörung in Etappen, sichtbare Fahrzeugschäden, weniger Ruckler; davor Hinlegen, neues Waffengefühl, Raumklang, Gamepad; davor Todeskamera, Fotomodus, Lesbarkeit, neues Hauptmenü mit Kartenbildern; davor Grafik einmessen mit drei Zielen (Bildrate, Ausgewogen, Grafik), Aufzeichnung beim Spielen im Pausemenü, neue Arme in Tarnuniform, Berliner Fassaden und Straßen aufgefrischt, junge Fichten und Büsche im Kiefernwald.

Offen:
- Auftrag „10 Ideen und 9 Verbesserungen“: `docs/bauplan.md` von oben nach unten abarbeiten, erledigte Punkte abhaken.
- `junglejam` bleibt vorerst öffentlich (Entscheidung vom 2026-12-23): Die Freiminuten für private Builds sind aufgebraucht, öffentlich ist das Bauen kostenlos. Nicht auf privat drängen.
- Bildrate, Touch und Ton auf den echten Geräten prüfen (nur der Auftraggeber kann das).
- Neue Karten und Waffen erst, wenn die Vorzeige-Gegend auf Havelheide gefällt. Online-Mehrspieler ist zurückgestellt, bleibt aber lauffähig.
