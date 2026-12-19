# Havelheide (Bauplan 19, E5) – Konzept

3000 x 3000 m, Brandenburg-Stil, hügeliger als `bigtest`. Nur im Modus Frontlinie (Menü: „Havelheide · Großschlacht“, URL `?map=havelheide&m=frontlinie`).
Koordinaten: x West -> Ost (Team A Jaguare West, Team B Kobras Ost), z Nord(-) -> Süd(+). Höhen: -4 … 162 m, Wasserspiegel global -1,2 m.

## Landschaft (`terrain-core.js`, `terrain.js`, `plan.js`)
- Tiefland ca. 11 m, Höhenzüge mit Rauschen: Hirschkamm (780,-1110) 162 m, Schwarzer Berg (-930,900) 153 m, Eulenberg (1050,960) 138 m, Sandrücken (420,1080) 136 m, Moränenkamm (-330,-1270) 96 m, Kiefernhöhe (-720,-600) 81 m.
- Havel: S-förmiger Fluss von Nord nach Süd (`RIVER`, `riverX(z)`), Seenkette (Havelsee, Eulenwehrsee, Erlenbruch), Moorsee, Weiher, Hafenbecken im Osten. Kanal vom Fluss (Schleuse Eulenwehr) nach Osten zum Hafenbecken.
- Tagebau (Südwest): Ellipse, 6 Terrassen von 36 m bis -4 m, Förderband-Trasse als Daten (`CONVEYOR`).
- Endmoränen-Schlucht (Nord): Rinne 24 m -> 3 m, Sohle 16 m breit, Flanken 1,05, natürliche Landbrücke bei (-400,-1088).
- Flugfelder: je Fraktion eines, 700 x 30 m, auf Ebene eingeebnet (Gefälle 0 %): Fliegerhorst Kiefernwalde (A, -1230,0) und Agrarflugplatz Rohrbach (B, 1230,-30). Format wie `maps/airfield.js` (`AIRFIELDS`, ein Jet je Platz am Rollbahnanfang).

## Stützpunkte (3 Sektoren)
- West: A Kasernenruine (-840,360), B Förderbrücke Tagebau (Terrasse des Tagebaus).
- Mitte: C Aussichtsturm Moränenkamm (-330,-1235), D Schleuse Eulenwehr (30,-352), E Bahnhof Havelfeld (45,262).
- Ost: F Windpark Heidewind (850,-745), G Lindenhain (840,600).
- Basen: A (-1150,-30), B (1150,30), je 30 Spawns auf Ringen.

## Wege (`roads.js`, `macro-net.js`)
- Drei Hauptachsen: Nordroute (über Elsenbruch, Schleusentor, D, Kanalbrücke, F), Mittelstraße (Straßenbrücke, Sandkrug), Südroute (Kaserne, Moorlinde, Dorfbrücke, G); 10 Querwege, Bahntrasse Ost-West (Bahnbrücke), 6 Feuerschneisen.
- Querungen (`CROSSINGS`): Straßenbrücke, Bahnbrücke, Dorfbrücke, Schleusentor, Furt Seenkette, Furt Erlenbruch, Kanalbrücke. Das Flussbett ist dort auf Watttiefe (<= 0,7 m) angehoben: begehbar und fahrbar; Brücken/Wehr stehen in E6 darüber. Straßen laufen nur dort durchs Wasser.
- `macro-net.js`: benannter Straßen-/Bahngraph (`route(von, nach, rail)`) für das Makro-Netz und E10 (Bots, Fahrzeuge).

## Haken für E6 (Bebauung, Vegetation)
- `VILLAGES`, `SITES` (Kaserne, Bahnhof, Schleuse, Turm, Windpark, Gutshof, Solarfeld, Kiesgrube, Tagebau), `CONVEYOR`, `POWER_LINE`, `WINDPARK`, `AIRFIELD_SITES` in `sites.js`: Position, Platzmaß, Fläche ist eingeebnet (`terrain.js` Pads) und pflanzenfrei (`havelNoVeg`).
- `layout.js` PROPS (Basislager, Flaggendeckung), `extras.js` `buildExtras` (Rollbahnen + Wasser, hier E6 weitere Bauwerke anhängen), `forest.js`/`veg.js` (Kiefernforste im Streaming, `FOREST.chance`), `surface.js` (Boden: Fels/Erde/Boden/Schlamm).
- Wasser: `water-mesh.js` ein Mesh `water-lakes` (Seen, Tagebausee, Kanal, Bach in der Schlucht), Material vom Fluss.

## Entscheidungen
- Wasserspiegel global: alle Gewässer liegen in Senken; Querungen heben nur das Bett an (kein eigener Wasserstand).
- Kanalufer weitet sich an der Kanalbrücke (Jeep-Neigung 0,84).
- Menü: Teamgröße vorerst 32 (E7 hebt auf 80). Bots, Jets und Fahrzeuge der Bots: E10.
