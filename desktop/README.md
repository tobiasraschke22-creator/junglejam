# Jungle Strike – Desktop (Windows)

Electron-Hülle um das Spiel in `../game`. Das Spiel wird beim Build nach `resources/game` kopiert und über das
interne Protokoll `app://` geladen (ES-Module + Import-Map funktionieren dort zuverlässig).

- Entwicklung: `npm install && npm start` (lädt `../game` direkt)
- Windows-Build (auf Windows): `npm ci && npm run dist` → `dist/JungleStrike-Setup-<version>.exe` (Installer) und
  `dist/JungleStrike-Portable-<version>.exe`
- Automatisch: GitHub Actions `desktop.yml` baut beide Dateien und legt sie im Release `desktop-latest` ab.
- F11 = Vollbild an/aus, Esc = Pause (Spiel).
- Das Symbol wird von `tools/make-icon.js` erzeugt (keine externen Dateien nötig).
