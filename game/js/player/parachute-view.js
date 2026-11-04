// Parachute visuals: a canopy with lines above the player (seen from outside and when looking up) plus a small canopy
// graphic and the message "FALLSCHIRM" on the HUD. One instance per game (ctx._chuteView), hidden while closed.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const CSS = `
#chute-hud{position:fixed;left:50%;top:0;width:min(200px,42vw);transform:translate(-50%,-30%);z-index:55;pointer-events:none;opacity:0;transition:opacity .35s,transform .45s}
#chute-hud.on{opacity:.92;transform:translate(-50%,0)}
#chute-msg{position:fixed;left:0;right:0;top:17%;text-align:center;z-index:56;pointer-events:none;opacity:0;font:900 clamp(20px,4.5vw,38px)/1 Impact,'Arial Black',sans-serif;letter-spacing:.14em;color:#fff;text-shadow:0 0 14px #ff8a2a,0 2px 0 #7a2a00,0 0 3px #000}
#chute-msg.go{animation:chute-in 1.8s ease-out forwards}
@keyframes chute-in{0%{opacity:0;transform:scale(1.5)}12%{opacity:1;transform:scale(1)}70%{opacity:1}100%{opacity:0}}
#chute-hint{position:fixed;left:0;right:0;bottom:30%;text-align:center;z-index:56;pointer-events:none;display:none;font:700 15px/1.2 system-ui,sans-serif;letter-spacing:.2em;color:#ffd35a;text-shadow:0 1px 3px #000}`;
const SVG = `<svg viewBox="0 0 200 90" width="100%"><path d="M8 54 Q100 -22 192 54 Q150 40 100 40 Q50 40 8 54Z" fill="#d8331f" stroke="#fff" stroke-width="2"/>
<path d="M8 54 Q40 6 100 4 Q70 22 62 46Z M192 54 Q160 6 100 4 Q130 22 138 46Z" fill="#f4efe6" opacity=".9"/>
<path d="M8 54 L96 90 M62 46 L98 90 M100 40 L100 90 M138 46 L102 90 M192 54 L104 90" stroke="#ddd" stroke-width="1.5" fill="none"/></svg>`;

function canopyGeometry() {
  const g = new THREE.SphereGeometry(2.4, 16, 5, 0, TAU, 0, Math.PI / 2).toNonIndexed();
  g.scale(1, 0.55, 1);
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let t = 0; t < p.count; t += 3) {
    const a = Math.atan2(p.getX(t) + p.getX(t + 1) + p.getX(t + 2), p.getZ(t) + p.getZ(t + 1) + p.getZ(t + 2)) + Math.PI;
    const red = Math.floor(a / (TAU / 8)) % 2 === 0;
    for (let k = 0; k < 3; k++) c.set(red ? [0.85, 0.2, 0.12] : [0.95, 0.92, 0.86], (t + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.deleteAttribute('uv');
  return g;
}

export function createChuteView(ctx) {
  const st = document.createElement('style');
  st.textContent = CSS;
  document.head.appendChild(st);
  const hud = document.createElement('div'); hud.id = 'chute-hud'; hud.innerHTML = SVG;
  const msg = document.createElement('div'); msg.id = 'chute-msg'; msg.textContent = 'FALLSCHIRM';
  const hintEl = document.createElement('div'); hintEl.id = 'chute-hint'; hintEl.textContent = 'LEERTASTE: FALLSCHIRM ÖFFNEN';
  document.body.append(hud, msg, hintEl);

  const group = new THREE.Group();
  group.name = 'parachute'; group.visible = false;
  const canopy = new THREE.Mesh(canopyGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  canopy.position.y = 2.2;
  const pts = [];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    pts.push(new THREE.Vector3(Math.sin(a) * 2.4, 2.2, Math.cos(a) * 2.4), new THREE.Vector3(0, 0.9, 0));
  }
  const lines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xdddddd }));
  group.add(canopy, lines);
  ctx.scene.add(group);

  let open = 0, hinted = false;
  return {
    group,
    show(on) {
      group.visible = on;
      hud.classList.toggle('on', on);
      open = 0;
      hinted = false; hintEl.style.display = 'none';
    },
    message() { msg.classList.remove('go'); void msg.offsetWidth; msg.classList.add('go'); },
    hint(on) { if (on !== hinted) { hinted = on; hintEl.style.display = on ? 'block' : 'none'; } },
    follow(p, dt, heading) {
      open = Math.min(1, open + dt * 2.2);
      const s = 0.25 + 0.75 * open;
      group.position.set(p.position.x, p.position.y + p.height - 0.2, p.position.z);
      group.rotation.set(0, heading, 0);
      group.scale.setScalar(s);
    },
  };
}
