import Phaser from 'phaser';
import {
  AIM_CENTER_ANGLE,
  AIM_MAX_ANGLE,
  AIM_MIN_ANGLE,
  COLORS,
  FIRE_COOLDOWN,
  GAME_HEIGHT,
  GAME_WIDTH,
  PIVOT_X,
  PIVOT_Y,
} from './constants';
import { rayBoundsEnd } from './collision';

/**
 * Handles hold-to-aim, smooth left-right sweep, cooldown, interrupted input
 * safety (cancel without firing), and rendering the animated dashed aiming line.
 */
export class AimingController {
  private graphics: Phaser.GameObjects.Graphics;
  private aiming = false;
  private angle = AIM_CENTER_ANGLE;
  private direction: 1 | -1 = 1;
  private cooldownRemaining = 0;
  private dashPhase = 0;

  constructor(scene: Phaser.Scene) {
    this.graphics = scene.add.graphics();
    this.graphics.setDepth(32);
    this.graphics.setVisible(false);
  }

  public isAiming(): boolean {
    return this.aiming;
  }

  public canAim(): boolean {
    return this.cooldownRemaining <= 0;
  }

  public getAngle(): number {
    return this.angle;
  }

  public startAiming(): boolean {
    if (this.aiming || this.cooldownRemaining > 0) return false;
    this.aiming = true;
    // Slight fresh sweep offset so each hold feels dynamic and fair
    this.angle = Phaser.Math.Clamp(
      AIM_CENTER_ANGLE + (Math.random() - 0.5) * 0.16,
      AIM_MIN_ANGLE,
      AIM_MAX_ANGLE
    );
    this.direction = Math.random() < 0.5 ? 1 : -1;
    this.graphics.setVisible(true);
    this.render();
    return true;
  }

  /**
   * Captures current angle, hides the dotted line, starts cooldown,
   * and returns the angle to fire along (or null if not aiming).
   */
  public releaseAndFire(): number | null {
    if (!this.aiming) return null;
    const firedAngle = this.angle;
    this.aiming = false;
    this.cooldownRemaining = FIRE_COOLDOWN;
    this.graphics.clear();
    this.graphics.setVisible(false);
    return firedAngle;
  }

  /**
   * Cancels aiming without firing (used for pause, tab switch, pointercancel).
   */
  public cancelAiming(): void {
    this.aiming = false;
    this.graphics.clear();
    this.graphics.setVisible(false);
  }

  public reset(): void {
    this.aiming = false;
    this.cooldownRemaining = 0;
    this.angle = AIM_CENTER_ANGLE;
    this.direction = 1;
    this.dashPhase = 0;
    this.graphics.clear();
    this.graphics.setVisible(false);
  }

  public update(dt: number, sweepSpeedRad: number): void {
    if (this.cooldownRemaining > 0) {
      this.cooldownRemaining = Math.max(0, this.cooldownRemaining - dt);
    }

    if (!this.aiming) return;

    this.angle += this.direction * sweepSpeedRad * dt;
    if (this.angle >= AIM_MAX_ANGLE) {
      this.angle = AIM_MAX_ANGLE;
      this.direction = -1;
    } else if (this.angle <= AIM_MIN_ANGLE) {
      this.angle = AIM_MIN_ANGLE;
      this.direction = 1;
    }

    this.dashPhase = (this.dashPhase + dt * 110) % 28;
    this.render();
  }

  private render(): void {
    const g = this.graphics;
    g.clear();

    const dx = Math.cos(this.angle);
    const dy = Math.sin(this.angle);
    const end = rayBoundsEnd(PIVOT_X, PIVOT_Y, dx, dy, GAME_WIDTH, GAME_HEIGHT, 10);

    // Subtle soft origin ring so the player immediately sees the anatomical pivot
    g.fillStyle(COLORS.aimDotGlow, 0.24);
    g.fillCircle(PIVOT_X, PIVOT_Y, 16);
    g.lineStyle(2.5, COLORS.aimDot, 0.85);
    g.strokeCircle(PIVOT_X, PIVOT_Y, 8);
    g.fillStyle(COLORS.beamCore, 0.95);
    g.fillCircle(PIVOT_X, PIVOT_Y, 4);

    // Animated dashed aiming trajectory line
    const dashLen = 14;
    const gapLen = 14;
    const step = dashLen + gapLen;
    const maxDist = Math.min(end.distance, 980);

    for (let d = 14 + (this.dashPhase % step); d < maxDist; d += step) {
      const dEnd = Math.min(d + dashLen, maxDist);
      const x1 = PIVOT_X + dx * d;
      const y1 = PIVOT_Y + dy * d;
      const x2 = PIVOT_X + dx * dEnd;
      const y2 = PIVOT_Y + dy * dEnd;

      const fade = Math.max(0.28, 1 - (d / maxDist) * 0.48);

      // Soft warm glow behind dash
      g.lineStyle(7, COLORS.aimDotGlow, fade * 0.34);
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.strokePath();

      // Crisp dark-orange cartoon dash
      g.lineStyle(3.5, COLORS.aimDot, fade * 0.95);
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.strokePath();
    }
  }

  public destroy(): void {
    this.graphics.destroy();
  }
}
