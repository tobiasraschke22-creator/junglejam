# Relay-Server für Jungle Strike (optional)

Kleiner Weiterleiter für den Mehrspieler-Weg **"Eigener Server"**. Er kennt nur Raum-Codes und leitet Nachrichten zwischen Gastgeber und Gästen weiter. Er enthält keine Spiel-Logik und speichert nichts. Der Standard im Spiel bleibt **"Direkt (ohne Server)"** (WebRTC). Den Server brauchst du nur, wenn die direkte Verbindung zwischen Geräten scheitert (strenge Router/Firewalls) oder du alle Spieler über einen festen Ort laufen lassen willst.

Dieser Server wird nicht von uns gehostet. Du betreibst ihn selbst.

## Schnellstart (lokal oder auf einem eigenen Rechner)

Voraussetzung: Node.js 18 oder neuer.

```
cd game/relay-server
npm install
PORT=8787 node server.js
```

Ausgabe: `[relay] ws://0.0.0.0:8787 ...`. Test im Browser: `http://localhost:8787/health` liefert `{"ok":true,...}`.

Im Spiel: **Mehrspieler -> Verbindung -> Eigener Server (Adresse eingeben)**, Adresse `ws://<Rechner>:8787` eintragen. Gastgeber: RAUM ERSTELLEN, Adresse und Code weitergeben. Gast: Adresse und Code eingeben, VERBINDEN.

## Auf einem eigenen Server betreiben (Internet)

