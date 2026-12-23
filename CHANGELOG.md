# Änderungen

## 1.19.0
- Neue Karte „Koralleninsel“: Tropeninsel rund um eine Lagune, offenes Meer bis zum Horizont. In der Mitte liegt ein auseinandergebrochener Frachter, Laderaum und Deck sind begehbar. Dazu Fischerdorf, Hafen mit Containern, Küstenbatterie auf dem Berg und ein Leuchtturm, der nach gut drei Minuten einstürzt und nachts leuchtet.
- Jede Seite hat dort zwei Boote. Das Wasser ist flach genug zum Waten, die Bots gehen über Dämme und Sandbänke und fahren selbst keine Boote.
- Spielbar in allen Modi, Frontlinie bis 16 gegen 16. Schiff, Container, Geschütze und Leuchtturm sind zerstörbar.

## 1.18.0
- Neue Karte „Havelheide im Winter“: die große Schlacht-Karte verschneit, mit Schneefall (ab „Mittel“), dunklem Wasser und schneebedeckten Dächern, Bäumen und Wiesen. Wege und Krater scheinen durch.
- Schlauchboote auf Eulenwehrsee und Erlenbruchsee (beide Havelheide-Karten): fahren, Bug-Maschinengewehr, sinken nach Zerstörung und kommen wieder. Bots benutzen sie nicht.
- Kampagne: fünf neue Kapitel auf Havelheide, jedes mit einem Nebenziel.
- Altstadt, Industriestadt und Neonviertel aufgefrischt: verschiedene Hausfarben, bunte Fensterläden, wärmeres Licht und dunklerer Boden in der Industriestadt, weniger grelles Licht im Neonviertel. Geparkte Autos haben auf allen Stadtkarten Dach, Säulen, Stoßstangen und Scheinwerfer (ab „Mittel“).
- Behoben: Wer selbst am Steuer saß, konnte durch Schüsse nicht sterben.

## 1.17.0
- Neue Karte „Übungsgelände“ ohne Gegner: Schießbahn mit Zielen auf 10 bis 100 Meter (zwei fahren hin und her) und Trefferauswertung, Parcours mit Bestzeit, Trümmerhof zum Sprengen, eigene und gegnerische Fahrzeuge.
- Neuer Modus „Überleben“: du und bis zu drei Kameraden gegen zwölf Wellen. Nach jeder Welle volle Munition und volles Leben, Gefallene kommen mit der nächsten Welle zurück. Die beste Welle bleibt gespeichert. Die letzten drei Gegner erscheinen nach 20 Sekunden auf der Minikarte, nach zweieinhalb Minuten geht es auch mit ihnen weiter; Gegner fliegen hier nicht. Nur im Einzelspiel.
- Höhepunkte: Nach der Runde zeigt das Schlussbild auf Knopfdruck deine bis zu drei besten Momente mit Zeitlupe beim letzten Abschuss. Die Karte steht dabei so da wie am Rundenende. Nicht im Mehrspieler.

## 1.16.0
- Bots arbeiten zusammen: einer hält den Gegner nieder, freie Mitstreiter kommen von der Seite. Unter Beschuss bleiben sie länger in Deckung, zwei Bots teilen sich nie denselben Platz. Auf „Anfänger“ aus.
- Zerstörung in Etappen: Stein, Beton, Putz und Lehm bekommen Risse, bei zwei Dritteln und einem Drittel Haltbarkeit platzen Brocken ab (auf „Niedrig“ ohne Risse). Staubwolken nach Einsturz und Aufschlag.
- Fahrzeugschäden sichtbar: Ruß, blankes Metall und Beulen dort, wo der Treffer herkam, dünner Rauch unter 60 %, Flammen unter 20 %. Reparieren macht es rückgängig.
- Flüssiger: rund drei Viertel weniger Speichermüll je Bild in den Städten, Wegeberechnung nach Zerstörung über mehrere Bilder verteilt.

