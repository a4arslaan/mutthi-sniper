import { getBestForMode, setBestForMode } from './storage';
import type { GameMode, GameStats, StoredPreferences } from './types';

export class ScoreManager {
  private totalKills = 0;
  private totalShots = 0;
  private successfulHits = 0;
  private isNewBest = false;
  private mode: GameMode = 'endless';
  private prefs: StoredPreferences;

  constructor(prefs: StoredPreferences) {
    this.prefs = prefs;
  }

  public reset(mode: GameMode): void {
    this.mode = mode;
    this.totalKills = 0;
    this.totalShots = 0;
    this.successfulHits = 0;
    this.isNewBest = false;
  }

  public recordShot(): void {
    this.totalShots += 1;
  }

  public recordHit(): void {
    this.successfulHits += 1;
    this.totalKills += 1;
    if (setBestForMode(this.prefs, this.mode, this.totalKills)) {
      this.isNewBest = true;
    }
  }

  public getStats(): GameStats {
    const accuracy =
      this.totalShots > 0
        ? Math.round((this.successfulHits / this.totalShots) * 1000) / 10
        : 0;
    return {
      totalKills: this.totalKills,
      totalShots: this.totalShots,
      successfulHits: this.successfulHits,
      accuracy,
      bestScore: getBestForMode(this.prefs, this.mode),
      isNewBest: this.isNewBest,
    };
  }

  public getTotalKills(): number {
    return this.totalKills;
  }
}