1. Kleinen Linux-Server mieten (1 CPU, 512 MB reichen für viele Räume), Node.js installieren, den Ordner `game/relay-server/` hinkopieren, `npm install --omit=dev`.
2. **Verschlüsselung (wss://) ist Pflicht, wenn das Spiel über https läuft** (zum Beispiel GitHub Pages oder der Artifact-Link). Browser blockieren dort unverschlüsselte `ws://`-Verbindungen. Zwei Wege:
   - **Proxy mit Zertifikat (empfohlen).** Beispiel Caddy (holt Zertifikate selbst), Datei `Caddyfile`:
     ```
     relay.meine-domain.de {
       reverse_proxy 127.0.0.1:8787
     }
     ```
     Server hinter dem Proxy starten mit `HOST=127.0.0.1 PORT=8787 node server.js`. Adresse im Spiel: `wss://relay.meine-domain.de`. Mit nginx geht es genauso (`proxy_pass`, dazu `proxy_http_version 1.1`, `Upgrade` und `Connection`-Header).
   - **Zertifikat direkt im Server:** `TLS_CERT=/pfad/fullchain.pem TLS_KEY=/pfad/privkey.pem PORT=8443 node server.js`, Adresse `wss://meine-domain.de:8443`.
3. Port in der Firewall freigeben (nur den, der nach außen zeigt: 443 beim Proxy, sonst PORT).
4. Dauerbetrieb, Beispiel systemd (`/etc/systemd/system/junglejam-relay.service`):
   ```
   [Unit]
   Description=Jungle Strike Relay
   After=network.target

   [Service]
   WorkingDirectory=/opt/junglejam-relay
   Environment=HOST=127.0.0.1 PORT=8787
   ExecStart=/usr/bin/node server.js
   Restart=always
   User=nobody

   [Install]
   WantedBy=multi-user.target
   ```
   Dann `systemctl enable --now junglejam-relay`.

## Einstellungen (Umgebungsvariablen, alle optional)

| Variable | Standard | Bedeutung |
|---|---|---|
| `PORT` | 8787 | Port |
| `HOST` | 0.0.0.0 | Adresse, auf der gelauscht wird (hinter einem Proxy: 127.0.0.1) |
| `MAX_ROOMS` | 200 | Räume gleichzeitig |
| `MAX_GUESTS` | 63 | Gäste je Raum (plus Gastgeber) |
| `MAX_ROOMS_PER_IP` | 3 | Räume je Gastgeber-Adresse (hinter einem Proxy nur mit `TRUST_PROXY`, sonst zählt die Proxy-Adresse) |
| `MAX_FRAME` | 65536 | größte Nachricht in Zeichen |
| `RATE_HOST` / `RATE_GUEST` | 4000 / 300 | Nachrichten pro Sekunde und Verbindung, dauerhaft darüber = getrennt |
| `IDLE_MIN` | 120 | Raum ohne jede Spielnachricht wird nach so vielen Minuten geschlossen |
| `ALLOWED_ORIGINS` | leer (alle) | kommagetrennte Liste erlaubter Seiten, zum Beispiel `https://meinname.github.io` |
| `MAX_CONNS` | 500 | gleichzeitige Verbindungen, darüber wird abgelehnt (HTTP 503) |
| `TRUST_PROXY` | leer | gesetzt (z. B. `1`) = `X-Forwarded-For` zählt als Client-Adresse. Nur setzen, wenn der Server ausschließlich hinter einem eigenen Proxy erreichbar ist, sonst kann jeder die Adresse fälschen. Leer = echte Verbindungs-Adresse |
| `JOIN_FAIL_MAX` | 20 | Fehlversuche beim Beitreten je IP und Fenster, danach Sperre |
| `JOIN_FAIL_WINDOW_SEC` | 60 | Länge des Zählfensters in Sekunden |
| `JOIN_BAN_SEC` | 60 | Dauer der Sperre in Sekunden (während der Sperre kein Beitritt, auch nicht mit gültigem Code) |
| `TLS_CERT`, `TLS_KEY` | leer | Pfade zu Zertifikat und Schlüssel (ergibt `wss://` direkt) |

`GET /health` zeigt Räume und Zähler (Nachrichten, verworfen, abgelehnt). Es gibt keine Zugangsdaten und keine Nutzerdaten auf dem Server.

## Sicherheit und Grenzen

- Raum-Codes (5 Zeichen) sind kein Passwort, sondern nur eine Adresse. Wer den Code kennt, kann beitreten. Für geschlossene Runden den Server nur für Freunde erreichbar machen (Firewall/VPN) oder `ALLOWED_ORIGINS` setzen.
- Beitritts-Schutz: Fehlversuche (unbekannter oder voller Raum) werden je IP gezählt. Nach `JOIN_FAIL_MAX` pro Fenster ist die IP für `JOIN_BAN_SEC` gesperrt. Alle Fehlschläge (unbekannt, voll, gesperrt) bekommen dieselbe Antwort, so lässt sich kein Code durch Raten oder aus der Antwort erkennen. Hinter einem Proxy ohne `TRUST_PROXY` zählen alle Spieler als eine IP.
- Der Gastgeber im Spiel behält die Spiel-Autorität (prüft Treffer usw.). Der Server vertraut keinem Inhalt und liest ihn nicht.
- Pakete "schnell" (Positionen) werden bei verstopfter Leitung verworfen, alles andere kommt zuverlässig und in Reihenfolge an (TCP). Bei schlechtem Netz kann es dadurch zu Verzögerungen kommen.
- Ein Server-Neustart trennt alle Räume. Das Spiel zeigt dann "Verbindung getrennt".

## Aufbau (für Pflege)

- `server.js` – HTTP + WebSocket (Paket `ws`), Einstellungen, Herzschlag, Aufräumen.
- `rooms.js` – Räume, Codes, Weiterleitung, Grenzen. Keine Abhängigkeiten, ohne Netz testbar.
- Browser-Seite: `game/js/net/relay.js` (gleiche Schnittstelle `Transport`/`Room` wie `rtc.js`). Protokoll steht im Kopf von `rooms.js` (Steuerung als JSON, Daten als Text `"<Art><Id>|<Nutzlast>"`).
- Test: `NODE_PATH=$(npm root -g) node game/tools/relay-test.mjs` und `relay-lobby-test.mjs` (starten den Server selbst auf einem freien Port).
