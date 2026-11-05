# Jungle Strike – Architektur & Schnittstellen (für alle Helfer verbindlich)

Browser-Egoshooter, reines ES-Modul-JavaScript + Three.js r170 (lokal unter `vendor/three`, Import-Map: `three`, `three/addons/...`). Kein Build-Schritt. Kein externes Netz zur Laufzeit (keine CDNs, keine Bilddateien von außen) – Texturen prozedural (Canvas/Shader), Sounds per WebAudio.

## Koordinaten
- Y nach oben, Meter. Karte 240×240 m, Mitte (0,0). Spielbarer Bereich bis ±114.
- Team A (blau, „Jaguare“, Spieler) Basis bei z = −96, Team B (rot, „Kobras“) bei z = +96.
- `yaw = 0` schaut nach −z. Vorwärts = (−sin yaw, 0, −cos yaw). Kamera-Rotation-Order `'YXZ'`.
- `actor.position` = Fußpunkt.

## Der Kontext `ctx` (in `js/main.js` gebaut, an alle Systeme gereicht)
| Feld | Inhalt |
|---|---|
| `settings` | `{ difficulty: 'easy'|'medium'|'hard'|'elite', teamSize, quality ('auto'|'low'|'medium'|'high'|'custom'), gfx (Einzelwerte, nur bei 'custom'), sensitivity, weather, mode, timeOfDay, map, realism, keys (Tasten-Belegung) }` |
| `quality` | Preset aus `config.js QUALITY` + `{ key, auto }` |
| `events` | Event-Bus (`on/off/emit`), Ereignisliste in `js/core/events.js` |
| `physics` | `js/core/physics.js` (Gelände, Kollider, Raycast, Sichtlinie) |
| `grid` | Höhenraster (1 m), Rohdaten für Gelände-Mesh |
| `renderer`, `scene`, `camera`, `render` | aus `js/render/renderer.js` (`render.sun`, `render.hemi`, `render.composer`) |
| `match` | `js/core/match.js` – `actors`, `score`, `applyDamage(target, amount, attacker, info)`, `enemiesOf(a)`, `timeLeft` |
| `player` | `js/player/player.js` (erbt `Actor`) |
| `input` | `js/input/index.js` – `input.state` (siehe `js/input/state.js`) |
| `world` | `buildWorld(ctx)` → `{ update(dt) }` |
| `destruct` | `createDestruct(ctx)` → `{ build(props), damage(collider, amount, point, dir, attacker), explode(pos, radius, damage, attacker), update(dt) }` |
| `weapons` | `createWeapons(ctx)` → `{ update(dt), fireBullet(shooter, origin, dir, weaponId, muzzle?), throwGrenade(shooter, origin, velocity), explode(pos, radius, damage, owner), hudInfo() }` |
| `ai` | `createAI(ctx)` → `{ createBots({A,B}, names), update(dt) }` |
| `hud` | `createHUD(ctx)` → `{ show(), hide(), update(dt) }` |
| `rb` | `js/rb/index.js` `createRigidWorld(ctx)` – cannon-es Starrkörper-Welt (Trümmer, Einstürze, Ragdolls). Import: `import * as CANNON from 'cannon-es'` (lokal `vendor/cannon-es`). Wird vor `destruct` erzeugt, `rb.update(dt)` läuft nach `destruct.update` |
| `vehicles` | `js/vehicles/index.js` `createVehicles(ctx)` → `{ list, update(dt), nearest(actor, maxDist), hudInfo() }`. Fährt der Spieler, ist `ctx.player.vehicle` gesetzt; `player.update` kehrt dann sofort zurück, das Fahrzeug bewegt Spieler + Kamera. Ein-/Aussteigen: `input.state.use` (Taste E/F) |
| Modi | `ctx.settings.mode`: `'tdm'` (Gefecht), `'conquest'` (Eroberung), `'sandbox'` (Sandkasten). Eroberung: `ctx.match.conquest` (`js/core/conquest.js`) mit `flags[] {id, name, x, y, z, owner: 'A'|'B'|null, progress −1..1 (+ = Team A), contested, count {A,B}}`, `tickets {A,B}`, `inside(flag, actor)`. Events: `'flagCaptured' {flag, team}`, `'flagNeutral' {flag, lostBy}`. Spieler spawnen teils an eigenen Flaggen. |
| `audio` | `createAudio(ctx)` → `{ unlock(), play(name, position?, opts?), update(dt) }` |
| `time`, `paused` | |

Reihenfolge pro Frame (`main.js tick`): player → ai → weapons → destruct → match → world → audio → shadow-follow → hud → render → input.endFrame.

## Physik (`ctx.physics`)
- `heightAt(x,z)`, `normalAt(x,z)`.
- `addBox(cx,cy,cz, hx,hy,hz, yaw, data)` (Mittelpunkt + halbe Maße, um Y gedreht), `addCylinder(cx,cz,y0,y1,r,data)`, `remove(collider)`, `update(collider)` nach Verschieben, `bounds(c)`, `query(minX,minZ,maxX,maxZ)`, `overlapSphere(x,y,z,r)`.
- `data` ist frei; Konvention: `{ destructible: obj }` für zerstörbare Teile, `{ static: true, material: 'stone'|'wood'|'leaf'|... }` für Fixes.
- `raycast(origin, dir, maxDist, { terrain, colliders, actors, ignore, filter })` → `{ distance, point, normal, type:'terrain'|'collider'|'actor', collider, actor, part:'head'|'body' }` oder `null`.
- `lineOfSight(a, b, filter?)` → bool (Gelände + Kollider, Akteure ignoriert).
- `deformTerrain(x, z, radius, depth)` – Krater ins Höhenraster (Rückgabe: Bounds oder null). Wer es aufruft, sendet danach `'terrainChanged' {x, z, radius, minX, minZ, maxX, maxZ}` und `'navChanged'`. Die Welt aktualisiert daraufhin das Gelände-Mesh, rb das Heightfield.
- `moveBody(body, dt)` – Kapselbewegung (Schwerkraft macht der Aufrufer). Setzt `onGround`, `inWater`.

## Akteure (`js/core/actor.js`)
`id, name, team, isPlayer, position, velocity, yaw, pitch, radius, height, crouching, onGround, inWater, health, maxHealth, alive, kills, deaths, grenades, weapon, mesh, lastAttacker` · `eyePosition()`, `headCenter()`, `forward()`, `flatForward()`, `flatRight()`, `spawn(x,y,z,yaw)`, `die(info)`.
Schaden **nur** über `ctx.match.applyDamage(target, amount, attacker, { weapon, headshot, dir, explosive })`. Match vergibt Punkte, löst `'damage'`, `'hit'`, `'kill'` aus und belebt nach 4 s wieder (`'spawn'`).

