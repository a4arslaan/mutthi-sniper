import Phaser from 'phaser';
import {
  COLORS,
  FLY_MARGIN_X,
  FLY_MAX_Y,
  FLY_MIN_Y,
  GAME_WIDTH,
} from './constants';
import type { DifficultyConfig } from './types';

export interface MosquitoUpdateResult {
  exited: boolean;
}

/**
 * Original hand-drawn cartoon mosquito with fast animated translucent wings,
 * striped abdomen, big goofy eyes, sharp proboscis, and smooth unpredictable flight.
 */
export class Mosquito {
  public readonly container: Phaser.GameObjects.Container;
  public x = 0;
  public y = 0;
  public alive = true;
  public hitboxRadius = 30;

  private bodyGraphic: Phaser.GameObjects.Graphics;
  private wingLeft: Phaser.GameObjects.Graphics;
  private wingRight: Phaser.GameObjects.Graphics;
  private baseScale = 1;

  private vx = 0;
  private vy = 0;
  private speed = 100;
  private targetAngle = 0;
  private wobblePhase = 0;
  private wobbleFreq = 5;
  private wobbleAmp = 40;
  private wingPhase = 0;
  private turnTimer = 1;
  private dartTimer = 2;
  private unpredictability = 0.2;
  private lifetime = 0;
  private leaving = false;
  private exitSide: -1 | 1 | 0 = 0;

  constructor(scene: Phaser.Scene, diff: DifficultyConfig) {
    this.container = scene.add.container(0, 0);
    this.container.setDepth(22);

    this.wingLeft = scene.add.graphics();
    this.wingRight = scene.add.graphics();
    this.bodyGraphic = scene.add.graphics();

    this.drawWings();
    this.drawBody();

    this.container.add([this.wingLeft, this.wingRight, this.bodyGraphic]);
    this.configure(diff);
    this.spawnFromRandomEdge();
  }

  private configure(diff: DifficultyConfig): void {
    this.hitboxRadius = diff.hitboxRadius;
    this.baseScale = diff.mosquitoScale;
    this.unpredictability = diff.unpredictability;
    this.speed = Phaser.Math.FloatBetween(diff.mosquitoSpeedMin, diff.mosquitoSpeedMax);
    this.wobblePhase = Math.random() * Math.PI * 2;
    this.wobbleFreq = Phaser.Math.FloatBetween(3.5, 6.2) + this.unpredictability * 3.0;
    this.wobbleAmp = Phaser.Math.FloatBetween(24, 58) + this.unpredictability * 48;
    this.turnTimer = Phaser.Math.FloatBetween(0.7, 2.2 - this.unpredictability * 0.9);
    this.dartTimer = Phaser.Math.FloatBetween(1.4, 3.6 - this.unpredictability * 1.4);
    this.container.setScale(this.baseScale);
  }

  private spawnFromRandomEdge(): void {
    const roll = Math.random();
    if (roll < 0.42) {
      // Enter from left edge
      this.x = -36;
      this.y = Phaser.Math.FloatBetween(FLY_MIN_Y + 20, FLY_MAX_Y - 30);
      this.targetAngle = Phaser.Math.FloatBetween(-0.42, 0.42);
    } else if (roll < 0.84) {
      // Enter from right edge
      this.x = GAME_WIDTH + 36;
      this.y = Phaser.Math.FloatBetween(FLY_MIN_Y + 20, FLY_MAX_Y - 30);
      this.targetAngle = Math.PI + Phaser.Math.FloatBetween(-0.42, 0.42);
    } else {
      // Enter from top edge
      this.x = Phaser.Math.FloatBetween(70, GAME_WIDTH - 70);
      this.y = -36;
      this.targetAngle = Math.PI / 2 + Phaser.Math.FloatBetween(-0.55, 0.55);
    }

    this.vx = Math.cos(this.targetAngle) * this.speed;
    this.vy = Math.sin(this.targetAngle) * this.speed;
    this.container.setPosition(this.x, this.y);
    this.syncFacing();
  }

