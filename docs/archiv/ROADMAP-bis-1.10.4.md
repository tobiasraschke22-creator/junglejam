# Jungle Strike

## 1.5 · Operation Stille Mark
- [x] Wohnhäuser öffnen und einrichten, Konsum, Bushaltestelle und Friedhof ergänzen
- [x] Sägewerk, Holzlager, Kleingärten und verlassene Fahrzeuge modellieren
- [x] Herbstfassung, Waldgeräusche und Frontlinie in Kiefernbruch
- [x] Drei verbundene Kapitel mit getrennten Freischaltungen
- [ ] Spieltempo, Ton und Touch-Steuerung auf dem Galaxy Tab S7+ und Leistung auf der MX150 prüfen

## 1.6 · Grafik
- [x] Gesichter, Kleidung und Bewegungen verfeinern
- [x] Kontaktschatten, Lichtstrahlen, Wind und Partikel überarbeiten
- [x] Pfützen und nasse Materialien ergänzen
- [x] Tageszeit während einer Runde ändern

## Weitere Etappen
- [x] 1.7 · Truppverhalten, Kommunikation und Zuverlässigkeit auf Nord
- [x] 1.8 · Profil, Klassen und Spielstandexport
- [x] 1.9 · Wetter, veränderliche Zugänge und persistente Schäden
- 2.0 · Kampagnenfolgen, Bedienung und plattformübergreifende Tests

## Reforged · Gebäudezerstörung als Kernmechanik
- [x] Eisenwald-Wohnblöcke mit getrennten Geschossen und Folgeschäden bei Ausfall des Erdgeschosses. Routentest, Sichtprüfung und gleichzeitiger Einsturz im Physiktest.
- [ ] Tragwerk auf weitere mehrgeschossige Gebäudetypen ausweiten und Einsturz unter Grafiklast messen. Glockenturm in Kiefernbruch jetzt mit unabhängigem oberen Abschnitt und Folgekollaps; lokale Tests bestanden.
- [x] Tragende Fassaden, vollständiger Einsturz und begehbare Trümmer in Kiefernbruch und Eisenwald. Bäume fällen und Unterholz wegsprengen. Zerstörung bei erneutem Beitritt übernehmen.
- [ ] Einsturz und Waldschäden auf echten Android-Geräten unter Last prüfen. Auf neuen Karten immer den vollständigen Abbruch mitprüfen.
- [x] Kiefernbruch und Eisenwald mit zerstörbarem Mauerwerk, wegfallender Deckung und neuen Laufwegen. Der Host verteilt Durchbrüche und übermittelt sie beim Beitritt.
- [ ] Für jede neue Karte echte Durchbrüche, Sichtlinien und Bot-Navigation prüfen. Altbau-Regression auf Berlin und Dschungel mitführen.
- [x] WebRTC mit Host und Gast, getrennten Grafikstufen und erneutem Beitritt in beiden Karten im Sandkasten getestet. Alte Hütten- und Berliner Wandkollisionen geprüft.
- [x] Gast-RPG im Team-Deathmatch auf beiden Karten mit lokalem WebRTC und Wiederbeitritt nach unterbrochener Sitzung getestet.
- [x] Routenwechsel durch Haus und Halle auf Low und Medium mit Bot-Bewegungsphysik sowie freie Sicht nach dem Durchbruch geprüft.
- [ ] Über getrennte Internetzugänge unter Paketverlust und nach Abbruch testen. Windows-Wiederbeitritt nach Zeitüberschreitungen erneut prüfen.
- [x] Kiefernbruch, Preview 37 und 38. Nach gezielten RPG-Treffern ist das Dach aus beiden Kamerapositionen verschwunden. Geometrie, senkrechter Prüfstrahl und freier Durchgang nach Wiederbeitritt bestanden.
- [ ] Browser, Windows und Galaxy Tab S7+ gleichwertig abnehmen, inklusive Touch, Trümmerlast und Bildrate.

