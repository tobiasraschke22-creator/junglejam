// Class definitions (names / weapons / abilities) and shared constants.
const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;

export const CLASS_ORDER = ['assault', 'medic', 'engineer', 'recon'];

export const CLASSES = {
  assault: {
    id: 'assault', name: 'Sturm', weapons: ['rifle', 'pistol'], grenades: 3,
    ability: null, botWeight: 35,
    weaponText: 'Sturmgewehr · Pistole · 3 Granaten',
    desc: 'Der Allrounder für die Front: starkes Sturmgewehr und eine Granate mehr.',
    icon: svg('<path d="M3 13h13l2-2h3M7 13v4h3l1-4M16 13v-2"/>'),
  },
  medic: {
    id: 'medic', name: 'Sanitäter', weapons: ['smg', 'pistol'], grenades: 2, botWeight: 25,
    ability: { label: 'HEILPAKET', charges: 3, cooldown: 4 },
    weaponText: 'Maschinenpistole · Pistole · Heilpakete',
    desc: 'Wirft Heilpakete und belebt gefallene Kameraden wieder (E halten, 2 s).',
    icon: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v10M7 12h10"/>'),
  },
  engineer: {
    id: 'engineer', name: 'Pionier', weapons: ['carbine', 'rpg'], grenades: 2, botWeight: 20,
    ability: { label: 'MINE', charges: 3, cooldown: 1.5 },
    weaponText: 'Karabiner · Raketenwerfer · Panzerminen',
    desc: 'Knackt Fahrzeuge mit Rakete und Mine und repariert eigene Fahrzeuge (E halten).',
    icon: svg('<path d="M14.5 5.5a4 4 0 0 0-5 5L3 17l4 4 6.5-6.5a4 4 0 0 0 5-5l-2.5 2.5-2.5-.5-.5-2.5z"/>'),
  },
  recon: {
    id: 'recon', name: 'Aufklärer', weapons: ['sniper', 'pistol'], grenades: 2, botWeight: 20,
    ability: { label: 'MARKIEREN', charges: Infinity, cooldown: 8 },
    weaponText: 'Scharfschützengewehr · Pistole',
    desc: 'Schießt aus der Ferne und markiert Gegner vor dir für das ganze Team.',
    icon: svg('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  },
};

export const REVIVE = {
  downTime: 10,        // s a fallen soldier can be revived
  holdTime: 2,         // s the medic has to hold
  range: 2.2,          // m
  health: 40,
  score: 1,
};
export const HEAL = { total: 50, time: 3, radius: 3.4 };
export const REPAIR_RATE = 25;     // hp per second
export const SPOT = { time: 6, range: 130, halfAngle: 0.42, zoomHalfAngle: 0.14 };
export const MINE = { arm: 1.2, trigger: 2.4, damage: 320, tankDamage: 650, radius: 4.5, blast: 80, max: 4 };