  private drawWings(): void {
    // Upper/back fluttering translucent wing
    this.wingLeft.fillStyle(0xe8f6ff, 0.72);
    this.wingLeft.lineStyle(2, COLORS.ink, 0.68);
    this.wingLeft.beginPath();
    this.wingLeft.fillEllipse(-4, -14, 16, 30);
    this.wingLeft.strokeEllipse(-4, -14, 16, 30);
    this.wingLeft.setPosition(-2, -4);

    // Front fluttering translucent wing
    this.wingRight.fillStyle(0xffffff, 0.82);
    this.wingRight.lineStyle(2, COLORS.ink, 0.75);
    this.wingRight.beginPath();
    this.wingRight.fillEllipse(4, -13, 14, 28);
    this.wingRight.strokeEllipse(4, -13, 14, 28);
    this.wingRight.setPosition(2, -3);
  }

  private drawBody(): void {
    const g = this.bodyGraphic;

    // Skinny cartoon bent legs
    g.lineStyle(2.2, COLORS.ink, 0.95);
    g.beginPath();
    // Back leg
    g.moveTo(-4, 6);
    g.lineTo(-14, 16);
    g.lineTo(-22, 14);
    // Middle leg
    g.moveTo(2, 7);
    g.lineTo(-4, 19);
    g.lineTo(-10, 24);
    // Front leg
    g.moveTo(8, 6);
    g.lineTo(14, 18);
    g.lineTo(20, 17);
    g.strokePath();

    // Long curved striped abdomen
    g.fillStyle(0x4a3b34, 1);
    g.lineStyle(2.5, COLORS.ink, 1);
    g.fillEllipse(-14, 3, 24, 13);
    g.strokeEllipse(-14, 3, 24, 13);

    // Abdomen cream stripes for instant readability
    g.lineStyle(2.5, 0xfff0d4, 0.85);
    g.beginPath();
    g.moveTo(-10, -2);
    g.lineTo(-11, 8);
    g.moveTo(-16, -2);
    g.lineTo(-17, 8);
    g.moveTo(-21, -1);
    g.lineTo(-22, 7);
    g.strokePath();

    // Plump thorax
    g.fillStyle(0x2f2520, 1);
    g.lineStyle(2.5, COLORS.ink, 1);
    g.fillCircle(2, 0, 9.5);
    g.strokeCircle(2, 0, 9.5);

    // Head
    g.fillStyle(0x3a2e28, 1);
    g.fillCircle(13, -2, 7.2);
    g.strokeCircle(13, -2, 7.2);

    // Sharp needle proboscis
    g.lineStyle(2.5, COLORS.ink, 1);
    g.beginPath();
    g.moveTo(19, -1);
    g.lineTo(31, 4);
    g.strokePath();

    // Cute tiny antennae
    g.lineStyle(1.8, COLORS.ink, 0.9);
    g.beginPath();
    g.moveTo(16, -8);
    g.lineTo(22, -15);
    g.moveTo(13, -8);
    g.lineTo(17, -16);
    g.strokePath();

    // Big goofy red-rimmed mosquito eye
    g.fillStyle(0xff4757, 1);
    g.lineStyle(2, COLORS.ink, 1);
    g.fillCircle(14.5, -3.5, 4.4);
    g.strokeCircle(14.5, -3.5, 4.4);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(15.8, -4.4, 1.5);
  }