## Grafik und Modellierung · Gesamtziele (geplant 1.9.6–1.9.7)
- [ ] Charaktermodelle mit Skelettanimationen
- [ ] Neue Baum- und Pflanzenmodelle mit zerstörbaren Varianten
- [ ] Realistischere Bodentexturen
- [ ] Natürlichere Schatten und indirekte Beleuchtung
- [ ] Wasseroberflächen verbessern
- [ ] Individuelle Gebäude mit tragenden Stockwerken
- [ ] Vor 2.0 Bildqualität und Leistung auf Browser, Windows (MX150) und Galaxy Tab S7+ vergleichen

## Entwicklungsphasen bis 2.0

**Reihenfolge:** Reforged abschließen → 1.9.6 Charaktere → 1.9.7 Umgebung → 1.9.8 Multiplayer → 1.9.9 Optimierung → 2.0 Kampagne und Gesamtabnahme. Die Versionsnummern sind Zielmarken. Preview-Builds bleiben von regulären Releases getrennt.

### Phase 1 · Reforged abschließen
- [x] Dachfehler aus Preview 34 in Kiefernbruch nachprüfen. Im TDM von Preview 37 bleibt kein Dach stehen. Beide Ansichten und den Teststrahl als Regressionstest beibehalten.
- [x] [Durchbrüche](https://github.com/tobiasraschke22-creator/junglejam/actions/runs/50157208898) in regulären TDM-Runden mit Gast-RPG und WebRTC-Wiederbeitritt auf beiden neuen Karten prüfen.
- [x] [Gleichzeitige Gebäudeeinstürze](https://github.com/tobiasraschke22-creator/junglejam/actions/runs/50155097206) mit 22 Gebäuden in Kiefernbruch und 8 in Eisenwald auf Software-Rendering prüfen. Alle geprüften Kollisionen entfernt. Echte Hardware separat messen.
- [ ] Gebäudetypen inventarisieren. Wände, tragende Teile, Geschosse, Dächer und Anbauten mit passenden Schadens- und Kollisionsgrenzen versehen. Bei Verlust tragender Teile Folgeeinsturz und begehbare Trümmer sicherstellen.
- [ ] Einsturzbewegung an Berlin orientieren: fallende und kippende Bauteile, zeitversetzte Kaskaden, begrenzte Trümmermenge; Jungle-Baumfall und Vegetationsschaden erhalten.
- [ ] Vorher/Nachher für Haus, Halle, mehrgeschossiges Gebäude und Wald festhalten. Kollision, Sichtlinie, Bot-Weg und Darstellung müssen übereinstimmen.
- [ ] Lasttest mit gleichzeitigen Einstürzen und Waldschäden ausführen; Simulationszeit, gerenderte Framezeiten, Speicher und Fehler dokumentieren.
- [ ] Bisherigen Windows-Wiederbeitritts-Timeout und CI-Ausfälle diagnostizieren; gezielt wiederholen. Berlin, Jungle und beide neuen Karten als Regression prüfen.
- [ ] Phase abnehmen, wenn die sichtbare und spielmechanische Zerstörung konsistent ist und die verfügbaren automatisierten Prüfungen bestanden haben. Geräte- und WAN-Tests offen ausweisen, bis tatsächlich ausgeführt.

### Phase 2 · 1.9.6 Charaktere
- [ ] Bestehende Figuren, Waffenansatzpunkte, Trefferkörper, Animationslogik und Instancing analysieren; Vergleichsbilder erstellen.
- [ ] Eigenständige hochwertige Körpermodelle mit plausiblen Proportionen, Kopf, Kleidung, Handschuhen, Ausrüstung und unterscheidbaren Klassen gestalten. Erste Überarbeitung von Torso, Schutzweste und gewichteten Gelenkübergängen an Ellbogen, Knie und Knöchel implementiert. Rig, Distanzdarstellung und 24 Posen geprüft. Preview 37 enthält überarbeitete Gesichtsformen, Taschen, Rucksack und Bewegungen. Die Figur wirkt im Spielbild noch kantig. Vollständiges Modell, Bildvergleich und GPU-Abnahme offen.
- [ ] Idle, Gehen, Rennen, seitliches Laufen, Hocken, Zielen, Schießen, Nachladen, Springen, Landen, Trefferreaktionen und Tod mit sinnvollen Übergängen animieren. 24 bestehende Pose-/Waffen-Kombinationen lokal auf endliche Knochenmatrizen geprüft; visuelle Qualität und neue Animationsarbeit offen.
- [ ] Waffen- und Handpositionen mit verschiedenen Waffengattungen validieren; Spielerperspektive, Bots, Teamfarben, Multiplayer-Gäste und Respawn prüfen.
- [ ] Gleiche Szenen und Kameraeinstellungen für visuelle Vergleiche nutzen; Charakteranzahl, Animationen und Bildrate pro Grafikstufe messen.
- [ ] Abnahme: glaubwürdige Bewegung, Klassen lesbar, keine auffälligen Gelenkfehler, korrekte Treffer und Waffenhaltung; keine Regression bei Zerstörung oder Bot-KI.

### Phase 3 · 1.9.7 Umgebung

Preview 37 ergänzt Kronenvarianten, Unterholzgruppen, Kontaktfarben, Wasserbewegung und Einrichtung. Offene Punkte erst nach visueller Prüfung aller Varianten abhaken.

- [ ] Neue Baumarten, Pflanzenmodelle, natürliche Verteilung, LODs, Wind und zerstörbare Varianten.
- [ ] Bodenmaterialien, Übergänge, Schotter, Gras, Feuchtigkeit und Spuren überarbeiten; Texturwiederholungen reduzieren.
- [ ] Kontaktschatten, indirekte Beleuchtung, Tageszeiten und Wetter verbessern; Low-Profil mit geringen Lichtkosten erhalten.
- [ ] Wasser mit nachvollziehbarer Reflexion, Uferübergängen, Wellen und Regen verbessern.
- [ ] Gebäude mit individuellen Grundrissen, Fassaden, Innenräumen, Deckung und zerstörbaren Tragwerken erweitern.
- [ ] Erst Kiefernbruch und Eisenwald als Referenzkarten fertigstellen. Neue Karten anschließend nach denselben Kriterien umsetzen.
- [ ] Abnahme: reale Vergleichsaufnahmen, korrekte Navigation und Zerstörung, Grafikbudgets und Tageszeiten prüfen.

### Phase 4 · Online-Multiplayer (zurückgestellt)

Auf Wunsch vom 17.12.2026 pausiert. Bestehende Funktionen erhalten. Weitere Online-Arbeiten, WAN-Tests und die Multiplayer-Abnahme folgen später. Die Offline-Entwicklung geht unabhängig davon weiter.
- [ ] Spielmodi, Gastaktionen, Host-Autorität und Plausibilitätsprüfungen für Schaden, Waffen, Ziele sowie Weltzustand prüfen.
- [ ] Verbindungsabbrüche, verspätete Nachrichten, Paketverlust, Wiederbeitritt und Fehleranzeigen testen. Intakte und zerstörte Weltzustände vergleichen.
- [ ] Tests über getrennte Internetzugänge und unterschiedliche Plattformen durchführen; Mehrspieler-Last und späten Beitritt mit mehreren Gästen messen.
- [ ] Abnahme: kein dauerhafter Unterschied in relevanten Welt- und Rundenzuständen; dokumentierte Verbindungsgrenzen und nachvollziehbare Wiederherstellung.

### Phase 5 · 1.9.9 Optimierung

- [x] [Preview 38](https://github.com/tobiasraschke22-creator/junglejam/actions/runs/50157208878) mit Browser-, Windows- und Android-Builds veröffentlicht. Die verpackte Windows-EXE startet Kiefernbruch im Team-Deathmatch mit neun Bots auf dem Windows-Runner. Installer, portable Hülle und physische Geräte gesondert prüfen.

Browser-Szenarien und Touch in [Preview 38](https://github.com/tobiasraschke22-creator/junglejam/actions/runs/50157209127) bestanden. Der zusätzliche Online-Gefangennahmetest brach im ursprünglichen Lauf zweimal ab. Die Testseite erhält für diesen Test eine explizit leere Bot-Aufstellung vor dem Einrichten der Teilnehmer. 63 Bots über 60 simulierte Minuten nur für die Animation geprüft. Keine Aussage über GPU-Speicher oder Langzeitstabilität einer vollständigen Runde.

- [ ] Reproduzierbare Benchmarks für normale Runde, dichter Wald, viele Bots, große Explosionen und wiederholte Einstürze erstellen.
- [ ] Draw Calls, Dreiecke, Animationskosten, GPU-/CPU-Framezeiten, Speicher und Ladezeiten erfassen; LODs, Instancing und Qualitätseinstellungen optimieren.
- [ ] Browser, native Windows-Anwendung auf MX150 und Android auf Galaxy Tab S7+ mit gleichwertigen Funktionsprüfungen testen; Touch, Audio und Bedienbarkeit berücksichtigen.
- [ ] Langzeit- und Kartenwechseltests; FPS-Ziele nach echter Baseline pro Gerät definieren und Ergebnisse dokumentieren.
- [ ] Abnahme: stabile spielbare Profile ohne Verlust von Gameplay-Funktionen; Geräteprüfungen separat von Simulation und CI belegen.

### Phase 6 · 2.0
- [x] Gebäudeschäden in Stille Mark kapitelübergreifend speichern. Alte Spielstände ohne Gebäudedaten laden und das Zurücksetzen ermöglichen.
- [ ] Kampagnenfolgen, Kapitelübergänge, Freischaltungen, persistente Landschaftsschäden, Spielstandexport und Migration vervollständigen.
- [ ] Bedienung, Menüs, Steuerungsoptionen, Touch, Zugänglichkeit und Verständlichkeit der Spielziele abschließend prüfen.
- [ ] Gesamttest für Karten, Spielmodi, Klassen, Waffen, Bots, Zerstörung und Multiplayer auf allen drei Plattformen.
- [ ] Release Notes, bekannte Einschränkungen, Installationspakete, Versionsanzeige und echte Gameplay-JPGs veröffentlichen.
- [ ] 2.0 erst als reguläre Version freigeben, wenn die vereinbarten Abnahmekriterien belegt sind.

### Arbeitsstandard
- Ausschließlich auf `codex/junglejam-stability` arbeiten; `main` unverändert lassen, bis eine separate Freigabe vorliegt.
- Vor Arbeitsbeginn Branch, ROADMAP, CHANGELOG und Actions prüfen; vorhandene Arbeit und erfolgreiche Tests nicht ohne Anlass wiederholen.
- Zerstörung ist Kernmechanik jeder neuen Karte: ganze Gebäude, Bäume und Vegetation, Deckung, Wege, Bot-Navigation und Multiplayer-Zustand berücksichtigen.
- Am Phasenende Änderungen, Commit, Tests, reale Aufnahmen, veröffentlichte Builds und noch offene Einschränkungen dokumentieren. CI-Fehler ohne Logs gelten als ungeklärt, nicht als bestandene Tests. Hardware- und WAN-Prüfungen nicht durch Simulation als erledigt erklären.
- Priorität: vorhandene Karten auf Referenzqualität bringen. Weitere Karten erst nach dieser Qualitätsbasis.

## Kartenideen
Stahlwerk, Spreewald, Plattenbau, Ostseesturm, Harz, Geisterstadt, Winterbruch und Flughafen.
