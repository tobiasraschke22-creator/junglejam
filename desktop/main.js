// Jungle Strike desktop shell: serves the bundled game through a privileged app:// protocol
// (ES modules + import map need a real origin; file:// is unreliable) and runs it in one window.
'use strict';
const { app, BrowserWindow, Menu, protocol, session } = require('electron');
const fs = require('fs');
const path = require('path');

// GPU / performance switches must be set before the app is ready.
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
]);

const GAME_DIR = app.isPackaged ? path.join(process.resourcesPath, 'game') : path.join(__dirname, '..', 'game');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
};

function serve(request) {
  try {
    let p = decodeURIComponent(new URL(request.url).pathname);
    if (p === '/' || p === '') p = '/index.html';
    const file = path.normalize(path.join(GAME_DIR, p));
    if (!file.startsWith(path.normalize(GAME_DIR + path.sep))) return new Response('Forbidden', { status: 403 });
    const data = fs.readFileSync(file);
    return new Response(data, { headers: { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-cache' } });
  } catch (e) {
    return new Response('Not found', { status: 404 });
  }
}

let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1600, height: 900, minWidth: 960, minHeight: 540,
    show: false, fullscreenable: true, autoHideMenuBar: true, backgroundColor: '#0b1a10',
    title: 'Jungle Strike', icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { backgroundThrottling: false, contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, autoplayPolicy: 'no-user-gesture-required' },
  });
  win.removeMenu();
  win.once('ready-to-show', () => win.show());
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); event.preventDefault(); }
    // block reload / zoom / devtools shortcuts so the game cannot be disturbed by accident
    if ((input.control || input.meta) && ['r', 'R', '+', '-', '=', '0'].includes(input.key)) event.preventDefault();
    if (input.key === 'F5' || input.key === 'F12') event.preventDefault();
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) e.preventDefault(); });
  win.loadURL('app://game/index.html');
  win.on('closed', () => { win = null; });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    protocol.handle('app', serve);
    // fullscreen + pointer lock + audio need no prompts
    session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => cb(['fullscreen', 'pointerLock', 'media'].includes(permission)));
    // Bilder des Fotomodus ohne Nachfrage nach Bilder/Jungle Strike
    session.defaultSession.on('will-download', (e, item) => {
      const name = path.basename(item.getFilename());
      if (!/^JungleStrike-[\d-]+\.jpg$/.test(name)) return;
      const dir = path.join(app.getPath('pictures'), 'Jungle Strike');
      try { fs.mkdirSync(dir, { recursive: true }); item.setSavePath(path.join(dir, name)); } catch { /* dann fragt Windows nach dem Ort */ }
    });
    createWindow();
    app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
  });
  app.on('window-all-closed', () => app.quit());
}