  public update(dt: number): MosquitoUpdateResult {
    if (!this.alive) return { exited: true };

    this.lifetime += dt;
    this.wobblePhase += dt * this.wobbleFreq;
    this.wingPhase += dt * 44;

    // Animated translucent fluttering wings
    const flap = Math.sin(this.wingPhase);
    this.wingLeft.rotation = -0.35 + flap * 0.58;
    this.wingRight.rotation = 0.2 - flap * 0.62;
    this.wingLeft.scaleY = 0.68 + Math.abs(flap) * 0.42;
    this.wingRight.scaleY = 0.68 + Math.abs(flap) * 0.42;

    // Gradually allow long-lived mosquitoes to fly off-screen so replacements spawn
    if (!this.leaving && this.lifetime > 11 + (1 - this.unpredictability) * 6) {
      this.leaving = true;
      this.exitSide = this.x < GAME_WIDTH * 0.5 ? -1 : 1;
      this.targetAngle = this.exitSide === 1 ? 0 : Math.PI;
    }

    if (!this.leaving) {
      this.turnTimer -= dt;
      if (this.turnTimer <= 0) {
        this.turnTimer = Phaser.Math.FloatBetween(
          0.55,
          1.9 - this.unpredictability * 0.85
        );
        // Pick a fresh roaming angle aimed generally back into the safe flying box
        const aimX = Phaser.Math.FloatBetween(FLY_MARGIN_X + 20, GAME_WIDTH - FLY_MARGIN_X - 20);
        const aimY = Phaser.Math.FloatBetween(FLY_MIN_Y + 12, FLY_MAX_Y - 18);
        const base = Math.atan2(aimY - this.y, aimX - this.x);
        const jitter = Phaser.Math.FloatBetween(-0.85, 0.85) * (0.4 + this.unpredictability * 0.6);
        this.targetAngle = base + jitter;
      }

      this.dartTimer -= dt;
      if (this.dartTimer <= 0) {
        this.dartTimer = Phaser.Math.FloatBetween(
          1.1,
          3.1 - this.unpredictability * 1.3
        );
        // Quick playful altitude/direction burst
        const burstScale = 1.05 + this.unpredictability * 0.4;
        this.targetAngle += Phaser.Math.FloatBetween(-1.2, 1.2) * (0.45 + this.unpredictability * 0.55);
        this.vx += Math.cos(this.targetAngle) * this.speed * 0.35 * burstScale;
        this.vy += Math.sin(this.targetAngle) * this.speed * 0.35 * burstScale;
      }

      // Softly steer back inside vertical flying band so mosquitoes stay fair and reachable
      if (this.y < FLY_MIN_Y) {
        this.targetAngle = Math.atan2(Math.abs(Math.sin(this.targetAngle)) + 0.5, Math.cos(this.targetAngle));
      } else if (this.y > FLY_MAX_Y) {
        this.targetAngle = Math.atan2(-Math.abs(Math.sin(this.targetAngle)) - 0.5, Math.cos(this.targetAngle));
      }
      if (this.lifetime > 1.2) {
        if (this.x < FLY_MARGIN_X) {
          this.targetAngle = Phaser.Math.FloatBetween(-0.55, 0.55);
        } else if (this.x > GAME_WIDTH - FLY_MARGIN_X) {
          this.targetAngle = Math.PI + Phaser.Math.FloatBetween(-0.55, 0.55);
        }
      }
    }

    // Smooth steering toward target velocity + sinusoidal bob wobble
    const desiredVx = Math.cos(this.targetAngle) * this.speed;
    const desiredVy =
      Math.sin(this.targetAngle) * this.speed + Math.sin(this.wobblePhase) * this.wobbleAmp;

    const steer = Math.min(1, dt * (2.6 + this.unpredictability * 2.2));
    this.vx += (desiredVx - this.vx) * steer;
    this.vy += (desiredVy - this.vy) * steer;

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Gentle hover tilt synced to flight velocity
    this.container.setPosition(this.x, this.y);
    this.syncFacing();

    // Check if leaving mosquito has exited the playable bounds
    if (
      this.lifetime > 1.5 &&
      (this.x < -72 || this.x > GAME_WIDTH + 72 || this.y < -72 || this.y > FLY_MAX_Y + 95)
    ) {
      return { exited: true };
    }

    return { exited: false };
  }

  private syncFacing(): void {
    const facingRight = this.vx >= 0;
    this.container.scaleX = facingRight ? this.baseScale : -this.baseScale;
    this.container.scaleY = this.baseScale;
    const tilt = Phaser.Math.Clamp(this.vy / 360, -0.32, 0.32);
    this.container.rotation = facingRight ? tilt : -tilt;
  }

  public destroy(): void {
    this.alive = false;
    this.container.destroy(true);
  }
}
