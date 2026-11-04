// Runtime errors on screen (no dev tools needed): a red box at the bottom, click removes it.
export function showError(msg) {
  let box = document.getElementById('error-box');
  if (!box) {
    box = document.createElement('div');
    box.id = 'error-box';
    box.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:200;background:rgba(120,0,0,.9);color:#fff;font:12px monospace;padding:8px;border-radius:8px;max-height:30%;overflow:auto;white-space:pre-wrap';
    box.addEventListener('click', () => box.remove());
    document.body.appendChild(box);
  }
  box.textContent += (box.textContent ? '\n' : '') + 'Fehler: ' + msg;
}

/** Show uncaught errors and rejected promises in the box. */
export function installErrorBox() {
  window.addEventListener('error', (e) => showError(e.message + (e.filename ? ` (${e.filename.split('/').pop()}:${e.lineno})` : '')));
  window.addEventListener('unhandledrejection', (e) => showError(String(e.reason?.message || e.reason)));
}