## Karten (`js/maps/`, aktive Karte über `js/world/layout.js`)
- Jede Karte hat einen eigenen Ordner `js/maps/<id>/` und liefert **eine** Definition für `applyMap(def)`: `id`, `height(x,z)` (Gelände), `BASES`, `TEMPLE`, `WEST_RUINS`, `RIVER`, `LANES`, `CROSS_PATHS`, `WAYPOINTS`, `SPAWNS`, `SPAWN_YAW`, `PROPS`, `FLAGS`.
  - `maps/jungle/` – `layout.js` (Daten: Basen, Pfade, Fluss, Tempel, Wegpunkte, Spawns, Props, Flaggen), `terrain.js` (`jungleHeight`), `index.js` (`JUNGLE`).
  - `maps/berlin/` – `geo.js`, `plan.js`, `layout.js` (`BERLIN`).
- `maps/index.js` `loadMap(id)` → Definition (unbekannte id = Dschungel; Berlin wird erst bei Bedarf geladen). `main.js`: `applyMap(await loadMap(settings.map))` vor dem Höhenraster.
- `maps/active.js` = die **aktive** Karte als Live-Bindings (startet mit dem Dschungel) + `applyMap`, `riverX`, `riverDist`, `pathDist`, `MAP_ID`, `MAP_HEIGHT`, `ALL_PATHS`. `js/world/layout.js` re-exportiert sie unverändert (stabiler Importpfad für alle Systeme). `maps/paths.js` = reine Geometrie (`riverXOf`, `pathDistIn`).
- Gelände: `js/world/terrain-height.js` backt `MAP_HEIGHT` der aktiven Karte ins Raster. Wasseroberfläche bei `MAP.waterLevel` (−1.2), Flussbett −2.6. PROPS-Typen Dschungel: crate, crateStack, barrel, hut, wall, fence, tree, tower, house2, bunker, watertower, gastank.
- Neue Karte: Ordner `maps/<id>/` mit Definition anlegen, in `maps/index.js` eintragen, Menüeintrag in `index.html`.

## Einstellungen an einer Stelle (`js/settings.js` + `js/config.js`)
- `config.js` = alle Zahlenwerte (MAP, MATCH, PLAYER, DIFFICULTY, QUALITY, WEAPONS, GRENADE, TEAMS, BOT_NAMES, WEAPON_MODEL).
- `settings.js` = Speicher-Schlüssel (`STORAGE_KEY` 'js-settings', `CLASS_KEY` 'js-class', `AUTOSTART_KEY` 'js-autostart'), URL-Parameter-Namen (`PARAM`: d, t, m, map, real, q, s, w, tod, cls, autostart, test, hw), Standardwerte des Einstellungs-Objekts (`DEFAULTS`), `params` (URL dieser Seite) und `TEST`. Neue Felder: Standardwert in `DEFAULTS` eintragen, damit alte Speicherstände weiter laden.
- Nutzer: `app/menu.js` (Hauptmenü lesen/füllen, URL-Rückfall), `main.js`, `classes/index.js`, `render/hwdetect.js`. Noch mit eigenen Literalen (gesperrte Dateien, später umstellen): `ui/options-store.js` (Schlüssel, Parameter q/w/tod/s/d, Standardwerte), `ui/options.js` und `render/warmup.js` (Parameter `test`).

## Start (`js/main.js` + `js/app/`)
`main.js` baut `ctx` und die Spielschleife. `app/errors.js` (Fehler-Box), `app/menu.js` (Menü ↔ Einstellungen), `app/test-hooks.js` (`window.__game`, `ctx.simulate`), `app/end-screen.js` (Endbildschirm).

## Bereichs-Schnittstellen (erlaubte Importe über Ordnergrenzen)
Spiellogik (`core`, `ai`, `classes`, `player`, `match`/Schaden, Physik) importiert **nichts** aus `js/render/` oder `js/ui/`; Grafik erreicht sie nur über `ctx` (`ctx.render`, `ctx.hud`, `ctx.perfmon`). Außer `ctx` sind diese Modul-Importe als Schnittstelle festgelegt:
- `world/layout.js` (aktive Karte) – für alle. `maps/berlin/geo.js`, `plan.js` – Berlin-Daten für `world/city-*`, `destruct/b-city-*`.
- `core/actor.js` (`Actor`) – für `player`, `ai`. `core/mixin.js` – Klassen über mehrere Dateien (Physik, Jeep, Panzer, Bot).
- `rb/groups.js` (`GROUP`, `SURF`, `surfKey`) – Kollisionsgruppen für alle rb-Nutzer.
- `audio/recipes.js` `RECIPES` – Erweiterungspunkt: Bereiche hängen eigene Klänge an (`classes/audio-patch.js`, `levolution/sounds.js`, `levolution/tower/sound.js`).
- `ai/move.js` (`navTo`, `lookAtPoint`, `SPRINT`) – Bot-Steuerung für Klassen-Aufgaben (`classes/botduty.js`).
- `weapons/modelkit.js` (`ModelBuilder`) – Modellbau für `vehicles/*-model.js` (gleicher Besitzer).
- `world/meshbuild.js`, `world/plants.js`, `world/leafatlas.js`, `destruct/noise.js` – geteilte Mesh-/Textur-Bausteine (Grafik).
- `render/envmap.js` – nur in Material-Dateien (`destruct/materials.js`, `city-mat.js`), also Grafik, nicht Spiellogik. `world/*` (Grafik) darf `render/*` nutzen.
- `levolution/consts.js` `TOWER`, `levolution/tower/layout.js` `LV`, `tower/levels.js` `A0` – Turm-Geometrie für `ai/nav-tower.js` (Laufgraph).
- Fahrzeuge: Klassen lesen nur `v.maxHp`, `v.hp`, `v.team`, `repair`, `takeDamage`, `body.position` (keine Fahrzeug-Interna mehr).

