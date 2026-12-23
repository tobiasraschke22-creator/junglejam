// Seat display for seat swap: small panel (seat number, who sits there: Du / Bot / Mensch / frei) + key hint + short messages.
// Own DOM element (body), styled by css/seats.css (look like css/polish.css / hud.css). Updates the DOM only when the content changes.
const WHO = { you: 'Du', bot: 'Bot', human: 'Mensch', free: 'frei' };
const KEYLABEL = ['F5', 'F6', 'F7', 'F8'];

export function createSeatHud(ctx, names) {
  const el = document.createElement('div');
  el.className = 'seat-panel';
  el.setAttribute('aria-hidden', 'true');
  document.body.appendChild(el);
  let sig = '', hintT = 0, msgT = 0, msg = '', msgBad = false;

  const draw = (data) => {
    const { v, seats } = data;
    const rows = seats.map((s, i) => `<div class="sp-row ${s.who}"><kbd>${KEYLABEL[i]}</kbd><span>${i + 1} · ${s.name}</span><b>${WHO[s.who]}</b></div>`).join('');
    const hint = seats.length > 1 && hintT > 0 ? `<div class="sp-hint">${KEYLABEL[0]}–${KEYLABEL[seats.length - 1]} Sitz wählen · N nächster Platz</div>` : '';
    const m = msgT > 0 ? `<div class="sp-msg${msgBad ? ' bad' : ''}">${msg}</div>` : '';
    el.innerHTML = `<div class="sp-title">SITZE · ${v.kind === 'heli' ? 'HELIKOPTER' : v.kind === 'tank' ? 'PANZER' : v.kind === 'boat' ? 'BOOT' : 'JEEP'}</div>${rows}${hint}${m}`;
  };

  return {
    say(text, bad) { msg = text; msgBad = !!bad; msgT = 2.4; sig = ''; },
    reset(v) { hintT = v ? 9 : 0; msgT = 0; sig = ''; if (!v) el.classList.remove('on'); },
    update(dt, data) {
      if (!data) { if (el.classList.contains('on')) el.classList.remove('on'); return; }
      hintT = Math.max(0, hintT - dt); msgT = Math.max(0, msgT - dt);
      const s = data.v.id + data.v.kind + data.seats.map((x) => x.who).join() + (hintT > 0) + (msgT > 0 ? msg : '');
      if (s !== sig) { sig = s; draw(data); }
      if (!el.classList.contains('on')) el.classList.add('on');
    },
  };
}
