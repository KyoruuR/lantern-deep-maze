// Lantern Deep — every tuning number and colour lives here.
export const VIEW = { w: 1280, h: 720 };
export const BOARD = { x: 36, y: 92, w: 880, h: 592 };   // maze viewport
export const PANEL = { x: 940, y: 92, w: 304, h: 592 };  // HUD + minimap column

export const LEVELS = [
  { name: 'The Shallows',   cols: 15, rows: 11, shards: 2, wraiths: 0, braid: 0.10,
    wall: '#1d5c57', wallTop: '#2b7d72', floor: '#0d2b33', floorAlt: '#10333d', accent: '#ffd68c' },
  { name: 'Reedwater',      cols: 17, rows: 13, shards: 3, wraiths: 1, braid: 0.08,
    wall: '#24506e', wallTop: '#326c92', floor: '#0c2536', floorAlt: '#0f2c40', accent: '#9fe8ff' },
  { name: 'The Drowned Court', cols: 19, rows: 13, shards: 3, wraiths: 2, braid: 0.07,
    wall: '#4a3a6e', wallTop: '#63509a', floor: '#1a1733', floorAlt: '#201c3e', accent: '#ffc4e1' },
  { name: 'Ember Sluice',   cols: 21, rows: 15, shards: 4, wraiths: 2, braid: 0.06,
    wall: '#6e3a2b', wallTop: '#96503a', floor: '#2b1712', floorAlt: '#341c15', accent: '#ffb36b' },
  { name: 'Heart of the Deep', cols: 23, rows: 15, shards: 4, wraiths: 3, braid: 0.05,
    wall: '#14532d', wallTop: '#1e7040', floor: '#0a2418', floorAlt: '#0d2c1e', accent: '#ffe98a' },
];

export const TUNING = {
  playerSpeed: 5.2,        // cells per second
  sprintSpeed: 7.6,
  wraithSpeed: 2.55,
  viewRadius: 3.4,         // lantern light, in cells
  oilRadiusBonus: 1.6,
  oilSeconds: 14,
  hearts: 3,
  chalk: 6,
  hintCostSeconds: 5,
  shardScore: 250,
  oilScore: 40,
  levelBonus: 500,
  timeBonusPerSecond: 4,
  parSecondsPerCell: 1.15,
};

export const INK = {
  text: '#f4ecd8', dim: '#a9b8ad', gold: '#ffd68c', danger: '#ff7a6b',
  panel: 'rgba(8,24,30,0.88)', panelEdge: 'rgba(255,214,140,0.28)',
};
