export type GameMode = 'endless' | 'time-attack';

export type ScreenState = 'menu' | 'playing' | 'paused' | 'gameover';

export interface StoredPreferences {
  bestEndless: number;
  bestTimeAttack: number;
  soundEnabled: boolean;
  lastMode: GameMode;
}

export interface GameStats {
  totalKills: number;
  totalShots: number;
  successfulHits: number;
  accuracy: number;
  bestScore: number;
  isNewBest: boolean;
}

export interface DifficultyConfig {
  maxSimultaneous: number;
  mosquitoSpeedMin: number;
  mosquitoSpeedMax: number;
  aimSweepSpeedRad: number;
  unpredictability: number;
  hitboxRadius: number;
  mosquitoScale: number;
  spawnDelayMin: number;
  spawnDelayMax: number;
}

export interface GameSnapshot {
  screen: ScreenState;
  mode: GameMode;
  timeRemaining: number;
  stats: GameStats;
  bestEndless: number;
  bestTimeAttack: number;
  soundEnabled: boolean;
  gheeActive: boolean;
  gheeRemaining: number;
  gheeDuration: number;
  oilActive: boolean;
  oilRemaining: number;
  oilDuration: number;
}

export interface RayCircleHit {
  hit: boolean;
  distance: number;
  x: number;
  y: number;
}