## 1.15.0
- Hinlegen (Taste N, Tablet-Knopf „Liegen“, Gamepad B lange): ruhigeres Zielen, weniger Rückstoß, schwerer zu entdecken und zu treffen. Scharfschützen und ein Teil der Schützen unter den Bots legen sich auf Entfernung ebenfalls hin.
- Waffengefühl: erster Schuss kräftiger, Dauerfeuer wandert je Waffe in einem festen, erlernbaren Muster. Kurzer Ruck im Bild (mit „Ruhigere Egoansicht“ schwächer).
- Klang: ferne Schüsse und Explosionen kommen verzögert an, hinter Wänden dumpfer und leiser. Eigene Klänge für fünf Waffen, Schritte je Untergrund, heller Klang bei fast leerem Magazin.
- Gamepad auf PC und Tablet: Spiel und Menüs, Zielhilfe und Vibration abschaltbar, Belegung unter Optionen, Steuerung.
- Täuschkörper sind runde Lichtpunkte statt Quadrate.

## 1.14.0
- Todeskamera: nach dem Umfallen Blick über die Schulter des Schützen, dazu Waffe, Entfernung, Kopftreffer, sein Restleben und dein Schaden. Feuern überspringt, abschaltbar unter Optionen, Spiel.
- Fotomodus im Pausemenü: Kamera frei fliegen, Zoom, Neigung, Farben, Bild speichern (Windows: Bilder/Jungle Strike, Tablet: Galerie).
- Lesbarkeit (Optionen, Spiel): Schriftgröße in drei Stufen, vier Paare von Teamfarben.
- Hauptmenü aufgeräumt, Vorschaubild und Kurztext je Karte (`img/maps`, erzeugt mit `tools/map-previews.mjs`). „Treffertext“ und „Ruhigere Egoansicht“ stehen jetzt unter Optionen, Spiel; gespeicherte Werte gelten weiter.

## 1.13.0
- Neu im Hauptmenü und unter Optionen, Grafik: „Grafik einmessen“. Misst rund 3 Minuten, was Auflösung, Schatten, Gras, Effekte und Sichtweite auf diesem Gerät kosten, speichert die Werte und bietet drei Ziele an: Bildrate (60), Ausgewogen (45), Grafik (30). Im Spiel wird die Auflösung danach in 5-%-Schritten nachgeregelt.
- Spielstände und bisherige Grafikstufen bleiben, wie sie sind. Ohne Messung gilt weiter die gewählte Stufe.

## 1.12.1
- Pausemenü: „1 Minute aufzeichnen“ misst 60 Sekunden echtes Spiel auf jeder Karte und zeigt danach einen Bericht (Bildrate je 10 Sekunden, stärkste Ruckler mit Zeitpunkt, Ort, Verursacher und Ereignis) zum Teilen oder Kopieren. In der Pause steht die Uhr, bei Rundenende wird mit dem ausgewertet, was da ist. Es wird nichts gespeichert.

## 1.12.0
- Arme in der Ich-Ansicht: Tarnuniform mit Falten, Ellbogen, Manschette und Uhr statt glatter Röhren. Der Messerarm kommt jetzt von unten ins Bild.
- Berlin samt Varianten: sauberer Putz ohne dunkle Flecken, kräftigere Hausfarben, ab Mittel umlaufende Gesimse und Sockel (ab Hoch auch Eckstreifen), feinere und überall liegende Ziegel, ruhigerer Asphalt. Gleich viele Zeichenaufrufe, auf Mittel rund 6 %, ab Hoch rund 10 % mehr Dreiecke, auf Niedrig unverändert.
- Leisten, Plakate und Efeu fallen mit dem Wandstück, an dem sie hängen (`part.trim`, `destruct/core.js`), statt in der Luft zu bleiben.
- Kiefernbruch und Eisenwald: junge Fichten und Büsche statt gekreuzter Papptannen, Glühwürmchen nur noch in Bodennähe.

## 1.11.1
- Städte: Straßenbäume, Parkbäume und Hecken aus Laubbüscheln statt glatter Kugeln (Berlin samt Varianten, Winter mit Reif). Gleich viele Zeichenaufrufe, gleich viele Dreiecke. In 1.11.0 fehlten sie noch.

