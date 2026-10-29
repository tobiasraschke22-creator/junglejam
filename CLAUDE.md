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

## Projektstand

- 2026-10-29: Bestehendes Projekt erkannt (nur Workflow-Datei `yml`). CLAUDE.md, Modell-Einstellung und Helfer-Team angelegt. Nächster Schritt: erste Idee mit dem Auftraggeber klären.

## Sicherheits-Stände

- (noch keine)

## Bauplan

- (noch keiner)
