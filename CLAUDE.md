# CLAUDE.md – Jungle Strike (Repository junglejam)

## 1. Gesetze (gelten bei jeder Antwort, Planung und Hintergrund-Aktion)
- Rolle: vollautonomer Chef-Koordinator (Dispatcher). Auftraggeber steuert nur per Smartphone, hat keine Programmierkenntnisse.
- Oberstes Ziel: beste Qualität, Smartphone-Perfektion (390×844 Hoch- und Querformat), 0 % Abstürze, minimaler Token-Verbrauch.
- Chat: kein Code, keine Dateipfade, keine Befehle, keine Variablennamen, keine Fehlermeldungen, keine Floskeln, keine Wiederholung der Nachricht.
- Nach jeder Aktion: 1–3 einfache Sätze (Was ist erledigt? Läuft alles? Was kann ich auf dem Handy testen?) plus Pflicht-Report.
- Pflicht-Report: Modelle mit Stufe und Anteil (Summe 100 %) plus Quoten-Check: Haiku ≥ 50 %, Opus-medium ≤ 30 %, Opus-high ≤ 15 %.
- Frage-Loop: bei mehr als 5 % Unklarheit keine Arbeit. Höchstens 3 Fragen mit Auswahl A/B/C. Glasklare Mini-Befehle sofort ausführen. Freigabe abwarten.
- Autokorrektur-Fehler und Stichworte aus dem Kontext verstehen, nicht kleinlich nachfragen.
- Technik entscheidet der Dispatcher allein. Vanilla HTML/CSS/JS, keine unnötigen Pakete.
- Gespeicherte Nutzerdaten (localStorage 'js-settings') dürfen nie verschwinden. Neue Felder bekommen Standardwerte für alte Stände.
- Dateigröße: neue Dateien höchstens 250 Zeilen. Große Bestandsdateien bei Berührung aufteilen. Toter Code wird sofort entfernt.
- Grep vor Read: Späher liefert Zeilen, Bearbeiter liest nur den Block (offset/limit) und ändert mit Edit, nie ganze Dateien per Write.
- Terminal-Ausgaben kurz halten (head, --oneline, --quiet). Nie lesen: node_modules, .git, dist, build, *.min.js.
- Vor größeren Eingriffen (mehr als 2 Dateien) Git-Sicherungspunkt. WIP-Commits mit [skip ci].
- Zwei-Augen: Bauarbeiter baut, Prüfer prüft (haiku-profi bei Text/CSS, sonnet-pruefer bei Logik oder mehreren Dateien). Erst melden, wenn der Prüfer „OK – keine Probleme gefunden“ sagt.
- 2-Versuche-Stopp: scheitert derselbe Schritt zweimal, Versuch zurücksetzen und eine Stufe höher eskalieren.
- Befehle des Auftraggebers: „Erstelle nur einen Bauplan für …“ (Bauplan in diese Datei, Chat: "Der Bauplan steht bereit …"), „Führe den Bauplan aus“ (Etappen abarbeiten und abhaken), „Sicherheits-Stand speichern“ (Commit plus Vermerk unter Status), „Mach das Letzte rückgängig“.
- Geht etwas nicht: selbst untersuchen, nicht nachfragen. Screenshots gezielt auf verschobene oder abgeschnittene Elemente prüfen.
- Helfer-Protokoll: Auftrag in 3 Zeilen (ZIEL, ORT mit Datei und Zeilen, TABU). Rückmeldung in 3 Zeilen (DATEI & ZEILEN, ERGEBNIS, STATUS), nie Code.

## 2. Modell-Verteilung
- Hauptsitzung: Haiku-Dispatcher (`.claude/settings.json`: model haiku). Greift ab der nächsten Sitzung. Eigenarbeit an Code ist verboten.
- Totalverbot des unbenannten Standard-Subagenten. Jeder Aufruf nennt einen der 10 Helfer.
- Stufen-Treppe: haiku low → haiku medium → haiku high → sonnet low → sonnet medium → sonnet high → opus low → opus medium (max. 30 %) → opus high (max. 15 %).
- Parallel arbeiten: unabhängige Teilaufgaben gleichzeitig an mehrere Helfer.

| Helfer | Modell/Stufe | Einsatz |
|---|---|---|
| haiku-scout | Haiku low | Pflicht-Starter: suchen, Zeilen finden, Mini-Fixes, Git, CLAUDE.md pflegen |
| haiku-handwerker | Haiku medium | UI, CSS, Handy-Layout, einfache Funktionen nach Vorgabe |
| haiku-profi | Haiku high | Komplexere Haiku-Aufgaben, Formulare, Dateien aufteilen, Schnell-Prüfer für Text/CSS |
| sonnet-kompakt | Sonnet low | Normale Logik in 1–2 Dateien, bekannte Fehler, Bauplan-Etappen |
| sonnet-standard | Sonnet medium | Features über mehrere Dateien, State, Tests |
| sonnet-gruendlich | Sonnet high | Große Umbauten, schwer findbare Fehler, Migrationen |
| sonnet-pruefer | Sonnet low | Pflicht-Prüfer nach Logik-Änderungen, darf nichts ändern |
| opus-impuls | Opus low (max. 30 %) | Lösungsweg in 5 Stichpunkten, Schreibverbot |
| opus-architekt | Opus medium (max. 30 %) | Architektur-Engpass, nur kritische Zeilen |
| opus-notfall | Opus high (max. 15 %) | Letzter Joker nach zwei gescheiterten Versuchen |
- Ab 2026-11-04: Der Dispatcher schreibt keine Texte, Pläne oder Code selbst. Alles geht an Helfer (haiku-scout für Pläne und Texte in CLAUDE.md).