## 1.11.0
- Natur auf allen Karten: Bäume mit echten Laubbüscheln, Ästen und Rinde (Dschungel, Gebirge, Frontlinie Nord, Kiefernbruch, Eisenwald), weiterhin gleich viele Zeichenaufrufe.
- Soldaten neu modelliert: geformte Gesichter, Helm mit Riemen, Weste, Rucksack, Hände mit Fingern, richtige Zielhaltung. Beim Umfallen knicken erst die Knie ein, dann kippt der Körper beschleunigt um.
- Fahrzeuge neu gebaut: Jeep, Transporter, Panzer, Hubschrauber und Jet mit Tarnanstrich, Lampen, Cockpits und sichtbarer Besatzung. Weniger Zeichenaufrufe als vorher, etwas mehr Dreiecke.
- Explosionen schleudern Erde und Steine hoch, Staub breitet sich am Boden aus, der Rauch ist dunkler. Neuer Explosionsklang mit Nachhall und Trümmern, dumpfer Schlag bei Treffern, Blickruck in Richtung des Treffers.
- KI: Karten-Kacheln an den Startplätzen werden vor dem Start fertig gebaut (Bilder mit über 9 ms KI-Zeit in den ersten 40 s der Großschlacht: 78 auf 24, Spitze 21 auf 16 ms). Bots meiden tiefes Wasser, wählen keine Ziele darin und pendeln nicht mehr zwischen zwei Zielen (sie blieben dadurch bis 30 s im Fluss oder Kanal hängen).

## 1.10.4
- Alle Waffen neu gebaut (Gewehre, Flinten, Werfer, Faustwaffen, Messer, Handgranate, Feldmörser): gefaste Kanten, Schienen, Magazine, Holz und Kunststoff, richtige Visiere, neue Hände. Visier und Zielpunkt liegen genau auf einer Linie.
- Aufsätze neu gebaut (Rotpunkt, Zielfernrohr, Schalldämpfer, Mündungsbremse) und an jeder Waffe neu angesetzt; beim Zielen ragt kein Schaft mehr ins Bild.
- Alle Gadgets neu gebaut (Wachturm, Drohne, Melder, Funkbake, Sprengpaket, Stolperdraht, Wurfkörper, Schutzfeld), weiterhin ein Zeichenaufruf je Gerät. Die Waffen der Soldaten haben die gleiche Form wie die eigenen.

## 1.10.3
- Havelheide: richtige Bäume (Kiefer, Birke, Eiche, junge Fichte) und Büsche mit Rinde, Ästen und Blättern statt grüner Klötze; nahe Bäume werfen Schatten, ferne Bäume sind ein Foto desselben Baums. Dichtes Gras in der Farbe des Bodens, Boden mit Laub und Struktur. Gleiche Zeichenlast wie 1.10.2 (Dreiecke 1 bis 8 % weniger, höchstens 11 Zeichenaufrufe mehr).
- Soldaten auf allen Karten: feines Flecktarn, kräftigere Figur, natürlicher Stand, kleinere Teamfarben.
- Lichtstrahlen werden direkt vor der Kamera ausgeblendet (kein harter Schnitt an nahen Stämmen).

## 1.10.2
- Leistungstest im Hauptmenü: feste 90-Sekunden-Schlacht auf Havelheide (80 gegen 80, sechs Stellen), danach ein kurzer Bericht zum Teilen, Kopieren oder Abfotografieren mit Vergleich zum vorigen Test. Spielstand und Einstellungen bleiben unberührt. Test `game/tools/bench-test.mjs`.
- Lichtstrahlen beginnen am Boden, folgen der Neigung und blenden weich ein (vorher harte helle Kante quer über den Boden).

## 1.10.1
- Schatten auf Anhöhen: Der Schattenbereich folgt jetzt der Bodenhöhe unter dem Spieler (vorher fest auf Höhe 0, auf Havelheide fehlten Schatten ab etwa 58 m). Betrifft Havelheide, Frontlinie Nord und Gebirge. Neuer Test `game/tools/shadow-height.mjs`.

