// Where attachments sit on each first-person model (model space, forward -Z). rail = [top y, z] of a mount spot for the sight;
// offset = angled side mount (the model already has a big centred optic); ring = [y, z, radius] of that built-in optic (scope option
// shows a ring on it); side = [x, y, z] of an ammo pouch for weapons without a magazine part; pad = pistol grip extension.
export const ANCHORS = {
  rifle:     { rail: [0.066, -0.06] },
  sniper:    { rail: [0.056, -0.09], offset: true, ring: [0.082, 0.108, 0.02], side: [-0.032, 0.02, 0.0] },
  pistol:    { rail: [0.0465, 0.005], pad: true },
  rpg:         { rail: [0.104, -0.07], side: [-0.064, 0.05, 0.03] },
  smg:       { rail: [0.068, -0.06] },
  carbine:   { rail: [0.067, -0.06] },
  lmg:         { rail: [0.077, -0.1] },
  shotgun:     { rail: [0.068, -0.05], side: [-0.032, 0.03, 0.02] },
  dmr:         { rail: [0.066, -0.19], offset: true, ring: [0.115, 0.045, 0.021] },
  pdw:         { rail: [0.066, -0.05] },
  ltr:         { rail: [0.066, -0.22], offset: true, ring: [0.12, 0.048, 0.024], side: [-0.036, 0.036, -0.05] },
  glauncher:   { rail: [0.071, 0.0], side: [-0.042, 0.02, 0.05] },
  atl:         { rail: [0.132, -0.06], side: [-0.08, 0.06, 0.02] },
  thrown:    {},
  // class expansion (docs/archiv 17 E4), anchors follow guns-rifles.js / guns-close.js / guns-launch.js / guns-side.js
  burst:       { rail: [0.072, -0.02] },
  bullpup:     { rail: [0.066, -0.05] },
  breacher:    { rail: [0.068, -0.05], side: [-0.032, 0.03, 0.02] },
  needle:      { rail: [0.066, -0.05] },
  carbhealer:  { rail: [0.066, -0.16], offset: true, ring: [0.109, 0.022, 0.018] },
  dartgun:     { rail: [0.067, -0.03], pad: true },
  drum:        { rail: [0.066, -0.05] },
  mortar_l:    { rail: [0.071, 0.0], side: [-0.042, 0.02, 0.05] },
  cutter:      { side: [-0.066, 0.0, 0.0] },
  stinger:     { rail: [0.106, -0.07], side: [-0.054, 0.06, 0.03] },
  bolt:        { rail: [0.066, -0.18], offset: true, ring: [0.109, 0.049, 0.022], side: [-0.031, 0.034, -0.02] },
  silencer_dmr:{ rail: [0.066, -0.17], offset: true, ring: [0.11, 0.045, 0.021] },
  revolver:    { rail: [0.041, -0.02], pad: true },
};