## Aufgeteilte Dateien (max. 250 Zeilen, Exporte unverändert)
- `core/physics.js` + `physics-move.js` (Kapselbewegung) + `physics-ray.js` (Raycast, Sichtlinie, `actorHeadCenter`) + `physics-util.js`.
- `destruct/core.js` + `core-mats.js` (`MATS`, Regionen) + `core-break.js` (Abbrechen, Einsturz-Schlange) + `core-damage.js` (Schaden, Explosion, Frame-Update).
- `destruct/rigid.js` + `rigid-cover.js` (ruhende Trümmer als Deckung) + `rigid-step.js` (pro Physikschritt, Trümmer-Treffer).
- `weapons/index.js` + `player-update.js` (Spieler-Waffe pro Frame) + `player-actions.js` (Schuss, Wurf, Schatten) + `player-consts.js`; `weapons/viewmodel.js` + `viewmodel-parts.js`.
- `audio/recipes.js` + `recipe-kit.js` + `recipes-world.js` + `builders.js`.
- `vehicles/jeep.js` + `jeep-drive.js` + `jeep-consts.js`; `vehicles/tank.js` + `tank-combat.js`.
- `ai/brain.js` + `brain-cover.js` + `brain-aim.js`; `ai/bot.js` + `bot-move.js`.
- `world/temple.js` + `temple-kit.js` + `ruins.js`; `world/texgen.js` + `texgen-kit.js`; `world/leafatlas.js` + `leaf-draw.js`; `world/plants.js` + `plants-rock.js`.

## Dateibesitz (wer was ändern darf)
- Kern (nur Hauptsitzung): `js/main.js`, `js/app/*`, `js/config.js`, `js/settings.js`, `js/maps/*`, `js/core/*`, `js/player/*`, `js/world/layout.js`, `js/world/terrain-height.js`, `js/input/state.js`, `js/input/desktop.js`, `js/input/index.js`, `index.html`, `css/style.css`.
- Braucht ein Helfer eine Änderung im Kern, meldet er sie am Ende genau (Datei, was, warum) statt sie selbst zu machen. Ausnahme: neue Werte in `config.js` darf jeder **anhängen**.
- `js/rb/` gehört dem Zerstörungs-Helfer. `js/vehicles/` gehört dem Waffen-Helfer.
- Jeder Helfer arbeitet nur in seinem Ordner. Neue Dateien dort sind erwünscht (max. 250 Zeilen je Datei).

## Klassen (`js/classes/`)
`createClasses(ctx)` → `ctx.classes` (wird in `main.js` vor `weapons`/`ai` erzeugt, `update(dt)` läuft nach `weapons.update`). Klassen: `assault` (Sturm), `medic`, `engineer`, `recon` – Daten in `defs.js`. Spieler wählt vor dem ersten Spawn (`chooseFirst`, Test: `?cls=medic`) und in der Todes-Leiste (Tasten 1-4 / Klick); gilt ab dem nächsten Spawn. Bots wählen bei jedem Spawn (`ai/index.js onBotSpawn → classes.assignBot`: `bot.classId/primary/weapon/role/rpgRole`).
- `actor.classId`; `ctx.weapons.loadout` = Waffen-IDs der Klasse (Slot = Index+1); neue Waffen `smg`, `carbine` (Modelle = Gewehr, `WEAPON_MODEL` in config.js); Munition `ctx.weapons.ammo`.
- Eingabe: `input.state.ability` (Kante, Taste Z), `input.state.useHeld` (E halten).
- Wiederbeleben: `classes.revive` (`downed` Map, `nearest`, `revive(medic, target)`, Event `'revive' {medic, target}`); jeder Tod ist 10 s „niedergestreckt“ (außer `weapon:'fall'`, Sandkasten); ist ein eigener Sanitäter < 50 m, wartet der Respawn 10 s. Heilpakete `classes.heal`, Minen/Reparatur `classes.eng` (`mines`, `damagedVehicleNear`; Fahrzeuge brauchen `team, hp, maxHp, repair(amount), takeDamage, body.position`), Markieren `recon.js` (`actor.spottedUntil/spottedBy`, Minikarte + HUD-Rauten).
- Bot-Hooks: `classes.botStep(bot, dt, S)` (Brain, Sanitäter läuft zu Gefallenen), `rpgVehOnly` (Pionier-Bots auf Leicht/Mittel schießen Raketen nur auf Fahrzeuge).

## Prüfen
`NODE_PATH=$(npm root -g) node game/tools/smoke.mjs [--seconds 6] [--shot /pfad.png] [--eval "js"] [--query "d=hard&t=5&q=high"]`
startet das Spiel headless (Chromium + SwiftShader), meldet Konsolenfehler, FPS, Zustand und speichert einen Screenshot. `window.__game` = `ctx` im Testmodus. Muss ohne Fehler durchlaufen.

## Karte Berlin heute (`js/maps/berlin/`, `?map=berlin`)
`main.js` ruft vor dem Höhenraster `applyMap(await loadMap('berlin'))` (`maps/berlin/layout.js`). `geo.js` = Grundriss (Straßen, Plätze, U-Bahn-Rampen, `cityHeight`), `plan.js` = Gebäude (`apt`, Altbau/Plattenbau), Straßenmöbel, Wegpunkte, Flaggen (Alexanderplatz, Hinterhof, Brunnenplatz), Spawns. Welt: `world/city-world.js` (+ `city-terrain.js`, `city-tex.js`, `city-backdrop.js` = Skyline + Fernsehturm), Zerstörbares: `destruct/b-city-*.js` + `city-mat.js` (begehbare Wohnblöcke mit Treppenhaus, Autos, Laternen, Haltestellen, Gerüste, U-Bahn-Halle, Brunnen). Keine Fässer, kein Dschungel/Fluss. Test: `--query "map=berlin&m=conquest"`.

## Levolution Berlin (`js/levolution/`, nur `?map=berlin`)
`ctx.levolution` (in `main.js` nach `createAI`, `update(dt)` nach `world.update`). Der Fernsehturm (`consts.js TOWER`, Fuß bei (−6, −66)) ist eine echte Struktur mit Schadenspool (`hp` 4500): Explosionen zählen über das Event `'explosion'` (Felder `structure`, `weapon`, `owner` – von `weapons/grenades.js`), Kugeln nur 2 % (Zell-Handler am Collider). Bei 0 (einmal pro Runde, `trigger()` zum Testen): Kugel + Antenne lösen sich (cannon-es-Körper, Kugel rollt über eigenen Bodenkontakt), Schaftteile kippen geskriptet (Gelenkkette) und werden bei 3,4 s zu 3 großen Boxkörpern; Trümmer zerstören per `destruct.explode`, verletzen Akteure (`weapon:'debris'`). Kugel-Einschlag reißt den Platz auf (`carve.js`: Höhenraster + Kollider des U-Bahnhofs, `terrainChanged` + `navChanged`); Bahnhof (`tunnel-mesh.js`, 1 Mesh + Dach-Patch) bleibt bis dahin unsichtbar. Test: `ctx.levolution.trigger()`, `.damage(n)`, `.phase`, `.L` (Interna).

