// Crumbleworks Yard — central constants. One place for every number the
// simulation, the tools and the renderer agree on, so a tune here is a tune
// everywhere. All lengths are canvas pixels, all times seconds.
export const CFG = {
  // Canvas and world
  W: 1280,
  H: 720,
  GROUND_Y: 640,
  // Physics
  GRAV: 1500,          // px / s^2, downward
  DT: 1 / 60,          // fixed step
  SUB: 2,              // substeps per frame
  ITER: 8,             // constraint relaxation passes
  DAMP: 0.999,         // per-step velocity retention (air drag)
  MAX_POINTS: 420,
  MAX_CONSTRAINTS: 900,
  // Breakage: a beam snaps when its strain passes this (strain is unitless)
  BREAK_BEAM: 0.22,
  BREAK_ROPE: 0.45,
  BREAK_SPRING: 0.60,
  BREAK_WELD: 0.10,
  // Drawing
  GRID: 20,            // snap grid, px
  SNAP_R: 18,          // px: grab an existing point within this
  POINT_R: 5,          // radius of a joint dot
  // Colours
  SKY_TOP: '#2b3a55',
  SKY_MID: '#7a6a72',
  SKY_BOT: '#e8a56b',
  GROUND: '#8a6b3d',
  GROUND_DARK: '#6e532e',
  STEEL: '#4f7ea8',
  STEEL_DARK: '#33597a',
  WOOD: '#b07a3e',
  WOOD_DARK: '#7d5527',
  ROPE: '#d8c08a',
  HAZARD_A: '#f2c230',
  HAZARD_B: '#22242a',
  // Challenges
  BRIDGE_GAP: [520, 760],   // x range with no ground, bridge mode
  BRIDGE_DOCK_L: 520,
  BRIDGE_DOCK_R: 760,
  STAR: { x: 640, y: 118 }, // tower target
  RING: { x: 1060, y: 500, r: 46 }, // catapult target ring
  // Scoring
  SCORE_BRIDGE: 1000,
  SCORE_TOWER: 800,
  SCORE_CATAPULT: 900,
};

// Tool ids, in toolbar order. Keys 1..9 select them.
export const TOOLS = [
  { id: 'select', label: 'Select', key: '1' },
  { id: 'beam', label: 'Beam', key: '2' },
  { id: 'box', label: 'Box', key: '3' },
  { id: 'ball', label: 'Ball', key: '4' },
  { id: 'wheel', label: 'Wheel', key: '5' },
  { id: 'rope', label: 'Rope', key: '6' },
  { id: 'spring', label: 'Spring', key: '7' },
  { id: 'pin', label: 'Pin', key: '8' },
  { id: 'bomb', label: 'Bomb', key: '9' },
];

// The four play modes.
export const MODES = [
  { id: 'free', label: 'Free Play' },
  { id: 'bridge', label: 'Bridge the Gap' },
  { id: 'tower', label: 'Skyhook Tower' },
  { id: 'catapult', label: 'Catapult Run' },
];
