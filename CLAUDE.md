# CLAUDE.md – NFe-Scan

## Grundgesetze (gelten bei JEDER Antwort)

1. **Kommunikation & Token-Schutz:** Niemals Code, Befehle oder Dateipfade in den Chat. Keine Einleitungen, kein Smalltalk, keine technischen Erklärungen. Änderungen lautlos im Hintergrund. Nach der Arbeit nur 1–3 kurze Sätze in Alltagssprache.
2. **Pflicht-Frage-Loop:** Bei neuen Ideen erst verstehen: max. 3 kurze, einfache Fragen (Optik, Verhalten, Bedienung – nichts Technisches). Auf Antworten warten, erst dann umsetzen.
3. **Eigenständigkeit:** Nach der Klärung alle technischen Entscheidungen (Architektur, Dateien, Bibliotheken, Logik) selbst treffen. Nie fragen, wie etwas programmiert werden soll.
4. **Projekterkennung & Gedächtnis:** Zuerst diese Datei lesen. Sie enthält Grundgesetze, Spickzettel und Projektstand und wird aktuell gehalten.
5. **Bestandsschutz & chirurgisch arbeiten:** Nur die zwingend nötigen Dateien lesen/ändern. Funktionierendes (Design, Funktionen) bleibt unverändert. Große Dateien in kleine Module aufteilen.
6. **Selbstheilungs-Loop (Zwei-Augen-Prinzip):** Bauarbeiter baut → strenger Prüfer simuliert Handy-Nutzung, sucht Tippfehler, Abstürze, kaputte alte Funktionen → Bauarbeiter repariert. Erst melden, wenn der Prüfer 100 % zufrieden ist.
7. **Zwei-Stufen-Bauplan:** „Erstelle nur einen Bauplan für …“ → erst fragen, dann Schritt-für-Schritt-Plan unten in diese Datei schreiben, im Chat nur „Bauplan steht in der CLAUDE.md“. „Führe den Bauplan aus“ → Plan lesen und lautlos abarbeiten.
8. **Sicherheitsnetz & Richtungswechsel:** „Sicherheits-Stand speichern“ → Git-Commit + Vermerk unten unter „Sicherheits-Stände“. Scheitert etwas zum zweiten Mal: letzten Versuch rückgängig machen und einen ganz anderen, einfacheren Weg wählen.
9. **Modell-Verteilung (Token sparen):** Die Hauptsitzung (Opus) ist der Verteiler. Bei jeder neuen Aufgabe legt sie ohne Rückfrage sofort los:
   1. Sie zerlegt die Aufgabe in Teilaufgaben und wählt pro Teilaufgabe den günstigsten passenden Helfer: `haiku-schnell` (Haiku/low) für Suchen, Texte, Umbenennen und Mini-Fixes; `sonnet-standard` (Sonnet/medium) für normale Funktionen, bekannte Fehler und Tests; `sonnet-gruendlich` (Sonnet/high) für große Funktionen über mehrere Dateien, unklare Fehler und Umbauten; `opus-experte` (Opus/high) für Architektur, Sicherheit, sehr schwere Fehler und Fälle mit 2 Fehlversuchen; `pruefer` (Sonnet/medium) nach jeder Änderung.
   2. Im Zweifel nimmt sie die kleinere Stufe. Scheitert diese, geht sie eine Stufe höher.
   3. Winzige Handgriffe (1–2 Schritte) erledigt Opus selbst.
   4. Jeder Helfer bekommt alles Nötige mit (Ziel, Dateien, Prüfkriterium). Unabhängige Teilaufgaben laufen parallel.
   5. Nach dem Bauen läuft immer der `pruefer`. Seine Funde repariert der zuständige Helfer, bis der Prüfer „OK“ meldet.
   6. Am Ende fasst Opus das Ergebnis für den Auftraggeber in 1–3 Sätzen zusammen.

Auftraggeber: arbeitet nur am Smartphone, keine Programmierkenntnisse.

## Technischer Spickzettel