## Grafik-Feinschliff (`js/render/`, kostenfrei je Stufe)
- `render/grade.js`: Farbkorrektur je Karte + Tageszeit (`getGrade(MAP_ID, tod)`). Hoch: in den vorhandenen `OutputPass` eingebaut (kein Extra-Pass); Mittel: im Tone-Mapping-Chunk (`THREE.ShaderChunk.tonemapping_fragment`, Konstanten eingebacken, vor dem ersten Shader-Compile von `atmosphere.js` installiert); Niedrig: unverändert. Berlin nutzt ab Mittel AgX statt ACES.
- `render/blobshadow.js`: Kontaktschatten (1 InstancedMesh, 1 Zeichenaufruf, 30 Hz) unter Bots + Fahrzeugen, nur Niedrig/Mittel (Hoch hat Sonnenschatten). Wird aus `atmosphere.update` getrieben.
- `destruct/rough.js` `lumaRough(mat)`: Rauheit aus der Albedo-Helligkeit (kein zusätzlicher Texturzugriff), nur Mittel/Hoch.
- Partikel: `weapons/particles.js` + `destruct/fx.js` haben ab Mittel einen „reichen“ Fragment-Shader (Rauschen, Sonnen-Seitenlicht, heißer Kern); Niedrig nutzt den alten.
- `render/envmap.js`: kleine Reflexions-Sonde (PMREM, je Karte + Tageszeit getönt), nur Mittel/Hoch, nur per Material an Metall/Glas/Fass/Panzerlack gehängt (kein `scene.environment`, kein Zeichenaufruf, kein Pass). Aufruf in `destruct/materials.js` (`M.env`) und `city-mat.js`.

- Ausbaustufe 7 E3 (Welt reagiert, kein neuer Zeichenaufruf, Niedrig unverändert): `render/fxuniforms.js` `FX` (gemeinsame Shader-Eingaben: `uWet` Regennässe, `walk` 6 Läufer für Gras/Blätter, `rip` 8 Wasserringe, `wind`) + `updateWalkers(ctx)` / `updateWind(dt)` (aus `world/index.js` und `city-world.js`). Nutzer: `world/vegmat.js` (Gras + Pflanzen weichen aus), `destruct/city-green.js`, `world/water.js` (Spiegelung verbiegt an Ringen aus `waterfx.js`, auch Fußtritte im Wasser), `destruct/city-rain.js` (Tropfen auf Glas, Spritzer + Glanz auf Autodächern), `destruct/city-graffiti.js` (Tags auf Ziegel/Beton), `destruct/city-grime.js` (`band`/`runs`: Straßendreck an Autos), `world/city-terrain.js` (Pfützen, Ölflecken, Sonde auf nassem Asphalt; `envmap.js getWorldEnv` = eine Sonde pro Karte + Tageszeit), `render/dustveil.js` (Staubschleier als DOM-Overlay, ab Mittel), `weapons/particles.js` (`F_WIND`: Rauch treibt, streckt sich, löst sich auf; Wind über `FX.wind` in `effects.js`), `render/blobshadow.js` (`setStatic`: Autos + Bänke Berlin). Berlin-Abend: `atmosphere.js CITY_TOD.dusk` (tiefe Sonne, Goldlicht), `grade.js`, Glanz in den Lichtstrahlen (`lightfx.js uShim`).

## Optionen & Tastenbelegung (`js/ui/options*.js`, `js/input/bindings.js`)
- Hauptmenü zeigt nur Karte, Modus, Schwierigkeit, Teamgröße, Realismus, Spielen, Optionen. Wetter, Tageszeit, Empfindlichkeit, Grafik und Tasten liegen im Optionen-Bildschirm (`#options`, auch aus dem Pausemenü; Esc oder Zurück schließt). Tabs: Grafik (`options-graphics.js`), Steuerung (`options-keys.js`), Spiel (`options.js`).
- `ui/options-store.js`: `opts` (weather, timeOfDay, sensitivity, quality, gfx, keys), Laden aus `localStorage 'js-settings'` + URL (`q`, `w`, `tod`, `s`; `d` in der URL = gespeicherte Werte ignorieren, außer Tasten/gfx), `writeStored(patch)` mischt in den Save (nichts geht verloren). Jede Änderung im Bildschirm wird sofort gespeichert und per `onOptionsChange` gemeldet.
- Grafik: Voreinstellungen Auto/Niedrig/Mittel/Hoch + „Eigene“ (`quality:'custom'`, `render/custom-quality.js`: Schatten, Sichtweite 110/160/230, Pflanzen 0,35/0,65/1, Auflösung 50/70/85/100 %, Nachbearbeitung; fest, keine Auto-Anpassung). Eine Einzeländerung schaltet auf Eigene. `pickQuality(setting, gfx)`. Im Spiel gelten Grafik-Änderungen erst ab dem nächsten Start.
- Option `botVehicles` (Spiel-Tab, "Bots fahren Fahrzeuge" An/Aus, URL `bv=0`, Standard An): `settings.js botVehiclesEnabled()`. Sperren: `vehicles/bot/assign.js` (`assignCrews`, `startTask`), `bot/index.js` (`step`: steigt aus, bricht Fahrt ab), `bot/seat.js` (`seatBot`), `bot/gunner-seat.js`/`gunner-tank.js` (Schießen).
- Tasten: `input/bindings.js` (`ACTIONS`, Standardwerte = die bisherigen Tasten, feste Zweittasten `ALT`: Pfeile, Strg links, Shift rechts, X, P). Codes = `KeyboardEvent.code` oder `Mouse0..4`. `ctx.settings.keys` ist dasselbe Objekt wie `opts.keys` (Änderung im Pausemenü wirkt sofort). `desktop.js` liest sie; Systeme mit eigenem keydown fragen `ctx.input.keyIs(e, 'lamp'|'melee'|'inspect'|'slot4')`. Neue Aktion: in `ACTIONS` eintragen (+ in `desktop.js EDGE` oder `update`).

