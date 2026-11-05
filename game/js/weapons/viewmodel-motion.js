// First-person extra motion (pose offsets only): edge grab, door/use reach, medic chest press, breathing, soft landing.
// motion() blends the inputs from the player state s and fills the shared offset object G for viewmodel.js.
export const G = { L: [0, 0, 0], R: [0, 0, 0], rigY: 0, rigRx: 0, breath: 0, breathAmp: 0 };

/** Landing spring parameters: well damped (zeta ~0.7) so the weapon dips once and settles without bouncing. */
export const LAND = { k: 130, c: 16, impulse: 5.6 };

export function newMotion() { return { grabV: 0, useV: 0, revV: 0, exV: 0, breathPh: 0 }; }

export function motion(st, s, dt) {
  st.grabV += ((s.grab || 0) - st.grabV) * Math.min(1, dt * 12);
  const u = s.useP >= 0 ? Math.sin(Math.PI * s.useP) : 0;
  st.useV += (u - st.useV) * Math.min(1, dt * 18);
  st.revV += ((s.reviving ? 1 : 0) - st.revV) * Math.min(1, dt * 6);
  st.exV += ((s.exert || 0) - st.exV) * Math.min(1, dt * 3);
  st.breathPh += dt * (1.7 + 3.4 * st.exV);                       // faster with exertion
  G.breathAmp = 0.0025 * (1 + 3 * st.exV);                        // deeper with exertion
  G.breath = Math.sin(st.breathPh) * G.breathAmp;
  const g = st.grabV, uv = st.useV, rv = st.revV;
  const press = Math.sin(st.t * 6.5) * 0.014 * rv;               // chest compressions
  // left hand reaches up and forward to the ledge; both hands push down onto the chest of the casualty
  G.L[0] = 0.01 * rv; G.L[1] = 0.07 * g - (0.07 + press) * rv; G.L[2] = -0.13 * g - 0.12 * rv;
  // right hand: grab reach, door-handle reach (forward, slightly up, then back)
  G.R[0] = -0.02 * uv; G.R[1] = 0.05 * g + 0.035 * uv - (0.07 + press) * rv; G.R[2] = -0.1 * g - 0.12 * uv - 0.1 * rv;
  G.rigY = -0.1 * rv - 0.02 * g; G.rigRx = -0.35 * rv + 0.1 * g;
  return G;
}