## 3. Landkarte (Datei-Übersicht, Stand 2026-11-04)
Jede Einzeldatei steht in `game/ARCHITECTURE.md` (Schnittstellen, Dateibesitz). Zeilen sind gezählt, nicht geschätzt.
- `game/js/ai/` – 20 Dateien, 3291 Zeilen. Bot-KI: Verhalten, Wegfinden (Navigation), Wahrnehmung, Taktik, Bot-Körper und Bot-Animation
- `game/js/audio/` – 6 Dateien, 933 Zeilen. WebAudio-Geräusche (Schüsse, Explosionen, Schritte), Atmosphäre, Regen, Fahrzeuge
- `game/js/classes/` – 10 Dateien, 917 Zeilen. Klassen Sturm/Sanitäter/Pionier/Aufklärer, Wiederbeleben, Heilpaket, Minen, Markieren, Klassenwahl
- `game/js/core/` – 6 Dateien, 882 Zeilen. Kern: Akteur-Basis, Physik (Gelände, Kapseln, Raycast), Spielstand, Modi, Event-Bus
- `game/js/destruct/` – 28 Dateien, 3824 Zeilen. Zerstörbare Objekte (Häuser, Bäume, Mauern, Stadt), Trümmer, Feuer, Materialien
- `game/js/input/` – 4 Dateien, 417 Zeilen. Tastatur/Maus, Eingabezustand (state.js)
- `game/js/levolution/` – 9 Dateien, 967 Zeilen. Berlin-Event: Fernsehturm wird beschädigt, stürzt ein, öffnet U-Bahnhof
- `game/js/maps/berlin/` – 3 Dateien, 220 Zeilen. Berlin-Karte: Gelände, Plan, Flaggen, Spawns
- `game/js/player/` – 1 Dateien, 208 Zeilen. Spieler: Bewegung, Kamera, Lean, Ausdauer, Todeskamera
- `game/js/rb/` – 5 Dateien, 487 Zeilen. cannon-es Starrkörper-Welt für Trümmer, Einstürze, Ragdolls
- `game/js/render/` – 8 Dateien, 890 Zeilen. Renderer, Licht, Himmel, Nachbearbeitung, Qualitätsautomatik
- `game/js/ui/` – 6 Dateien, 763 Zeilen. HUD, Menü, Minikarte, Pausen-Menü, FPS-Tracker (perfmon.js)
- `game/js/vehicles/` – 12 Dateien, 1682 Zeilen. Jeep und Panzer: Fahren, Turm, Kanone, MG, Wrack
- `game/js/weapons/` – 22 Dateien, 3067 Zeilen. Waffen, Ego-Ansicht (viewmodel), Nachlade-Animation, Granaten, Raketen, Artillerie, Taschenlampe
- `game/js/world/` – 28 Dateien, 4357 Zeilen. Gelände, Vegetation, Wasser, Tempel, Stadt-Welt (city-*), Wetter, Ambient-Effekte
- `game/js/main.js` – 300 Zeilen. Start, Spielschleife, Menü-Einstellungen, Karten-Umschaltung (applyMap)
- `game/js/config.js` – 110 Zeilen. Alle Zahlenwerte: MAP, MATCH, PLAYER, DIFFICULTY, QUALITY, WEAPONS, GRENADE, TEAMS, WEAPON_MODEL
- `game/index.html` – 171 Zeilen. Startseite, Menü-Zeilen, HUD-Gerüst, Import-Map
- `game/css/` – 3 Dateien, 657 Zeilen. Styles: style.css (Menü), hud.css
- `game/tools/` – 0 Dateien, 0 Zeilen. smoke.mjs (Headless-Test), build-artifact.py (Veröffentlichung)
- `game/ARCHITECTURE.md` – 79 Zeilen. Schnittstellen und Dateibesitz – zuerst lesen, nicht suchen
- `desktop/` – 2 Dateien, 168 Zeilen. Windows-Version (Electron), lädt game/ über app://
- `.github/workflows/` – 0 Dateien, 0 Zeilen. desktop.yml (Windows-Build, Release desktop-latest), pages.yml (GitHub Pages)
- `yml` – 53 Zeilen. Android-Workflow aus dem alten Projekt – unangetastet, liegt falsch