## Dschungel-Varianten und Schnell-Karte (Ausbaustufe 7 E4b, `js/maps/<id>/`)
Ids: `jungle-falls` (Wasserfall), `jungle-village` (Dorf), `jungle-swamp` (Sumpf), `jungle-caves` (Höhlen), `quick` (Schnell-Karte). Jede Karte = Ordner mit `layout.js` (Daten), `terrain.js` (Optionen/Hooks), `extras.js` (Bauwerke), `index.js` (`defineVariant`). Gebaut aus dem Dschungel-Code, nicht kopiert:
- `maps/variant.js`: `defineVariant(spec)` (Standard = Dschungel-Layout, Tempel/Ruinen/Fluss weit außerhalb = aus), `ring/spawnsFor/mirrorZ/mirrorLine`. Gelände über `maps/jungle/terrain.js makeJungleHeight(layout, { plateaus, mods, river, edge, hillAmp, baseY })`. Die Definition trägt `family: 'jungle'` (Systemprüfungen `MAP_ID === 'berlin'` bleiben unberührt).
- `FEATURES` (aus `maps/active.js`): `temple:false` (kein Tempel), `ruins:false`, `water:false` (kein Wasserband), `bridges/piers/swamp:false` (Stege des Dschungels aus), `surface(x,z,h)` → `{rock, mud, dirt}` (Untergrund-Hook in `world/terrain.js classify`: rock/dirt erhöhen, mud ersetzt), `noVeg(x,z)` (keine Pflanzen, `world/vegetation.js clear`), `extras: () => import('./extras.js')` (`buildExtras(ctx, {stoneMat, woodMat, vegMat, uTime})` → `{keepOut, update}`, aufgerufen in `world/index.js` vor der Vegetation).
- `WALKWAYS` (aus `maps/active.js`): `[{pts, width, lift, rails}]` → `world/boardwalks.js` baut Stege mit dem vorhandenen Steg-Code (Deck 0,32 m über Boden, mind. 0,45 m über Wasser; Nav läuft über die Deck-Kollider).
- `world/extras-kit.js` `ExtraKit`: `box/cyl` (Mesh + Kollider, 2 Zeichenaufrufe Stein/Holz), `wall` (unsichtbarer Kollider), `add` (animierte Teile), `keep`. Achtung Physik: die Kapsel klettert jede Steigung unter ca. 6 m/m (Schritt-Test pro Teilschritt) – steile Wände brauchen `wall`-Kollider (Schnell-Karte: Ring r = 47,6; Höhlen: Mesa-Rand außer Mäulern und Rampe).
- Wasserfall: Schlucht `x = 40 + 5 sin(z/22)`, Bach (Bett 3,3 m) fällt bei z = −34 ins Becken (Bett −2,6), Steinbrücke bei z = 0 (`extras.js`), `falls-water.js` = Fall/Bach/Gischt (Basic-Material, Textur wird verschoben). Dorf: Feuerstelle (flackernde Kegel) + 4 Marktstände. Sumpf: Becken-Ellipse mit Wasser, Inseln (±44, 0), Stege als `WALKWAYS`, Schilf (`extras.js`, 1 Zeichenaufruf). Höhlen: Mesas (±62, 0) mit `CAVE_RECTS` (Gelände auf Bodenhöhe 2,6 geschnitten), Stein-Dächer in `extras.js`; Test-Linien `CAVE_PATHS`. Schnell-Karte: Platz r = 30, Klippenring r ≈ 49.

## Berlin-Varianten (`js/maps/berlin-*`, Ausbaustufe 7 E4a)
Karten `berlin-hof` (Hinterhof), `berlin-park`, `berlin-site` (Baustelle), `berlin-winter`, `berlin-spree` (Spree-Ufer). Jede hat `layout.js` (Definition über `cityMap()` aus `maps/citykit.js`) + `plan.js` (Straßen, Plätze, Gebäude, Props, Wegpunkte, Flaggen (max. 3, die Flaggen-Shader halten drei), Spawns). Winter nutzt den Berlin-Plan unverändert mit `CITY.snow = 1`.
- `active.js`: `MAP_ID` = **Familie** (`def.family`, alle Berlin-Varianten = `'berlin'`, damit alle `MAP_ID === 'berlin'`-Prüfungen weiter gelten), `MAP_VARIANT` = gewählte Karte, `CITY` = Stadtplan der aktiven Karte (`ROADS, SQUARES, UBAHN, LIMIT, marks 'berlin'|'dash', lawn[], dirt[], dirtTint, snow, skyline, clutter {squares, columns, corners, cables, green, tufts}`), `FEATURES` (`tower: true` = Fernsehturm-Ereignis, nur `berlin` + `berlin-winter`). Verbraucher lesen `CITY` zur Laufzeit (nie beim Modul-Laden): `world/city-tex.js` (Bodenmalerei: Rasen = getönter Erd-Kanal, Wege = Plätze), `city-terrain.js` (`uDirtTint`, `uSnow`), `city-world.js`, `city-pigeons.js`, `destruct/b-city-clutter.js`, `b-city-building.js` (weiße Dächer bei Schnee).
- Karten-Bahnen (`LANES`) müssen `center`, `west`, `east` enthalten (`ai/index.js`); `ai/goals.js` + `tactics.js` richten „Richtung Gegner“ nach der Achse zwischen `BASES` (Spree: Ost–West) und `SPAWN_YAW`.
- Neue Prop-Typen (über `b-city-street.js` → `b-city-extra.js`): `clothesline, bikerack, bins, skip` (yard), `hedge, ptree, bandstand, playground` (park), `rohbau, container, sitefence, pipes, toilet, crane` (site/crane), `railing, bridge, boat` (river). Bausteine: `b-city-kit.js` (`kit()`).
- Spree: Kanal ±12,5 m (`RIVER.halfWidth`), Ufermauern zu steil für Nav/Spieler, eine Brücke bei z = 0 (Deck unzerstörbar). Wasser = `world/water.js` + `waterfx.js` (nur wenn `RIVER.halfWidth > 0`). `world/city-canal.js`: wer im Kanal landet, springt per „Leiter“ ans Ufer (Spieler: Leertaste oder nach 3 s, Bots 1,5 s). Geländer: unsichtbarer Kollider 1,5 m (zu hoch zum Hinaufspringen), zerstörbar.
- Winter: Schneefall `world/city-snow.js` (1 Zeichenaufruf, nur Mittel/Hoch), Himmel bedeckt (`atmo.setWeather(0.5)`), kein Regen.
- Baustelle: Erdhaufen + Grube = `groundwork()` in `plan.js` (echtes Gelände). Park: sanfte Hügel `hills()`.

