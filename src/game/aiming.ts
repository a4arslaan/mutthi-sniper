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
 * Handles drag-to-aim & release-to-fire controls:
 * - Touch/Mouse: hold anywhere, drag to point the dashed line directly toward
 *   your target, release to fire along that exact angle.
 * - Keyboard: hold Space to show the line, steer with Left/Right (or A/D),
 *   release Space to fire.
 *
 * Includes brief post-shot cooldown and safe cancel-without-firing handling.
 */
export class AimingController {
  private graphics: Phaser.GameObjects.Graphics;
  private aiming = false;
  private angle = AIM_CENTER_ANGLE;
  private pointerX = PIVOT_X;
  private pointerY = PIVOT_Y - 220;
  private hasPointerTarget = false;
  private cooldownRemaining = 0;
  private dashPhase = 0;
  private gheeActive = false;
  private oilActive = false;

  constructor(scene: Phaser.Scene) {
    this.graphics = scene.add.graphics();
    this.graphics.setDepth(32);
    this.graphics.setVisible(false);
  }

  public setGheeActive(active: boolean): void {
    if (this.gheeActive !== active) {
      this.gheeActive = active;
      if (this.aiming) {
        this.render();
      }
    }
  }

  public setOilActive(active: boolean): void {
    if (this.oilActive !== active) {
      this.oilActive = active;
      if (this.aiming) {
        this.render();
      }
    }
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

  /**
   * Starts aiming with pointer/touch directly aimed toward (gameX, gameY).
   */
  public startAimingAt(gameX: number, gameY: number): boolean {
    if (this.aiming || this.cooldownRemaining > 0) return false;
    this.aiming = true;
    this.hasPointerTarget = true;
    this.angle = AIM_CENTER_ANGLE;
    this.setTargetPoint(gameX, gameY);
    this.graphics.setVisible(true);
    this.render();
    return true;
  }

  /**
   * Starts aiming for keyboard input (Space key), beginning centered straight up.
   */
  public startKeyboardAiming(): boolean {
    if (this.aiming || this.cooldownRemaining > 0) return false;
    this.aiming = true;
    this.hasPointerTarget = false;
    this.angle = AIM_CENTER_ANGLE;
    this.graphics.setVisible(true);
    this.render();
    return true;
  }

  /**
   * Smoothly updates the aiming angle while dragging.
   */
  public updateAimTarget(gameX: number, gameY: number): void {
    if (!this.aiming) return;
    this.hasPointerTarget = true;
    this.setTargetPoint(gameX, gameY);
    this.render();
  }

  private setTargetPoint(gameX: number, gameY: number): void {
    this.pointerX = gameX;
    this.pointerY = gameY;

    const dx = gameX - PIVOT_X;
    const dy = gameY - PIVOT_Y;
    const dist = Math.hypot(dx, dy);

    // Deadzone right at pivot keeps line steady instead of snapping wildly
    if (dist < 18) {
      return;
    }

    // If dragging slightly below the pivot line, clamp cleanly to nearest edge
    if (dy > 0) {
      this.angle = dx < 0 ? AIM_MIN_ANGLE : AIM_MAX_ANGLE;
      return;
    }

    const rawAngle = Math.atan2(dy, dx);
    this.angle = Phaser.Math.Clamp(rawAngle, AIM_MIN_ANGLE, AIM_MAX_ANGLE);
  }

  /**
   * Captures current angle, hides the dotted line, starts cooldown,
   * and returns the angle to fire along (or null if not aiming).
   */
  public releaseAndFire(): number | null {
    if (!this.aiming) return null;
    const firedAngle = this.angle;
    this.aiming = false;
    this.hasPointerTarget = false;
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
    this.hasPointerTarget = false;
    this.graphics.clear();
    this.graphics.setVisible(false);
  }

  public reset(): void {
    this.aiming = false;
    this.hasPointerTarget = false;
    this.cooldownRemaining = 0;
    this.angle = AIM_CENTER_ANGLE;
    this.dashPhase = 0;
    this.graphics.clear();
    this.graphics.setVisible(false);
  }

  /**
   * Advances cooldown and dash animation; steers smoothly when using keyboard keys.
   */
  public update(dt: number, keyboardSteerDir: number, keyboardSteerSpeedRad: number): void {
    if (this.cooldownRemaining > 0) {
      this.cooldownRemaining = Math.max(0, this.cooldownRemaining - dt);
    }

    if (!this.aiming) return;

    if (keyboardSteerDir !== 0) {
      this.angle = Phaser.Math.Clamp(
        this.angle + keyboardSteerDir * keyboardSteerSpeedRad * dt,
        AIM_MIN_ANGLE,
        AIM_MAX_ANGLE
      );
    }

    this.dashPhase = (this.dashPhase + dt * 120) % 28;
    this.render();
  }

  private render(): void {
    const g = this.graphics;
    g.clear();

    const dx = Math.cos(this.angle);
    const dy = Math.sin(this.angle);
    const end = rayBoundsEnd(PIVOT_X, PIVOT_Y, dx, dy, GAME_WIDTH, GAME_HEIGHT, 10);

    // Subtle soft origin ring so the player sees the pelvic pivot clearly
    const dotColor = this.oilActive
      ? 0xff2a00
      : this.gheeActive
        ? 0xffb703
        : COLORS.aimDot;
    const glowColor = this.oilActive
      ? 0xff9b54
      : this.gheeActive
        ? 0xffe066
        : COLORS.aimDotGlow;
    const dashGlowW = this.gheeActive ? 15 : 7;
    const dashCoreW = this.gheeActive ? 7 : 3.5;

    g.fillStyle(glowColor, this.gheeActive ? 0.36 : 0.28);
    g.fillCircle(PIVOT_X, PIVOT_Y, this.gheeActive ? 24 : 16);
    g.lineStyle(this.gheeActive ? 3.5 : 2.5, dotColor, 0.92);
    g.strokeCircle(PIVOT_X, PIVOT_Y, this.gheeActive ? 12 : 8);
    g.fillStyle(COLORS.beamCore, 0.95);
    g.fillCircle(PIVOT_X, PIVOT_Y, this.gheeActive ? 6 : 4);

    // Animated dashed aiming trajectory line
    const dashLen = 14;
    const gapLen = 13;
    const step = dashLen + gapLen;
    const maxDist = Math.min(end.distance, 1000);

    for (let d = 14 + (this.dashPhase % step); d < maxDist; d += step) {
      const dEnd = Math.min(d + dashLen, maxDist);
      const x1 = PIVOT_X + dx * d;
      const y1 = PIVOT_Y + dy * d;
      const x2 = PIVOT_X + dx * dEnd;
      const y2 = PIVOT_Y + dy * dEnd;

      const fade = Math.max(0.32, 1 - (d / maxDist) * 0.44);

      // Soft warm glow behind dash
      g.lineStyle(dashGlowW, glowColor, fade * (this.gheeActive ? 0.46 : 0.36));
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.strokePath();

      // Crisp dark-orange cartoon dash
      g.lineStyle(dashCoreW, dotColor, fade * 0.96);
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.strokePath();
    }

    // Subtle aiming reticle along the ray near the player's drag distance
    if (this.hasPointerTarget) {
      const dragDist = Phaser.Math.Clamp(
        Math.hypot(this.pointerX - PIVOT_X, this.pointerY - PIVOT_Y),
        48,
        maxDist - 12
      );
      const rx = PIVOT_X + dx * dragDist;
      const ry = PIVOT_Y + dy * dragDist;

      g.lineStyle(this.gheeActive ? 3.5 : 2.5, dotColor, 0.9);
      g.strokeCircle(rx, ry, this.gheeActive ? 18 : 11);
      g.fillStyle(COLORS.beamCore, 0.9);
      g.fillCircle(rx, ry, this.gheeActive ? 4.5 : 3.2);
    }
  }

  public destroy(): void {
    this.graphics.destroy();
  }
}
