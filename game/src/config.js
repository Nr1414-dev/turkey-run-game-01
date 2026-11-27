// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
// The turkey runs right through three stages: farmyard (0-400 m), barn (400-900 m) and
// kitchen (900-1400 m). Reaching 1400 m means escaping Thanksgiving dinner.

export const FIELD = { width: 1280, height: 720, groundY: 640 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** 10 world pixels are one metre of distance. */
export const PX_PER_M = 10;

export const STAGES = [
  { name: 'FARMYARD', from: 0, to: 400, clearBonus: 100 },
  { name: 'BARN', from: 400, to: 900, clearBonus: 100 },
  { name: 'KITCHEN', from: 900, to: 1400, clearBonus: 100 },
];
export const ESCAPE_M = 1400;

export const PLAYER = {
  width: 64,
  height: 56,
  runSpeed: 240,
  sprintMult: 1.5,
  steerSpeed: 180,
  jumpVelocity: -820,
  gravity: 2400,
  invulnerable: 1.5,
  staminaMax: 100,
  staminaDrain: 40,
  staminaRegen: 25,
};

export const LIVES_START = 3;
export const LIVES_MAX = 5;

export const FARMER = {
  patrolSpeed: 280,
  chaseSpeed: 310,
  cornerSpeed: 345,
  searchSpeed: 200,
  visionRange: 430,
  catchRange: 52,
  throwInterval: [2.2, 1.6, 1.1],
  telegraph: 0.45,
  searchLook: 1.2,
};

export const KNIFE = {
  thrownSpeed: 520,
  thrownWidth: 46,
  thrownHeight: 16,
  fallSpeed: 700,
  fallWidth: 30,
  fallHeight: 54,
  fallInterval: 1.4,
  fallWarn: 0.7,
};

export const CORN = {
  size: 26,
  points: 10,
  interval: 1.6,
  goldPoints: 50,
  goldInterval: 14,
};

export const HIDE = {
  gapMin: 340,
  gapMax: 520,
  radius: 80,
  maxStay: 4,
};

/** Seconds a turkey can stand in the oven's glow before it burns. */
export const OVEN = { burnTime: 0.8, zones: [9200, 10800, 12800], width: 110 };

export const PALETTE = {
  backdrop: '#2a1a0e',
  skyFarm: ['#f7b267', '#e8833a'],
  skyBarn: ['#8a5a3b', '#5d3a24'],
  skyKitchen: ['#3a2a1e', '#241610'],
  groundFarm: '#7a5230',
  groundBarn: '#5d3a24',
  groundKitchen: '#4a3428',
  groundLine: '#3a2418',
  turkeyBody: '#8a5230',
  turkeyDark: '#6b3f22',
  turkeyTail: ['#d2691e', '#e8a33c', '#c0392b', '#e67e22', '#f2c94c'],
  turkeyHead: '#c9d2e3',
  turkeyBeak: '#e8a33c',
  turkeyWattle: '#e5534b',
  turkeyLeg: '#e8a33c',
  farmerShirt: '#4a6b8a',
  farmerOveralls: '#2f4a63',
  farmerSkin: '#e8b88a',
  farmerHat: '#d9b45b',
  farmerHatBand: '#7a4a26',
  farmerBoots: '#3a2418',
  knifeBlade: '#d7dce3',
  knifeHandle: '#7a4a26',
  corn: '#f2c94c',
  cornGold: '#ffd700',
  hay: '#d9b45b',
  hayDark: '#b8933f',
  crate: '#8a5a3b',
  crateDark: '#6b4226',
  ovenBody: '#3a3a42',
  ovenGlow: '#ff7b24',
  ovenFire: '#ffc233',
  visionCone: 'rgba(229, 83, 75, 0.18)',
  visionConeHot: 'rgba(229, 83, 75, 0.38)',
  text: '#fff3e0',
  muted: '#d9c4a5',
  panel: 'rgba(42, 26, 14, 0.92)',
  panelEdge: '#e8a33c',
  stamina: '#7bc96f',
  staminaBack: '#3a2418',
  heart: '#e5534b',
  heartEmpty: '#5d3a24',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