## Gameplay-Extras (`js/gameplay/`, Ausbaustufe 7 E5)
`ctx.gameplay = createGameplay(ctx)` (main.js, nach `createVehicles`; `update(dt)` nach `classes.update`, vor `vehicles.update`, auch in `ctx.simulate`). Eigene DOM-Anzeige in `gameplay/ui.js` (Toast, Hinweiszeile, Status-Chip, Zuschauer-Label), Klänge in `gameplay/sounds.js` (Rezepte `glass_break`, `impact_glass`, `charge_*`, `crate_open`, `order_radio`).
- **Glasfronten** (Berlin): Fensterscheiben (`b-city-wall.js`) sind Zellen mit `material 'glass'` (hp 8, Pool `cglass`, kein neuer Zeichenaufruf). Kugeln brechen sie und gehen durch (`ballistics.js PEN_MATERIAL`), Effekt `IMPACT.glass`, Ton `glass_break`. `physics.lineOfSight` ignoriert Glas-Kollider (heile Scheiben blockieren die Sicht nicht, Bots sehen durch).
- **Serie** (`streak.js`): `kill` des Spielers gegen Gegner zählt `streak.count`; 3 = `weapons.refillAmmo()`, 5 = +1 Granate (max. 9); Tod/Spawn setzt zurück. Chip „SERIE ×n“.
- **Sprengladung** (`charges.js`): Taste `charge` (T, `input.state.charge`), Vorrat 2 je Leben, max. 3 aktiv, Strahl 4 m auf Wand/Boden/Fahrzeug (Fahrzeug: Ladung fährt mit, `data.vehicle.body`), 4 s mit Pieptönen, dann `weapons.explode` (Granatenwerte, Bauwerksschaden ×2). Bots setzen keine.
- **Munitionskisten** (`supply.js`): je Basis eine Kiste (1 InstancedMesh, Kollider + `navChanged`), 3 Nutzungen, nur eigenes Team (nur Spieler), Benutzen-Taste, `refillPlayer` (Munition, Klassen-Granaten, Ladungen).
- **Befehle** (`commands.js` + `ai/orders.js`): Tasten `orderAttack/orderCover/orderRally` (5/6/7, `input.state.order` 1..3). `ai.S.orders.issue(team, kind)` gilt `ORDER_TIME` = 20 s; `goals.js pickGoal` fragt `orders.goalFor(bot)` zuerst, `patrol` ruft `orders.onArrive`. Scharfschützen und Bots im Gefecht bleiben unberührt.
- **Zuschauer** (`spectator.js`): `player.updateDeathCam` ruft `spectator.drive(pl, dt)` nach 1,8 s Todeskamera; Wechsel mit Linksklick/Rechtsklick oder ←/→ (A/D); Kamera = Augen des Mitspielers.
- **Gefangennahme** (`capture.js`, `m=capture`): `match.scoreLimit` 5, Abschüsse zählen nicht (`core/match.js`), gefallene Gegner-Bots bleiben 14 s liegen (Revive-`downed`), Benutzen-Taste hebt auf (`player.carrying`, Tempo ×0,72, kein Sprint), Abgabe im Basisradius 9 m = +1 Punkt, Gefangener respawnt in seiner Basis; Tod/Fahrzeug lässt ihn fallen. Nur Spieler, Bots tragen nichts.
- Tests: Beispiele in der Abnahme (`--eval` mit `ctx.simulate`, `ctx.gameplay.*`).

## Intuitive Bots (Ausbaustufe 9 E1–E4, `js/ai/`)
Alles hängt an `ai.S.memory` (`null` mit `?aimem=0` = altes Verhalten, Kostenvergleich). Dateien: `recall.js`, `memory.js`, `goals-free.js`, `move-free.js`.
- **Kurzgedächtnis** (`recall.js`, `bot.recall`): gehörte Schüsse (unscharfe Position ~10 % der Entfernung, Peilung `yaw`, 15 s) und gesehene Gegner (letzte Position + Geschwindigkeit, 25 s). Gefüttert in `perception.js` (`hearShot`, `scan`, `onDamaged`); geleert in `index.js onBotSpawn`. `recallGoal(bot, now, minDist, out)` → nächstes Ziel.
- **Erinnerungskarte** (`memory.js`, `S.memory`): 8-m-Raster je Team, Ebenen `danger` (Treffer 0,5 / Tod 1,5, exponentiell τ 40 s, weg nach ~120 s) und `presence` (Gegner gesehen 0,25 je Scan / Schütze bei Treffer 0,8 / Tod 1; τ 25 s). Träge Abklingzeit (Wert + Zeitstempel je Zelle). Event-gespeist (`damage`, `kill`), Reset bei `matchStart`. API `danger/presence(team,x,z)`, `hottest(team,x,z,minR,maxR,out)`, `addDanger/addPresence`, `cells(kind,team)` (Test).
- **Freie Ziele** (`goals-free.js`): `freeCover(bot, thr, S)` (Deckung gegen sichtbaren Gegner, ≤ 12 Stichproben, 2 Strahlen je Punkt, Wertung mit Raster), `freeAttack(bot, lk, S)` (Angriffspunkt 12–23 m vom letzten Gegnerort mit Sicht), `huntFree` (läuft `hunt()` zuerst dorthin, einmal je Sichtung, `bot.fp`), `memoryGoal` (Ziel aus Kurzgedächtnis oder `hottest`, Modus `recall`/`hotspot`; Haltephase schaut in Richtung `bot.goalYaw`). Einbau: `goals.js pickGoal` (nach Befehlen) + Wegpunktgewichte, `brain.js combat` (Deckung, `bot.cfree`), `brain-cover.js hunt/coverStep`.
- **Freie Wege** (`move-free.js navToLocal`): Punkt muss trockener Boden im Spiel sein (`nav.isSafeAt`, neu in `nav-queries.js`), ≤ 25 m (`FREE_LIMIT`) vom Bot, Pfad ≤ 50 m, nicht partiell, kein Wasser, nie über den Kartenrand; sonst `bot.pathFail`. Pfad kommt aus dem normalen Navigationsgitter.

