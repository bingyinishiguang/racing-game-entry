// Neon Apex GP - tuning constants
export const WORLD = { width: 2600, height: 1800 };
export const TRACK_WIDTH = 118;
export const TOTAL_LAPS = 3;
export const STEP = 1 / 120;
export const CAR = {
  length: 46,
  width: 22,
  accel: 340,
  brake: 520,
  reverseMax: 90,
  topSpeed: 560,
  grip: 7.5,
  driftGrip: 2.6,
  steerRate: 2.9,
  drag: 0.35,
  offTrackDrag: 1.5,
};
export const COLORS = {
  grassA: '#2e7d32',
  grassB: '#328a38',
  asphalt: '#3a3f47',
  asphaltEdge: '#2c3038',
  kerbRed: '#d7263d',
  kerbWhite: '#f4f6f8',
  line: '#e8ecf1',
};
export const RACERS = [
  { name: 'YOU', color: '#ffcf3f', trim: '#1c2430', num: '7' },
  { name: 'VEX', color: '#e63946', trim: '#ffffff', num: '12' },
  { name: 'MIRA', color: '#4361ee', trim: '#ffffff', num: '3' },
  { name: 'ORIN', color: '#2ec4b6', trim: '#10202a', num: '21' },
];
