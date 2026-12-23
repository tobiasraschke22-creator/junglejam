// Hauptmenü: Kartenbild mit Name, kurzer Beschreibung und Pfeilen. Gewählt wird weiterhin über #opt-map (main.js liest nur dieses Feld).
// Bilder: img/maps/<id>.jpg, erzeugt mit tools/map-previews.mjs aus dem Spiel selbst.
const INFO = {
  jungle: 'Tempelruine im dichten Wald, Fluss und Hütten.', 'jungle-falls': 'Wasserfall, Felsen und schmale Pfade.', 'jungle-village': 'Pfahldorf mit vielen Hütten, enge Kämpfe.',
  'jungle-swamp': 'Offenes Wasser, Stege, wenig Deckung.', 'jungle-caves': 'Dunkle Höhlen unter dem Blätterdach.', insel: 'Tropeninsel mit Lagune, Frachter und Booten.', quick: 'Kleine Karte für eine schnelle Runde.', uebung: 'Schießbahn, Parcours und Fahrzeuge. Immer ohne Gegner.',
  eisenwald: 'Alte Maschinenfabrik, Gleise und Wohnblöcke.', 'kiefernbruch-herbst': 'Verlassenes Dorf im Herbstlaub.', kiefernbruch: 'Verlassenes Dorf im Kiefernwald.',
  gebirge: 'Tal mit Staudamm, der brechen kann.', berlin: 'Plattenbauten rund um den Fernsehturm.', 'berlin-hof': 'Hinterhöfe, kurze Wege, viele Fenster.', 'berlin-park': 'Weite Wiese mit Bäumen und Teich.',
  'berlin-site': 'Rohbauten, Kräne und Erdhügel.', 'berlin-winter': 'Berlin im Schnee.', 'berlin-spree': 'Uferstraßen und Brücken.', 'urban-altstadt': 'Lehmhäuser, Dächer und enge Gassen.',
  'urban-industrie': 'Hallen, Rohre und Regen.', 'urban-neon': 'Leuchtreklame bei Nacht und Regen.', 'havelheide-winter': 'Die Großschlacht im Schnee.', 'frontline-nord': 'Felder und Höfe, breite Front.', havelheide: '3 mal 3 km, bis 80 gegen 80, Panzer und Flugzeuge.',
};

function init() {
  const card = document.getElementById('map-card'), sel = document.getElementById('opt-map');
  if (!card || !sel) return;
  card.innerHTML = '<img alt="" width="640" height="360"><button type="button" data-s="-1" aria-label="Vorige Karte">‹</button><button type="button" data-s="1" aria-label="Nächste Karte">›</button><div class="mc-t"><b></b><span></span></div>';
  const img = card.querySelector('img'), b = card.querySelector('b'), text = card.querySelector('span');
  img.onerror = () => { img.style.visibility = 'hidden'; };
  img.onload = () => { img.style.visibility = ''; };
  let shown = null;
  const show = () => {
    if (sel.value === shown) return;
    shown = sel.value;
    img.src = window.JS_MAP_PICS?.[shown] || `img/maps/${shown}.jpg`;   // JS_MAP_PICS: nur in der Ein-Datei-Ausgabe (tools/browser-build.cjs)
    b.textContent = sel.selectedOptions[0]?.textContent || ''; text.textContent = INFO[shown] || '';
  };
  card.addEventListener('click', (e) => {
    const s = +e.target.closest('button')?.dataset.s, list = [...sel.options].filter((o) => !o.disabled);
    if (!s || !list.length) return;
    const i = list.findIndex((o) => o.value === sel.value);
    sel.value = list[(i + s + list.length) % list.length].value;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  });
  // Moduswechsel stellt die Karte ohne eigenes Ereignis um (ui/menu.js): deshalb nach jeder Änderung im Menü nachsehen
  document.getElementById('menu').addEventListener('change', () => setTimeout(show, 0));
  show();
}
init();