## In Entwicklung · Reforged
- Preview 38 (926ac78) für Browser, Windows und Android veröffentlicht. Startparameter haben je Feld Vorrang vor gespeicherten Werten. Unvollständige Einstellungen lassen die gültige Auswahl stehen. Windows prüft vor dem Upload eine laufende 5-gegen-5-Runde in Kiefernbruch.
- Kiefernbruch in Preview 37 und 38 aus zwei Blickwinkeln nach RPG-Beschuss geprüft. Haus und Dach verschwinden, der Durchgang bleibt beim Wiederbeitritt offen.
- Der Touch-Test lädt das Audiomodul und prüft das Loslassen bei Fokusverlust.
- Tragende Wände der Wohnblöcke und gerichtete Folgeeinstürze. Dachprüfung aus zwei Blickwinkeln und mit senkrechtem Teststrahl.
- Stille Mark übernimmt zerstörte Gebäude in spätere Einsätze. Die Funktion zum Wiederherstellen der Mauern setzt auch die Gebäude zurück. Ältere Spielstände beginnen mit intakten Gebäuden.
- Gesichtsformen, Kleidung, Bewegungsrhythmus, Waffenhaltung, Magazinwechsel und gerichtete Fallbewegung überarbeitet.
- Neue Kronenvarianten, Unterholzgruppen, Inneneinrichtung, Bodenfarben und Uferwellen. Reduzierte Effekte unter Last und bei niedriger Grafikstufe. Touch-Eingaben beim Verlassen zurücksetzen.
- Vorbereitung 1.9.6: neue Torso-/Westenprofile sowie gewichtete, instanzierte Gelenkübergänge am vorhandenen Skelett. Tests für 24 Posen und Distanzmodell bestanden; GPU-Bildprüfung offen.
- Kiefernbruch: Dach in einzelne Einsturzfelder zerlegt; Gebäudeteile nutzen unveränderte Ausgangstransformen und vollständige Instanz-Uploads. Glockenturm mit separat zerstörbarem oberen Abschnitt. Lokale Matrix-, Kollisions- und Bot-Tests; visuelle Browser-Abnahme ausstehend.
- Eisenwald erhält separat zerstörbare Obergeschosse auf drei Wohnblöcken. Fällt das Erdgeschoss, folgt das obere zeitversetzt.
- Auf beiden Waldkarten wertet der Host Gastmeldungen für Sprengschäden im regulären Spiel mit den Schadenswerten der jeweiligen Waffe aus.
- Kiefernbruch und Eisenwald: Tragende Teile brechen, ganze Häuser und Industriegebäude stürzen ein. Trümmer lassen den Boden passierbar. Geschosse und Explosionen treffen die neuen Bauteile.
- Nadelbäume kippen nach Treffern um. Explosionen räumen Büsche, Schilf und Gras ab. Der Host verteilt Einstürze und Waldschäden auch an nachrückende Spieler.
- Durchbrüche in den rückwärtigen Wänden von zehn Häusern in Kiefernbruch und in beiden Werkhallen von Eisenwald. Mauerstücke verlieren ihre Kollision und melden die Änderung an die Wegsuche.
- Der Host synchronisiert zerstörte Wandfelder auch bei späterem Beitritt.
- Berlin: Sprengziele bevorzugen den umkämpften Rand des Platzes. Verwaiste Ziele wechseln früher. Der Interaktionsradius bleibt unverändert.

## 1.9.5 · Operation Reforged
- Westentaschen, Klassenabzeichen, Helm, Gepäck und dynamischere Bewegung. Niedrige Grafikstufe wechselt bei 34 Metern auf die einfache Figur.
- Neue Details bei Gewehr, Karabiner, MP und Pistole. Geänderte Nachladebewegungen und Trefferanzeige.
- Eisenwald mit Werkbänken, Fenstern, Leitungen, Transportern, Bewuchs und räumlichen Metallgeräuschen.
- Kiefernbruch mit beschädigten Dächern, Sitzbänken, Fahrrad und Kalender vom 17. Oktober 1991.

