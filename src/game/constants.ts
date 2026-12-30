export const GAME_WIDTH = 540;
export const GAME_HEIGHT = 960;

// Exact anatomical pelvic aiming pivot (50% from left, 67% from top)
export const PIVOT_X = GAME_WIDTH * 0.5;
export const PIVOT_Y = GAME_HEIGHT * 0.67;

// Aiming arc limits in radians (0 = right, -PI/2 = straight up, -PI = left)
export const AIM_MIN_ANGLE = (-170 * Math.PI) / 180;
export const AIM_MAX_ANGLE = (-10 * Math.PI) / 180;
export const AIM_CENTER_ANGLE = -Math.PI / 2;

// Gameplay timing constants (seconds)
export const FIRE_COOLDOWN = 0.22;
export const BEAM_DURATION = 0.16;
export const TIME_ATTACK_DURATION = 60;
export const MAX_DELTA_SECONDS = 0.05;

// NANNUMAL GHEE bonus power-up constants
export const GHEE_SPAWN_MIN = 15;
export const GHEE_SPAWN_MAX = 30;
export const GHEE_BOTTLE_COUNTDOWN = 3;
export const GHEE_POWERUP_DURATION = 10;
export const GHEE_BEAM_MULTIPLIER = 4;
export const NORMAL_BEAM_OUTER_WIDTH = 26;
export const NORMAL_BEAM_MID_WIDTH = 14;
export const NORMAL_BEAM_CORE_WIDTH = 6;
// Actual collision corridor half-width (Ghee = 4x normal!)
export const NORMAL_BEAM_HALF_WIDTH = 7;
export const GHEE_BEAM_HALF_WIDTH = NORMAL_BEAM_HALF_WIDTH * GHEE_BEAM_MULTIPLIER;
export const GHEE_HITBOX_RADIUS = 38;
export const GHEE_SPAWN_MIN_X = 76;
export const GHEE_SPAWN_MAX_X = GAME_WIDTH - 76;
export const GHEE_SPAWN_MIN_Y = 128;
export const GHEE_SPAWN_MAX_Y = 408;

// TELI MUTH OIL (Machine Gun) power-up constants
export const OIL_BOTTLE_COUNTDOWN = 3;
export const OIL_POWERUP_DURATION = 8;
export const OIL_FIRE_INTERVAL = 0.09; // ~11 continuous shots per second
export const OIL_SPREAD_RAD = 0.022;
export const OIL_HITBOX_RADIUS = 38;

// Mosquito spawn / flight vertical ceiling & floor (keep mosquitoes above bed body)
export const FLY_MIN_Y = 58;
export const FLY_MAX_Y = 505;
export const FLY_MARGIN_X = 34;

// Visual palette matching the warm cream minimalist cartoon aesthetic
export const COLORS = {
  bgTop: 0xfefcf6,
  bgBottom: 0xf2ebdc,
  wallLine: 0xe6dcc8,
  ink: 0x2a211b,
  shirtMain: 0xeaa958,
  shirtHighlight: 0xf6c57a,
  shirtShadow: 0xc98237,
  pantsMain: 0x3b4e6b,
  pantsShadow: 0x2a384f,
  pantsHighlight: 0x52698c,
  skin: 0xd99b72,
  skinShadow: 0xb77b54,
  bedWood: 0x8d5b3c,
  bedWoodDark: 0x674027,
  bedWoodLight: 0xaf7650,
  pillow: 0xfffdf8,
  pillowShade: 0xe4dfd3,
  sheetMain: 0xd7e8f5,
  sheetStripe: 0xb8d4ea,
  sheetEdge: 0x99bdd9,
  aimDot: 0xff6a00,
  aimDotGlow: 0xffc83d,
  beamOuter: 0xff6a00,
  beamMid: 0xffc125,
  beamCore: 0xfffce0,
};

export const STORAGE_KEY = 'muthmantri_shootout_v1';