- **Ziel des Projekts (vermutet):** Android-App „NFe-Scan“ (Scannen brasilianischer elektronischer Rechnungen/NF-e). Noch kein App-Code vorhanden.
- **`yml`** (Hauptverzeichnis): GitHub-Actions-Workflow „Android CI (no wrapper)“ – JDK 17, Gradle 8.7 ohne Wrapper, Android SDK 35 / Build-Tools 35.0.0, baut `app` (assembleDebug + assembleRelease) und lädt APKs als Artefakt „nfe-apks“ hoch. Achtung: Liegt falsch – GitHub führt ihn erst aus, wenn er unter `.github/workflows/<name>.yml` liegt.
- **Erwartete App-Struktur (laut Workflow):** Modul `app/` mit Gradle-Build, APKs unter `app/build/outputs/apk/`.
- **`.claude/settings.json`:** Hauptsitzung läuft auf Modell `opus`.
- **`.claude/agents/`:** Fünf Helfer für die Modell-Verteilung – `haiku-schnell`, `sonnet-standard`, `sonnet-gruendlich`, `opus-experte`, `pruefer` (nur prüfen, darf nichts ändern).
- **Arbeitszweig:** `claude/autopilot-frage-loop-modell-sbte64`.
- **Spiel „Jungle Strike“:** liegt komplett in `game/` (Start: `game/index.html`). Schnittstellen und Dateibesitz stehen in `game/ARCHITECTURE.md` – zuerst dort lesen statt Code zu durchsuchen. Three.js r170 lokal in `game/vendor/three`.
- **Spiel testen:** `NODE_PATH=$(npm root -g) node game/tools/smoke.mjs [--mobile] [--seconds N] [--shot bild.png] [--eval js]` (headless Chromium, meldet Fehler/FPS/Zustand).
- **PC-Version (Windows):** `desktop/` (Electron, lädt `game/` über `app://`). `.github/workflows/desktop.yml` baut bei Push (game/**, desktop/**) auf windows-latest Installer + Portable-.exe und veröffentlicht sie im Release `desktop-latest`: https://github.com/tobiasraschke22-creator/nfe-scan/releases/tag/desktop-latest . WIP-Commits mit `[skip ci]` markieren, damit nicht jeder Zwischenstand einen Build auslöst.
- **`.github/workflows/pages.yml`:** veröffentlicht `game/` auf GitHub Pages bei Push auf `main` (Pages muss in den Repo-Einstellungen auf „GitHub Actions“ stehen).

## Projektstand

- 2026-10-29: Bestehendes Projekt erkannt (nur Workflow-Datei `yml`). CLAUDE.md, Modell-Einstellung und Helfer-Team angelegt. Nächster Schritt: erste Idee mit dem Auftraggeber klären.
- 2026-10-29: Bauplan für Browser-Egoshooter „Jungle Strike“ erstellt (siehe unten). Wartet auf „Führe den Bauplan aus“.
- 2026-10-29 07:00 UTC: Bauplan-Ausführung gestartet (Ende frühestens 12:00 UTC). Grundgerüst (Physik, Spielregeln, Spieler, Eingabe, Renderer) fertig; fünf Helfer bauen parallel Welt, Zerstörung, Waffen+Sound, Bots, HUD+Touch.
- 2026-10-29 07:40 UTC: Nutzungslimit erreicht, Pause bis 10:30 UTC. HUD+Touch fertig; Welt, Zerstörung, Waffen+Sound, Bots halb fertig (Stand gesichert, Spiel startet fehlerfrei mit 10 Akteuren).
- 2026-10-29 10:35 UTC: Arbeit fortgesetzt nach „Fortsetzungsplan“ (unten).
- 2026-10-29 11:10 UTC: Alle Module fertig und zusammengesteckt (Welt, Zerstörung, Waffen+Sound, Bots, HUD+Touch). Erste spielbare Demo veröffentlicht: https://claude.ai/artifact/3abxaDBXfc4TNwSyTrr2AH (Neu-Veröffentlichung: `python3 game/tools/build-artifact.py <ziel.html>` erzeugt Seite + Dateiliste, dann mit derselben Ziel-Datei erneut veröffentlichen, root = game). Prüfer-Runde 1 läuft.
- 2026-10-29 11:15 UTC: Prüfer-Runde 1 ohne Abstürze, 6 kleine Funde behoben. Feinschliff-Runde gestartet (Waffenmodelle realistischer, Bot-Balance/Tempo, Handy-Leistung + Grafik, Bäume/Stämme der Zerstörung).
- 2026-10-29 ~11:25 UTC: Erneut Nutzungslimit; Feinschliff halb fertig (Spiel läuft fehlerfrei, Stand gesichert). 15:32 UTC: Auftraggeber sagt „pausieren, ich sage Bescheid“. **Warten auf sein Signal.** Beim Weitermachen: die vier Helfer (Welt, Zerstörung, Waffen, Bots) per Nachricht ihre Feinschliff-Aufgabe zu Ende bringen lassen, dann Prüfer, dann Link neu veröffentlichen.
- 2026-10-29 16:22 UTC: Weiter auf Signal des Auftraggebers. Ziel-Ende (3 h 30 min Rest) ca. 19:52 UTC.
- 2026-10-29 16:55 UTC: Feinschliff-Runde 1 fertig (realistische Waffenmodelle, Bot-Tempo ~5,7 Abschüsse/min auf Mittel, Handy-Stufe ≤70 Zeichenaufrufe/145k Dreiecke, Palmen einheitlich). Link aktualisiert (Version 2). Prüfer-Runde 2 läuft.

- 2026-10-29 ~17:30 UTC: Nutzungslimit (Reset 20:30 UTC). Erstes 5-h-Budget: 2 h 38 min verbraucht. Seitdem fertig: neues Startmenü, Touch-Tipps, Brücken/Stege, Bots laufen Treppen/Brücken (Tempel), Messer-Nahkampf (fast fertig).
- 2026-10-29 21:38 UTC: Auftraggeber gibt **weitere 5 Stunden** frei („nach eigener Vorstellung“, Wunsch: so viel physikbasierte Zerstörung wie möglich). Neues Budget: 5 h Arbeitszeit ab 21:38 UTC, Ziel-Ende ca. 02:38 UTC plus jede Limit-Pause. Bei Limit-Pause: Reset-Zeit aus der Fehlermeldung lesen und automatische Fortsetzung kurz danach einplanen.
- 2026-10-29 22:20 UTC: Ausbaustufe 2 weitgehend fertig: Messer, Raketenwerfer (auch Bots auf Schwer/Elite), Durchschuss, Krater, Pflanzen/Bäume zerstörbar + fallen physikalisch, cannon-es-Trümmer mit Einstürzen, zerstörbare Tempelsäulen/Brücken, Feuer, Ragdolls, Staub/Rauch, Wasserspritzer. In Arbeit: zweistöckige Häuser + Bunker. Prüfer-Runde 3 läuft.
- 2026-10-29 ~22:25 UTC: Nutzungslimit (Reset 02:30 UTC). Ausbaustufe-2-Budget: 47 min verbraucht. 02:46 UTC weiter, Rest 4 h 13 min → Ziel-Ende ca. 07:00 UTC (plus weitere Pausen).
- 2026-10-30 02:52 UTC: Stelzenhäuser + Bunker fertig (stürzen stockwerkweise physikalisch ein). Link aktualisiert (Version 3 „Zerstörung 2.0“). Prüfer-Runde 3 läuft.
- 2026-10-30 03:25 UTC: Prüfer 3 ohne Absturz (Ruckler nach Explosionen behoben). Neu: fahrbare Jeeps (Physik, Rammen, Überfahren, Explosion), Bots reagieren auf Jeeps, Wetter (Menü: Zufall/Sonne/Gewitter, Blitze fällen Bäume), Gasflaschen fliegen umher, Wassertürme, Sound-Balance. Prüfer-Runde 4 läuft. Arbeitszeit Ausbaustufe 2: ca. 1 h 25 min verbraucht.
- 2026-10-30 ~03:27 UTC: Nutzungslimit (Reset 07:40 UTC). Verbraucht: 1 h 28 min. 07:42 UTC weiter, Rest 3 h 32 min → Ziel-Ende ca. 11:14 UTC (plus Pausen).
- 2026-10-30 08:20 UTC: Prüfer 4 ohne Absturz, Jeep-Mängel behoben. Neu: Artillerieschlag (Serie von 5 Abschüssen, Bots auf Schwer/Elite), Sandkasten-Modus (Menü „Modus“), Leistungs-Automatik (regelt Grafik nach FPS), sprengbarer Tempelschrein/Statuen/Ruinenmauern. Link Version 4 veröffentlicht. Prüfer-Runde 5 läuft.
- 2026-10-30 08:30 UTC: Prüfer 5: ein Absturz (Körper während Physikschritt entfernt) behoben, Kleinigkeiten behoben. Version 5 veröffentlicht, Sicherheits-Stand gespeichert. Nächstes: Modus „Eroberung“ (Flaggen wie Battlefield).
- 2026-10-30 09:10 UTC: Eroberungs-Modus fertig (Flaggen, Tickets, Bots, HUD, Fahnenmasten), Version 6 veröffentlicht. Menü: Tageszeit-Option angelegt (Umsetzung offen). ~09:15 Nutzungslimit; 12:42 UTC weiter. Verbraucht ca. 2 h 56 min, Rest ca. 2 h 04 min → Ziel-Ende ca. 14:46 UTC.
- 2026-10-30 12:42 UTC: Auftraggeber: Spiel auf PC/Chrome bei „Hoch“ sehr schwerfällig → Leistungsoptimierung (Frustum Culling, Occlusion, Streaming prüfen/umsetzen). Wunsch: PC-Version als .exe/Setup.
- 2026-10-30 13:00 UTC: Windows-Installer + Portable-.exe gebaut und im GitHub-Release veröffentlicht (erster Build erfolgreich). Bots gebündelt gezeichnet (Bots ~176 → 19 Zeichenaufrufe), Objekte: Schatten nur in der Nähe, feinere Regionen. Grafik-Optimierung (Auflösungsdeckel, MSAA, Occlusion, Baum-LOD) läuft.
- 2026-10-30 13:10 UTC: Grafik-Optimierung fertig („Hoch“ ~390 → ~220 Zeichenaufrufe, −30 % Dreiecke, Auflösungsdeckel, 2× MSAA, Occlusion hinter Hügeln, Unterholz-Distanzstufen, PC-Automatik ab <45 FPS). Version 7 veröffentlicht, neue .exe gebaut. Tageszeit (Abend/Nacht, Taschenlampe, Bots nachts) begonnen – **halb fertig** (Helfer stoppten am Wochenlimit, Reset 3. Nov 16:00 UTC).
- 2026-11-02: Auftraggeber: **pausieren, bis er den Startschuss gibt.** Keine automatischen Fortsetzungen mehr einplanen.
- 2026-11-03 22:26 UTC: Helfer Berlin/Panzer/Realismus waren um 22:01 gestoppt worden, neu gestartet. Nutzungslimit-Reset laut Auftraggeber ca. **02:23 UTC (4. Nov)** – bei Limit danach automatisch fortsetzen. Nach Ausbaustufe 3 **ohne Rückfrage** mit dem Umzug beginnen.
- 2026-11-03 ~22:50 UTC: Realismus + Berlin fertig, Panzer läuft. Danach: Umzug → Bauplan Ausbaustufe 4 (unten) direkt ausführen.
- 2026-11-04: Ausbaustufe 3 komplett gebaut (Klassen, Realismus, Berlin, Panzer) + Prüfer-Runde; Lehnen-Absturz behoben. Kleine Prüfer-Funde (Lehn-Knöpfe überlappen Fähigkeits-Knopf, Handy-Menü zu hoch, Ladetext 'Dschungel', FPS-Zähler über Pause-Knopf, Lampen-Touchknopf) halb fertig → Helfer-Limit bis 02:20 UTC, automatische Fortsetzung 02:30 UTC geplant. Danach: Veröffentlichen, Umzug, Ausbaustufe 4.
- 2026-11-03: **Offener Auftrag nach Ausbaustufe 3:** Projekt komplett ins neue Repository `junglejam` umziehen (leer, Zweig `main`). Dabei die Grundgesetze in der CLAUDE.md durch den vollen Text aus `.claude/grundgesetze-neu.md` ersetzen (Version mit 5 Helpern, Hauptsitzung Opus, KEIN Pflicht-Report). Links (Release, Pages, Arbeitszweig) anpassen.
- 2026-11-03: Pause beendet. Fragen geklärt, Bauplan „Ausbaustufe 3“ erstellt (unten). Wartet auf „Führe den Bauplan aus“.

### Wunschliste des Auftraggebers (2026-11-02, noch nicht begonnen – vor dem Bauen Frage-Loop + Bauplan)
- Lichtstrahlen (Godrays) gefallen, aber durchsichtiger machen.
- Regen dünner, Umgebung bei Regen etwas heller.
- Waffen-Hände: Hände haben keine sichtbare Verbindung zu den Armen → reparieren.
- Neue Karte im **Berlin-Setting**: 2 große Plätze, Häuserkampf, Nahkampf (CQC).
- Neuer **Realismus-Modus**: langsameres Spieltempo, um Ecken lehnen (Lean) usw.
- **Klassensystem** (z. B. Sturm, Sanitäter, Pionier, Aufklärer).
- **Panzer**.
- Noch mehr Zerstörung – aber **keine weiteren Explosivfässer**.
- **FPS-Tracker**: zeichnet bei starken Bildrate-Einbrüchen auf, was sie verursacht hat (z. B. welches System wie viele ms, Zeichenaufrufe, Trümmer, Explosionen), und stellt den Bericht kopierfähig bereit (Knopf „Bericht kopieren“), damit der Auftraggeber ihn in den Chat einfügen kann.
- Ablauf: Pause gilt weiter. **Erst nach dem Startschuss** einen Bauplan für die ganze Wunschliste erstellen (mit Frage-Loop), dann bauen.

## Sicherheits-Stände

- 2026-10-30 08:30 UTC – Commit `1ef0acf` auf `claude/autopilot-frage-loop-modell-sbte64`: stabiler Stand nach Prüfer-Runde 5 (Gefecht + Sandkasten, Jeeps, Artillerie, Wetter, Physik-Zerstörung). Veröffentlicht als Version 5 des Links.

## Bauplan: Browser-Egoshooter „Jungle Strike“ (Demo)

### Geklärte Wünsche (2026-10-29)
- Egoshooter à la Counter-Strike/Battlefield, im Browser spielbar, gegen Bots.
- Steuerung: **Handy + PC** (Touch-Joysticks/Knöpfe und Maus/Tastatur).
- Modus: **Team gegen Team** (Spieler + Bot-Team gegen Bot-Team, wer zuerst X Abschüsse hat, gewinnt).
- Grafik: **möglichst realistisch** (Qualitätsstufe automatisch für Handy absenken, damit es spielbar bleibt).
- Bot-Schwierigkeit einstellbar, Umgebung zerstörbar, erste Map: Dschungel.
- Zeitbudget: **5 Stunden voll ausnutzen**, nicht früher aufhören. Ergebnis: mindestens eine funktionierende Demo, danach Entscheidung über Fortsetzung.

### Technische Entscheidungen
- Reines HTML + JavaScript (ES-Module), **Three.js** fest versioniert über jsDelivr-CDN, kein Build-Schritt → läuft überall direkt im Browser.
- Eigener Ordner `game/` (App-Code getrennt vom Rest), kleine Module (max. ~400 Zeilen je Datei).
- Eigene schlanke Kollision (Kapsel gegen Boxen + Höhenfeld) statt Physik-Bibliothek → schnell und handytauglich.
- Texturen prozedural erzeugt (Canvas/Shader) → keine externen Grafikdateien nötig, keine Lizenzprobleme.
- Veröffentlichung: als privater claude.ai-Link (Artifact, sofort am Handy öffnebar) und zusätzlich GitHub-Pages-Workflow (Auftraggeber muss Pages ggf. einmal in den Repo-Einstellungen aktivieren).
- Bestehende Datei `yml` (Android-Workflow) bleibt unangetastet.

### Geplante Dateistruktur
- `game/index.html` – Startseite, Menü, HUD-Gerüst, Import-Map für Three.js.
- `game/css/style.css` – Menü, HUD, Touch-Knöpfe, Handy-Layout.
- `game/js/main.js` – Start, Spielschleife, Zustände (Menü/Spiel/Ende).
- `game/js/config.js` – Einstellungen, Schwierigkeitsstufen, Qualitätsstufen, Waffenwerte.
- `game/js/render/` – Renderer, Licht/Schatten, Himmel, Nebel, Nachbearbeitung, Qualitätsautomatik.
- `game/js/world/` – Gelände (Höhenfeld), Vegetation (instanziert), Wasser, Map-Aufbau Dschungel, prozedurale Texturen.
- `game/js/destruct/` – zerstörbare Objekte (Kisten, Holzwände, Hütten, Bambuszäune, Bäume), Trümmerteile, Schadensmodell.
- `game/js/player/` – Bewegung, Kamera, Kollision, Lebenspunkte.
- `game/js/weapons/` – Waffen, Treffer (Raycast), Rückstoß, Nachladen, Granaten, Mündungsfeuer, Einschläge.
- `game/js/ai/` – Navigationsraster + A*-Wegsuche, Bot-Verhalten, Schwierigkeitsparameter.
- `game/js/input/` – Tastatur/Maus (Pointer Lock) und Touch (zwei virtuelle Sticks, Feuer-, Springen-, Nachladen-, Waffenwechsel-, Granaten-, Zielknopf).
- `game/js/ui/` – HUD (Leben, Munition, Fadenkreuz, Minikarte, Abschussliste, Punktestand), Menü, Endbildschirm.
- `game/js/audio/` – Geräusche per WebAudio erzeugt (Schüsse, Explosionen, Schritte, Dschungel-Atmosphäre).

### Schritt-für-Schritt-Plan (Zeitbudget 5 h)
1. **Grundgerüst (0:00–0:30)** – Ordner/Dateien anlegen, Three.js laden, Renderer mit realistischen Einstellungen (physikalisch korrektes Licht, ACES-Tonemapping, weiche Schatten), Spielschleife, Startmenü mit „Spielen“, Bot-Schwierigkeit (Leicht/Mittel/Schwer/Elite), Bot-Anzahl je Team, Grafikqualität (Auto/Niedrig/Mittel/Hoch). Prüfen: Seite lädt am Handy (390×844) und PC ohne Konsolenfehler.
2. **Steuerung (0:30–1:00)** – PC: WASD, Maus-Umsehen, Springen, Ducken, Sprinten, Nachladen, Waffenwechsel, Zielen (rechte Maustaste). Handy: linker Stick laufen, rechte Bildschirmhälfte wischen zum Umsehen, Knöpfe für Feuer/Springen/Ducken/Nachladen/Waffe/Granate/Zielen, Querformat-Hinweis. Kollision mit Gelände und Objekten. Prüfen: auf beiden Geräten flüssig bewegbar.
3. **Dschungel-Map (1:00–1:50)** – Hügeliges Gelände mit Fluss/Wasser, Schlamm-, Gras- und Steintexturen, dichte instanzierte Vegetation (Palmen, Farne, Lianen, große Urwaldbäume), Ruinen eines Tempels als Mittelpunkt, zwei Team-Basen an den Enden, Holzhütten, Stege, Kistenstapel, Bambuszäune. Atmosphäre: Himmel, Sonnenlicht durch Blätterdach, Nebel/Dunst, Lichtstrahlen, Wind in Pflanzen. Kartenrand begrenzt. Qualitätsautomatik regelt Schatten, Pflanzendichte, Sichtweite und Auflösung je nach Gerät/Bildrate.
4. **Waffen (1:50–2:30)** – Sturmgewehr, Scharfschützengewehr (mit Zielfernrohr), Pistole, Handgranaten. Sichtbares Waffenmodell, Rückstoß, Streuung, Nachladen, Mündungsfeuer, Einschusslöcher, Funken/Staub, Treffer-Rückmeldung (Trefferkreuz), Kopfschuss-Bonus. Klänge per WebAudio.
5. **Zerstörbarkeit (2:30–3:10)** – Objekte haben Lebenspunkte: Kisten, Holzwände, Hütten, Bambuszäune, Steinmauern der Ruine zerfallen in Einzelteile mit Trümmerphysik; Bäume können umfallen; Granaten richten Flächenschaden an. Zerstörte Deckung ändert Sichtlinien und Wege der Bots (Navigationsraster wird aktualisiert).
6. **Bots (3:10–4:00)** – Zwei Teams (Standard 5 gegen 5 inkl. Spieler). Verhalten: Patrouillieren zu Zielpunkten, Gegner sehen (Sichtlinie, Vegetation behindert), angreifen, Deckung suchen, nachladen, flankieren, Granaten werfen (ab Mittel). Schwierigkeit steuert Reaktionszeit, Treffsicherheit, Sichtweite, Zielgeschwindigkeit, Taktik. Einfache menschenähnliche Figuren in Teamfarben mit Lauf-/Schuss-Animation. Wiederbelebung in der Team-Basis nach kurzer Wartezeit.
7. **Spielablauf & HUD (4:00–4:30)** – Team-Deathmatch bis z. B. 50 Abschüsse oder 10 Minuten, Punktestand, Abschussliste, Minikarte, Treffer-Richtungsanzeige, Lebensanzeige, Munition, Endbildschirm mit Sieger und „Nochmal“. Pause-Menü.
8. **Feinschliff & Prüfung (4:30–5:00)** – Prüfer-Durchlauf: Handy-Ansicht, PC, Konsolenfehler, Bildrate, Bot-Schwierigkeiten durchtesten, Zerstörung, Ende einer Runde. Fehler beheben. Veröffentlichen (claude.ai-Link + GitHub Pages), Sicherheits-Stand speichern, Projektstand in dieser Datei aktualisieren.

### Arbeitszeit-Regel
- Die 5 Stunden zählen **nur echte Arbeitszeit**. Pausen wegen Nutzungslimit zählen nicht.
- Arbeitszeit-Konto: 07:00–07:40 UTC (40 min) + 10:35–11:25 UTC (50 min) = 1 h 30 min verbraucht. **Rest: 3 h 30 min** ab dem nächsten Weitermachen.
- Bei einer Limit-Pause: Stand committen, hier Zeit vermerken, automatische Fortsetzung kurz nach dem Reset einplanen.

### Fortsetzungsplan (nach der Limit-Pause, ab 10:35 UTC)
1. **Helfer fertig bauen (bis ca. 11:30)** – Die vier unterbrochenen Helfer (Welt, Zerstörung, Waffen+Sound, Bots) machen genau dort weiter, wo sie gestoppt wurden. HUD+Touch ist fertig.
2. **Zusammenbau (ca. 11:30–12:15)** – Hauptsitzung verbindet alles: Schüsse treffen Bots und Objekte, Bots kämpfen gegeneinander und gegen den Spieler, Zerstörung ändert Deckung, Punkte und Rundenende funktionieren. Schnittstellenfehler beheben.
3. **Leistung fürs Handy (ca. 12:15–12:45)** – Niedrige Grafikstufe flüssig machen (Pflanzendichte, Schatten, Auflösung, Zeichenaufrufe), Ladezeit kurz halten.
4. **Prüfer-Runde 1 (ca. 12:45–13:15)** – Handy quer/hoch, PC, alle vier Schwierigkeiten, Zerstörung, Granaten, Rundenende, Pause, Nochmal. Funde reparieren.
5. **Feinschliff mit der Restzeit (ca. 13:15–14:20)** – Mehr Grafik-Realismus, klügere Bots, bessere Effekte und Sounds, Balance der Waffen.
6. **Abschluss (ca. 14:20–14:55)** – Letzter Prüfer-Durchlauf, Veröffentlichung als Link fürs Handy, Sicherheits-Stand speichern, Projektstand hier aktualisieren, kurze Meldung an den Auftraggeber.

### Ausbaustufe 2 (weitere 5 h ab 21:38 UTC) – Schwerpunkt physikbasierte Zerstörung
1. **Offenes abschließen (ca. 20 min)** – Messer-Nahkampf fertig, Prüfer-Kurzlauf, Link aktualisieren.
2. **Echte Starrkörper-Physik (ca. 80 min)** – cannon-es (lokal) als Physik-Engine für alle Trümmer: Teile fallen, kippen, stapeln sich, rutschen Hänge hinab und prallen voneinander ab. Bauwerke stürzen physikalisch ein (Hüttenwände als Platten, Turm kippt, Mauern brechen in Blöcke), Tempel-Säulen und Ruinenbögen werden zerstörbar. Schwere Trümmer verletzen Spieler/Bots.
3. **Krater & Gelände (ca. 40 min)** – Granaten/Explosionen sprengen Krater ins Gelände (Optik, Physik, Bot-Wege), Pflanzen in der Nähe werden umgeknickt/weggefegt.
4. **Ragdolls (ca. 40 min)** – Getroffene Bots fallen physikalisch (Gelenkpuppe), Explosionen schleudern sie.
5. **Mehr Zerstörungs-Werkzeuge (ca. 40 min)** – Raketenwerfer (RPG) mit 2 Schuss, Kugeln durchschlagen dünnes Holz/Bambus (weniger Schaden), mehr explosive Fässer/Gasflaschen an der Karte.
6. **Leistung & Prüfung (ca. 40 min)** – Obergrenzen für Trümmer je Grafikstufe, Prüfer-Runde, Fehler beheben.
7. **Abschluss (ca. 20 min)** – Link aktualisieren, Sicherheits-Stand, Projektstand, kurze Meldung.
Zeit übrig → mehr Zerstörbares (Bäume der Welt, Brücken, Stege), bessere Effekte.

### Bauplan Ausbaustufe 3 (erstellt 2026-11-03, wartet auf „Führe den Bauplan aus“)
Geklärt: Berlin **heute** (Plattenbauten, Altbauten, Autos, U-Bahn-Eingänge, große Plätze), **4 Klassen** (Sturm, Sanitäter, Pionier, Aufklärer), Realismus-Modus **taktisch** (langsamer, Lehnen, wenig Anzeigen, weniger Munition, tödlichere Treffer, Ausdauer beim Sprinten).

1. **Schnelle Verbesserungen (Welt + Waffen)** – Lichtstrahlen durchsichtiger; Regen dünner, Umgebung im Regen heller; Hände sichtbar mit den Armen verbinden (Unterarme/Ärmel bis ins Bild). Halbfertige Tageszeit (Abend/Nacht, Taschenlampe, Bots nachts) fertigstellen.
2. **FPS-Tracker** – Läuft immer leise mit. Bei starkem Einbruch (z. B. Bild > 50 ms oder FPS unter der Hälfte des Durchschnitts) speichert er: Zeit, FPS, ms pro System (Bots, Physik, Waffen, Zerstörung, Welt, Zeichnen), Zeichenaufrufe/Dreiecke, aktive Trümmer, letzte Ereignisse (Explosion, Einsturz, Krater …), Grafikstufe, Gerät. Im Pausemenü „Leistungsbericht“ mit Knopf **„Bericht kopieren“** (Text zum Einfügen in den Chat). Kleiner FPS-Zähler optional einblendbar.
3. **Karten-System** – Menüpunkt „Karte: Dschungel / Berlin“. Kartenspezifisches (Gelände, Layout, Deko, Spawns, Flaggen) wird austauschbar; Dschungel bleibt unverändert.
4. **Berlin-Karte (heute)** – Zwei große Plätze (angelehnt an Alexanderplatz mit Fernsehturm-Silhouette und einen Platz mit Brunnen), verbunden durch Straßenschluchten, Hinterhöfe, U-Bahn-Eingang/-Tunnelstück. Häuser **begehbar** (Treppenhäuser, mehrere Stockwerke, Fenster) für Häuserkampf und Nahkampf. Zerstörung: Fassaden, Wände und Decken brechen physikalisch ein, Autos (ausbrennbar, wegschiebbar), Bushaltestellen, Ampeln, Laternen, Zäune, Baugerüste, Glas splittert. Asphalt, Pflaster, Graffiti, Straßenschilder – alles prozedural. Gefecht + Eroberung (Flaggen auf beiden Plätzen + Mitte).
5. **Klassensystem** – Auswahl beim Start und bei jeder Wiederbelebung. Sturm (Sturmgewehr, Granaten), Sanitäter (Maschinenpistole, Heilpaket, Wiederbeleben gefallener Kameraden), Pionier (Karabiner, Raketenwerfer, Reparieren von Fahrzeugen, Panzerabwehrmine), Aufklärer (Scharfschützengewehr, Späh-Markierung von Gegnern). Bots wählen Klassen sinnvoll und nutzen ihre Fähigkeiten. Handy: großer Klassen-Knopf, Fähigkeits-Knopf.
6. **Panzer** – 1 pro Team (Dschungel und Berlin): fahrbar mit Physik, drehbarer Turm mit Kanone + MG, zerstört Wände/Häuser/Bäume beim Rammen und Schießen, Treffer-Zonen (vorne stark, hinten schwach), Pioniere reparieren, Raketen/Minen zerstören ihn, brennendes Wrack. Bots können als Fahrer einsteigen (einfache Fahr-KI auf Straßen) – falls zu riskant: nur Spieler fährt, Bots bekämpfen ihn.
7. **Realismus-Modus (taktisch)** – Neue Modus-Option: Laufen ~30 % langsamer, Ausdauer beim Sprinten, Lehnen links/rechts (Tasten Q/E bzw. Touch-Knöpfe, Bots lehnen auch), stärkerer Rückstoß, weniger Munition, Treffer tödlicher, kein Trefferkreuz, Minikarte nur eigene Leute, längere Wiederbelebungszeit.
8. **Mehr Zerstörung (ohne Fässer)** – Berlin: Gebäude-Teileinstürze über mehrere Stockwerke, Glas, Autos, Gerüste; Dschungel: Hütten/Bunker bereits – zusätzlich Mauern durch Panzer einreißbar.
9. **Leistung & Prüfung** – FPS-Tracker auswerten, Handy- und PC-Leistung auf beiden Karten prüfen, Prüfer-Runde je Schritt, Fehler beheben.
10. **Abschluss** – Link + .exe aktualisieren, Sicherheits-Stand, Projektstand, kurze Meldung.
Reihenfolge parallel: (1+2) sofort, (3→4) Welt-Helfer, (5) Bots+HUD, (6) Waffen/Fahrzeug-Helfer, (7) Kern + Waffen, (8) Zerstörungs-Helfer. Hinweis: Wochenlimit der Helfer endet am 3. Nov 16:00 UTC.

### Regeln während der Ausführung
- Nach jedem Schritt: Git-Commit + Push, kurzer Vermerk im Projektstand.
- Nach jedem Schritt läuft der `pruefer`; Funde werden sofort repariert.
- Liegt ein Schritt vor dem Zeitplan, wird die gewonnene Zeit für mehr Grafikqualität, mehr Map-Details und klügere Bots genutzt – nicht früher aufhören.
- Liegt ein Schritt hinter dem Zeitplan, wird vereinfacht statt gestrichen, damit am Ende sicher eine spielbare Demo steht.

### Bauplan Ausbaustufe 4 (erstellt 2026-11-03 ~22:50 UTC, Freigabe liegt vor – nach dem Umzug direkt ausführen)
Auftrag: weitere **5 h echte Arbeitszeit** (Limit-Pausen zählen nicht; nach Limit selbstständig weitermachen) für Animation + Grafik, **ohne Leistungsverlust** (Zeichenaufrufe/Dreiecke je Stufe nicht erhöhen, FPS-Tracker vorher/nachher vergleichen), plus Levolution-Event Berlin. Kein Frage-Loop (Auftraggeber schläft, OK gegeben). Grundgesetze nach neuer Fassung (5 Helfer). Probleme beim Umzug → Umzug pausieren, mit diesem Plan weitermachen.
1. **Messbasis (haiku-schnell)** – Zeichenaufrufe/Dreiecke/FPS je Karte+Stufe festhalten (Smoke + perfmon).
2. **Figuren-Animation (sonnet-gruendlich)** – Bots: weichere Lauf-/Sprint-/Duck-Zyklen, Zielhaltung, Übergänge, Kopf schaut zum Ziel, Treffer-Zucken, Nachlade-Geste, sichtbares Lehnen im Realismus. Nur Knochen-/Transform-Animation, keine neuen Meshes.
3. **Waffen-Animation (sonnet-standard)** – Ego-Waffe: Ziehen/Wegstecken, Nachladen mit Magazinwechsel (Magazin fällt, neues rein, Ladehebel), leer vs. halbvoll, Schwanken beim Laufen/Sprinten, Inspect, Messer-Schwung; eigene Modelle für MP + Karabiner (wenig Dreiecke).
4. **Welt-Animation (sonnet-standard)** – Wind in Bäumen/Gras (Shader, kostenlos), Wasser-Wellen, Vögel/Insekten-Partikel (Dschungel), Tauben, Ampeln schalten, flackernde Laternen, Fahnen wehen, Rauch aus Schornsteinen (Berlin).
5. **Grafik (sonnet-gruendlich)** – Bessere Materialien (Detail-/Normalmaps prozedural), Farbabstimmung/Tonemapping, Umgebungslicht, kontaktnahe Schatten (billig), Partikel-Look Explosion/Feuer/Rauch, Einschlags-Decals; alles mit Stufenschaltern, „Niedrig“ bleibt gleich teuer.
6. **Levolution Berlin (sonnet-gruendlich → opus-experte falls nötig)** – Fernsehturm zerstörbar (Schadenspunkte am Schaft, z. B. Panzer/Raketen/Artillerie): Kugel bricht ab, Turm knickt mit Staubwolke, Sound, Kamerabeben; Trümmer zerstören Teile angrenzender Gebäude; Einschlagskrater reißt Platz auf und legt U-Bahn-Tunnel/Bahnsteig frei (neuer Spielbereich, Bot-Navigation aktualisiert). Einmal pro Runde, HUD-Meldung „Fernsehturm stürzt ein!“. Begrenzte Physik-Teile (Leistung).
7. **Prüfer nach jedem Schritt** + Leistungsvergleich mit Messbasis; Funde reparieren.
8. **Abschluss** – Link + .exe aktualisieren, Sicherheits-Stand, Projektstand, kurze Meldung.
