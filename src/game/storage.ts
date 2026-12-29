import { STORAGE_KEY } from './constants';
import type { GameMode, StoredPreferences } from './types';

const DEFAULT_PREFS: StoredPreferences = {
  bestEndless: 0,
  bestTimeAttack: 0,
  soundEnabled: true,
  lastMode: 'endless',
};

export function loadPreferences(): StoredPreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<StoredPreferences>;
    return {
      bestEndless:
        typeof parsed.bestEndless === 'number' && Number.isFinite(parsed.bestEndless)
          ? Math.max(0, Math.floor(parsed.bestEndless))
          : 0,
      bestTimeAttack:
        typeof parsed.bestTimeAttack === 'number' && Number.isFinite(parsed.bestTimeAttack)
          ? Math.max(0, Math.floor(parsed.bestTimeAttack))
          : 0,
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      lastMode: parsed.lastMode === 'time-attack' ? 'time-attack' : 'endless',
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function savePreferences(prefs: StoredPreferences): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota / privacy mode failures cleanly
  }
}

export function getBestForMode(prefs: StoredPreferences, mode: GameMode): number {
  return mode === 'time-attack' ? prefs.bestTimeAttack : prefs.bestEndless;
}

export function setBestForMode(
  prefs: StoredPreferences,
  mode: GameMode,
  score: number
): boolean {
  const safe = Math.max(0, Math.floor(score));
  const current = getBestForMode(prefs, mode);
  if (safe > current) {
    if (mode === 'time-attack') {
      prefs.bestTimeAttack = safe;
    } else {
      prefs.bestEndless = safe;
    }
    savePreferences(prefs);
    return true;
  }
  return false;
}
