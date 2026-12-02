// Industriestadt waypoints, lanes, flags and spawns. Climb waypoints are inside buildings (stairs to every storey, hall catwalks).
import { spawnGrid } from '../citykit.js';

const W = (id, x, z, weight, climb = false) => (climb ? { id, x, z, weight, climb: true } : { id, x, z, weight });
export const WAYPOINTS = [
  W('ladehof', 0, -67, 1), W('railW', -50, -55, 1.2), W('railC', 0, -49, 2.6), W('railE', 50, -55, 1.2), W('bahnsteig', 30, -45, 1.2),
  W('werkW', -58, -34, 1), W('werkC', 0, -34, 1.6), W('werkE', 58, -34, 1),
  W('psW', -27, -23, 1.4, true), W('psE', 27, -23, 1.4, true),
  W('platz', 0, 0, 3.6), W('platzW', -30, 0, 1.6), W('platzE', 30, 0, 1.6), W('platzN', 0, 10, 1.3), W('platzS', 0, -10, 1.3),
  W('plW', -55, 0, 1.4, true), W('plE', 55, 0, 1.4, true), W('pnW', -27, 23, 1.4, true), W('pnE', 27, 23, 1.4, true),
  W('mitteS', 0, -22, 1.2), W('mitteN', 0, 22, 1.2), W('westgasse', -68, 0, 0.8), W('ostgasse', 68, 0, 0.8),
  W('hsW', -58, 34, 1), W('hsC', 0, 34, 1.5), W('hsE', 58, 34, 1),
  W('torS', -37, 45, 1.4), W('halle', -28, 56, 3.4), W('halleW', -40, 52, 1.2), W('halleE', -16, 60, 1.2), W('halleN', -30, 66, 1.2), W('steg', -23, 67.5, 1.4, true),
  W('hof', 22, 62, 1.6), W('hofM', 16, 50, 1.4), W('wohnheim', 36, 49, 1.4, true), W('kessel', -65, 56, 1.2, true), W('gasse', -53, 64, 0.8),
];
export const LANES = {
  center: [[0, -66], [0, -49], [0, -34], [0, 0], [0, 34], [0, 48], [20, 62]],
  west: [[-68, -34], [-68, 0], [-68, 34], [-60, 50]], east: [[68, -34], [68, 0], [68, 34], [56, 50]],
};
export const CROSS_PATHS = [
  [[-68, -34], [0, -34], [68, -34]], [[-68, 34], [0, 34], [68, 34]], [[-46, 0], [0, 0], [46, 0]], [[-68, -52], [0, -52], [68, -52]], [[-37, 36], [-28, 56]],
];
export const FLAGS = [
  { id: 'A', name: 'Bahnhof Gleise', x: 0, z: -49 },
  { id: 'B', name: 'Werkplatz', x: 0, z: 0 },
  { id: 'C', name: 'Fabrikhalle', x: -28, z: 56 },
];
export const SPAWNS = { A: spawnGrid(-20, 20, -71, -66, 6, 2), B: spawnGrid(22, 52, 62, 68, 6, 2) };
