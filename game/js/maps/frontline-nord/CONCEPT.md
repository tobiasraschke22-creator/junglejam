# Frontlinie Nord – Kartenkonzept (Ausbaustufe 15, E1)

Eigene Karte für den Modus „Frontlinie“ (`?map=frontline-nord&m=frontlinie`). Alle Daten stehen in `plan.js`, `zones.js`; Gelände `terrain.js`, Boden `surface.js`, Brücken `extras.js`.

## Größe und Achsen
- 960 × 960 m (Wert `SIZE`; durch 60/80/120 teilbar, die Vegetations-Kacheln gehen auf). x läuft West nach Ost, z Nord nach Süd. Spielfläche ca. 820 × 660 m, der Rest ist Gebirgsrand.
- Lanes, Basen, Posten, Fluss, Heli-Plätze sind punktsymmetrisch (x,z) -> (-x,-z). Die Landschaft nicht: Westen Ackerland, Osten Stadt.
- Lane-Namen der KI: `west` = Nordroute, `center` = Hauptstraße, `east` = Südroute.

## Zonen (weiche Masken, `zones.js`)
- Ackerland (West und Ostrand): sanfte Hügel, Feldmuster (Nutzpflanzen, gepflügt, Stoppeln), Platz für Scheunen/Gehöfte (E3). Offen und weit.
- Kleinstadt (`TOWN`, x 150..335, z -165..175): flacher Grund für begehbare Häuser (E3). Eng, angespannt.
- Wald (`FORESTS` + Spiegelkopien): Waldhügel nördlich/südlich des Flusses, Nordwald an der Nordbrücke, Wäldchen im Ackerland. Keine Waldhügel in der Stadt.
- Berge: Bänder im Norden/Süden (ab |z| 330) und Rand Ost/West (ab |x| 425); die Basen liegen davor.
- Fluss: `x = 44 sin(z/150)`, Breite 16 m + Uferstreifen, Wasserstand wie überall -1,2 m, Bett -2,8 m, Kiesufer.

## Stützpunkte (`FLAGS`, Reihenfolge West, Mitte, Ost)
- A Weidenhof (-215, 30) Gehöft im Ackerland; B Flussmühle (-26, 0) am Mittelfluss westlich der Hauptbrücke; C Marktplatz (215, -30) Stadtplatz.
- Basen: A (-392, -24) Jaguare, B (392, 24) Kobras, je 24 m Plateau, Spawns Ring 5/10 m, Blick zur Mitte.

## Übergänge
- Brücken (Holz, 6 m breit, befahrbar): Nord z -250, Mitte z 0, Süd z 250.
- Furten (Bett -1,35 m, 0,15 m tief, watbar und befahrbar): z -125 und z 125, mit Holzpfosten markiert.

## Wege
- Hauptstraße (Basis A, Weidenhof, Mittelbrücke, Marktplatz, Basis B), Nordroute über Nordbrücke und Stadtnordrand, Südroute (Spiegelbild). Zwei Furt-Pfade durch die Wälder, Verbindungen Weidenhof-Nordroute und Stadt-Nordroute (+ Spiegelbilder).

## Heli-Plätze (`HELI_PADS`, flach 9 m, noch ohne Hubschrauber)
- Je Team einer an der Basis (A -392/-72, B 392/72) und ein vorderer (A -262/-34, B 292/62), Blick zur Mitte.

## Tageszeit und Wetter
- Tageszeit Tag (eigene klare Himmelsfarben in `FEATURES.tod.day`). Wetter wechselt zufällig (Standard `weather: random`, kein Eingriff der Karte).

## Offen für spätere Etappen
- E3 Scheunen und Stadthäuser, E4 Zäune/Kleinkram/Vegetationsdichte, E8 Ereignisse. Sichtweite (`viewDist` 110..230 m) ist für 960 m knapp; Entscheidung bei E4/E7. Die Karte steht noch nicht in der Kartenliste (versteckter Eintrag in index.html).