## Gebirge (Ausbaustufe 10 E1-E2, `js/maps/gebirge/`, `?map=gebirge`)
480 x 480 m (ca. 4,2 x Dschungel-Spielfläche): `def.SIZE` -> `applyMap` setzt `MAP.size` (alle Systeme lesen `MAP.size` zur Laufzeit; `destruct/core-mats.js regionIndex` ist größenabhängig; Terrain-Chunks 120/240 m; Fahrzeug-Parkplätze relativ zur Basis; Flaggen-Shader jetzt 5 statt 3 Einträge). Familie `'jungle'` (kein Tempel/Ruinen/Stege, `FEATURES.temple:false`).
- Daten: `plan.js` (Größe, Fluss `x = 32 sin(z/75)`, Basen A (-100,-195) / B (100,195), 5 Flaggen Staudamm/Westdorf/Talbrücke/Ostdorf/Mühle, 8 Dörfer, Kämme + Pässe, 3 Bahnen west/center/east + Querwege), `dam.js` (`DAM`, `RESERVOIR`, `VALLEY`: nur Daten für E3/E4, Aufrufer über `world/layout.js` `DAM/RESERVOIR/VALLEY`), `terrain.js` (`gebirgeHeight`: Hügel + Kämme mit Sätteln + breites Flusstal mit Schlucht am Damm + trockenes Staubecken nördlich (Boden -0,3, Rand 8-17 m, Brim `RESERVOIR.level` 5) + Terrassen für Basen/Dörfer/Flaggen + geglättete Straßen + Randgebirge), `villages.js` (Häuser per Spirale, `fits()` Bodenprüfung), `layout.js` (Props, Wegpunkte, Spawns; Team B = Punktspiegelung), `extras.js` (Holzbrücke an der Talbrücke, Strommasten + Drähte), `index.js` (`GEBIRGE`).
- `FEATURES` (neue Haken): `vegetation: () => import(...)` (eigener Pflanzen-Bau statt Dschungel: `world/mountain-veg.js` + `mountain-plants.js`: Trockengras, Dornbüsche, Felsen, wenige Laubbäume, Pappeln am Fluss, Obstbäume an den Häusern; gleiche Rückgabe-Form wie `buildVegetation`), `grassTint` (Gras-Shader + Terrain-Gras), `tod: { day: {...} }` (Himmel/Licht-Überschreibung in `render/atmosphere.js`).
- Neue Props: `adobe` (`destruct/b-adobe.js`: Lehmziegelhaus 1,2 x 0,75 m Blöcke, Tür vorne +z, Fenster, Flachdach aus Balken + Erdplatten; eigener Pool `adobe@r` + Material `adobe-mat.js`), `wall` mit `material: 'adobe'`. Zisternen = Achteck aus 8 Adobe-Mauern (`villages.js`).
- Test: `smoke.mjs --query "map=gebirge&m=conquest"`, `sweep.mjs --map gebirge`.

## Karten-Ereignisse (`js/levolution/events/`, Ausbaustufe 10 E5–E6)
Jede Karte ohne Fernsehturm hat ein kleines Ereignis, einmal pro Runde, deutsche Meldung (Banner der Levolution), blockiert nie (Schaden zählt keinen Punkt, Fehler werden einmal gemeldet und das Ereignis endet). `main.js` ruft `createMapEvent(ctx, MAP_VARIANT)` → `ctx.levoEvent = { id, phase: 'armed'|'running'|'done', trigger(), update(dt), ev }` (`update` neben `levolution.update`, auch in `ctx.simulate`). `berlin` hat nur den Turm, `berlin-winter` Turm + Lawine; `gebirge` hat den Staudamm (`levolution/dam/`).
- `index.js` Registry Karten-ID → Modul (dynamisch geladen). `runner.js` Zeitplan (`delay` s Spielzeit nach Rundenstart), Banner, Phase, Fehlerschutz. Modul: `create(ctx, H)` → `{ delay, title, start(), update(dt) → true wenn fertig }`.
- `common.js` Hilfen (`hurtArea`, `hurtRect`, `pushOut`, `removeQuietly`, `addRockCollider`, `navDirty` …), `boulders.js` fallende Felsen (1 InstancedMesh, danach Zylinder-Kollider + `navChanged`), `burn.js` freie Feuer (Flammen/Rauch/kleiner Schaden).
- jungle: Tempelsäulen stürzen (nach Explosionsschaden am Tempel oder 270 s). jungle-falls: Felsrutsch staut den Bach + sperrt die Ostbahn, Wasserfall versiegt (Meshes `falls-*`). jungle-village: Hüttenbrand über das Destruct-Feuer, 6 s je Nachbarhütte. jungle-swamp: Stegsegmente brechen (Breakables). jungle-caves: Decke versperrt den zweiten Westeingang. quick: Falle, 5 s Warnmarkierung, dann Steinwand an einem der Tore (z ±29).
- berlin-hof: Wäscheleine fällt + Mülltonnen brennen 20 s. berlin-park: Baum fällt über den Weg, 60 s Hindernis, dann weg. berlin-site: Kranausleger stürzt. berlin-winter: Dachlawine (3 Schneeplatten). berlin-spree: Geländer bricht, Kai 30 s überflutet (Schub zum Kanal, Leitern bringen heraus).
- Test: `smoke.mjs --query "map=<id>&m=conquest" --eval "(()=>{const g=__game;g.levoEvent.trigger();g.simulate(10);return g.levoEvent.phase})()"`.

## Staudamm + Flutung (`js/levolution/dam/`, Karte `gebirge`, Ausbaustufe 10 E3/E4)
`ctx.levolution` (Karten ohne Turm, mit `DAM` aus `maps/<id>/dam.js` oder `FEATURES.dam`; `main.js` ruft `createDam`). **Alle Zahlen an einer Stelle: `config.js` (`DAM`)**, die Karte überschreibt über ihre Daten (`DAM`, `VALLEY` aus `maps/active.js`) oder `FEATURES.dam = {…}`; `damConfig()` löst sie einmal auf. Rahmen des Damms: lokal +x entlang der Mauer, lokal +z = flussabwärts (Prop-Drehung `rot` wie bei allen Props).
- Mauer: `destruct/b-dam.js` (`buildDam`, vom `destruct.build` aufgerufen, damit die Blöcke im Pool `concrete` liegen): Raster aus Betonblöcken (Teil + Kollider je Block, getreppte Talseite, Teil-HP 1e6), `S.dam = { obj, cols, topY, baseY, hit }`.
- Schaden (`index.js`): Pool `hp` 6600 = 6 Panzergranaten (Struktur 1100); Raketen zählen ×5 (`weaponK.rpg`, ≈ 2,5 Raketen), Artillerie ×1,2, Kugeln `bulletK` 0,02; Zählung über Event `'explosion'` (Abstand zur Mauer-Box). Bruch einmal pro Runde: Pool leer, `trigger()` oder von selbst nach `breakAfter` 480 s Spielzeit (nicht im Sandkasten; Warnung 25 s vorher). Ablauf `break.js`: Banner „DAMM BRICHT!“, Beben, Staub, Klänge (`levo_snap`, `levo_rumble`, neu `dam_roar` in `sound.js`), Spalte für Spalte (`S.releaseChunk`, Bruchbreite `breachW` 26 m um die Treffer-Stelle) – Widerlager bleiben stehen.
- Flut (`flood.js`, `flood-mesh.js`): Zeilen alle 4 m entlang `valley.path` (Fluss der Karte ab Damm), Wasserhöhe je Zeile von der Talsohle bis `flood.top` (= `VALLEY.floodLevel × levelFrac` 0,35 → Brücken bleiben trocken) in `flood.secs` 60 s, Welle läuft talabwärts (`front`). Wasser = ein Mesh mit einem Klon des Fluss-Materials (`world/water.js`, gleiches Shader-Programm; unsichtbar = kein Zeichenaufruf bis zum Bruch). Physik-Haken `ctx.physics.flood` (`core/physics*.js`): Waten (`inWater`, langsamer), Tiefe ≥ `flood.deep` 1,35 m verweigert das Betreten und gilt in `normalAt` als steil (Navigation sperrt die Zellen). `navChanged` höchstens alle 2 s und erst nach 0,25 Fortschritt.
- `rescue.js`: wer > 20 s unter tiefem Wasser steht (Spieler + Bots, nicht im Fahrzeug), gleitet zum nächsten trockenen Boden (kein Tod). Test: `ctx.levolution.trigger()`, `.damage(n)`, `.phase` (`intact|breaking|flooding|done`), `.flood.api.depthAt(x,z)`, `.L.t` (Zeit bis zum Bruch).