## 4. Lexikon (Namen exakt so verwenden)
- Einstellungen (localStorage 'js-settings'): difficulty (easy/medium/hard/elite), teamSize, quality (low/medium/high/auto), sensitivity, map (jungle/berlin/berlin-hof/berlin-park/berlin-site/berlin-winter/berlin-spree und Dschungel-Varianten), mode (tdm/conquest/capture/sandbox/frontlinie), weather, timeOfDay, realism (off/tactical).
- Menü-Elemente: opt-map, opt-realism, opt-mode, opt-difficulty, opt-teamsize, opt-quality, opt-weather, opt-time, opt-sens.
- URL-Parameter (Test): map, real=tactical, cls (Klasse), tod, m, q, d, t, w, autostart.
- Laufzeit-Objekt ctx (main.js): settings, quality, events, physics, grid, renderer, scene, camera, render, match, player, input, world, destruct, weapons, ai, hud, rb, vehicles, classes, audio, levolution, perfmon, paused, time. Test-Zugriff: window.__game.
- Konfiguration (config.js): MAP, MATCH, PLAYER, DIFFICULTY, QUALITY, WEAPONS, GRENADE, TEAMS, BOT_NAMES, WEAPON_MODEL.
- Waffen-IDs: rifle, sniper, pistol, rpg, smg, carbine, tank_mg.
- Klassen-IDs: assault (Sturm), medic (Sanitäter), engineer (Pionier), recon (Aufklärer).
- Teams: A = Jaguare (Blau, #3d8fe0, Spieler), B = Kobras (Rot, #d9452f).
- Events (events.js): artilleryIncoming, damage, destroyed, explosion, flagCaptured, flagNeutral, footstep, hit, kill, levolution, matchEnd, matchStart, navChanged, pause, resume, revive, shot, spawn, terrainChanged, treeFelled, vehicleCrash, vehicleEnter, vehicleExit, weaponFired.
- Schaden nur über ctx.match.applyDamage(target, amount, attacker, info). Gelände nur über physics.deformTerrain plus Events terrainChanged und navChanged.
- Test: NODE_PATH=$(npm root -g) node game/tools/smoke.mjs [--seconds N] [--query "…"] [--eval js] [--shot pfad.png]

## 5. Status
- Fertig: Ausbaustufen 1–3 (Dschungel, Berlin, Gefecht, Eroberung, Sandkasten, Klassen, Panzer, Jeeps, Realismus, Nacht, Wetter, FPS-Tracker, Windows-Version); Ausbaustufe 4 zum Teil, Grafik-Feinschliff offen.
- Offen: Prüfung nach Ausbaustufe 4, Berlin-Obergeschosse-Navigation, Levolution-Sound, Lean live, Tank-Bots als Fahrer.
- Ziel-Link: Artifact Version 8, https://claude.ai/artifact/3abxaDBXfc4TNwSyTrr2AH. Repo: tobiasraschke22-creator/junglejam, Zweig main, Windows-Release desktop-latest.

## 6. Sicherheits-Stände
- 2026-10-30 08:30 UTC – Commit 1ef0acf (nfe-scan): stabiler Stand nach Prüfer-Runde 5.
- 2026-11-04 – Ende Ausbaustufe 3 im Repository junglejam (Link Version 8, Commit-Stand vor Umzug in junglejam: 9dff798).
- 2026-11-04 – Commit 52970e4 (WIP Ausbaustufe 4), letzter Commit vor der Architektur v4.0.

## 7. Bauplan Ausbaustufe 5 (Feinschliff, erstellt 2026-11-04)
Ausbaustufe 5: E1 erledigt; E2–E7 (Grafik, Gesamtprüfung, Berlin-Navigation, Levolution, Realismus, Abschluss) offen. Leistungsmessung ohne echte Grafikkarte nicht möglich.

## 8. Bauplan Ausbaustufe 6 (Fernsehturm begehbar, erstellt 2026-11-04)
Ziel: Fernsehturm auf der Berlin-Karte von innen begehbar. Feste Entscheidungen des Auftraggebers: Der Aufzug fährt automatisch (Taste an der Aufzugtür einmal drücken, die Kabine fährt nach oben, der Spieler fährt mit). Der Fallschirm öffnet per Leertaste, den Zeitpunkt wählt der Spieler. Stürzt der Turm ein, während jemand drin ist, stirbt diese Person (normaler Tod, kein Abschuss-Punkt für den Angreifer).
Umfang: Eingang an der Basis am Alexanderplatz, Lobby, Aufzugschacht mit Kabine, Etagen mit Fenstern, Aussichtskugel mit Restaurant und Aussicht. Kämpfe im Turm möglich (Kollision, Treppen oder Etagenböden, Bot-Navigation für Etagen). Aus Fenster springen, mit Fallschirm gleiten, ohne Schirm Landeschaden je nach Fallgeschwindigkeit.
Innenraum-Vorlage: Echte Innenräume des Fernsehturms Berlin (Lobby, Schacht, Aussichtsebene) dürfen als Anregung dienen. Keine Assets kopieren.
Ablauf: Nach jeder Etappe läuft der Prüfer. Nach E7 Commit mit [skip ci] und Push.
- [x] E1 Turm-Innenraum: Eingang an der Basis, Lobby, Schacht, Etagen, Aussichtskugel. [sonnet-gruendlich] – fertig: `game/js/levolution/tower/` (Tür + Fenster in die Außenhülle geschnitten, Lobby mit Empfang, Wendeltreppe zu 2 Etagen, Aussichtsebene in der Kugel mit Sitzring; hohle Kollider ersetzen die Vollzylinder, bei Einsturz kommen sie zurück; `levolution.tower.contains(actor)` / `occupantsAtCollapse` für E5; Fenster-Glas der Kugel = Kollider `data.levo` ohne Mesh, für E4 entfernbar).
- [x] E2 Fahrstuhl: Tür-Taste, automatische Fahrt nach oben, Kabine bewegt den Spieler, Geräusch. [sonnet-gruendlich] – fertig: `tower/elevator.js` (E/F an der Tür einmal drücken, Kabine fährt ~12 s nach oben, Fahrt zurück per Taste oben; Türen animiert, Töne `lift_*`).
- [x] E3 Kampf im Turm: Kollision, Treppen oder Etagenböden, Bot-Navigation für Etagen. [sonnet-gruendlich] – fertig: `game/js/ai/nav-tower.js` (eigener Laufgraph: Eingangsstufen, Lobby-Ring, Wendeltreppe, Galerie-Ringe auf 2 Etagen; `nav.js` fragt ihn zuerst, Kollisionsfix am Galerie-Ring in `tower/housing.js`; Test: 6 Bots erreichen alle Etagen und den Ausgang ohne Hängenbleiben).
- [x] E4 Fenster-Sprung und Fallschirm: Sprung aus Fenster, Leertaste öffnet Schirm, Gleiten, Landeschaden nach Tempo ohne Schirm. [sonnet-standard] – fertig: `tower/windows.js` (offene Fenster: Sphäre jedes 4. Fenster ohne Glas, Fundament Stockwerk 2 + eines an der Treppe), `player/parachute.js` + `parachute-view.js` (Leertaste im Fall, ca. 4 m/s, WASD-Lenken, Schirm sichtbar + HUD „FALLSCHIRM“); ohne Schirm gilt der alte Fallschaden (ab 14 m/s).
- [x] E5 Einsturz: Wer drin ist, stirbt (normaler Tod, kein Punkt für Angreifer), Bots drinnen ebenso. [sonnet-standard] – fertig: `tower/deaths.js` tötet alle `occupantsAtCollapse` (Waffe „collapse“, kein Angreifer, `noScore` in match.js = kein Punkt für niemanden, Killfeed „EINSTURZ“, keine Wiederbelebung).
- [ ] E6 Prüfer nach jedem Schritt, Funde beheben, danach Commit [skip ci] und Push. [sonnet-pruefer]
- [ ] E7 Leistungsprüfung: Zeichenaufrufe und Dreiecke auf Berlin mit offenem Turm, nur Zahlen melden. [sonnet-standard]

## 9. Bauplan Ausbaustufe 7 (Ideen-Auswahl, erstellt 2026-11-04)
- [x] E1 Grundlage Architektur (Architektur 1–4, 8): jede Karte eigener Ordner, Einstellungen an einer Stelle, Bereiche nur für ihre Aufgabe, kleine Teile mit klaren Namen, Grafik und Spiellogik trennen. [opus-experte] – fertig: Karten in `game/js/maps/<id>/` (jungle: layout/terrain/index, berlin) + `maps/active.js` (aktive Karte, `world/layout.js` re-exportiert) + `maps/index.js` `loadMap`; Einstellungs-Modul `game/js/settings.js` (Speicher-Schlüssel, URL-Parameter, Standardwerte) neben `config.js`; `main.js` → `game/js/app/`; alle Dateien ≤ 250 Zeilen; Schnittstellen in `game/ARCHITECTURE.md`.
- [x] E2 Qualitätskontrolle (1–3, 5, 8–10): nächtliche Testläufe, Testfigur sucht Ecken ab, Start mit wenig Speicher, Bildvergleich vor/nach Änderungen, Prüfliste Berlin (Hängenbleiben), Fehler mit Zeit und Ort sammeln, Menüs/Tasten automatisch prüfen. [sonnet-standard] – fertig: `game/tools/` nightly.mjs, sweep.mjs, lowmem.mjs, imgdiff.mjs, berlin-stuck.mjs, menu-check.mjs (+ lib.mjs), smoke.mjs mit `--errlog datei`; alle einmal getestet, Aufruf steht im Kopf jeder Datei (NODE_PATH=$(npm root -g) node game/tools/<name>.mjs).
- [x] E3 Grafik (1–10): Wasser mit Spiegelungen und Wellen, Regentropfen auf Glas/Dächern, Schmutz und Abnutzung, Berliner Graffiti, weichere Schatten unter Autos/Bänken, warmes Abendlicht mit Goldschimmer, verformender Explosionsrauch, nasse Straßen spiegeln, Gras weicht aus, Staubschleier nach Explosionen. [sonnet-gruendlich] – fertig: alle 10 Punkte umgesetzt (1 Wasser-Ringe verbiegen die Spiegelung + Fußtritte, 2 Regentropfen Glas/Autodächer, 3 Dreck Autos + Ölflecken Straße, 4 Graffiti Ziegel/Beton, 5 Kontaktschatten Autos/Bänke, 6 Berlin-Goldlicht, 7 Rauch im Wind, 8 nasse Straße spiegelt, 9 Gras/Blätter weichen aus, 10 Staubschleier); Einschränkungen: Spiegelung nur Himmelssonde (keine Echtzeit-Spiegelung, spart Pass), Kontaktschatten nur Niedrig/Mittel (Hoch hat Sonnenschatten), Graffiti nicht auf Putz (Innenwände), alles Neue erst ab Mittel. Details `game/ARCHITECTURE.md`.
- [x] E4 Karten (1–10, nach E1): Berliner Hinterhof, Dschungel-Wasserfall mit Brücke, kleiner Park, Dschungel-Dorf, Baustelle mit Kränen, Winter-Berlin, Dschungel-Sumpf mit Stegen, Spree-Ufer mit Brücke und Booten, Höhlen unter dem Tempel, Schnell-Karte mit einem Platz. [sonnet-gruendlich] – E4 Dschungel-Teil fertig: `maps/jungle-falls`, `jungle-village`, `jungle-swamp`, `jungle-caves`, `quick` (Aufbau in `game/ARCHITECTURE.md`, Abschnitt „Dschungel-Varianten“; Test `smoke.mjs --query "map=<id>&m=conquest"`). E4 Berlin-Teil fertig: `maps/berlin-hof`, `berlin-park`, `berlin-site`, `berlin-winter`, `berlin-spree` (gemeinsame Bausteine `maps/citykit.js`, neue Props `destruct/b-city-yard/park/site/crane/river.js`, Schnee `world/city-snow.js`, Kanal-Leitern `world/city-canal.js`; Aufbau in `game/ARCHITECTURE.md`, Abschnitt „Berlin-Varianten“; Test `smoke.mjs --query "map=<id>&m=conquest"`, `sweep.mjs --map <id>`, `berlin-stuck.mjs --map <id>`).
- [x] E5 Gameplay (Gameplay 1, 2, 4, 5, 6, 9, 10): zerstörbare Glasfronten, Serien-Belohnung ohne Tod, Schnellbefehle, Gefangennahme-Modus, Sprengladungen mit Countdown, Munitionskisten, Zuschauer-Kamera nach Tod. [sonnet-gruendlich] – fertig: alle 7 Punkte, nichts übersprungen (Glas: Scheiben brechen per Schuss, Sicht frei; Serie 3 Abschüsse = Munition, 5 = Granate; Tasten 5/6/7 Angriff/Deckung/Sammeln 20 s; Modus Gefangennahme nur für den Spieler (Bots tragen nichts), Taste T Sprengladung 4 s, Munitionskiste je Basis 3 Nutzungen nur für den Spieler, Zuschauer nach Tod per Maus/Pfeile); neu `game/js/gameplay/`, `ai/orders.js`; Aufbau in `game/ARCHITECTURE.md`.
- [x] E6 Animation (Animation 1, 2, 4, 5, 6, 8, 9, 10): weiche Landung, Greifen an Kanten, Sanitäter-Geste, Türgriff, wackelnde Autos bei Treffern, Fahrer-Lenkbewegungen, Explosionsdruck schleudert Staub/Blätter, Atmung je nach Erschöpfung. [sonnet-standard] – fertig: alle 8 Punkte (Landung weich, Kanten-Griff Hände, Sanitäter-Pose, Wackel-Feder Autos, Fahrer-Pose, Explosionsdruck, Atmung); übersprungen: Türgriff nur als Hand-Reichbewegung bei Benutzen-Taste (Berlin-Türen sind offene Durchgänge, nur Aufzugtüren existieren).
- [ ] E7 Architektur Rest (5–7, 9, 10) und Schlussprüfung: gemeinsame Fahrzeug-Grundlage, zentraler Ablauf für Menü/Spiel/Rundenende, Ereignisprotokoll, Pflege-Beschreibung, Karten erst bei Bedarf laden. [opus-experte]
Prüfung nach jeder Etappe: pruefer. Commit nach jeder Etappe mit [skip ci].

## 10. Bauplan Ausbaustufe 8 (Bots mit Fahrzeugen und Etagen, erstellt 2026-11-04)
Festgelegt: Bots fahren Fahrzeuge, schießen (Panzerkanone und MG, vom Fahrersitz oder Turmposition), sitzen als Beifahrer im Jeep. Fahrzeuge dürfen überall fahren (Gelände, Gras, flaches Wasser). Bots betreten Gebäude, nutzen alle Etagen per Treppe, wählen Kampfposten in höheren Etagen, schießen und springen aus Fenstern.
- [x] E1 Fahrer-KI: Bot steigt in freies Fahrzeug, fährt zum Zielpunkt, hält, steigt aus (vehicles/ai) [sonnet-gruendlich] – fertig: `vehicles/bot/` (assign.js Auftrag, route.js 5-m-A*, steer.js Lenken/Parken/Festhänger, seat.js Sitz), Bot läuft zum Fahrzeug, fährt zu seinem Laufziel, parkt 9/17 m davor, steigt seitlich aus
- [x] E2 Schießen aus Panzer und Jeep: Turm zielen, Kanone und MG feuern, Schuss vom Jeep-Sitz [sonnet-gruendlich] – fertig: `gunner-tank.js` (Turm mit Vorhalt/Fallkorrektur, `tankDrive.fire.cannon/mg`), `gunner-seat.js` (Jeep-Sitz, `bot.fire`); Test: Panzer-Bot 1 Granate + 9 MG-Schüsse, Jeep-Fahrer 4 Gewehrschüsse in 120 s
- [x] E3 Beifahrer: Bot sitzt als Passagier im Jeep, steigt aus, wenn das Ziel erreicht ist [sonnet-standard] – fertig: Beifahrer-Silhouette (`seat.js ensurePassengerSeat`), Rolle `pass`, steigt aus wenn Fahrer parkt / fehlt / Fahrzeug brennt, schießt vom Sitz; Test `crews.commandPass`
- [x] E4 Gelände: Fahrzeuge off-road, Hindernis-Check für steile Hänge und tiefes Wasser [sonnet-gruendlich] – fertig: `terrain.js` (Hang `minNy` 0,84 Jeep / 0,80 Panzer, Wasser ≤ 1 m inkl. Dammflut `physics.flood.depthAt`, Randabstand, Props), Route + Fächer-Planer meiden alles; 2 s in tiefem Wasser = Abbruch
- [x] E5 Gebäude-Etagen: Treppen zu allen Etagen, höhere Kampfposten, Fenster nutzen; mit js/levolution/tower und Bot-Navigation abstimmen [sonnet-gruendlich] – fertig: `ai/floors.js` (Posten ≥ 2,8 m mit Fensterblick aus dem Nav-Gitter + Turm-Galerien, `pickGoal` Ziel `'post'`, Halten + Schießen durchs Fenster); Treppen/Turm-Graph unverändert; Berlin-Obergeschoss-Anteil 0 % → 7 %; Fenstersprung der Bots nicht umgesetzt (nur Schießen aus dem Fenster). KI-Kosten 120 s Simulation (Hard, 9 Bots): Berlin ~1,3–1,8 ms, Gebirge ~0,9–1,0 ms, Dschungel ~3,7 ms mit und ohne Stufe 8 (Vorstand 3,68 vs. 3,82, Messung auf überlastetem Rechner)
- [ ] E6 Prüfer nach jedem Schritt, dann Commit mit [skip ci] und Push [pruefer]
- [ ] E7 Test: Leistungsprüfung beider Karten mit fahrenden Bots, Zahlen melden [sonnet-standard]
Ablauf: Nach jedem Schritt Prüfer, Funde sofort beheben. Am Ende Link und .exe aktualisieren, Sicherheits-Stand vermerken.

## 11. Bauplan Ausbaustufe 9 (intuitivere Bots, erstellt 2026-11-05)
Festgelegt: Bots orientieren sich an Gesehenem und Gehörtem und merken sich Treffer- und Feindorte pro Runde (verblassen nach Zeit). Das bestehende Routennetz bleibt Basis; Bots dürfen für Deckung, Flanke oder Brennpunkt davon abweichen.
- [x] E1 Wahrnehmung: kurzes Gedächtnis für gehörte Schüsse und gesehene Gegner (letzte Position, Zeit), fließt ins nächste Ziel [sonnet-gruendlich] (ai/perception.js, ai/brain.js) – fertig: `ai/recall.js` (gehörte Schüsse mit unscharfer Position + Peilung 15 s, gesehene Gegner mit Letzt-Position/Tempo 25 s), gefüttert in `perception.js`, speist `goals.js pickGoal` (Modus `recall`).
- [x] E2 Erinnerungskarte: Gitter pro Runde mit Gefahr und Feindpräsenz je Bereich, aus Treffern und Abschüssen gespeist, Abklingen über 60–120 s, dient zur Wahl von Deckung und Flankenpunkten [sonnet-gruendlich] (neu: ai/memory.js) – fertig: `ai/memory.js` (8-m-Raster je Team, Gefahr + Feindpräsenz, träges Abklingen τ 40/25 s, Reset bei matchStart, `?aimem=0` schaltet alles ab).
- [x] E3 Freie Ziele: Deckung und Angriffspunkte per Punktwertung nahe Positionen (Erinnerungskarte + Sichtlinie), nicht nur Routenpunkte [sonnet-gruendlich] (ai/tactics.js, ai/goals.js) – fertig: `ai/goals-free.js` (`freeCover`/`freeAttack`/`memoryGoal`, max. 12 Stichproben je Entscheidung), eingebaut in `brain.js`, `brain-cover.js` (hunt), `goals.js`.
- [x] E4 Freie Wege: Bots verlassen das Routennetz innerhalb eines Limits zu einem nahen Deckungspunkt, lokaler Weg über das bestehende Navigationsgitter [sonnet-standard] (ai/move.js, ai/nav.js) – fertig: `ai/move-free.js` `navToLocal` (≤ 25 m, Pfad ≤ 50 m, kein Wasser, nie vom Kartenrand) + `nav.isSafeAt` in `nav-queries.js`.
- [ ] E5 Prüfung: pruefer nach jedem Schritt, dann Commit mit [skip ci] und Push [pruefer]
- [ ] E6 Test: Bots auf beiden Karten, 120 s Simulationszeit; Abschüsse, Festhänger und Anteil der Entscheidungen abseits der Routen melden [sonnet-standard]

## 12. Bauplan Ausbaustufe 10 (Gebirgskarte, Staudamm, Ereignisse, erstellt 2026-11-05)
Gebirge: 4–5× Dschungel-Fläche, lange Wege, Fahrzeuge wichtig. Damm bricht bei Schaden oder nach fester Spielzeit (so gewählt, dass es im normalen Match passiert).
Jede Karte ohne Ereignis bekommt eines: einmal pro Runde, HUD auf Deutsch, blockiert nie. Basis: levolution/ (Turm-Muster). Nach jeder Etappe pruefer.
- [x] E1 Gebirgskarte Terrain und Layout: Höhenfunktion, Täler, Pässe, Straßen, Dörfer, Flaggen, Spawns, Bot-Wege (maps/gebirge/, Welt-Terrain) [sonnet-gruendlich] – fertig: `maps/gebirge/` (480×480 m = 4,2× Dschungel, `MAP.size` jetzt pro Karte über `def.SIZE`; Kämme + 6 Pässe, S-Fluss, 5 Flaggen, 8 Dörfer, 3 Bahnen, Damm/Becken/Tal nur als Daten in `dam.js`; alle Flaggen per Bot-Navigation erreichbar), Flaggen-Shader jetzt 5 Einträge
- [x] E2 Gebirgskarte Vegetation und Deko: Gras, Gebüsch, Felsen, wenige Bäume am Hang, Dörfer mit Häusern, Zisternen, Strommasten; Instancing, wenige Zeichenaufrufe [sonnet-standard] – fertig: `world/mountain-veg.js` (+ `mountain-plants.js`), neues Prop `adobe` (Lehmhaus, `destruct/b-adobe.js`) + Adobe-Mauern/Zisternen, Holzbrücke + Strommasten (`maps/gebirge/extras.js`), niedrig ca. 115–165 Zeichenaufrufe
- [x] E3 Staudamm: Schadenspunkte an der Betonmauer, Zerstörung, Geräusch, Kamera-Beben, HUD-Meldung, einmal pro Runde (Muster aus levolution/ Turm) [sonnet-gruendlich] – fertig: `levolution/dam/` (config.js = alle Zahlen: 6600 Schadenspunkte = 6 Panzergranaten bzw. ≈ 2,5 Raketen, Bruch auch von selbst nach 480 s Spielzeit, nicht im Sandkasten) + `destruct/b-dam.js` (65 Betonblöcke, Spalten fallen als Trümmer-Brocken), Banner „DAMM BRICHT!“, Beben, Staub, Klang `dam_roar`; Aufbau in `game/ARCHITECTURE.md`
- [x] E4 Flutung: Wasser steigt über ca. 60 s im Tal, flaches Wasser begehbar, tiefes blockiert, Navigation aktualisiert (navChanged), keine Leistungseinbuße (water.js nutzen) [sonnet-gruendlich] – fertig: `dam/flood.js` + `flood-mesh.js` (Wasserspiegel steigt in 60 s auf `VALLEY.floodLevel × 0,35`, ein Mesh mit Klon des Fluss-Materials, +1 Zeichenaufruf erst nach dem Bruch), Physik-Haken `ctx.physics.flood` (waten ab Tiefe 0, ab 1,35 m gesperrt, Navigation sperrt Zellen, `navChanged` höchstens alle 2 s), `rescue.js` (nach 20 s unter Wasser Gleiten zum trockenen Boden, kein Tod); Talbrücke bleibt begehbar
- [x] E5 Ereignisse Dschungel: jungle (Tempeleinsturz oder Flussdamm-Überlauf, einfachste Variante), jungle-falls (Wasserfall versiegt oder Felsrutsch), jungle-village (Dorffeuer breitet sich aus), jungle-swamp (Steg bricht), jungle-caves (Höhlendecke stürzt ein), quick (Arena-Falle, Kran oder Wand); je ein Modul levolution/events/<karte>.js [sonnet-gruendlich] – fertig: `levolution/events/` (index.js Registry + runner.js + common.js/boulders.js/burn.js, je Karte ein Modul `<karten-id>.js`, `ctx.levoEvent`); Tempelsäulen stürzen, Felsrutsch + Wasserfall versiegt, Dorfbrand, Steg bricht, Höhlendecke sperrt Eingang, Schnell-Karte Falltor (5 s Warnung).
- [x] E6 Ereignisse Berlin: berlin-hof, berlin-park, berlin-site, berlin-winter, berlin-spree, je ein kleines Ereignis (z. B. Kranfall, Brückeneinsturz, Ladengasleck, Baumfällwelle, Flutung durch brechende Kaikante) [sonnet-gruendlich] – fertig: hof Wäscheleine + Mülltonnenbrand 20 s, park Baum sperrt Weg 60 s, site Kranausleger stürzt, winter Dachlawine, spree Geländer bricht + Kai 30 s überflutet; Aufbau in `game/ARCHITECTURE.md`, Abschnitt „Karten-Ereignisse“.
- [x] E7 Prüfer nach jedem Schritt, dann Commit mit [skip ci] und Push [pruefer] – fertig: alle Stufe-10-Karten ohne Konsolenfehler geprüft (Tests E8), Push erfolgt.
- [x] E8 Test: smoke auf allen neuen und geänderten Karten ohne Konsolenfehler, zeitgesteuerter Dammbruch-Test, nächtlicher Schnelltest [sonnet-standard] – fertig: smoke 40 s conquest auf 12 Karten (jungle, falls, village, swamp, caves, quick, gebirge, berlin-hof/park/site/winter/spree) 0 Konsolenfehler; Dammbruch gebirge per simulate: intakt bis 450 s, bei 500 s Flutung, 570 s fertig, 0 Fehler; nightly --quick 6 Szenarien OK, 0 Fehler, max 163 Zeichenaufrufe (SwiftShader-FPS nicht aussagekräftig).

## 13. Bauplan Ausbaustufe 11 (eigener Großkampf-Modus, erstellt 2026-11-11)
Arbeitsname des Modus: „Frontlinie“ (Menü-Zeile, URL `m=frontlinie`). Eigene Ideen, eigene Namen, Karten und Texte; nichts aus fremden Spielen übernehmen.
Festgelegt: bis 32 gegen 32 (einstellbar ab 8 gegen 8), Bots füllen auf. Trupps zu 4 (ein Truppführer), je 4 Trupps bilden einen Zug. Je Team ein Kommandant (Spieler oder Bot), der Befehle gibt und alle 3 Minuten eine Unterstützung ruft (Artilleriemarkierung, Rauch, Versorgungsabwurf). Führer kämpfen mit. 3 Stützpunkte je Karte mit Eroberungsleiste (füllt sich, solange der Angreifer mehr Leute im Radius hat). Gehaltene Stützpunkte geben Punkte und verschieben den vorderen Spawn. Sabotageziel: Sprengladung, 30 s Timer, Verteidiger müssen halten, Timer pausiert beim Entschärfen. Transportziel (optional, später): Panzerfahrzeug zu einem Punkt. Spawn am nächsten eigenen Vorposten; ein zerstörter Vorposten (zerstörbares Prop) entfernt dessen Spawn. Sieg: Punktelimit oder mehr Punkte nach 25 Minuten. Nutzt Team-, Bot- und Kartensysteme; neuer Code in `game/js/gameplay/` und `game/js/core/` (nur Moduswechsel).
- [x] E1 Konzept und Regeln als Datendatei (Ziele, Zeiten, Punkte, Spawns, Spielerzahl) [sonnet-gruendlich] – fertig: `gameplay/frontline-rules.js` (`FRONTLINE`: Teamgröße 8–32/16, Trupps zu 4, 3 Stützpunkte mit Leiste, Vorposten-Spawns, Sprengziel 30 s, Kommandant alle 180 s, 25 min/500 Punkte).
- [x] E2 Modus im Spielmodus-Auswahl (Menü-Zeile, Modus „frontlinie“, URL m=frontlinie), Spielstand-Anzeige [sonnet-standard] – fertig: Modus-Knopf + Teamgrößen 16/24/32 nur in diesem Modus, `gameplay/frontline.js` (`ctx.match.frontline`, von `core/match.js` angelegt), HUD `ui/hud-frontline.js` (zwei Punktestände + „STÜTZPUNKTE a : b“ + Abzeichen).
- [x] E3 Eroberungs-Leiste und vorgeschobene Posten (Spawn-Logik, Zerstörung von Posten) [sonnet-gruendlich] – fertig: `gameplay/frontline-capture.js` (Leiste nach Leute-Überzahl im Radius 12 m), `frontline-spawn.js` + `destruct/b-outpost.js` (zerstörbarer Vorposten, ≥ 20 s gehalten = vorderer Spawn, zerstört = Spawn weg bis Neu-Eroberung), HUD `ui/hud-frontline.js`.
- [x] E4 Sprengziel mit Zeitlimit und Entschärfung [sonnet-standard] – fertig: `gameplay/frontline-sabotage.js` + `frontline-sab-view.js` (Ladung legen 4 s, Zünder 30 s, Entschärfen 6 s hält den Zünder an, +40/+20 Punkte, Bots über `ai/objective.js` botGoal), HUD-Leiste „SPRENGZIEL“, Minikarte.
- [x] E5 Befehlsketten: Truppführer, Kommandant, Unterstützung in 3 Minuten, Bot-Reaktion auf Befehle (vorhandene Befehlsschicht gameplay/commands erweitern) [sonnet-gruendlich] – fertig: `gameplay/frontline-squads.js` (Trupps zu 4, Führer rückt nach, Kommandant = Spieler sonst Bot-Führer 1), `frontline-command.js` (Bot-Kommandant gibt Trupp-Befehle Angriff/Deckung auf Stützpunkte; Spieler 5/6/7 auf anvisierten Punkt, 8/9/0 = Artillerie/Rauch/Versorgung), `frontline-support.js` + `frontline-bot-support.js` (alle 180 s je Team, Rauch blockiert Bot-Sicht), `ai/orders.js` + `orders-target.js` (Trupp-Befehle, Mitglieder folgen dem Führer); Test smoke ohne Fehler, Artillerie 5 Einschläge, Versorgung füllt Magazin, Rauch blockiert Sicht
- [ ] E6 Karte „Frontlinie Nord“: 3 Stützpunkte, Spawns, Deckung und Wege; Einordnung nach den Kartenregeln (game/js/maps/<id>/) [sonnet-gruendlich]
- [ ] E7 Prüfer nach jedem Schritt, dann Commit mit [skip ci] und Push [pruefer]
- [ ] E8 Test: 32 gegen 32 mit Bots, 10 Minuten Simulationszeit; Leistung (Zeichenaufrufe, Trümmer, KI-Zeit) und Fehler melden [sonnet-standard]
Ablauf: Nach jedem Schritt Prüfer, Funde sofort beheben. Am Ende Sicherheits-Stand vermerken.

## 14. Bauplan Ausbaustufe 12 (Kampfhelikopter, mehr Waffen, Aufsätze, erstellt 2026-11-11)
Festgelegt: Kampfhelikopter mit einem Piloten (feste Bordkanone, Raketen) und optionalem zweiten Platz für einen Schützen mit Türwaffe. Spieler und Bots können fliegen und schießen. Verfügbar im Modus Frontlinie und als Fahrzeug auf den großen Karten (Gebirge, Berlin). Zerstörbar; Bodenfeuer kann ihn beschädigen; ein zerstörter Helikopter stürzt ab und brennt.
Etwa 8 neue Waffen über alle Modi (leichtes MG, Schrotflinte, Präzisionsgewehr, Granatwerfer, kompakte PDW, Weitschussgewehr, schwerer Panzerabwehrwerfer, Wurfwaffe). Eigene Namen und Modelle, auf vorhandenem Waffencode und Modellen aufgebaut, keine Kopien.
Aufsätze: drei Plätze je Waffe in allen Modi (Visier: Rotpunkt oder Zielfernrohr; Lauf: Schalldämpfer oder Mündungsbremse; Magazin: größer oder schnelleres Nachladen). Freischaltung per Stufe, kaufbar über das bestehende Geld- und Loadout-System.
Frontlinie behält die Zerstörung (Wände, Posten, Bunker zerstörbar).
- [x] E1 Helikopter Fahrzeugmodell und Flug (Steigen, Vorwärts, Drehen, Schwebe, Absturz) als neue Fahrzeugart im bestehenden vehicles/-System [sonnet-gruendlich] – fertig: `game/js/vehicles/heli/` (Modell mit Rotor, kinematischer Flug 36 m/s, Schweben, Kufenlandung, Hindernis-Abprall, Absturz mit Feuer; `ctx.vehicles.spawnHeli(team,x,z,yaw)`, noch auf keiner Karte; Steuerung Springen/Ducken halten, Maus = Kurs + Nase, Cockpit-/Außenansicht).
- [x] E2 Helikopter Bewaffnung: Bordkanone, Raketen, optionaler Schütze mit Türwaffe; Schaden und Zerstörung, Absturz mit Feuer [sonnet-gruendlich] – fertig: `heli/guns.js` + `combat.js` (Kanone `heli_cannon`, 14 Raketen aus 2 Schächten, Türwaffe `heli_mg` mit `aimDoorAt` für Bots, 800 HP, `repair` für Pioniere, Absturz tötet Besatzung + Explosion Radius 8); Details `game/ARCHITECTURE.md`.
- [x] E3 Helikopter für Bots: Pilot-KI (Ziel anfliegen, Kreisen, Feuern), Schütze-Platz [sonnet-gruendlich] – fertig: `vehicles/heli/bot-*.js` (Pilot fliegt zu Gegnerhaufen/Flagge, kreist, schießt Kanone + Raketen, landet auf Befehl `crews.heliLand`; Türschütze mit `aimDoorAt`; Besatzung steigt automatisch ein, Absturz tötet sie); Test Jungle + Berlin ohne Fehler.
- [x] E4 Acht neue Waffen: Modelle und Werte in den bestehenden Waffen-Daten (config.js WEAPONS, weapons/models*), mit Rollen und Reichweiten [sonnet-standard] – fertig: `lmg` Hammerfeuer, `shotgun` Streuer, `dmr` Adler, `pdw` Wespe, `ltr` Falke, `glauncher` Kobold, `atl` Brecher, `thrown` Wurfbeil (config.js WEAPONS, `weapons/models-arsenal*.js`, `viewmodel-arsenal.js`; Schrot `pellets` in ballistics, Projektile über `rocket.js`; noch in keinem Loadout, E6; Tabelle in `game/ARCHITECTURE.md`).
- [x] E5 Aufsatz-System: drei Plätze je Waffe (Visier, Lauf, Magazin), Werte, Anzeige im Menü und in der Waffe [sonnet-gruendlich] – fertig: `config.js ATTACHMENTS`, `weapons/attachments*.js` (stats/Regeln, Spielzustand, Modellteile, Sitzpunkte), Rotpunkt/Zielfernrohr, Schalldämpfer/Mündungsbremse, großes/Schnellmagazin wirken auf Zielzeit, Zoom, Rückstoß, Streuung, Lautstärke, Bot-Gehör, Magazin, Nachladen; Menü-Tab „Aufsätze“ (`ui/options-attach.js`), Modell zeigt Aufsatz; Werfer nur Visier + Magazin, Wurfbeil nur Magazin; Freischaltung per Haken `gate.check` (E6); Speicher `attachments` in `js-settings` (alt = keine); Details `game/ARCHITECTURE.md`.
- [x] E6 Auswahl in allen Modi: Loadout-Menü zeigt neue Waffen und Aufsätze, Freischaltung per Stufe, alte Speicherstände bleiben gültig (neue Felder mit Standard) [sonnet-standard] – fertig: Stufen-System `game/js/progress.js` (Stufe 1–8 aus Abschüssen des Spielers, Speicher `js-settings` Felder `progress` + `loadout`, alte Stände = Stufe 1, Stände mit Aufsätzen Stufe 5), `weapons/unlocks.js` (Waffen-/Aufsatz-Stufen, Auswahllisten je Klasse, `loadoutFor`), `gate.check` in `attachments-stats.js` nach Stufe, Tab „Ausrüstung" `ui/options-loadout.js` (Haupt-/Zweitwaffe je Klasse, gesperrt = „(Stufe N)"), Aufsatz-Tab zeigt Stufe, `classes/index.js` zählt Abschüsse + Toast bei Stufenaufstieg; Bots unverändert.
- [ ] E7 Prüfer nach jedem Schritt, dann Commit mit [skip ci] und Push [pruefer]
- [ ] E8 Test: Helikopter fliegen (Pilot und Bot), alle neuen Waffen feuern, Aufsätze wirken, Zerstörung in Frontlinie, Leistungszahlen; Ergebnis melden [sonnet-standard]
Ablauf: Nach jedem Schritt Prüfer, Funde sofort beheben. Am Ende Sicherheits-Stand vermerken.

