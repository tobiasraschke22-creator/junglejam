// Ladebildschirm: erscheint, sobald main.js das alte Lade-Element (#loading) einblendet, und blendet aus, wenn es verschwindet.
// Zeigt Kartenname, Modus, Fortschritt (zeitgesteuert, läuft nie über 94 %, bis die Karte wirklich fertig ist), Phase und einen Tipp.
const TIPS = [
  'Zerstörbare Deckung hält nicht ewig. Wechsle deine Position, bevor sie unter Beschuss fällt.',
  'Wer ruhig steht und zielt, trifft besser. Sprinten macht dich laut und ungenau.',
  'Horche auf Schritte und Schüsse: Bots hören dich genauso.',
  'Explosionen schlagen Krater ins Gelände und reißen Wände ein. Nutze das für neue Wege.',
  'Der Sanitäter belebt Verbündete wieder und verteilt Heilpakete.',
  'Der Pionier repariert Fahrzeuge und legt Minen gegen Panzer.',
  'Der Aufklärer markiert Gegner für das ganze Team.',
  'Fahrzeuge sind stark, aber nicht unverwundbar. Raketen und Minen zerstören sie.',
  'In der Eroberung zählen gehaltene Flaggen: Halte mehr Flaggen als der Gegner, damit seine Tickets sinken.',
  'In der Frontlinie verschiebt ein gehaltener Stützpunkt deinen Wiederbelebungsort nach vorn.',
  'Im Realismus-Modus hilft Lehnen um die Ecke, ohne dich ganz zu zeigen.',
  'Im Sandkasten gibt es keine Gegner und kein Limit: Probiere alle Waffen an der Umgebung aus.',
];
const PHASES = [[0, 'Gelände wird aufgebaut'], [1.6, 'Vegetation und Bauwerke werden platziert'], [3.6, 'Zerstörung und Physik werden vorbereitet'], [6, 'Bots und Fahrzeuge werden bereitgestellt'], [9, 'Grafik wird vorbereitet']];

const $ = (id) => document.getElementById(id);
const txt = (sel) => { const s = $(sel); return s && s.selectedOptions && s.selectedOptions[0] ? s.selectedOptions[0].textContent.trim() : ''; };

function build() {
  const root = document.createElement('div');
  root.id = 'load-screen'; root.className = 'hidden';
  root.innerHTML = '<div class="ld-tag">Einsatzgebiet</div><h2 class="ld-map"></h2><div class="ld-mode"></div>'
    + '<div class="ld-bar"><i></i></div><div class="ld-phase"></div><div class="ld-tip"><b>Tipp</b><span></span></div>';
  document.body.appendChild(root);
  return root;
}

function init() {
  const flag = $('loading');
  if (!flag) return;
  const root = build();
  const q = (c) => root.querySelector(c);
  let t0 = 0, timer = 0, tipTimer = 0, tipI = 0, hideT = 0;

  const showTip = () => { q('.ld-tip span').textContent = TIPS[tipI++ % TIPS.length]; };
  function tick() {
    const t = (performance.now() - t0) / 1000;
    q('.ld-bar i').style.width = (94 * (1 - Math.exp(-t / 5))).toFixed(1) + '%';
    let ph = PHASES[0][1];
    for (const [from, name] of PHASES) if (t >= from) ph = name;
    q('.ld-phase').textContent = ph + ' …';
  }
  function open() {
    clearTimeout(hideT);
    q('.ld-map').textContent = txt('opt-map') || 'Karte';
    q('.ld-mode').textContent = txt('opt-mode');
    try {
      const cv = $('menu-bg');
      if (cv) root.style.backgroundImage = `url(${cv.toDataURL('image/jpeg', 0.8)})`;
    } catch (e) { /* Hintergrund ist nur Zierde */ }
    root.classList.remove('hidden', 'out');
    t0 = performance.now(); tipI = Math.floor(Math.random() * TIPS.length);
    tick(); showTip();
    clearInterval(timer); clearInterval(tipTimer);
    timer = setInterval(tick, 250); tipTimer = setInterval(showTip, 6000);
  }
  function close() {
    clearInterval(timer); clearInterval(tipTimer);
    q('.ld-bar i').style.width = '100%';
    q('.ld-phase').textContent = 'Fertig';
    hideT = setTimeout(() => {
      root.classList.add('out');
      hideT = setTimeout(() => root.classList.add('hidden'), 480);
    }, 200);
  }
  let shown = false;
  const sync = () => {
    const on = !flag.classList.contains('hidden');
    if (on && !shown) open(); else if (!on && shown) close();
    shown = on;
  };
  new MutationObserver(sync).observe(flag, { attributes: true, attributeFilter: ['class'] });
  sync();
}
init();