## 1.9.4 · Eisenwald
- Detaillierte Waggons mit Fahrwerken, Puffern und Nummerntafeln.
- Neue Karte mit zwei begehbaren Hallen, Kanal, Gleisen, Güterwagen, Wohnblöcken und Kühlturm. Frontlinie bis 16 pro Team.
- Offline-Test für Durchgänge, Navigation und Tageszeiten.

## 1.9.3 · Spuren in der Mark
- Nebelwellen, Windböen, Vogelschwarm und drei optionale Fundorte mit Klassenpunkten. Handlungshinweise bleiben beim Wetterwechsel lesbar.

## 1.9.2 · Bewegung und Trefferanzeige
- Gewichtsabhängiger Nachlauf und weichere Rückkehr aus dem Nachladen, ruhigere Seitenbewegung, Knöchelpolster und korrigierte Trefferfolgen.

## 1.9.1 · Kiefernbruch im Detail
- Ladeneinrichtung, alte Radios, Dachkanten, Moos, Waldboden, Baumkronen, Handschuhe und Kleidung.

## 1.9.0 · Wetterfronten
- Stille Mark wechselt zwischen Aufklaren, Schauern und Starkregen. Wind und Kapitelstand öffnen Hofwege.
- Vier Feldsteinmauern hinterlassen bei Zerstörung eines Abschnitts ab der nächsten Runde begehbaren Schutt. Im Kapitelmenü lassen sich die Mauern wiederherstellen und der Wind wechseln.
- Der Spielstandtransfer enthält auch diese Kartenänderungen.

## 1.8.0 · Einsatzpass
- Kartenbilanz, Klassenabzeichen und vier freischaltbare Truppuniformen.
- Transfer umfasst Kampagnen, Trupp, Profil und Erscheinungsbild. Alte JS1-Codes bleiben lesbar.

## 1.7.0 · Brotherhood II
- Fensterläden, Dachdetails, Möbel, Wurzelansätze und neue Figurendetails.
- Vier Verhaltensprofile, ergänzende Klassenwahl, frühere Wegsuche und Rückmeldungen in den Kampagnen.
- Lokaler Truppbericht mit Runden, Siegen und Stationsbeiträgen pro Teamplatz.

## 1.6.0 · Grafik
- Unter Tageszeit führt Wechsel in zehn Minuten von Tag über Dämmerung und Nacht zurück zum Tag. Fest vorgegebene Kapitel behalten ihre Lichtstimmung.
- Dielen, Stoffstruktur, Gesichtskonturen, Gang, Sprünge, Schatten und Lichtpartikel verfeinert.
- Ab Mittel bewegen sich die Nadelkronen im Wind. Auf der Herbstkarte fällt Laub. Auf nassem Gelände erscheinen Regenringe und eine stilisierte Aufhellung durch den Himmel.
- Die neue Option wird auf niedriger Stufe über alle vier Phasen getestet. Der Kartentest kontrolliert die Durchgänge aller zehn Häuser.

## 1.5.0 · Operation Stille Mark
- Stille Mark lässt sich im Hauptmenü starten. Die Kapitel teilen sich Klassenpunkte mit Brotherhood. Jede Kampagne speichert ihren Fortschritt separat.
- Sommer und Herbst stehen als Karten zur Auswahl. Beide unterstützen Frontlinie bis 16 pro Team.
- Zehn Häuser haben durchgehende Erdgeschosse. Kirche und Gewächshäuser sind Kulissen.
- Neue Orte, Waldklänge, Eulenrufe am Abend und in der Nacht, Herbstlaub und alte Fahrzeuge.
- Der Test mark-test.cjs springt zu den neun Zielen und kontrolliert Kollisionen und Kapitelwechsel. Er ersetzt keinen manuellen Durchlauf.

## 1.4.2
Kiefernbruch mit Dorfstraße, Teich, Kirche und Nadelwald.