## Bot-Besatzungen und Etagen-Posten (Ausbaustufe 8)
`ctx.vehicles.crews` (`js/vehicles/bot/`, von `vehicles/index.js` erzeugt): Bots fahren Jeeps + Panzer, schießen daraus und fahren als Jeep-Beifahrer mit. `Bot.update` fragt `crews.step(bot, dt)`: 0 = normale KI, 1 = sitzt (alles hier erledigt), 2 = läuft zum Fahrzeug; `crews.update(dt)` (in `vehicles.update`, nach den Fahrzeugen) setzt Sitzpositionen, Motorton, vergibt Aufträge.
- `assign.js` (Wer fährt?): freier Bot (kein Gegner, weit entferntes Laufziel ≥ 50 m Jeep / 40 m Panzer, ≤ 45/50 m zum Fahrzeug, Scharfschützen nie, Spieler nahe am Fahrzeug = Spieler zuerst), ein Fahrer je Fahrzeug (`v.reserved`), Beifahrer `v.reservedPass` (nur Jeep, Ziel ≤ 45 m vom Fahrerziel). Fahrten nur, wenn `route.js` eine Strecke findet; gescheiterte Ziele sperren 60–90 s (`bot.vehFail`, `v.crewCd`).
- `route.js` `findRoute(ctx, 'jeep'|'tank', sx, sz, gx, gz)`: grobes 5-m-A* (Hang, Wasser ≤ 1 m, Kartenrand, feste Hindernisse), Wegpunkte nach String-Pulling; Raster je Typ lazy, nach `navChanged` neu (höchstens alle 15 s). `terrain.js` = die Regeln (`SPEC` je Typ: Hangneigung `minNy` 0,84 Jeep / 0,80 Panzer, Halbbreite, Panzer überrollt leichte Holz-/Bambus-Props; `waterDepth` inkl. Dammflut `physics.flood.depthAt`, `MAX_WATER` 1 m).
- `steer.js`: pro Fahrt `bot.drive` (`newDrive` → `driveStep`): alle 0,3 s Fächer aus 13 Richtungen um die Wegpunkt-Peilung (freie Länge, Hysterese), Lenken `steer = −Fehler·k` (+ = rechts), Tempo nach Kurve/freier Strecke/Ziel, Panzer dreht auf der Stelle; Festhänger → rückwärts mit Gegenlenkung (5× = Abbruch), Kopfstand 2,5 s, 14 s ohne Fortschritt, 2 s in tiefem Wasser = Abbruch → aussteigen. Ankunft: 9 m (Jeep) / 17 m (Panzer) vor dem Ziel parken, aussteigen (gemeinsames `vehicles.eject`, seitlich), Laufziel des Bots bleibt aktiv.
- `seat.js`: Fahrer-/Beifahrersitz (Jeep-Modell-Silhouette, Beifahrer = Klon `model.passenger`, `v.setPassenger`), Bot-Figur unsichtbar, Akteur bleibt am Sitz beschießbar; Panzerbesatzung sitzt im Rumpf (Gewehrfeuer erreicht sie nicht). `bot.vehicle`, `bot.vehRole`, `bot.vehTask`, `bot.drive`, `bot.gun`. Stirbt ein Insasse, wirft `Bot.die` ihn zuerst aus dem Fahrzeug; Fahrer fertig = Beifahrer steigt mit aus; brennendes/zerstörtes Fahrzeug = alle raus.
- `gunner-tank.js`: Panzer-Fahrer bedient den Turm: Ziel alle 0,3 s (Infanterie, Fahrzeuge mit Fahrer, Sicht aus Turmhöhe), `v.trackGun` mit Vorhalt + Fallkorrektur + Streuung nach Schwierigkeit, Feuer über `tankDrive.fire.cannon/mg` (gleiche Granate, Rückstoß, Ton, Event `shot` wie beim Spieler), keine Granate wenn Kamerad < 9,5 m vom Einschlag. `gunner-seat.js`: Jeep-Fahrer/-Beifahrer schießen ihre Klassenwaffe vom Sitz (`bot.fire`, Wahrnehmung/Zielen/Salven der Bot-KI, Schusswinkel Fahrer ±100°, Beifahrer fast Rundum, Streuung ×1,5–2,5).
- `vehicles/index.js`: Bot-Fahrer überrollen nur Gegner (`runOver`), `eject` kennt Beifahrer (`PASS_SIDES`). Test: `crews.command(bot, v, gx, gz)`, `crews.commandPass(bot, v)`, `crews.stats`, `crews.releaseAll()`.
- **Etagen-Posten** `ai/floors.js` (`S.posts`): Nav-Gitter-Knoten ≥ 2,8 m über dem Boden (Obergeschosse, Dächer, Tempelstufen) + Turm-Galerien (`nav.tower.nodes`, Ring r 2,25 auf Etage 1 + 2) werden einmal verteilt abgetastet (12 Sehstrahlen à 18 m, Glas blockiert nicht); Posten mit offener Richtung (`yaw` = Mitte der breitesten Lücke) bleiben, bis 600 Stück. `pickGoal` wählt mit ~17 % (Verteidiger an der Flagge 30 %, ×(1,4 − Angriffslust)) einen Posten (≤ 60 m, bei Flaggen-Bots ≤ 32 m von der Flagge, Gedränge senkt Gewicht) als Ziel `'post'`; Halten 10–24 s mit Blick durchs Fenster (`goalYaw`); `brain.combat` bleibt am Posten (`S.posts.holding`), außer Gegner < 6 m oder Leben < 40. Test: `__game.ai.S.posts.list`.
