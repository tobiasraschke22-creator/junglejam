// Bild des Fotomodus speichern: einmal größer zeichnen, Farben anwenden, als JPG ablegen.
// Windows-App: Bilder/Jungle Strike (desktop/main.js), Tablet: Galerie, Album "Jungle Strike" (JsBridge.savePhoto), Browser: Download.
const LONG = window.AndroidBridge ? 2560 : 3840;

export async function savePhoto(ctx, filter) {
  const r = ctx.renderer, ratio = r.getPixelRatio();
  try {
    const want = Math.max(ratio, Math.min(ratio * 2, LONG / Math.max(innerWidth, innerHeight)));
    const out = document.createElement('canvas'), size = (p) => { r.setPixelRatio(p); r.setSize(innerWidth, innerHeight); ctx.render.composer?.setSize(innerWidth, innerHeight); };
    if (want !== ratio) size(want);
    try {
      ctx.render.render(); ctx.render.render();                    // Schatten werden nur jedes zweite Bild neu gezeichnet
      out.width = r.domElement.width; out.height = r.domElement.height;
      const g = out.getContext('2d');
      g.filter = filter || 'none';
      g.drawImage(r.domElement, 0, 0);
    } finally { if (want !== ratio) size(ratio); }
    const name = `JungleStrike-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}.jpg`, nat = window.AndroidBridge;
    if (nat) return typeof nat.savePhoto === 'function' && nat.savePhoto(name, out.toDataURL('image/jpeg', 0.93).split(',')[1]) ? 'IN DER GALERIE' : 'NICHT MÖGLICH';
    const blob = await new Promise((ok) => out.toBlob(ok, 'image/jpeg', 0.95));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 20000);
    return 'GESPEICHERT';
  } catch (e) { console.error(e); return 'NICHT MÖGLICH'; }
}
