import type { DifficultyConfig } from './types';

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Progressive, smooth difficulty curve driven by Total Kills.
 * Starts approachable (1 mosquito, gentle speed, generous hitbox)
 * and steadily ramps up flight speed, sweep speed, wobble,
 * hitbox tightness, and simultaneous mosquito count.
 */
export function getDifficultyConfig(totalKills: number): DifficultyConfig {
  const kills = Math.max(0, totalKills);
  // Soft saturation curves so difficulty ramps smoothly without sudden cliffs
  const tEarly = clamp01(kills / 25);
  const tMid = clamp01(kills / 45);
  const tLate = 1 - Math.exp(-kills / 28);

  let maxSimultaneous = 1;
  if (kills >= 38) maxSimultaneous = 6;
  else if (kills >= 26) maxSimultaneous = 5;
  else if (kills >= 16) maxSimultaneous = 4;
  else if (kills >= 9) maxSimultaneous = 3;
  else if (kills >= 3) maxSimultaneous = 2;

  const sweepDegPerSec = lerp(88, 222, tLate);
  const hitboxRadius = lerp(32, 18.5, tMid);
  const mosquitoScale = lerp(1.06, 0.72, tMid);

  return {
    maxSimultaneous,
    mosquitoSpeedMin: lerp(82, 175, tLate),
    mosquitoSpeedMax: lerp(112, 260, tLate),
    aimSweepSpeedRad: (sweepDegPerSec * Math.PI) / 180,
    unpredictability: lerp(0.18, 1.0, tEarly),
    hitboxRadius,
    mosquitoScale,
    spawnDelayMin: lerp(0.45, 0.2, tMid),
    spawnDelayMax: lerp(0.95, 0.48, tMid),
  };
}