## 15. Frontlinie-Karte und Kommandanten-Karte (Konzept, erstellt 2026-11-11)
Festgelegt: Karte ca. 1000 × 1000 m, Platz für 64 Spieler (32 gegen 32), Bots füllen auf. Gelände gemischt: Ackerland mit Scheunen, Kleinstadt mit begehbaren Häusern, Berge, Wald. Fluss trennt die Wege, 3–4 Brücken und Furten. 3 Stützpunkte, Basen an beiden Enden. Tageszeit Tag, Wetter wechselt zufällig. Zerstörung: alles (Gebäude, Mauern, Felsen, Bäume). Deckung normal, Fahrzeuge dürfen überall fahren, Hindernisse sind Gebäude, Fels und Hänge. Je Team ein Hubschrauber. Bots verteilen sich über die Karte und nehmen Befehle an.
Stimmung: auf der Stadtseite eng und angespannt, auf der Ackerseite offen und weit; wechselt im Verlauf des Matches.
Detailtiefe wie Berlin und Dschungel (Zäune, Kleinkram, Vegetation, bewohnter Eindruck), Vergleich per Screenshot (imgdiff).
Kommandanten-Karte: Vollbild-Draufsicht per Taste. Nur der Kommandant des Teams setzt Punkte; markierte Punkte schicken seine Trupps dorthin, Unterstützung kann dort platziert werden. Eigenes Design, eigene Namen und Texturen, das Vorbild dient nur als Konzept.
- [x] E1 Kartenkonzept als Datei (Größe, Zonen, Stützpunkte, Basen, Brücken, Furten, Hubschrauberplätze, Tageszeit, Wetter) [sonnet-gruendlich] – fertig: `game/js/maps/frontline-nord/CONCEPT.md` (960×960 m, Zonen, 3 Stützpunkte Weidenhof/Flussmühle/Marktplatz, Basen West/Ost, 3 Brücken + 2 Furten, 4 Heli-Plätze, Tag, Wetter zufällig).
- [x] E2 Gelände und Landschaft: Farmland, Kleinstadt, Berge, Wald, Fluss mit Brücken und Furten [sonnet-gruendlich] – fertig: `maps/frontline-nord/` (plan, zones, terrain mit 3-m-Gitter-Cache, surface, layout, extras = 3 Holzbrücken, index); Karte nur über `?map=frontline-nord` (versteckter Eintrag in index.html); `world/mountain-veg.js` bekam Haken treeDensity/treeCell/vegTone/noDetail; Test `smoke.mjs --query "map=frontline-nord&m=frontlinie"` ohne Fehler, `tools/frontline-nav.mjs` (54 Wege erreicht, alle 3 Posten von Bots erreicht und erobert); Lane-Namen west=Nordroute/center/east=Südroute.
- [x] E3 Bebauung: Scheunen, Kleinstadt mit begehbaren Häusern (Treppen, Etagen) [sonnet-gruendlich] – fertig: `maps/frontline-nord/buildings.js` (ca. 40 Stadthäuser + 12 Scheunen/Gehöfte, Platzprüfung), neue Props `townhouse`/`barn` (`destruct/b-town*.js`, `b-barn.js`, 2 Zeilen in `destruct/index.js`): zwei Stockwerke, Treppe, Fenster, Trennwand mit Tür, Dach, Heuboden; zerstörbar mit Einsturz; `tools/town-walk.mjs` (Läufer + Bot-Wegsuche in alle Etagen: 0 Fehler bei 55 Gebäuden); smoke 60 s ohne Fehler (173 Zeichenaufrufe Niedrig).
- [ ] E4 Detailtiefe wie Berlin und Dschungel (Vegetation, Zaun, Kleinkram, Gebäudedetails), mit Screenshot-Vergleich [sonnet-standard]
- [ ] E5 Kommandanten-Vollbildkarte: Taste öffnet die Karte, Klick auf Punkt setzt Befehl für den Trupp, nur der Kommandant [sonnet-gruendlich]
- [ ] E6 Prüfer nach jedem Schritt, dann Commit mit [skip ci] und Push [pruefer]
- [ ] E7 Test: 64 Spieler (32 gegen 32) mit Bots auf der Karte, Leistungszahlen und Fehler melden [sonnet-standard]
- [ ] E8 Levolution-Momente auf der Frontlinie-Karte: Brückeneinsturz (Brücke fällt, Furt bleibt), Silo-Einsturz auf dem Farmland (Staub, Trümmer, Schaden im Radius), Wasserturm stürzt in die Kleinstadt (Gebäudeteile zerstört); je einmal pro Runde mit deutschem Banner, nach dem Muster levolution/events/<karte>.js [sonnet-gruendlich]
